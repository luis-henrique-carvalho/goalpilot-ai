import "server-only";

import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText, Output, type LanguageModel } from "ai";
import type { db as defaultDb } from "@/db";
import {
  diagnosticCoachRawModelOutputSchema,
  evaluateGoalFeasibility,
  getLocalIsoDate,
  isValidIanaTimeZone,
  isValidIsoCalendarDate,
  normalizeCoachModelOutput,
  resolveEffectiveDiagnosticWeeklyMinutes,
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

export const DIAGNOSTIC_INFERENCE_TIMEOUT_MS = 25_000;

export interface DiagnosticInferenceInput {
  provider: AiProvider;
  model: string;
  apiKey: string;
  instructions: string;
  messages: DiagnosticMessage[];
  timeoutMs?: number;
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

export interface ModelTokenPricing {
  inputPerMillionUsd: number;
  outputPerMillionUsd: number;
}

const MODEL_PRICING_USD_PER_MILLION: Readonly<
  Record<string, ModelTokenPricing>
> = {};

/**
 * Estimates turn cost in USD from token counts when model pricing is mapped;
 * returns `null` when pricing or token counts are unavailable.
 */
export function estimateDiagnosticCostUsd(
  model: string,
  usage?: DiagnosticInferenceUsage,
  pricingTable: Readonly<
    Record<string, ModelTokenPricing>
  > = MODEL_PRICING_USD_PER_MILLION,
): number | null {
  const pricing = pricingTable[model];
  if (
    !pricing ||
    typeof usage?.inputTokens !== "number" ||
    typeof usage?.outputTokens !== "number"
  ) {
    return null;
  }

  const rawCost =
    (usage.inputTokens / 1_000_000) * pricing.inputPerMillionUsd +
    (usage.outputTokens / 1_000_000) * pricing.outputPerMillionUsd;
  return Number(rawCost.toFixed(8));
}

export interface RunDiagnosticCoachTurnDeps {
  db?: typeof defaultDb;
  today?: string;
  runInference?: DiagnosticInferenceRunner;
  timeoutMs?: number;
  modelPricing?: Readonly<Record<string, ModelTokenPricing>>;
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
  timeoutMs = DIAGNOSTIC_INFERENCE_TIMEOUT_MS,
}: DiagnosticInferenceInput): Promise<DiagnosticInferenceOutput> {
  const languageModel = createDiagnosticLanguageModel(provider, model, apiKey);
  const result = await generateText({
    model: languageModel,
    instructions,
    messages,
    abortSignal: AbortSignal.timeout(timeoutMs),
    output: Output.object({ schema: diagnosticCoachRawModelOutputSchema }),
  });

  return {
    output: normalizeCoachModelOutput(result.output),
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
    weeklyMinutes:
      resolveEffectiveDiagnosticWeeklyMinutes(params.draft) ?? null,
    timezone: params.draft.timezone ?? null,
    ...(params.draft.studySchedule
      ? { studySchedule: params.draft.studySchedule }
      : {}),
    ...(params.draft.diagnosticContext
      ? { diagnosticContext: params.draft.diagnosticContext }
      : {}),
  });

  const feasibilityContext = params.currentFeasibility
    ? JSON.stringify(params.currentFeasibility)
    : "not_yet_evaluated";

  return [
    "You are the GoalPilot AI Learning Coach guiding an independent learner through an initial Diagnostic.",
    languageDirective,
    `Current local date: ${params.today}.`,
    "Keep replies concise (2-4 short sentences with one focused next question) to keep latency and output tokens low.",
    "Your responsibilities:",
    "1. Ask focused, encouraging follow-up questions to turn a vague intention into a concrete Learning Goal.",
    "2. Clearly distinguish the long-term outcome (e.g., a 10-portrait portfolio) from the concrete first Challenge (e.g., taking 1 natural-light portrait near a window).",
    "3. When numeric metrics are missing or unnatural, suggest an observable success criterion (rubric or pass/fail check).",
    '4. Allow the Baseline to remain "pending" when the learner has no starting measurement yet.',
    "5. When weeklyMinutes is 0 or missing, ask for the learner's weekly availability (which days and how many minutes per day) and populate draftUpdates.studySchedule (mondayMinutes..sundayMinutes in integer minutes) as soon as they state their routine. When targetDate and weeklyMinutes indicate an infeasible deadline (reasonCode DEADLINE_TOO_SHORT or ZERO_WEEKLY_MINUTES), set feasibilityNote with a clear warning and concrete options to extend targetDate or narrow scope.",
    "6. Only return draftUpdates fields you can infer or refine from the conversation; set readyToConfirm: true ONLY once outcome, future targetDate (YYYY-MM-DD), successCriterion, firstChallenge, AND positive weekly availability (weeklyMinutes > 0 or draftUpdates.studySchedule summing > 0) are all defined.",
    "7. Whenever the learner naturally mentions tools/stack (toolsOrStack), specific blockers or struggles (blockers), study format preferences (studyPreferences), practical routine constraints (constraints), or brief helpful context (notes), capture them in draftUpdates.diagnosticContext (preserving or refining any items already in Current summary card state). Never interrogate like a rigid questionnaire—leave diagnosticContext null when no relevant signal appears.",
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

function recordSpanUsageAttributes(
  setSpanAttribute: (key: string, value: string | number | boolean) => void,
  usage: DiagnosticInferenceUsage | undefined,
  estimatedCostUsd: number | null,
): void {
  if (typeof usage?.inputTokens === "number") {
    setSpanAttribute("ai.usage.input_tokens", usage.inputTokens);
  }
  if (typeof usage?.outputTokens === "number") {
    setSpanAttribute("ai.usage.output_tokens", usage.outputTokens);
  }
  if (typeof usage?.totalTokens === "number") {
    setSpanAttribute("ai.usage.total_tokens", usage.totalTokens);
  }
  if (estimatedCostUsd !== null) {
    setSpanAttribute("ai.usage.estimated_cost_usd", estimatedCostUsd);
  }
}

async function recordTurnSuccessTelemetry(params: {
  userId: string;
  locale: DiagnosticLocale;
  provider: AiProvider;
  model: string;
  durationMs: number;
  messageCount: number;
  usage?: DiagnosticInferenceUsage;
  estimatedCostUsd: number | null;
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
    estimatedCostUsd: params.estimatedCostUsd,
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

function hasMergedText(
  draftValue: string | null | undefined,
  updateValue: string | undefined,
): boolean {
  const merged = updateValue?.trim() || draftValue?.trim();
  return Boolean(merged && merged.length > 0);
}

function resolveExplicitDiagnosticTimezone(
  draft: DiagnosticDraft,
  draftUpdates?: DiagnosticCoachModelOutput["draftUpdates"],
): string | null {
  const candidates = [
    draftUpdates?.studySchedule?.timezone,
    draft.studySchedule?.timezone,
    draft.timezone,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string" && isValidIanaTimeZone(candidate)) {
      return candidate.trim();
    }
  }

  return null;
}

function isDiagnosticReadyToConfirm(params: {
  modelReadyToConfirm: boolean;
  draft: DiagnosticDraft;
  draftUpdates: DiagnosticCoachModelOutput["draftUpdates"];
  effectiveWeeklyMinutes: number | undefined;
  effectiveTimezone: string | null;
  effectiveToday: string;
}): boolean {
  if (
    !params.modelReadyToConfirm ||
    (params.effectiveWeeklyMinutes ?? 0) <= 0 ||
    !params.effectiveTimezone ||
    !isValidIanaTimeZone(params.effectiveTimezone)
  ) {
    return false;
  }

  const mergedTargetDate =
    params.draftUpdates.targetDate?.trim() ||
    params.draft.targetDate?.trim() ||
    "";

  return (
    hasMergedText(params.draft.outcome, params.draftUpdates.outcome) &&
    isValidIsoCalendarDate(mergedTargetDate) &&
    mergedTargetDate > params.effectiveToday &&
    hasMergedText(
      params.draft.successCriterion,
      params.draftUpdates.successCriterion,
    ) &&
    hasMergedText(
      params.draft.firstChallenge,
      params.draftUpdates.firstChallenge,
    )
  );
}

async function finalizeDiagnosticTurn(params: {
  request: RunDiagnosticCoachTurnParams;
  todayOverride?: string;
  provider: AiProvider;
  model: string;
  inferenceResult: DiagnosticInferenceOutput;
  durationMs: number;
  modelPricing?: Readonly<Record<string, ModelTokenPricing>>;
  db?: typeof defaultDb;
  setSpanAttribute: (key: string, value: string | number | boolean) => void;
}): Promise<DiagnosticTurnResponse> {
  const { request, inferenceResult, provider, model, durationMs } = params;
  const explicitTimezone = resolveExplicitDiagnosticTimezone(
    request.draft,
    inferenceResult.output.draftUpdates,
  );
  const effectiveTimezone = explicitTimezone ?? "UTC";
  const effectiveToday =
    params.todayOverride ?? getLocalIsoDate(effectiveTimezone);
  const effectiveWeeklyMinutes = resolveEffectiveDiagnosticWeeklyMinutes(
    request.draft,
    inferenceResult.output.draftUpdates,
  );
  const feasibility = computeDraftFeasibility(
    inferenceResult.output.draftUpdates.targetDate?.trim() ||
      request.draft.targetDate,
    effectiveWeeklyMinutes,
    effectiveToday,
  );
  const readyToConfirm = isDiagnosticReadyToConfirm({
    modelReadyToConfirm: inferenceResult.output.readyToConfirm,
    draft: request.draft,
    draftUpdates: inferenceResult.output.draftUpdates,
    effectiveWeeklyMinutes,
    effectiveTimezone: explicitTimezone,
    effectiveToday,
  });
  const estimatedCostUsd = estimateDiagnosticCostUsd(
    model,
    inferenceResult.usage,
    params.modelPricing,
  );

  params.setSpanAttribute("goals.diagnostic.duration_ms", durationMs);
  params.setSpanAttribute("goals.diagnostic.ready_to_confirm", readyToConfirm);
  recordSpanUsageAttributes(
    params.setSpanAttribute,
    inferenceResult.usage,
    estimatedCostUsd,
  );

  await recordTurnSuccessTelemetry({
    userId: request.userId,
    locale: request.locale,
    provider,
    model,
    durationMs,
    messageCount: request.messages.length,
    usage: inferenceResult.usage,
    estimatedCostUsd,
    readyToConfirm,
    feasibility,
    db: params.db,
  });

  return buildSuccessResult({
    output: {
      ...inferenceResult.output,
      readyToConfirm,
    },
    feasibility,
    provider,
    model,
    durationMs,
  });
}

async function executeDiagnosticTurn(params: {
  request: RunDiagnosticCoachTurnParams;
  todayOverride?: string;
  runInference: DiagnosticInferenceRunner;
  timeoutMs?: number;
  modelPricing?: Readonly<Record<string, ModelTokenPricing>>;
  db?: typeof defaultDb;
  startedAt: number;
  setSpanAttribute: (key: string, value: string | number | boolean) => void;
}): Promise<DiagnosticTurnResponse> {
  const { request, todayOverride, runInference, db, startedAt } = params;
  let provider: AiProvider | undefined;
  let model: string | undefined;

  try {
    const target = resolveAiTarget();
    provider = target.provider;
    model = target.model;
    params.setSpanAttribute("ai.provider", provider);
    params.setSpanAttribute("ai.model", model);

    const initialTimezone =
      resolveExplicitDiagnosticTimezone(request.draft) ?? "UTC";
    const initialToday = todayOverride ?? getLocalIsoDate(initialTimezone);

    const instructions = buildDiagnosticCoachInstructions({
      locale: request.locale,
      draft: request.draft,
      today: initialToday,
      currentFeasibility: computeDraftFeasibility(
        request.draft.targetDate,
        resolveEffectiveDiagnosticWeeklyMinutes(request.draft),
        initialToday,
      ),
    });

    const inferenceResult = await runInference({
      provider,
      model,
      apiKey: target.apiKey,
      instructions,
      messages: request.messages,
      ...(params.timeoutMs !== undefined
        ? { timeoutMs: params.timeoutMs }
        : {}),
    });

    return await finalizeDiagnosticTurn({
      request,
      todayOverride,
      provider,
      model,
      inferenceResult,
      durationMs: Math.max(0, Date.now() - startedAt),
      modelPricing: params.modelPricing,
      db,
      setSpanAttribute: params.setSpanAttribute,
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
        todayOverride: deps.today,
        runInference,
        timeoutMs: deps.timeoutMs,
        modelPricing: deps.modelPricing,
        db: deps.db,
        startedAt,
        setSpanAttribute: (key, value) => span.setAttribute(key, value),
      }),
  );
}
