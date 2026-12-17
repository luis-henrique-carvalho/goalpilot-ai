import "server-only";

import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db as defaultDb } from "@/db";
import {
  learningGoal,
  learningRoadmapChallenge,
  learningRoadmapMilestone,
  learningRoadmapProposal,
  type LearningGoal,
  type LearningRoadmapChallenge,
  type LearningRoadmapMilestone,
  type LearningRoadmapProposal,
} from "@/db/schema";
import {
  BASELINE_STATUSES,
  parseDiagnosticContextJson,
  type BaselineStatus,
  type DiagnosticBrief,
} from "@/features/goals/goals.schemas";
import { recordLearningAnalyticsEvent } from "@/features/goals/server/goals.server";
import type { RoadmapContent } from "@/features/roadmap/roadmap.schemas";
import {
  challengeDesignOutputSchema,
  type ChallengeDesignOutput,
} from "@/features/roadmap/roadmap-ai.schemas";
import {
  defaultRunStructuredAi,
  defaultRunWebSearch,
  type AiStepUsage,
  type StructuredAiCallParams,
  type StructuredAiCallResult,
  type WebSearchCallParams,
  type WebSearchCallResult,
} from "@/features/roadmap/server/roadmap-job.server";
import {
  hydrateProposalDTO,
  RoadmapError,
  type RoadmapDatabase,
  type RoadmapDbExecutor,
} from "@/features/roadmap/server/roadmap-persistence.server";
import {
  filterAndCheckCuratedSources,
  toPersistedChallengeDeepFields,
  verifyAndNormalizeSingleChallenge,
  type CuratedResource,
} from "@/features/roadmap/server/roadmap-verifier.server";
import {
  resolveStageAiTarget,
  type AiStageRole,
  type ResolvedAiTarget,
} from "@/lib/ai/ai-models.server";
import { logger } from "@/lib/observability/logger.server";

const JIT_DESIGN_TIMEOUT_MS = 35_000;
const JIT_SEARCH_TIMEOUT_MS = 20_000;
const MAX_CONTINUITY_LESSONS = 5;

const uuidSchema = z.string().trim().uuid();

export interface RoadmapJitDeps {
  db?: RoadmapDatabase;
  runStructuredAi?: <TSchema extends z.ZodTypeAny>(
    params: StructuredAiCallParams<TSchema>,
  ) => Promise<StructuredAiCallResult<z.infer<TSchema>>>;
  runWebSearch?: (params: WebSearchCallParams) => Promise<WebSearchCallResult>;
  checkUrlReachable?: (url: string) => Promise<boolean>;
  resolveStageTarget?: (stage: AiStageRole) => ResolvedAiTarget;
}

export interface EnsureChallengeDetailParams {
  userId: string;
  goalId: string;
  challengeId: string;
  db?: RoadmapDatabase;
  deps?: RoadmapJitDeps;
}

interface LoadedJitTarget {
  challenge: LearningRoadmapChallenge;
  milestone: LearningRoadmapMilestone;
  proposal: LearningRoadmapProposal;
  goal: LearningGoal;
}

function normalizeBaselineStatus(value: string): BaselineStatus {
  if ((BASELINE_STATUSES as readonly string[]).includes(value)) {
    return value as BaselineStatus;
  }
  return "pending";
}

