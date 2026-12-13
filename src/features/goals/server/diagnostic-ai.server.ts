import "server-only";

import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText, Output, type LanguageModel } from "ai";
import type { db as defaultDb } from "@/db";
import {
  diagnosticCoachModelOutputSchema,
  evaluateGoalFeasibility,
  getLocalIsoDate,
  isValidIsoCalendarDate,
  type DiagnosticCoachModelOutput,
  type DiagnosticDraft,
  type DiagnosticLocale,
  type DiagnosticMessage,
  type DiagnosticTurnResponse,
  type GoalFeasibilityResult,
} from "@/features/goals/goals.schemas";
import {
  recordLearningAnalyticsEvent,
  type AnalyticsMetadataValue,
} from "@/features/goals/server/goals.server";
import {
  AiConfigurationError,
  resolveAiTarget,
} from "@/lib/ai/ai-models.server";
import type { AiProvider } from "@/lib/ai/ai.schemas";
import { logger } from "@/lib/observability/logger.server";
import { withSpan } from "@/lib/observability/tracer.server";

export interface DiagnosticInferenceInput {
  provider: AiProvider;
  model: string;
  apiKey: string;
  instructions: string;
  messages: DiagnosticMessage[];
}

export interface DiagnosticInferenceUsage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export interface DiagnosticInferenceOutput {
  output: DiagnosticCoachModelOutput;
  usage?: DiagnosticInferenceUsage;
}

export type DiagnosticInferenceRunner = (
  input: DiagnosticInferenceInput,
) => Promise<DiagnosticInferenceOutput>;

export interface RunDiagnosticCoachTurnParams {
  userId: string;
  messages: DiagnosticMessage[];
  draft: DiagnosticDraft;
  locale: DiagnosticLocale;
}

export interface RunDiagnosticCoachTurnDeps {
  db?: typeof defaultDb;
  today?: string;
  runInference?: DiagnosticInferenceRunner;
}

function createDiagnosticLanguageModel(
  provider: AiProvider,
  model: string,
  apiKey: string,
): LanguageModel {
  switch (provider) {
    case "openai":
      return createOpenAI({ apiKey })(model);
    case "gemini":
      return createGoogleGenerativeAI({ apiKey })(model);
    case "anthropic":
      return createAnthropic({ apiKey })(model);
  }
}

async function defaultRunDiagnosticInference({
  provider,
  model,
  apiKey,
  instructions,
  messages,
}: DiagnosticInferenceInput): Promise<DiagnosticInferenceOutput> {
  const languageModel = createDiagnosticLanguageModel(provider, model, apiKey);
  const result = await generateText({
    model: languageModel,
    instructions,
    messages,
    output: Output.object({ schema: diagnosticCoachModelOutputSchema }),
  });

  return {
    output: result.output,
    usage: {
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      totalTokens: result.usage.totalTokens,
    },
  };
}

function computeDraftFeasibility(
  targetDate: string | null | undefined,
  weeklyMinutes: number | null | undefined,
  today: string,
): GoalFeasibilityResult | undefined {
  const trimmedDate = targetDate?.trim();
  if (
    !trimmedDate ||
    !isValidIsoCalendarDate(trimmedDate) ||
    typeof weeklyMinutes !== "number"
  ) {
    return undefined;
  }

  return evaluateGoalFeasibility({
    targetDate: trimmedDate,
    weeklyMinutes,
    today,
  });
}

