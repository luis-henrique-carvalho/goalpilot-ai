import "server-only";

import { randomUUID } from "node:crypto";
import { generateText, Output } from "ai";
import { and, desc, eq } from "drizzle-orm";
import { db as defaultDb } from "@/db";
import {
  learningGoal,
  learningRoadmapProposal,
  studySchedule,
  type LearningGoal,
  type LearningRoadmapProposal,
  type StudySchedule,
} from "@/db/schema";
import {
  getLocalIsoDate,
  parseDiagnosticContextJson,
  type DiagnosticBrief,
} from "@/features/goals/goals.schemas";
import {
  recordLearningAnalyticsEvent,
  type AnalyticsMetadataValue,
} from "@/features/goals/server/goals.server";
import {
  getRemainingAvailability,
  validateRoadmapContent,
  type RoadmapContent,
  type RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import {
  roadmapCoachOutputSchema,
  type RoadmapCoachChallengePatch,
  type RoadmapCoachHistoryItem,
  type RoadmapCoachMilestonePatch,
  type RoadmapCoachOutput,
  type RoadmapCoachScope,
  type RoadmapCoachSuccessResponse,
} from "@/features/roadmap/roadmap-coach.schemas";
import {
  resolveStageAiTarget,
  type AiStageRole,
  type ResolvedAiTarget,
} from "@/lib/ai/ai-models.server";
import { createLanguageModel } from "@/lib/ai/ai-sdk.server";
import type { AiProvider } from "@/lib/ai/ai.schemas";
import { logger } from "@/lib/observability/logger.server";
import { withSpan } from "@/lib/observability/tracer.server";
import { getOtherGoalChallengesForUser } from "./roadmap-approval.server";
import { copyActiveRoadmapForUser } from "./roadmap-copy.server";
import { getMasteredTopicsForUser } from "./roadmap-editing.server";
import { hydrateProposalDTO } from "./roadmap-persistence.server";
import {
  isSafePublicHttpsUrl,
  normalizeStepMinutes,
} from "./roadmap-verifier.server";

export const ROADMAP_COACH_TIMEOUT_MS = 30_000;

export type RoadmapCoachErrorCode =
  | "NOT_FOUND"
  | "NOT_READY"
  | "INVALID_SCOPE"
  | "CAPACITY_EXCEEDED"
  | "INVALID_ROADMAP";

export class RoadmapCoachError extends Error {
  constructor(
    public readonly code: RoadmapCoachErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "RoadmapCoachError";
  }
}

export interface RoadmapCoachInferenceInput {
  provider: AiProvider;
  model: string;
  apiKey: string;
  system: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  timeoutMs?: number;
}

export interface RoadmapCoachInferenceUsage {
  inputTokens?: number | null;
  outputTokens?: number | null;
  totalTokens?: number | null;
}

export interface RoadmapCoachInferenceResult {
  output: RoadmapCoachOutput;
  usage?: RoadmapCoachInferenceUsage;
}

export type RoadmapCoachInferenceRunner = (
  input: RoadmapCoachInferenceInput,
) => Promise<RoadmapCoachInferenceResult>;

export interface AdjustRoadmapWithCoachParams {
  userId: string;
  goalId: string;
  proposalId?: string;
  prompt: string;
  scope: RoadmapCoachScope;
  currentContent: RoadmapContent;
  history: RoadmapCoachHistoryItem[];
  locale?: "en" | "pt-BR";
}

export interface AdjustRoadmapWithCoachDeps {
  db?: typeof defaultDb;
  now?: Date;
  timeoutMs?: number;
  runInference?: RoadmapCoachInferenceRunner;
  resolveStageTarget?: (stage: AiStageRole) => ResolvedAiTarget;
}

async function defaultRunCoachInference({
  provider,
  model,
  apiKey,
  system,
  messages,
  timeoutMs = ROADMAP_COACH_TIMEOUT_MS,
}: RoadmapCoachInferenceInput): Promise<RoadmapCoachInferenceResult> {
  const languageModel = createLanguageModel(provider, model, apiKey);
  const result = await generateText({
    model: languageModel,
    system,
    messages,
    abortSignal: AbortSignal.timeout(timeoutMs),
    output: Output.object({ schema: roadmapCoachOutputSchema }),
  });

  return {
    output: roadmapCoachOutputSchema.parse(result.output),
    usage: {
      inputTokens: result.usage.inputTokens ?? null,
      outputTokens: result.usage.outputTokens ?? null,
      totalTokens: result.usage.totalTokens ?? null,
    },
  };
}

type Database = typeof defaultDb;

interface ResolvedCoachTargetProposal {
  locale: "en" | "pt-BR";
  draftProposal: RoadmapProposalDTO | null;
  baseContent: RoadmapContent;
  effectiveScope: RoadmapCoachScope;
  persistedUrls: string[];
}

function extractUrlsFromContent(content: RoadmapContent): string[] {
  const urls: string[] = [];
  for (const challenge of content.challenges) {
    for (const resource of challenge.resources ?? []) {
      const trimmed = resource.url?.trim();
      if (trimmed && isSafePublicHttpsUrl(trimmed)) {
        urls.push(trimmed);
      }
    }
  }
  return urls;
}

function buildActiveToDraftIdMap(
  activeDto: RoadmapProposalDTO,
  draftDto: RoadmapProposalDTO,
  removedPastChallenges: boolean,
): Map<string, string> {
  const idMap = new Map<string, string>();
  const milestoneCount = Math.min(
    activeDto.milestones.length,
    draftDto.milestones.length,
  );
  for (let i = 0; i < milestoneCount; i += 1) {
    idMap.set(activeDto.milestones[i]!.id, draftDto.milestones[i]!.id);
  }
  if (!removedPastChallenges) {
    const challengeCount = Math.min(
      activeDto.challenges.length,
      draftDto.challenges.length,
    );
    for (let i = 0; i < challengeCount; i += 1) {
      idMap.set(activeDto.challenges[i]!.id, draftDto.challenges[i]!.id);
    }
  }
  return idMap;
}

function remapContentIds(
  content: RoadmapContent,
  idMap: ReadonlyMap<string, string>,
  dropChallenges: boolean,
): RoadmapContent {
  return {
    ...(content.pedagogicalSummary !== undefined
      ? { pedagogicalSummary: content.pedagogicalSummary }
      : {}),
    milestones: content.milestones.map((milestone) => ({
      ...milestone,
      id: idMap.get(milestone.id) ?? milestone.id,
      ...(milestone.prerequisiteMilestoneIds
        ? {
            prerequisiteMilestoneIds: milestone.prerequisiteMilestoneIds.map(
              (prereqId) => idMap.get(prereqId) ?? prereqId,
            ),
          }
        : {}),
    })),
    challenges: dropChallenges
      ? []
      : content.challenges.map((challenge) => ({
          ...challenge,
          id: idMap.get(challenge.id) ?? challenge.id,
          milestoneId:
            idMap.get(challenge.milestoneId) ?? challenge.milestoneId,
        })),
  };
}

function remapScopeIds(
  scope: RoadmapCoachScope,
  idMap: ReadonlyMap<string, string>,
): RoadmapCoachScope {
  if (scope.kind === "week") return scope;
  return {
    ...scope,
    id: idMap.get(scope.id) ?? scope.id,
  };
}

function normalizeProposalLocale(locale: string): "en" | "pt-BR" {
  return locale === "pt-BR" ? "pt-BR" : "en";
}

async function autoCloneActiveProposal(params: {
  database: Database;
  userId: string;
  goalId: string;
  activeRow: LearningRoadmapProposal;
  currentContent: RoadmapContent;
  scope: RoadmapCoachScope;
  now?: Date;
}): Promise<ResolvedCoachTargetProposal> {
  const activeDto = await hydrateProposalDTO(params.database, params.activeRow);
  const { proposalId: clonedId, removedPastChallenges } =
    await copyActiveRoadmapForUser({
      userId: params.userId,
      goalId: params.goalId,
      now: params.now,
      db: params.database,
    });

  const [clonedRow] = await params.database
    .select()
    .from(learningRoadmapProposal)
    .where(
      and(
        eq(learningRoadmapProposal.id, clonedId),
        eq(learningRoadmapProposal.userId, params.userId),
      ),
    )
    .limit(1);

  if (!clonedRow) {
    throw new RoadmapCoachError("NOT_FOUND", "Cloned draft proposal not found");
  }

  const draftDto = await hydrateProposalDTO(params.database, clonedRow);
  const idMap = buildActiveToDraftIdMap(
    activeDto,
    draftDto,
    removedPastChallenges,
  );
  const baseContent = remapContentIds(
    params.currentContent,
    idMap,
    removedPastChallenges,
  );

  return {
    locale: normalizeProposalLocale(clonedRow.locale),
    draftProposal: draftDto,
    baseContent,
    effectiveScope: remapScopeIds(params.scope, idMap),
    persistedUrls: extractUrlsFromContent(draftDto),
  };
}

async function resolveExplicitProposal(params: {
  database: Database;
  userId: string;
  goalId: string;
  proposalId: string;
  currentContent: RoadmapContent;
  scope: RoadmapCoachScope;
  now?: Date;
}): Promise<ResolvedCoachTargetProposal> {
  const [row] = await params.database
    .select()
    .from(learningRoadmapProposal)
    .where(
      and(
        eq(learningRoadmapProposal.id, params.proposalId),
        eq(learningRoadmapProposal.goalId, params.goalId),
        eq(learningRoadmapProposal.userId, params.userId),
      ),
    )
    .limit(1);

  if (!row) {
    throw new RoadmapCoachError("NOT_FOUND", "Proposal not found");
  }
  if (row.status === "completed") {
    const hydrated = await hydrateProposalDTO(params.database, row);
    return {
      locale: normalizeProposalLocale(row.locale),
      draftProposal: null,
      baseContent: params.currentContent,
      effectiveScope: params.scope,
      persistedUrls: extractUrlsFromContent(hydrated),
    };
  }
  if (row.status === "active") {
    return autoCloneActiveProposal({
      database: params.database,
      userId: params.userId,
      goalId: params.goalId,
      activeRow: row,
      currentContent: params.currentContent,
      scope: params.scope,
      now: params.now,
    });
  }
  throw new RoadmapCoachError("NOT_READY", "Proposal is not ready to edit");
}

async function resolveTargetProposal(params: {
  database: Database;
  userId: string;
  goalId: string;
  proposalId?: string;
  currentContent: RoadmapContent;
  scope: RoadmapCoachScope;
  now?: Date;
}): Promise<ResolvedCoachTargetProposal> {
  if (params.proposalId) {
    return resolveExplicitProposal({
      ...params,
      proposalId: params.proposalId,
    });
  }

  const rows = await params.database
    .select()
    .from(learningRoadmapProposal)
    .where(
      and(
        eq(learningRoadmapProposal.goalId, params.goalId),
        eq(learningRoadmapProposal.userId, params.userId),
      ),
    )
    .orderBy(
      desc(learningRoadmapProposal.createdAt),
      desc(learningRoadmapProposal.id),
    );

  const existingDraft = rows.find((row) => row.status === "completed");
  if (existingDraft) {
    const hydrated = await hydrateProposalDTO(params.database, existingDraft);
    return {
      locale: normalizeProposalLocale(existingDraft.locale),
      draftProposal: null,
      baseContent: params.currentContent,
      effectiveScope: params.scope,
      persistedUrls: extractUrlsFromContent(hydrated),
    };
  }

  const activeRow = rows.find((row) => row.status === "active");
  if (activeRow) {
    return autoCloneActiveProposal({
      database: params.database,
      userId: params.userId,
      goalId: params.goalId,
      activeRow,
      currentContent: params.currentContent,
      scope: params.scope,
      now: params.now,
    });
  }

  if (rows.some((row) => row.status === "pending" || row.status === "failed")) {
    throw new RoadmapCoachError("NOT_READY", "Roadmap is not ready to edit");
  }

  throw new RoadmapCoachError("NOT_FOUND", "Roadmap proposal not found");
}

function assertScopeExists(
  scope: RoadmapCoachScope,
  content: RoadmapContent,
): void {
  if (scope.kind === "milestone") {
    const exists = content.milestones.some((item) => item.id === scope.id);
    if (!exists) {
      throw new RoadmapCoachError(
        "INVALID_SCOPE",
        "Target milestone not found",
      );
    }
  } else if (scope.kind === "challenge") {
    const exists = content.challenges.some((item) => item.id === scope.id);
    if (!exists) {
      throw new RoadmapCoachError(
        "INVALID_SCOPE",
        "Target challenge not found",
      );
    }
  }
}

interface CoachPlanningContext {
  goal: LearningGoal;
  schedule: StudySchedule;
  diagnosticContext: DiagnosticBrief | null;
  masteredTopics: string[];
  netAvailability: { date: string; minutes: number }[];
  overbookedDates: Set<string>;
}

async function loadCoachPlanningContext(params: {
  database: Database;
  userId: string;
  goalId: string;
  now?: Date;
}): Promise<CoachPlanningContext> {
  const [goal] = await params.database
    .select()
    .from(learningGoal)
    .where(
      and(
        eq(learningGoal.id, params.goalId),
        eq(learningGoal.userId, params.userId),
      ),
    )
    .limit(1);
  if (!goal) {
    throw new RoadmapCoachError("NOT_FOUND", "Goal not found");
  }

  const [schedule] = await params.database
    .select()
    .from(studySchedule)
    .where(eq(studySchedule.userId, params.userId))
    .limit(1);
  if (!schedule) {
    throw new RoadmapCoachError("NOT_FOUND", "Study schedule not found");
  }

  const [masteredTopics, otherChallenges] = await Promise.all([
    getMasteredTopicsForUser({
      userId: params.userId,
      goalId: params.goalId,
      db: params.database,
    }),
    getOtherGoalChallengesForUser({
      userId: params.userId,
      goalId: params.goalId,
      now: params.now,
      db: params.database,
    }),
  ]);

  const today = getLocalIsoDate(schedule.timezone, params.now);
  const overbookedDates = new Set<string>();
  const netAvailability = getRemainingAvailability(today, schedule)
    .filter((day) => day.date <= goal.targetDate)
    .map((day) => {
      const otherMinutes = otherChallenges
        .filter((item) => item.date === day.date)
        .reduce((sum, item) => sum + item.durationMinutes, 0);
      const net = day.minutes - otherMinutes;
      if (net < 0) overbookedDates.add(day.date);
      return {
        date: day.date,
        minutes: Math.max(0, net),
      };
    });

  return {
    goal,
    schedule,
    diagnosticContext: parseDiagnosticContextJson(goal.diagnosticContextJson),
    masteredTopics,
    netAvailability,
    overbookedDates,
  };
}

function buildCoachSystemPrompt(params: {
  locale: "en" | "pt-BR";
  goal: LearningGoal;
  diagnosticContext: DiagnosticBrief | null;
  masteredTopics: string[];
  netAvailability: { date: string; minutes: number }[];
  scope: RoadmapCoachScope;
  currentContent: RoadmapContent;
  allowedUrls: readonly string[];
}): string {
  const languageDirective =
    params.locale === "pt-BR"
      ? "Write reply, changeSummary, and any modified roadmap copy strictly in Brazilian Portuguese (pt-BR)."
      : "Write reply, changeSummary, and any modified roadmap copy strictly in English (en).";

  const scopeDirective =
    params.scope.kind === "challenge"
      ? `Focus your changes strictly on challenge id "${params.scope.id}". Do not modify other challenges or milestones unless strictly required.`
      : params.scope.kind === "milestone"
        ? `Focus your changes on milestone id "${params.scope.id}" (and its challenges in the current week if requested).`
        : "Focus your changes on the current week's challenges (and milestones only if requested).";

  const contextPayload = JSON.stringify({
    goal: {
      outcome: params.goal.outcome,
      targetDate: params.goal.targetDate,
      currentLevel: params.goal.currentLevel,
      successCriterion: params.goal.successCriterion,
      baselineStatus: params.goal.baselineStatus,
      firstChallenge: params.goal.firstChallenge,
      diagnosticContext: params.diagnosticContext,
    },
    masteredTopics: params.masteredTopics,
    netWeekAvailability: params.netAvailability,
    scope: params.scope,
    allowedResourceUrls: params.allowedUrls,
    currentContent: params.currentContent,
  });

  return [
    "You are the GoalPilot AI Learning Coach helping an independent learner refine their Learning Roadmap draft.",
    languageDirective,
    scopeDirective,
    "Rules:",
    "1. Return ONLY modified or newly added milestones in `milestones` and ONLY modified or newly added challenges in `challenges` (matching exact existing `id` values for updates). Omit unchanged nodes.",
    "2. Never exceed `netWeekAvailability` daily minutes (other active goals already subtract their minutes there), and keep all challenge dates inside `netWeekAvailability` and <= `goal.targetDate`.",
    "3. Whenever a challenge has `steps`, ensure `steps` is non-empty and the sum of `steps[].minutes` equals `durationMinutes`.",
    "4. Never invent external URLs. Only reuse URLs present in `allowedResourceUrls`; for any new study resource, set `url: null` and provide a helpful `searchQuery`.",
    "5. Do not repeat topics listed in `masteredTopics` as introductory material.",
    "6. Keep `reply` concise (1-3 sentences) and `changeSummary` short and concrete.",
    `COACH_CONTEXT_JSON: ${contextPayload}`,
  ].join("\n");
}

function normalizePositiveInt(value: number | null): number | undefined {
  if (value === null || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value);
  return rounded >= 1 ? rounded : undefined;
}

function mergeMilestonePatch(
  patch: RoadmapCoachMilestonePatch,
  existing?: RoadmapContent["milestones"][number],
): RoadmapContent["milestones"][number] {
  const id = patch.id.trim() || existing?.id || randomUUID();
  const durationWeeks =
    normalizePositiveInt(patch.durationWeeks) ?? existing?.durationWeeks;
  const estimatedHours =
    normalizePositiveInt(patch.estimatedHours) ?? existing?.estimatedHours;
  const whyThisPhaseNow =
    patch.whyThisPhaseNow?.trim() || existing?.whyThisPhaseNow;
  const competencyGoal =
    patch.competencyGoal?.trim() || existing?.competencyGoal;
  const exitProof = patch.exitProof?.trim() || existing?.exitProof;
  const exitCriteria =
    patch.exitCriteria !== null
      ? patch.exitCriteria.map((item) => item.trim()).filter(Boolean)
      : existing?.exitCriteria;
  const subSkills =
    patch.subSkills !== null
      ? patch.subSkills.map((item) => ({
          topic: item.topic.trim(),
          whatYouWillMaster: item.whatYouWillMaster.trim(),
          commonMistake: item.commonMistake.trim(),
        }))
      : existing?.subSkills;
  const prerequisiteMilestoneIds =
    patch.prerequisiteMilestoneIds !== null
      ? patch.prerequisiteMilestoneIds
          .map((item) => item.trim())
          .filter(Boolean)
      : existing?.prerequisiteMilestoneIds;

  return {
    id,
    title: patch.title.trim(),
    description: patch.description.trim(),
    ...(whyThisPhaseNow ? { whyThisPhaseNow } : {}),
    targetDate: patch.targetDate.trim(),
    ...(durationWeeks !== undefined ? { durationWeeks } : {}),
    ...(estimatedHours !== undefined ? { estimatedHours } : {}),
    ...(competencyGoal ? { competencyGoal } : {}),
    ...(exitProof ? { exitProof } : {}),
    ...(exitCriteria !== undefined ? { exitCriteria } : {}),
    ...(subSkills !== undefined ? { subSkills } : {}),
    topics: patch.topics.map((topic) => topic.trim()).filter(Boolean),
    ...(prerequisiteMilestoneIds !== undefined
      ? { prerequisiteMilestoneIds }
      : {}),
  };
}

function normalizeChallengeResources(
  patchResources: RoadmapCoachChallengePatch["resources"],
  existingResources: RoadmapContent["challenges"][number]["resources"],
  allowedUrls: ReadonlySet<string>,
): RoadmapContent["challenges"][number]["resources"] {
  if (patchResources === null) return existingResources;
  return patchResources.map((resource) => {
    const rawUrl = resource.url?.trim() ?? null;
    const isAllowed =
      rawUrl !== null &&
      rawUrl.length > 0 &&
      allowedUrls.has(rawUrl) &&
      isSafePublicHttpsUrl(rawUrl);

    return {
      title: resource.title.trim(),
      url: isAllowed ? rawUrl : null,
      ...(resource.sourceType?.trim()
        ? { sourceType: resource.sourceType.trim() }
        : {}),
      verifiedByWebSearch: isAllowed
        ? (resource.verifiedByWebSearch ?? true)
        : false,
      searchQuery: resource.searchQuery.trim() || resource.title.trim(),
      focusSection: resource.focusSection.trim() || resource.title.trim(),
      whyReadThis: resource.whyReadThis.trim() || resource.title.trim(),
    };
  });
}

function mergeChallengeSteps(
  patchSteps: RoadmapCoachChallengePatch["steps"],
  existingSteps: RoadmapContent["challenges"][number]["steps"],
  durationMinutes: number,
): RoadmapContent["challenges"][number]["steps"] {
  const rawSteps =
    patchSteps !== null
      ? patchSteps.map((step) => ({
          title: step.title.trim(),
          minutes: step.minutes,
          instructions: step.instructions.trim(),
          ...(step.starterPromptOrCode?.trim()
            ? { starterPromptOrCode: step.starterPromptOrCode.trim() }
            : {}),
          checkpoint: step.checkpoint.trim(),
        }))
      : existingSteps;

  if (!rawSteps || rawSteps.length === 0) {
    return undefined;
  }

  if (durationMinutes < rawSteps.length) {
    throw new RoadmapCoachError(
      "INVALID_ROADMAP",
      "Challenge durationMinutes cannot be less than the number of steps",
    );
  }

  return normalizeStepMinutes(rawSteps, durationMinutes);
}

function mergeChallengeBriefingAndExample(
  patch: RoadmapCoachChallengePatch,
  existing: RoadmapContent["challenges"][number] | undefined,
): Pick<
  RoadmapContent["challenges"][number],
  "conceptBriefing" | "workedExample"
> {
  const conceptBriefing =
    patch.conceptBriefing !== null
      ? {
          summary: patch.conceptBriefing.summary.trim(),
          mentalModel: patch.conceptBriefing.mentalModel.trim(),
          ...(patch.conceptBriefing.keyTakeaways &&
          patch.conceptBriefing.keyTakeaways.length > 0
            ? {
                keyTakeaways: patch.conceptBriefing.keyTakeaways
                  .map((item) => item.trim())
                  .filter(Boolean),
              }
            : {}),
        }
      : existing?.conceptBriefing;

  const workedExample =
    patch.workedExample !== null
      ? {
          title: patch.workedExample.title.trim(),
          scenario: patch.workedExample.scenario.trim(),
          annotatedExample: patch.workedExample.annotatedExample.trim(),
          ...(patch.workedExample.explanation?.trim()
            ? { explanation: patch.workedExample.explanation.trim() }
            : {}),
        }
      : existing?.workedExample;

  return {
    ...(conceptBriefing ? { conceptBriefing } : {}),
    ...(workedExample ? { workedExample } : {}),
  };
}

function mergeChallengePatch(
  patch: RoadmapCoachChallengePatch,
  existing: RoadmapContent["challenges"][number] | undefined,
  allowedUrls: ReadonlySet<string>,
): RoadmapContent["challenges"][number] {
  const id = patch.id.trim() || existing?.id || randomUUID();
  const durationMinutes = Number.isFinite(patch.durationMinutes)
    ? Math.max(1, Math.round(patch.durationMinutes))
    : (existing?.durationMinutes ?? 1);

  const whyItMatters = patch.whyItMatters?.trim() || existing?.whyItMatters;
  const commonPitfalls =
    patch.commonPitfalls !== null
      ? patch.commonPitfalls.map((item) => ({
          pitfall: item.pitfall.trim(),
          howToAvoid: item.howToAvoid.trim(),
        }))
      : existing?.commonPitfalls;
  const steps = mergeChallengeSteps(
    patch.steps,
    existing?.steps,
    durationMinutes,
  );
  const deliverable =
    patch.deliverable !== null
      ? {
          artifact: patch.deliverable.artifact.trim(),
          constraints: patch.deliverable.constraints
            .map((item) => item.trim())
            .filter(Boolean),
        }
      : existing?.deliverable;
  const hint = patch.hint?.trim() || existing?.hint;
  const selfCheckRubric =
    patch.selfCheckRubric !== null
      ? patch.selfCheckRubric.map((item) => ({
          criterion: item.criterion.trim(),
          doneWell: item.doneWell.trim(),
          doneShallow: item.doneShallow.trim(),
        }))
      : existing?.selfCheckRubric;
  const resources = normalizeChallengeResources(
    patch.resources,
    existing?.resources,
    allowedUrls,
  );
  const isReferenceChallenge =
    patch.isReferenceChallenge !== null
      ? patch.isReferenceChallenge
      : existing?.isReferenceChallenge;

  return {
    id,
    milestoneId: patch.milestoneId.trim(),
    title: patch.title.trim(),
    date: patch.date.trim(),
    durationMinutes,
    instructions: patch.instructions.trim(),
    completionCriterion: patch.completionCriterion.trim(),
    ...(whyItMatters ? { whyItMatters } : {}),
    ...mergeChallengeBriefingAndExample(patch, existing),
    ...(commonPitfalls ? { commonPitfalls } : {}),
    ...(steps ? { steps } : {}),
    ...(deliverable ? { deliverable } : {}),
    ...(hint ? { hint } : {}),
    ...(selfCheckRubric ? { selfCheckRubric } : {}),
    ...(resources ? { resources } : {}),
    ...(isReferenceChallenge !== undefined ? { isReferenceChallenge } : {}),
  };
}

function mergeCoachOutputIntoContent(
  baseContent: RoadmapContent,
  output: RoadmapCoachOutput,
  allowedUrls: ReadonlySet<string>,
): RoadmapContent {
  const removedMilestoneIds = new Set(
    output.removedMilestoneIds.map((id) => id.trim()),
  );
  const removedChallengeIds = new Set(
    output.removedChallengeIds.map((id) => id.trim()),
  );

  const existingMilestonesById = new Map(
    baseContent.milestones.map((m) => [m.id, m]),
  );
  const patchMilestonesById = new Map(
    output.milestones.map((m) => [m.id.trim(), m]),
  );

  const milestones: RoadmapContent["milestones"] = [];
  for (const existing of baseContent.milestones) {
    if (removedMilestoneIds.has(existing.id)) continue;
    const patch = patchMilestonesById.get(existing.id);
    milestones.push(patch ? mergeMilestonePatch(patch, existing) : existing);
  }
  for (const patch of output.milestones) {
    const patchId = patch.id.trim();
    if (
      !existingMilestonesById.has(patchId) &&
      !removedMilestoneIds.has(patchId)
    ) {
      milestones.push(mergeMilestonePatch(patch, undefined));
    }
  }

  const existingChallengesById = new Map(
    baseContent.challenges.map((c) => [c.id, c]),
  );
  const patchChallengesById = new Map(
    output.challenges.map((c) => [c.id.trim(), c]),
  );

  const challenges: RoadmapContent["challenges"] = [];
  for (const existing of baseContent.challenges) {
    if (removedChallengeIds.has(existing.id)) continue;
    const patch = patchChallengesById.get(existing.id);
    challenges.push(
      patch ? mergeChallengePatch(patch, existing, allowedUrls) : existing,
    );
  }
  for (const patch of output.challenges) {
    const patchId = patch.id.trim();
    if (
      !existingChallengesById.has(patchId) &&
      !removedChallengeIds.has(patchId)
    ) {
      challenges.push(mergeChallengePatch(patch, undefined, allowedUrls));
    }
  }

  const pedagogicalSummary =
    output.pedagogicalSummary?.trim() || baseContent.pedagogicalSummary;

  return {
    ...(pedagogicalSummary ? { pedagogicalSummary } : {}),
    milestones,
    challenges,
  };
}

function hasMilestoneCycle(milestones: RoadmapContent["milestones"]): boolean {
  const prereqsById = new Map(
    milestones.map((m) => [m.id, m.prerequisiteMilestoneIds ?? []]),
  );
  const state = new Map<string, "visiting" | "visited">();

  const visit = (id: string): boolean => {
    const current = state.get(id);
    if (current === "visiting") return true;
    if (current === "visited") return false;
    state.set(id, "visiting");
    for (const prereqId of prereqsById.get(id) ?? []) {
      if (prereqsById.has(prereqId) && visit(prereqId)) return true;
    }
    state.set(id, "visited");
    return false;
  };

  return milestones.some((m) => visit(m.id));
}

function validateProposedRoadmap(params: {
  proposedContent: RoadmapContent;
  netAvailability: { date: string; minutes: number }[];
  overbookedDates: ReadonlySet<string>;
  targetDate: string;
}): RoadmapContent {
  const { proposedContent, netAvailability, overbookedDates, targetDate } =
    params;

  const remainingByDate = new Map(
    netAvailability.map((day) => [day.date, day.minutes]),
  );

  for (const challenge of proposedContent.challenges) {
    if (overbookedDates.has(challenge.date)) {
      throw new RoadmapCoachError(
        "CAPACITY_EXCEEDED",
        "Daily availability is already exceeded by other active goals",
      );
    }

    const left = remainingByDate.get(challenge.date);
    if (left !== undefined) {
      if (challenge.durationMinutes > left) {
        throw new RoadmapCoachError(
          "CAPACITY_EXCEEDED",
          `Challenge exceeds remaining daily capacity on ${challenge.date}`,
        );
      }
      remainingByDate.set(challenge.date, left - challenge.durationMinutes);
    }

    if (challenge.steps && challenge.steps.length > 0) {
      const stepsSum = challenge.steps.reduce(
        (sum, step) => sum + step.minutes,
        0,
      );
      if (stepsSum !== challenge.durationMinutes) {
        throw new RoadmapCoachError(
          "INVALID_ROADMAP",
          "Challenge steps minutes must sum to durationMinutes",
        );
      }
    }
  }

  let validated: RoadmapContent;
  try {
    validated = validateRoadmapContent(
      proposedContent,
      netAvailability,
      targetDate,
    );
  } catch (error) {
    throw new RoadmapCoachError(
      "INVALID_ROADMAP",
      error instanceof Error ? error.message : "Invalid roadmap adjustment",
    );
  }

  if (hasMilestoneCycle(validated.milestones)) {
    throw new RoadmapCoachError(
      "INVALID_ROADMAP",
      "Milestone prerequisite graph cannot contain cycles",
    );
  }

  return validated;
}

function computeChangedNodeIds(
  baseContent: RoadmapContent,
  proposedContent: RoadmapContent,
): string[] {
  const changedIds: string[] = [];
  const baseMilestones = new Map(baseContent.milestones.map((m) => [m.id, m]));
  for (const milestone of proposedContent.milestones) {
    const prev = baseMilestones.get(milestone.id);
    if (!prev || JSON.stringify(prev) !== JSON.stringify(milestone)) {
      changedIds.push(milestone.id);
    }
  }

  const baseChallenges = new Map(baseContent.challenges.map((c) => [c.id, c]));
  for (const challenge of proposedContent.challenges) {
    const prev = baseChallenges.get(challenge.id);
    if (!prev || JSON.stringify(prev) !== JSON.stringify(challenge)) {
      changedIds.push(challenge.id);
    }
  }

  return changedIds;
}

async function safeRecordCoachTelemetry(params: {
  database: Database;
  userId: string;
  goalId: string | null;
  eventType: "ai_roadmap_coach_turn" | "ai_roadmap_coach_error";
  metadata: Record<string, AnalyticsMetadataValue | undefined>;
}): Promise<void> {
  try {
    await recordLearningAnalyticsEvent({
      userId: params.userId,
      goalId: params.goalId,
      eventType: params.eventType,
      metadata: params.metadata,
      db: params.database,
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
      "Failed to persist roadmap coach analytics event",
    );
  }
}

async function finalizeCoachTurn(params: {
  database: Database;
  request: AdjustRoadmapWithCoachParams;
  planningContext: CoachPlanningContext;
  targetResolution: ResolvedCoachTargetProposal;
  allowedUrls: ReadonlySet<string>;
  resolvedLocale: "en" | "pt-BR";
  provider: AiProvider;
  model: string;
  inferenceResult: RoadmapCoachInferenceResult;
  startedAt: number;
  setSpanAttribute: (key: string, value: string | number | boolean) => void;
}): Promise<RoadmapCoachSuccessResponse> {
  const merged = mergeCoachOutputIntoContent(
    params.targetResolution.baseContent,
    params.inferenceResult.output,
    params.allowedUrls,
  );
  const proposedContent = validateProposedRoadmap({
    proposedContent: merged,
    netAvailability: params.planningContext.netAvailability,
    overbookedDates: params.planningContext.overbookedDates,
    targetDate: params.planningContext.goal.targetDate,
  });
  const changedNodeIds = computeChangedNodeIds(
    params.targetResolution.baseContent,
    proposedContent,
  );
  const durationMs = Math.max(0, Date.now() - params.startedAt);
  const autoCloned = params.targetResolution.draftProposal !== null;

  params.setSpanAttribute("roadmap.coach.duration_ms", durationMs);
  params.setSpanAttribute("roadmap.coach.auto_cloned", autoCloned);
  params.setSpanAttribute(
    "roadmap.coach.changed_node_count",
    changedNodeIds.length,
  );

  await safeRecordCoachTelemetry({
    database: params.database,
    userId: params.request.userId,
    goalId: params.planningContext.goal.id,
    eventType: "ai_roadmap_coach_turn",
    metadata: {
      locale: params.resolvedLocale,
      provider: params.provider,
      model: params.model,
      durationMs,
      inputTokens: params.inferenceResult.usage?.inputTokens ?? null,
      outputTokens: params.inferenceResult.usage?.outputTokens ?? null,
      totalTokens: params.inferenceResult.usage?.totalTokens ?? null,
      scopeKind: params.targetResolution.effectiveScope.kind,
      historyCount: params.request.history.length,
      changedNodeCount: changedNodeIds.length,
      autoCloned,
    },
  });

  return {
    ok: true,
    reply: params.inferenceResult.output.reply.trim(),
    changeSummary: params.inferenceResult.output.changeSummary.trim(),
    changedNodeIds,
    proposedContent,
    draftProposal: params.targetResolution.draftProposal,
  };
}

async function invokeCoachModel(params: {
  request: AdjustRoadmapWithCoachParams;
  planningContext: CoachPlanningContext;
  targetResolution: ResolvedCoachTargetProposal;
  allowedUrls: ReadonlySet<string>;
  resolvedLocale: "en" | "pt-BR";
  target: ResolvedAiTarget;
  timeoutMs?: number;
  runInference: RoadmapCoachInferenceRunner;
}): Promise<RoadmapCoachInferenceResult> {
  const system = buildCoachSystemPrompt({
    locale: params.resolvedLocale,
    goal: params.planningContext.goal,
    diagnosticContext: params.planningContext.diagnosticContext,
    masteredTopics: params.planningContext.masteredTopics,
    netAvailability: params.planningContext.netAvailability,
    scope: params.targetResolution.effectiveScope,
    currentContent: params.targetResolution.baseContent,
    allowedUrls: [...params.allowedUrls],
  });

  const messages: RoadmapCoachInferenceInput["messages"] = [
    ...params.request.history.map((item) => ({
      role: item.role,
      content: item.text,
    })),
    { role: "user", content: params.request.prompt },
  ];

  return params.runInference({
    provider: params.target.provider,
    model: params.target.model,
    apiKey: params.target.apiKey,
    system,
    messages,
    ...(params.timeoutMs !== undefined ? { timeoutMs: params.timeoutMs } : {}),
  });
}

async function recordCoachErrorTelemetry(params: {
  database: Database;
  userId: string;
  goalId: string | null;
  locale: "en" | "pt-BR";
  provider?: AiProvider;
  model?: string;
  startedAt: number;
  scopeKind: RoadmapCoachScope["kind"];
  error: unknown;
}): Promise<void> {
  await safeRecordCoachTelemetry({
    database: params.database,
    userId: params.userId,
    goalId: params.goalId,
    eventType: "ai_roadmap_coach_error",
    metadata: {
      locale: params.locale,
      provider: params.provider ?? null,
      model: params.model ?? null,
      durationMs: Math.max(0, Date.now() - params.startedAt),
      scopeKind: params.scopeKind,
      errorCode:
        params.error instanceof RoadmapCoachError
          ? params.error.code
          : "AI_UNAVAILABLE",
      errorName:
        params.error instanceof Error ? params.error.name : "UnknownError",
    },
  });
}

async function runValidatedCoachTurn(params: {
  request: AdjustRoadmapWithCoachParams;
  database: Database;
  now?: Date;
  timeoutMs?: number;
  runInference: RoadmapCoachInferenceRunner;
  resolveStageTarget: (stage: AiStageRole) => ResolvedAiTarget;
  startedAt: number;
  setSpanAttribute: (key: string, value: string | number | boolean) => void;
  onResolved: (meta: {
    goalId: string;
    locale: "en" | "pt-BR";
    provider?: AiProvider;
    model?: string;
  }) => void;
}): Promise<RoadmapCoachSuccessResponse> {
  const planningContext = await loadCoachPlanningContext({
    database: params.database,
    userId: params.request.userId,
    goalId: params.request.goalId,
    now: params.now,
  });
  params.onResolved({
    goalId: planningContext.goal.id,
    locale: params.request.locale ?? "en",
  });

  const targetResolution = await resolveTargetProposal({
    database: params.database,
    userId: params.request.userId,
    goalId: params.request.goalId,
    proposalId: params.request.proposalId,
    currentContent: params.request.currentContent,
    scope: params.request.scope,
    now: params.now,
  });

  const resolvedLocale = params.request.locale ?? targetResolution.locale;
  assertScopeExists(
    targetResolution.effectiveScope,
    targetResolution.baseContent,
  );

  const allowedUrls = new Set<string>([
    ...extractUrlsFromContent(targetResolution.baseContent),
    ...targetResolution.persistedUrls,
  ]);

  const target = params.resolveStageTarget("roadmap_coach");
  params.onResolved({
    goalId: planningContext.goal.id,
    locale: resolvedLocale,
    provider: target.provider,
    model: target.model,
  });
  params.setSpanAttribute("ai.provider", target.provider);
  params.setSpanAttribute("ai.model", target.model);

  const inferenceResult = await invokeCoachModel({
    request: params.request,
    planningContext,
    targetResolution,
    allowedUrls,
    resolvedLocale,
    target,
    timeoutMs: params.timeoutMs,
    runInference: params.runInference,
  });

  return finalizeCoachTurn({
    database: params.database,
    request: params.request,
    planningContext,
    targetResolution,
    allowedUrls,
    resolvedLocale,
    provider: target.provider,
    model: target.model,
    inferenceResult,
    startedAt: params.startedAt,
    setSpanAttribute: params.setSpanAttribute,
  });
}

async function executeRoadmapCoachTurn(params: {
  request: AdjustRoadmapWithCoachParams;
  database: Database;
  now?: Date;
  timeoutMs?: number;
  runInference: RoadmapCoachInferenceRunner;
  resolveStageTarget: (stage: AiStageRole) => ResolvedAiTarget;
  startedAt: number;
  setSpanAttribute: (key: string, value: string | number | boolean) => void;
}): Promise<RoadmapCoachSuccessResponse> {
  let ownedGoalId: string | null = null;
  let provider: AiProvider | undefined;
  let model: string | undefined;
  let resolvedLocale: "en" | "pt-BR" = params.request.locale ?? "en";

  try {
    return await runValidatedCoachTurn({
      ...params,
      onResolved: (meta) => {
        ownedGoalId = meta.goalId;
        resolvedLocale = meta.locale;
        if (meta.provider) provider = meta.provider;
        if (meta.model) model = meta.model;
      },
    });
  } catch (error) {
    await recordCoachErrorTelemetry({
      database: params.database,
      userId: params.request.userId,
      goalId: ownedGoalId,
      locale: resolvedLocale,
      provider,
      model,
      startedAt: params.startedAt,
      scopeKind: params.request.scope.kind,
      error,
    });
    throw error;
  }
}

/**
 * Executes a synchronous Roadmap Coach turn: loads owner goal, Diagnostic Brief,
 * mastered topics, and net open week availability, auto-clones an active
 * roadmap into a draft proposal when needed, validates/normalizes the structured
 * patch, and emits free-text-free analytics telemetry.
 */
export async function adjustRoadmapWithCoach(
  params: AdjustRoadmapWithCoachParams,
  deps: AdjustRoadmapWithCoachDeps = {},
): Promise<RoadmapCoachSuccessResponse> {
  const startedAt = Date.now();
  const database = deps.db ?? defaultDb;
  const runInference = deps.runInference ?? defaultRunCoachInference;
  const resolveStageTarget = deps.resolveStageTarget ?? resolveStageAiTarget;

  return withSpan(
    "roadmap.coachTurn",
    {
      userId: params.userId,
      "roadmap.coach.goal_id": params.goalId,
      "roadmap.coach.scope_kind": params.scope.kind,
      "roadmap.coach.history_count": params.history.length,
    },
    (span) =>
      executeRoadmapCoachTurn({
        request: params,
        database,
        now: deps.now,
        timeoutMs: deps.timeoutMs,
        runInference,
        resolveStageTarget,
        startedAt,
        setSpanAttribute: (key, value) => span.setAttribute(key, value),
      }),
  );
}