function parseJsonStringArray(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

async function loadOwnedJitTarget(
  executor: RoadmapDbExecutor,
  params: { userId: string; goalId: string; challengeId: string },
): Promise<LoadedJitTarget> {
  const [row] = await executor
    .select({
      challenge: learningRoadmapChallenge,
      milestone: learningRoadmapMilestone,
      proposal: learningRoadmapProposal,
      goal: learningGoal,
    })
    .from(learningRoadmapChallenge)
    .innerJoin(
      learningRoadmapMilestone,
      eq(learningRoadmapMilestone.id, learningRoadmapChallenge.milestoneId),
    )
    .innerJoin(
      learningRoadmapProposal,
      eq(learningRoadmapProposal.id, learningRoadmapChallenge.proposalId),
    )
    .innerJoin(
      learningGoal,
      and(
        eq(learningGoal.id, learningRoadmapProposal.goalId),
        eq(learningGoal.userId, params.userId),
      ),
    )
    .where(
      and(
        eq(learningRoadmapChallenge.id, params.challengeId),
        eq(learningGoal.id, params.goalId),
        eq(learningRoadmapProposal.userId, params.userId),
      ),
    )
    .limit(1);

  if (!row) {
    throw new RoadmapError("NOT_FOUND", "Challenge not found");
  }
  if (row.proposal.status !== "active" && row.proposal.status !== "completed") {
    throw new RoadmapError(
      "NOT_READY",
      "Roadmap proposal is not ready for session enrichment",
    );
  }
  return row;
}

async function findChallengeInProposal(
  executor: RoadmapDbExecutor,
  proposal: LearningRoadmapProposal,
  challengeId: string,
): Promise<RoadmapContent["challenges"][number]> {
  const dto = await hydrateProposalDTO(executor, proposal);
  const challenge = dto.challenges.find((item) => item.id === challengeId);
  if (!challenge) {
    throw new RoadmapError("NOT_FOUND", "Challenge not found");
  }
  return challenge;
}

async function loadMilestoneContinuity(
  executor: RoadmapDbExecutor,
  target: LoadedJitTarget,
) {
  const siblings = await executor
    .select({
      id: learningRoadmapChallenge.id,
      orderIndex: learningRoadmapChallenge.orderIndex,
      title: learningRoadmapChallenge.title,
      focusSummary: learningRoadmapChallenge.focusSummary,
      modality: learningRoadmapChallenge.modality,
      completed: learningRoadmapChallenge.completed,
      completedNote: learningRoadmapChallenge.completedNote,
    })
    .from(learningRoadmapChallenge)
    .where(
      and(
        eq(learningRoadmapChallenge.proposalId, target.proposal.id),
        eq(learningRoadmapChallenge.milestoneId, target.milestone.id),
      ),
    )
    .orderBy(
      asc(learningRoadmapChallenge.orderIndex),
      asc(learningRoadmapChallenge.id),
    );

  const completedPreviousLessons = siblings
    .filter((item) => item.id !== target.challenge.id && item.completed)
    .slice(-MAX_CONTINUITY_LESSONS)
    .map((item) => ({
      title: item.title,
      focusSummary: item.focusSummary,
      modality: item.modality,
      completedNote: item.completedNote,
    }));

  const priorPlannedLessons = siblings
    .filter(
      (item) =>
        item.id !== target.challenge.id &&
        !item.completed &&
        item.orderIndex < target.challenge.orderIndex,
    )
    .slice(-MAX_CONTINUITY_LESSONS)
    .map((item) => ({
      title: item.title,
      focusSummary: item.focusSummary,
      modality: item.modality,
    }));

  return { completedPreviousLessons, priorPlannedLessons };
}

async function curateJitResources(params: {
  target: LoadedJitTarget;
  diagnosticContext: DiagnosticBrief | null;
  designerTarget: ResolvedAiTarget;
  runWebSearch: NonNullable<RoadmapJitDeps["runWebSearch"]>;
  checkUrlReachable?: (url: string) => Promise<boolean>;
}): Promise<{
  curatedResources: CuratedResource[];
  verifiedUrls: string[];
  webSearchFallback: boolean;
  usage: AiStepUsage;
}> {
  const locale = params.target.proposal.locale;
  const languageDirective =
    locale === "pt-BR"
      ? "Write search queries aligned to Brazilian Portuguese (pt-BR) or authoritative English documentation."
      : "Use authoritative English documentation or reference articles.";
  try {
    const searchResult = await params.runWebSearch({
      stage: "roadmap_designer",
      provider: params.designerTarget.provider,
      model: params.designerTarget.model,
      apiKey: params.designerTarget.apiKey,
      timeoutMs: JIT_SEARCH_TIMEOUT_MS,
      system: [
        "You are the GoalPilot AI Study Resource Curator (JIT Session Enrichment).",
        languageDirective,
        "Use web search to find 2 to 4 authoritative public HTTPS pages directly supporting this study session.",
      ].join("\n"),
      prompt: JSON.stringify({
        stage: "JIT_CURATE_RESOURCES",
        outcome: params.target.goal.outcome,
        toolsOrStack: params.diagnosticContext?.toolsOrStack ?? [],
        milestoneTitle: params.target.milestone.title,
        sessionTitle: params.target.challenge.title,
        focusSummary: params.target.challenge.focusSummary,
      }),
    });

    const filtered = await filterAndCheckCuratedSources(searchResult.sources, {
      checkUrlReachable: params.checkUrlReachable,
    });
    return {
      curatedResources: filtered.resources,
      verifiedUrls: filtered.verifiedUrls,
      webSearchFallback: filtered.verifiedUrls.length === 0,
      usage: searchResult.usage,
    };
  } catch (error) {
    logger.warn(
      {
        challengeId: params.target.challenge.id,
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "JIT web search unavailable; falling back to searchQuery cues",
    );
    return {
      curatedResources: [],
      verifiedUrls: [],
      webSearchFallback: true,
      usage: {},
    };
  }
}

function buildJitChallengePrompt(params: {
  target: LoadedJitTarget;
  diagnosticContext: DiagnosticBrief | null;
  continuity: Awaited<ReturnType<typeof loadMilestoneContinuity>>;
  curatedCatalog: readonly CuratedResource[];
}): { system: string; prompt: string } {
  const { target, diagnosticContext, continuity, curatedCatalog } = params;
  const languageDirective =
    target.proposal.locale === "pt-BR"
      ? "Write all learner-facing text strictly in Brazilian Portuguese (pt-BR)."
      : "Write all learner-facing text strictly in English (en).";

  return {
    system: [
      "You are the GoalPilot AI Just-in-Time Session Designer.",
      languageDirective,
      "Generate deep, immediately executable study content for the scheduled session, building directly on completedPreviousLessons without repeating concepts or drills already practiced.",
      "Match the exact date, durationMinutes, milestoneTempId, and isReferenceChallenge.",
      "Include: concrete conceptBriefing (title, explanation, mentalModelSummary), commonPitfalls[], timed steps[] whose minutes sum EXACTLY to durationMinutes (with starterPromptOrCode when helpful and clear checkpoint), concrete deliverable (artifact + constraints[]), concise hint, annotated workedExample (title, codeOrSample, walkthrough[]), and Good-vs-Shallow selfCheckRubric[].",
      "For resources[]: you may ONLY cite exact URLs present in curatedCatalog; if none fits, set url to null and always provide a clear searchQuery, focusSection, and whyReadThis.",
    ].join("\n"),
    prompt: JSON.stringify({
      stage: "JIT_DESIGN_CHALLENGE",
      goal: {
        outcome: target.goal.outcome,
        targetDate: target.goal.targetDate,
        currentLevel: target.goal.currentLevel,
        successCriterion: target.goal.successCriterion,
        baselineStatus: normalizeBaselineStatus(target.goal.baselineStatus),
        diagnosticContext,
      },
      milestone: {
        tempId: target.milestone.id,
        title: target.milestone.title,
        description: target.milestone.description,
        competencyGoal: target.milestone.competencyGoal,
        exitProof: target.milestone.exitProof,
        topics: parseJsonStringArray(target.milestone.topicsJson),
      },
      session: {
        title: target.challenge.title,
        date: target.challenge.date,
        durationMinutes: target.challenge.durationMinutes,
        weekNumber: target.challenge.weekNumber,
        dayNumber: target.challenge.dayNumber,
        modality: target.challenge.modality,
        focusSummary: target.challenge.focusSummary,
        isReferenceChallenge: target.challenge.isReferenceChallenge,
      },
      previousLessons: continuity.completedPreviousLessons,
      priorPlannedLessons: continuity.priorPlannedLessons,
      curatedCatalog,
    }),
  };
}

function buildPlaywrightJitStepsAndRubric(target: LoadedJitTarget) {
  const isPt = target.proposal.locale === "pt-BR";
  const total = target.challenge.durationMinutes;
  const part1 = Math.max(1, Math.floor(total / 2));
  const part2 = Math.max(1, total - part1);
  const title = target.challenge.title;

  return {
    steps: [
      {
        title: isPt ? "Preparação inicial" : "Initial setup",
        instruction: isPt ? "Execute a primeira passagem." : "Run first pass.",
        minutes: part1,
        starterPromptOrCode: null,
        checkpoint: isPt ? "Primeira passagem pronta." : "First pass ready.",
      },
      {
        title: isPt ? "Refinamento final" : "Final refinement",
        instruction: isPt ? "Valide a entrega." : "Validate deliverable.",
        minutes: part2,
        starterPromptOrCode: null,
        checkpoint: isPt ? "Critério atendido." : "Criterion satisfied.",
      },
    ],
    selfCheckRubric: [
      {
        criterion: isPt ? "Critério observável" : "Observable criterion",
        goodSignal: isPt ? "Entrega completa." : "Complete artifact.",
        shallowWarning: isPt ? "Resumo sem evidência." : "No evidence.",
      },
    ],
    resources: [
      {
        title: isPt ? "Guia da sessão" : "Session guide",
        url: null,
        sourceType: "search",
        focusSection: isPt ? "Resumo" : "Overview",
        whyReadThis: isPt ? "Revisão rápida." : "Quick review.",
        searchQuery: `${target.goal.outcome} ${title}`,
      },
    ],
  };
}

function buildPlaywrightJitChallengeOutput(
  target: LoadedJitTarget,
): ChallengeDesignOutput {
  const isPt = target.proposal.locale === "pt-BR";
  const title = target.challenge.title;

  return {
    title,
    date: target.challenge.date,
    durationMinutes: target.challenge.durationMinutes,
    milestoneTempId: target.milestone.id,
    isReferenceChallenge: target.challenge.isReferenceChallenge,
    instructions: isPt ? `Prática guiada: ${title}` : `Guided drill: ${title}`,
    completionCriterion: isPt
      ? `Critério de ${title} validado.`
      : `${title} rubric satisfied.`,
    whyItMatters: isPt
      ? `Avança no marco ${target.milestone.title}.`
      : `Builds mastery for ${target.milestone.title}.`,
    conceptBriefing: {
      title,
      explanation: isPt
        ? `Briefing gerado sob demanda (JIT) para "${title}".`
        : `Just-in-Time briefing for "${title}".`,
      mentalModelSummary: isPt
        ? "Restrição -> Execução -> Verificação"
        : "Constraint -> Execution -> Verification",
    },
    commonPitfalls: [
      {
        mistake: isPt ? "Pular a verificação final" : "Skipping final check",
        howToAvoid: isPt
          ? "Confirmar cada checkpoint."
          : "Verify each checkpoint.",
      },
    ],
    deliverable: {
      artifact: isPt ? `Entrega de ${title}` : `Artifact for ${title}`,
      constraints: [
        isPt ? "Respeitar duração prevista" : "Stay within timebox",
      ],
    },
    hint: isPt ? "Comece pelo caso mais simples." : "Start simple.",
    workedExample: {
      title: isPt ? "Exemplo guiado" : "Annotated example",
      codeOrSample: isPt ? `Exemplo para ${title}` : `Sample for ${title}`,
      walkthrough: [isPt ? "Aplicar critério." : "Apply criterion."],
    },
    ...buildPlaywrightJitStepsAndRubric(target),
  };
}

function generatePlaywrightJitChallenge(target: LoadedJitTarget) {
  const verification = verifyAndNormalizeSingleChallenge({
    challenge: buildPlaywrightJitChallengeOutput(target),
    availableDayMinutes: target.challenge.durationMinutes,
    targetDate: target.goal.targetDate,
    requireReferenceChallenge: target.challenge.isReferenceChallenge,
    verifiedUrls: [],
  });
  if (!verification.ok) {
    throw new RoadmapError(
      "INVALID_ROADMAP",
      `JIT challenge verification failed: ${verification.defects.map((d) => d.issue).join("; ")}`,
    );
  }
  return {
    deepFields: toPersistedChallengeDeepFields(verification.normalized),
    designerTarget: {
      provider: "openai" as const,
      model: "playwright-jit-mock",
      apiKey: "",
    },
    curation: {
      curatedResources: [] as CuratedResource[],
      verifiedUrls: [] as string[],
      webSearchFallback: true,
      usage: {},
    },
    aiUsage: {},
  };
}

async function generateAndVerifyJitChallenge(params: {
  target: LoadedJitTarget;
  database: RoadmapDatabase;
  deps: RoadmapJitDeps;
}) {
  const { target, database, deps } = params;
  if (
    process.env.PLAYWRIGHT_TEST === "1" &&
    process.env.E2E_LIVE_AI !== "1" &&
    !deps.runStructuredAi
  ) {
    return generatePlaywrightJitChallenge(target);
  }

  const resolveTarget = deps.resolveStageTarget ?? resolveStageAiTarget;
  const runStructuredAi = deps.runStructuredAi ?? defaultRunStructuredAi;
  const runWebSearch = deps.runWebSearch ?? defaultRunWebSearch;
  const designerTarget = resolveTarget("roadmap_designer");
  const diagnosticContext = parseDiagnosticContextJson(
    target.goal.diagnosticContextJson,
  );

  const [continuity, curation] = await Promise.all([
    loadMilestoneContinuity(database, target),
    curateJitResources({
      target,
      diagnosticContext,
      designerTarget,
      runWebSearch,
      checkUrlReachable: deps.checkUrlReachable,
    }),
  ]);

  const promptData = buildJitChallengePrompt({
    target,
    diagnosticContext,
    continuity,
    curatedCatalog: curation.curatedResources,
  });

  const aiResult = await runStructuredAi({
    stage: "roadmap_designer",
    provider: designerTarget.provider,
    model: designerTarget.model,
    apiKey: designerTarget.apiKey,
    schema: challengeDesignOutputSchema,
    system: promptData.system,
    prompt: promptData.prompt,
    timeoutMs: JIT_DESIGN_TIMEOUT_MS,
  });

  const pinnedOutput = {
    ...aiResult.output,
    date: target.challenge.date,
    durationMinutes: target.challenge.durationMinutes,
    milestoneTempId: target.milestone.id,
    isReferenceChallenge: target.challenge.isReferenceChallenge,
  };

  const verification = verifyAndNormalizeSingleChallenge({
    challenge: pinnedOutput,
    availableDayMinutes: target.challenge.durationMinutes,
    targetDate: target.goal.targetDate,
    requireReferenceChallenge: target.challenge.isReferenceChallenge,
    verifiedUrls: curation.verifiedUrls,
  });

  if (!verification.ok) {
    throw new RoadmapError(
      "INVALID_ROADMAP",
      `JIT challenge verification failed: ${verification.defects.map((d) => d.issue).join("; ")}`,
    );
  }

  return {
    deepFields: toPersistedChallengeDeepFields(verification.normalized),
    designerTarget,
    curation,
    aiUsage: aiResult.usage,
  };
}

async function persistJitChallengeUpdate(params: {
  database: RoadmapDatabase;
  target: LoadedJitTarget;
  deepFields: ReturnType<typeof toPersistedChallengeDeepFields>;
}): Promise<RoadmapContent["challenges"][number]> {
  const { database, target, deepFields } = params;
  return database.transaction(async (tx) => {
    const [lockedProposal] = await tx
      .select()
      .from(learningRoadmapProposal)
      .where(eq(learningRoadmapProposal.id, target.proposal.id))
      .for("update")
      .limit(1);

    if (
      !lockedProposal ||
      (lockedProposal.status !== "active" &&
        lockedProposal.status !== "completed")
    ) {
      throw new RoadmapError(
        "NOT_READY",
        "Roadmap proposal is not ready for session enrichment",
      );
    }

    const [lockedChallenge] = await tx
      .select()
      .from(learningRoadmapChallenge)
      .where(
        and(
          eq(learningRoadmapChallenge.id, target.challenge.id),
          eq(learningRoadmapChallenge.proposalId, lockedProposal.id),
        ),
      )
      .for("update")
      .limit(1);

    if (!lockedChallenge) {
      throw new RoadmapError("NOT_FOUND", "Challenge not found");
    }

    if (lockedChallenge.jitGenerated) {
      return findChallengeInProposal(tx, lockedProposal, lockedChallenge.id);
    }

    await tx
      .update(learningRoadmapChallenge)
      .set({
        jitGenerated: true,
        instructions: deepFields.instructions,
        completionCriterion: deepFields.completionCriterion,
        whyItMatters: deepFields.whyItMatters,
        conceptBriefingJson: JSON.stringify(deepFields.conceptBriefing),
        commonPitfallsJson: JSON.stringify(deepFields.commonPitfalls),
        stepsJson: JSON.stringify(deepFields.steps),
        deliverableJson: JSON.stringify(deepFields.deliverable),
        hint: deepFields.hint,
        workedExampleJson: JSON.stringify(deepFields.workedExample),
        selfCheckRubricJson: JSON.stringify(deepFields.selfCheckRubric),
        resourcesJson: JSON.stringify(deepFields.resources),
      })
      .where(
        and(
          eq(learningRoadmapChallenge.id, lockedChallenge.id),
          eq(learningRoadmapChallenge.proposalId, lockedProposal.id),
        ),
      );

    return findChallengeInProposal(tx, lockedProposal, lockedChallenge.id);
  });
}

async function recordJitAnalytics(params: {
  database: RoadmapDatabase;
  userId: string;
  goalId: string;
  locale: string;
  designerTarget: ResolvedAiTarget;
  startedAt: number;
  curationUsage: AiStepUsage;
  aiUsage: AiStepUsage;
  verifiedResourceCount: number;
  webSearchFallback: boolean;
}): Promise<void> {
  try {
    await recordLearningAnalyticsEvent({
      userId: params.userId,
      goalId: params.goalId,
      eventType: "ai_roadmap_generated",
      metadata: {
        jitSession: true,
        locale: params.locale,
        provider: params.designerTarget.provider,
        model: params.designerTarget.model,
        durationMs: Math.max(0, Date.now() - params.startedAt),
        inputTokens:
          (params.curationUsage.inputTokens ?? 0) +
          (params.aiUsage.inputTokens ?? 0),
        outputTokens:
          (params.curationUsage.outputTokens ?? 0) +
          (params.aiUsage.outputTokens ?? 0),
        totalTokens:
          (params.curationUsage.totalTokens ?? 0) +
          (params.aiUsage.totalTokens ?? 0),
        verifiedResourceCount: params.verifiedResourceCount,
        webSearchFallback: params.webSearchFallback,
      },
      db: params.database,
    });
  } catch {
    logger.warn(
      { userId: params.userId, goalId: params.goalId },
      "JIT analytics unavailable",
    );
  }
}

/**
 * Idempotently enriches a scheduled Challenge with deep pedagogical study
 * content on first open (`jitGenerated === false`), guarding concurrency with
 * a `FOR UPDATE` row lock and keeping schedule metadata immutable.
 */
export async function ensureChallengeDetailForUser(
  params: EnsureChallengeDetailParams,
  depsArg?: RoadmapJitDeps,
): Promise<RoadmapContent["challenges"][number]> {
  const deps = params.deps ?? depsArg ?? {};
  const database = params.db ?? deps.db ?? defaultDb;

  const parsedChallengeId = uuidSchema.safeParse(params.challengeId);
  if (!parsedChallengeId.success) {
    throw new RoadmapError("NOT_FOUND", "Challenge not found");
  }

  const target = await loadOwnedJitTarget(database, {
    userId: params.userId,
    goalId: params.goalId,
    challengeId: parsedChallengeId.data,
  });

  if (target.challenge.jitGenerated) {
    return findChallengeInProposal(
      database,
      target.proposal,
      target.challenge.id,
    );
  }

  const startedAt = Date.now();
  const generated = await generateAndVerifyJitChallenge({
    target,
    database,
    deps,
  });
  const updatedChallenge = await persistJitChallengeUpdate({
    database,
    target,
    deepFields: generated.deepFields,
  });

  await recordJitAnalytics({
    database,
    userId: params.userId,
    goalId: params.goalId,
    locale: target.proposal.locale,
    designerTarget: generated.designerTarget,
    startedAt,
    curationUsage: generated.curation.usage,
    aiUsage: generated.aiUsage,
    verifiedResourceCount: generated.curation.verifiedUrls.length,
    webSearchFallback: generated.curation.webSearchFallback,
  });

  return updatedChallenge;
}