function buildDiagnosticCoachInstructions(params: {
  locale: DiagnosticLocale;
  draft: DiagnosticDraft;
  today: string;
  currentFeasibility?: GoalFeasibilityResult;
}): string {
  const languageDirective =
    params.locale === "pt-BR"
      ? "Respond strictly in Brazilian Portuguese (pt-BR), even if the learner's goal is to study another language."
      : "Respond strictly in English (en), even if the learner's goal is to study another language.";

  const draftSummary = JSON.stringify({
    outcome: params.draft.outcome ?? null,
    targetDate: params.draft.targetDate ?? null,
    currentLevel: params.draft.currentLevel ?? null,
    successCriterion: params.draft.successCriterion ?? null,
    targetValue: params.draft.targetValue ?? null,
    baselineValue: params.draft.baselineValue ?? null,
    baselineStatus: params.draft.baselineStatus ?? null,
    firstChallenge: params.draft.firstChallenge ?? null,
    weeklyMinutes: params.draft.weeklyMinutes ?? null,
    timezone: params.draft.timezone ?? null,
  });

  const feasibilityContext = params.currentFeasibility
    ? JSON.stringify(params.currentFeasibility)
    : "not_yet_evaluated";

  return [
    "You are the GoalPilot AI Learning Coach guiding an independent learner through an initial Diagnostic.",
    languageDirective,
    `Current local date: ${params.today}.`,
    "Your responsibilities:",
    "1. Ask focused, encouraging follow-up questions to turn a vague intention into a concrete Learning Goal.",
    "2. Clearly distinguish the long-term outcome (e.g., a 10-portrait portfolio) from the concrete first Challenge (e.g., taking 1 natural-light portrait near a window).",
    "3. When numeric metrics are missing or unnatural, suggest an observable success criterion (rubric or pass/fail check).",
    '4. Allow the Baseline to remain "pending" when the learner has no starting measurement yet.',
    "5. When targetDate and weeklyMinutes indicate an infeasible deadline (reasonCode DEADLINE_TOO_SHORT or ZERO_WEEKLY_MINUTES), set feasibilityNote with a clear warning and concrete options to extend targetDate or narrow scope.",
    "6. Only return draftUpdates fields you can infer or refine from the conversation; set readyToConfirm to true only once outcome, future targetDate (YYYY-MM-DD), successCriterion, and firstChallenge are clear.",
    `Current summary card state: ${draftSummary}`,
    `Current server feasibility evaluation: ${feasibilityContext}`,
  ].join("\n");
}

async function safeRecordAnalyticsEvent(params: {
  userId: string;
  eventType: "ai_diagnostic_turn" | "ai_diagnostic_error";
  metadata: Record<string, AnalyticsMetadataValue | undefined>;
  db?: typeof defaultDb;
}): Promise<void> {
  try {
    await recordLearningAnalyticsEvent({
      userId: params.userId,
      goalId: null,
      eventType: params.eventType,
      metadata: params.metadata,
      db: params.db,
    });
  } catch (telemetryError) {
    logger.warn(
      {
        userId: params.userId,
        eventType: params.eventType,
        errorName:
          telemetryError instanceof Error
            ? telemetryError.name
            : "UnknownError",
      },
      "Failed to persist diagnostic analytics event",
    );
  }
}

function buildSuccessResult(params: {
  output: DiagnosticCoachModelOutput;
  feasibility?: GoalFeasibilityResult;
  provider: AiProvider;
  model: string;
  durationMs: number;
}): DiagnosticTurnResponse {
  return {
    ok: true,
    reply: params.output.reply,
    draftUpdates: params.output.draftUpdates,
    ...(params.output.feasibilityNote
      ? { feasibilityNote: params.output.feasibilityNote }
      : {}),
    readyToConfirm: params.output.readyToConfirm,
    ...(params.feasibility ? { feasibility: params.feasibility } : {}),
    meta: {
      provider: params.provider,
      model: params.model,
      durationMs: params.durationMs,
    },
  };
}

async function recordTurnSuccessTelemetry(params: {
  userId: string;
  locale: DiagnosticLocale;
  provider: AiProvider;
  model: string;
  durationMs: number;
  messageCount: number;
  usage?: DiagnosticInferenceUsage;
  readyToConfirm: boolean;
  feasibility?: GoalFeasibilityResult;
  db?: typeof defaultDb;
}): Promise<void> {
  const metadata = {
    locale: params.locale,
    provider: params.provider,
    model: params.model,
    durationMs: params.durationMs,
    inputTokens: params.usage?.inputTokens ?? null,
    outputTokens: params.usage?.outputTokens ?? null,
    totalTokens: params.usage?.totalTokens ?? null,
    readyToConfirm: params.readyToConfirm,
    feasibilityReasonCode: params.feasibility?.reasonCode ?? null,
  };

  logger.info(
    {
      userId: params.userId,
      ...metadata,
      messageCount: params.messageCount,
    },
    "Diagnostic coach turn completed",
  );

  await safeRecordAnalyticsEvent({
    userId: params.userId,
    eventType: "ai_diagnostic_turn",
    db: params.db,
    metadata,
  });
}

async function recordTurnErrorTelemetry(params: {
  userId: string;
  locale: DiagnosticLocale;
  provider?: AiProvider;
  model?: string;
  durationMs: number;
  error: unknown;
  db?: typeof defaultDb;
}): Promise<void> {
  const errorType =
    params.error instanceof AiConfigurationError
      ? "configuration"
      : "inference";
  const errorName =
    params.error instanceof Error ? params.error.name : "UnknownError";

  const metadata = {
    locale: params.locale,
    provider: params.provider ?? null,
    model: params.model ?? null,
    durationMs: params.durationMs,
    errorType,
    errorName,
  };

  logger.warn(
    {
      userId: params.userId,
      ...metadata,
    },
    "Diagnostic coach turn failed",
  );

  await safeRecordAnalyticsEvent({
    userId: params.userId,
    eventType: "ai_diagnostic_error",
    db: params.db,
    metadata,
  });
}

async function executeDiagnosticTurn(params: {
  request: RunDiagnosticCoachTurnParams;
  resolvedToday: string;
  runInference: DiagnosticInferenceRunner;
  db?: typeof defaultDb;
  startedAt: number;
  setSpanAttribute: (key: string, value: string | number | boolean) => void;
}): Promise<DiagnosticTurnResponse> {
  const { request, resolvedToday, runInference, db, startedAt } = params;
  let provider: AiProvider | undefined;
  let model: string | undefined;

  try {
    const target = resolveAiTarget();
    provider = target.provider;
    model = target.model;
    params.setSpanAttribute("ai.provider", provider);
    params.setSpanAttribute("ai.model", model);

    const instructions = buildDiagnosticCoachInstructions({
      locale: request.locale,
      draft: request.draft,
      today: resolvedToday,
      currentFeasibility: computeDraftFeasibility(
        request.draft.targetDate,
        request.draft.weeklyMinutes,
        resolvedToday,
      ),
    });

    const inferenceResult = await runInference({
      provider,
      model,
      apiKey: target.apiKey,
      instructions,
      messages: request.messages,
    });

    const durationMs = Math.max(0, Date.now() - startedAt);
    const feasibility = computeDraftFeasibility(
      inferenceResult.output.draftUpdates.targetDate?.trim() ||
        request.draft.targetDate,
      request.draft.weeklyMinutes,
      resolvedToday,
    );

    params.setSpanAttribute("goals.diagnostic.duration_ms", durationMs);
    params.setSpanAttribute(
      "goals.diagnostic.ready_to_confirm",
      inferenceResult.output.readyToConfirm,
    );

    await recordTurnSuccessTelemetry({
      userId: request.userId,
      locale: request.locale,
      provider,
      model,
      durationMs,
      messageCount: request.messages.length,
      usage: inferenceResult.usage,
      readyToConfirm: inferenceResult.output.readyToConfirm,
      feasibility,
      db,
    });

    return buildSuccessResult({
      output: inferenceResult.output,
      feasibility,
      provider,
      model,
      durationMs,
    });
  } catch (error) {
    await recordTurnErrorTelemetry({
      userId: request.userId,
      locale: request.locale,
      provider,
      model,
      durationMs: Math.max(0, Date.now() - startedAt),
      error,
      db,
    });
    throw error;
  }
}

/**
 * Executes a single synchronous Diagnostic Coach turn via the Vercel AI SDK,
 * evaluates server-side feasibility, and emits free-text-free telemetry.
 */
export async function runDiagnosticCoachTurn(
  params: RunDiagnosticCoachTurnParams,
  deps: RunDiagnosticCoachTurnDeps = {},
): Promise<DiagnosticTurnResponse> {
  const startedAt = Date.now();
  const resolvedToday =
    deps.today ?? getLocalIsoDate(params.draft.timezone ?? "UTC");
  const runInference = deps.runInference ?? defaultRunDiagnosticInference;

  return withSpan(
    "goals.diagnosticTurn",
    {
      userId: params.userId,
      "goals.diagnostic.locale": params.locale,
      "goals.diagnostic.message_count": params.messages.length,
    },
    (span) =>
      executeDiagnosticTurn({
        request: params,
        resolvedToday,
        runInference,
        db: deps.db,
        startedAt,
        setSpanAttribute: (key, value) => span.setAttribute(key, value),
      }),
  );
}
