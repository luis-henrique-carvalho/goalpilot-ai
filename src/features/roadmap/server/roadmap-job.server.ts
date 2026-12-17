import "server-only";

import { generateText, Output } from "ai";
import type { GetStepTools } from "inngest";
import { z } from "zod";
import type { db as defaultDb } from "@/db";
import { getEntitlementForUser } from "@/features/billing/server/billing.server";
import {
  BASELINE_STATUSES,
  getLocalIsoDate,
  parseDiagnosticContextJson,
  type BaselineStatus,
  type DailyMinutesFields,
  type DiagnosticBrief,
} from "@/features/goals/goals.schemas";
import { recordLearningAnalyticsEvent } from "@/features/goals/server/goals.server";
import {
  getWeekStart,
  validateRoadmapContent,
  type RoadmapContent,
} from "@/features/roadmap/roadmap.schemas";
import {
  challengeDesignOutputSchema,
  fullJourneyOutlineOutputSchema,
  milestoneArchitectOutputSchema,
  roadmapCriticOutputSchema,
  roadmapRepairOutputSchema,
  type ChallengeDesignOutput,
  type FullJourneyOutlineSlot,
  type MilestoneArchitectItem,
  type MilestoneArchitectOutput,
  type RoadmapCriticDefect,
  type RoadmapCriticOutput,
} from "@/features/roadmap/roadmap-ai.schemas";
import { getOtherGoalChallengesForUser } from "@/features/roadmap/server/roadmap-approval.server";
import {
  completeRoadmapProposal,
  failRoadmapProposal,
  loadRoadmapGenerationContext,
} from "@/features/roadmap/server/roadmap.server";
import {
  buildJourneyAvailability,
  filterAndCheckCuratedSources,
  toPersistedJourneyRoadmapContent,
  verifyAndNormalizeWeek,
  verifyFullJourneyOutline,
  verifyMilestonesTopology,
  type CuratedResource,
  type CuratedSourceCandidate,
  type NormalizedChallengeDesign,
} from "@/features/roadmap/server/roadmap-verifier.server";
import {
  resolveStageAiTarget,
  type AiStageRole,
  type ResolvedAiTarget,
} from "@/lib/ai/ai-models.server";
import type { AiProvider } from "@/lib/ai/ai.schemas";
import {
  createLanguageModel,
  createWebSearchTools,
} from "@/lib/ai/ai-sdk.server";
import { inngest } from "@/lib/inngest/client";
import { logger } from "@/lib/observability/logger.server";

const STAGE_TIMEOUT_MS = 60_000;
const WEB_SEARCH_TIMEOUT_MS = 25_000;
const MAX_OPENING_HYDRATED_SESSIONS = 2;
const MAX_OUTLINE_PROMPT_OPEN_DAYS = 450;

const eventSchema = z.object({
  userId: z.string().min(1),
  proposalId: z.string().min(1),
});

type Database = typeof defaultDb;
type RoadmapStep = GetStepTools<typeof inngest>;

export interface AiStepUsage {
  inputTokens?: number | null;
  outputTokens?: number | null;
  totalTokens?: number | null;
}

export interface StructuredAiCallParams<TSchema extends z.ZodTypeAny> {
  stage: AiStageRole;
  provider: AiProvider;
  model: string;
  apiKey: string;
  schema: TSchema;
  system: string;
  prompt: string;
  timeoutMs?: number;
}

export interface StructuredAiCallResult<TOutput> {
  output: TOutput;
  usage: AiStepUsage;
}

export interface WebSearchCallParams {
  stage: AiStageRole;
  provider: AiProvider;
  model: string;
  apiKey: string;
  system: string;
  prompt: string;
  timeoutMs?: number;
}

export interface WebSearchCallResult {
  sources: readonly CuratedSourceCandidate[];
  usage: AiStepUsage;
}

export interface RoadmapJobDeps {
  db?: Database;
  runStructuredAi?: <TSchema extends z.ZodTypeAny>(
    params: StructuredAiCallParams<TSchema>,
  ) => Promise<StructuredAiCallResult<z.infer<TSchema>>>;
  runWebSearch?: (params: WebSearchCallParams) => Promise<WebSearchCallResult>;
  checkUrlReachable?: (url: string) => Promise<boolean>;
  resolveStageTarget?: (stage: AiStageRole) => ResolvedAiTarget;
  now?: () => Date;
}

export interface RoadmapContext {
  goal: {
    id: string;
    outcome: string;
    targetDate: string;
    currentLevel: string | null;
    successCriterion: string;
    targetValue: string | null;
    baselineStatus: BaselineStatus;
    baselineValue: string | null;
    firstChallenge: string;
    diagnosticContext: DiagnosticBrief | null;
  };
  schedule: DailyMinutesFields & { timezone: string };
  proposal: { id: string; locale: string; weekStart: string };
  remainingDays: { date: string; minutes: number }[];
  masteredTopics: string[];
}

interface UsageTotals {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

function addUsage(totals: UsageTotals, usage?: AiStepUsage): void {
  totals.inputTokens += usage?.inputTokens ?? 0;
  totals.outputTokens += usage?.outputTokens ?? 0;
  totals.totalTokens += usage?.totalTokens ?? 0;
}

function normalizeBaselineStatus(value: string): BaselineStatus {
  if ((BASELINE_STATUSES as readonly string[]).includes(value)) {
    return value as BaselineStatus;
  }
  return "pending";
}

function languageInstruction(locale: string): string {
  return locale === "pt-BR"
    ? "Write all learner-facing text strictly in Brazilian Portuguese (pt-BR)."
    : "Write all learner-facing text strictly in English (en).";
}

export async function defaultRunStructuredAi<TSchema extends z.ZodTypeAny>(
  params: StructuredAiCallParams<TSchema>,
): Promise<StructuredAiCallResult<z.infer<TSchema>>> {
  const languageModel = createLanguageModel(
    params.provider,
    params.model,
    params.apiKey,
  );
  const result = await generateText({
    model: languageModel,
    system: params.system,
    prompt: params.prompt,
    abortSignal: AbortSignal.timeout(params.timeoutMs ?? STAGE_TIMEOUT_MS),
    output: Output.object({ schema: params.schema }),
  });

  return {
    output: params.schema.parse(result.output),
    usage: {
      inputTokens: result.usage.inputTokens ?? null,
      outputTokens: result.usage.outputTokens ?? null,
      totalTokens: result.usage.totalTokens ?? null,
    },
  };
}

export async function defaultRunWebSearch(
  params: WebSearchCallParams,
): Promise<WebSearchCallResult> {
  const languageModel = createLanguageModel(
    params.provider,
    params.model,
    params.apiKey,
  );
  const tools = createWebSearchTools(params.provider, params.apiKey);
  const result = await generateText({
    model: languageModel,
    system: params.system,
    prompt: params.prompt,
    tools,
    abortSignal: AbortSignal.timeout(params.timeoutMs ?? WEB_SEARCH_TIMEOUT_MS),
  });

  const sources: CuratedSourceCandidate[] = (result.sources ?? [])
    .filter(
      (
        source,
      ): source is Extract<
        NonNullable<typeof result.sources>[number],
        { sourceType: "url" }
      > =>
        source.sourceType === "url" &&
        "url" in source &&
        typeof source.url === "string",
    )
    .map((source) => ({
      url: source.url,
      title:
        "title" in source && typeof source.title === "string"
          ? source.title
          : source.url,
      sourceType: "url",
    }));

  return {
    sources,
    usage: {
      inputTokens: result.usage.inputTokens ?? null,
      outputTokens: result.usage.outputTokens ?? null,
      totalTokens: result.usage.totalTokens ?? null,
    },
  };
}

async function getAvailableMinutes(
  userId: string,
  context: {
    goal: { id: string; targetDate: string };
    schedule: DailyMinutesFields;
  },
  today: string,
  db?: Database,
  now?: Date,
): Promise<{ date: string; minutes: number }[]> {
  const commitments = await getOtherGoalChallengesForUser({
    userId,
    goalId: context.goal.id,
    now,
    db,
  });
  return buildJourneyAvailability({
    today,
    targetDate: context.goal.targetDate,
    schedule: context.schedule,
    commitments,
  });
}

function buildArchitectPrompt(
  context: RoadmapContext,
  today: string,
): {
  system: string;
  prompt: string;
} {
  return {
    system: [
      "You are the GoalPilot AI Curriculum Architect (Stage 1).",
      languageInstruction(context.proposal.locale),
      "Design an acyclic sequence of Milestones from today until goal.targetDate calibrated to the learner's recurring weekly Study Schedule, Diagnostic Brief, and masteredTopics.",
      "Every milestone must include tempId, monotonic targetDate <= goal.targetDate, realistic durationWeeks and estimatedHours within the recurring budget, whyThisPhaseNow, competencyGoal, exitProof, non-empty exitCriteria[], acyclic prerequisiteTempIds[], and concrete subSkills[] (topic, whatYouWillMaster, commonMistake).",
      "Do not repeat topics already listed in masteredTopics as beginner material.",
    ].join("\n"),
    prompt: JSON.stringify({
      stage: "ARCHITECT_MILESTONES",
      today,
      goal: context.goal,
      schedule: context.schedule,
      remainingDays: context.remainingDays,
      masteredTopics: context.masteredTopics,
    }),
  };
}

function buildCuratorPrompt(
  context: RoadmapContext,
  firstMilestone: MilestoneArchitectItem,
): { system: string; prompt: string } {
  return {
    system: [
      "You are the GoalPilot AI Study Resource Curator (Stage 2a).",
      languageInstruction(context.proposal.locale),
      "Use the native web search tool to find 3 to 6 authoritative, public HTTPS documentation pages, guides, or reference articles directly supporting the starting milestone and tools/stack in diagnosticContext.",
      "Do not invent URLs; rely strictly on retrieved web search citations.",
    ].join("\n"),
    prompt: JSON.stringify({
      stage: "CURATE_STUDY_RESOURCES",
      locale: context.proposal.locale,
      outcome: context.goal.outcome,
      toolsOrStack: context.goal.diagnosticContext?.toolsOrStack ?? [],
      milestoneTitle: firstMilestone.title,
      competencyGoal: firstMilestone.competencyGoal,
      subSkills: firstMilestone.subSkills.map((s) => s.topic),
    }),
  };
}

function buildFullJourneyOutlinePrompt(
  context: RoadmapContext,
  milestones: readonly MilestoneArchitectItem[],
  journeyAvailability: readonly { date: string; minutes: number }[],
  today: string,
): { system: string; prompt: string } {
  const openDays = journeyAvailability
    .filter((day) => day.minutes > 0)
    .slice(0, MAX_OUTLINE_PROMPT_OPEN_DAYS);
  return {
    system: [
      "You are the GoalPilot AI Full-Journey Planner (Stage 2b Outline).",
      languageInstruction(context.proposal.locale),
      "Generate the COMPLETE scheduled outline of Challenges across the full journey from today through goal.targetDate, covering ALL milestones in chronological progression.",
      "Schedule sessions ONLY on dates in openDays (with durationMinutes <= each day's available minutes).",
      "For each slot provide: tempId, milestoneTempId, weekNumber (1-based from week1Start), dayNumber (1..N sequential), date, scheduledDateLabel (short label e.g. 'Mon · Dec 14' or 'Seg · 14 dez'), title, modality ('speaking' | 'practice' | 'reading' | 'simulation' | 'review'), durationMinutes, focusSummary, targetSubSkill, and isReferenceChallenge.",
      context.goal.baselineStatus === "pending"
        ? "CRITICAL: baselineStatus is 'pending'. Slot #1 MUST have isReferenceChallenge=true and be calibrated as a diagnostic starting check aligned to goal.firstChallenge and goal.successCriterion."
        : "Calibrate sessions to currentLevel and diagnosticContext.",
      "Avoid repeating masteredTopics as introductory drills.",
    ].join("\n"),
    prompt: JSON.stringify({
      stage: "FULL_JOURNEY_OUTLINE",
      today,
      week1Start: getWeekStart(today),
      goal: context.goal,
      openDays,
      milestones: milestones.map((m) => ({
        tempId: m.tempId,
        title: m.title,
        targetDate: m.targetDate,
        competencyGoal: m.competencyGoal,
        exitProof: m.exitProof,
        subSkills: m.subSkills.map((s) => s.topic),
      })),
      masteredTopics: context.masteredTopics,
    }),
  };
}

function buildChallengeDesignPrompt(params: {
  context: RoadmapContext;
  slot: FullJourneyOutlineSlot;
  slotIndex: number;
  milestone: MilestoneArchitectItem;
  curatedCatalog: readonly CuratedResource[];
  forceReferenceChallenge: boolean;
}): { system: string; prompt: string } {
  const {
    context,
    slot,
    slotIndex,
    milestone,
    curatedCatalog,
    forceReferenceChallenge,
  } = params;
  return {
    system: [
      "You are the GoalPilot AI Session Designer (Stage 2b Opening Session Hydration).",
      languageInstruction(context.proposal.locale),
      "Design ONE deeply actionable study Challenge matching the assigned date, durationMinutes, and milestoneTempId.",
      "Include: concrete conceptBriefing (title, explanation, mentalModelSummary), commonPitfalls[], timed steps[] whose minutes sum EXACTLY to durationMinutes (with starterPromptOrCode when helpful and clear checkpoint), concrete deliverable (artifact + constraints[]), concise hint, annotated workedExample (title, codeOrSample, walkthrough[]), and Good-vs-Shallow selfCheckRubric[].",
      "For resources[]: you may ONLY cite exact URLs present in curatedCatalog; if none fits, set url to null and always provide a clear searchQuery, focusSection, and whyReadThis.",
      forceReferenceChallenge
        ? "CRITICAL: This is Challenge #1 with baselineStatus='pending'. Set isReferenceChallenge=true and calibrate it as a repeatable diagnostic baseline aligned with goal.firstChallenge."
        : "Respect slot.isReferenceChallenge.",
    ].join("\n"),
    prompt: JSON.stringify({
      stage: "DESIGN_CHALLENGE",
      slotIndex,
      slot: {
        ...slot,
        isReferenceChallenge: forceReferenceChallenge
          ? true
          : slot.isReferenceChallenge,
      },
      milestone,
      goal: context.goal,
      curatedCatalog,
      masteredTopics: context.masteredTopics,
    }),
  };
}

function buildCriticPrompt(params: {
  context: RoadmapContext;
  architect: MilestoneArchitectOutput;
  outlineSlots: readonly FullJourneyOutlineSlot[];
  challenges: readonly ChallengeDesignOutput[];
}): { system: string; prompt: string } {
  return {
    system: [
      "You are an independent Pedagogical Critic (Stage 3).",
      languageInstruction(params.context.proposal.locale),
      "Evaluate alignment with goal, diagnosticContext (tools, blockers, preferences, constraints), pending baseline diagnostic calibration, full-journey outline progression across milestones, concreteness of deliverables/rubrics on opening sessions, and non-repetition of masteredTopics.",
      "Set passes=false with specific challengeIndex defects (indexing into challenges[]) only when meaningful pedagogical or structural defects exist.",
    ].join("\n"),
    prompt: JSON.stringify({
      stage: "PEDAGOGICAL_CRITIC",
      goal: params.context.goal,
      masteredTopics: params.context.masteredTopics,
      milestones: params.architect.milestones,
      outlineSlots: params.outlineSlots,
      challenges: params.challenges,
    }),
  };
}

function buildRepairPrompt(params: {
  context: RoadmapContext;
  architect: MilestoneArchitectOutput;
  challenges: readonly ChallengeDesignOutput[];
  offendingIndices: readonly number[];
  defects: readonly RoadmapCriticDefect[];
  curatedCatalog: readonly CuratedResource[];
}): { system: string; prompt: string } {
  return {
    system: [
      "You are repairing specific offending Week Challenges (Stage 3 Directed Repair).",
      languageInstruction(params.context.proposal.locale),
      "Fix ONLY the listed defects on the offending challengeIndex entries while preserving valid date, remaining daily capacity, exact step-minutes sum === durationMinutes, curatedCatalog URLs only (or null + searchQuery), and baselineStatus='pending' Reference Challenge on index 0.",
    ].join("\n"),
    prompt: JSON.stringify({
      stage: "REPAIR_CHALLENGES",
      goal: params.context.goal,
      remainingDays: params.context.remainingDays,
      masteredTopics: params.context.masteredTopics,
      curatedCatalog: params.curatedCatalog,
      milestones: params.architect.milestones,
      offendingChallenges: params.offendingIndices.map((idx) => ({
        challengeIndex: idx,
        challenge: params.challenges[idx],
      })),
      defects: params.defects,
    }),
  };
}

async function runStage1Architect(params: {
  step: RoadmapStep;
  context: RoadmapContext;
  today: string;
  plannerTarget: ResolvedAiTarget;
  resolveTarget: (stage: AiStageRole) => ResolvedAiTarget;
  runStructuredAi: NonNullable<RoadmapJobDeps["runStructuredAi"]>;
  usageTotals: UsageTotals;
}): Promise<MilestoneArchitectOutput> {
  const { system, prompt } = buildArchitectPrompt(params.context, params.today);
  const result = await params.step.ai.wrap(
    "architect-milestones",
    async (stepInput: {
      provider: AiProvider;
      model: string;
      system: string;
      prompt: string;
    }) => {
      const resolved = params.resolveTarget("roadmap_planner");
      const res = await params.runStructuredAi({
        stage: "roadmap_planner",
        provider: stepInput.provider,
        model: stepInput.model,
        apiKey: resolved.apiKey,
        schema: milestoneArchitectOutputSchema,
        system: stepInput.system,
        prompt: stepInput.prompt,
      });
      return { output: res.output, usage: res.usage };
    },
    {
      provider: params.plannerTarget.provider,
      model: params.plannerTarget.model,
      system,
      prompt,
    },
  );

  addUsage(params.usageTotals, result.usage);

  const topology = verifyMilestonesTopology(result.output, {
    today: params.today,
    targetDate: params.context.goal.targetDate,
    schedule: params.context.schedule,
  });
  if (!topology.ok) {
    throw new Error(
      `Invalid milestone topology: ${topology.defects.map((d) => d.issue).join("; ")}`,
    );
  }
  return result.output;
}

async function runStage2aCurator(params: {
  step: RoadmapStep;
  context: RoadmapContext;
  firstMilestone: MilestoneArchitectItem;
  designerTarget: ResolvedAiTarget;
  resolveTarget: (stage: AiStageRole) => ResolvedAiTarget;
  runWebSearch: NonNullable<RoadmapJobDeps["runWebSearch"]>;
  checkUrlReachable?: (url: string) => Promise<boolean>;
  usageTotals: UsageTotals;
}): Promise<{
  curatedResources: CuratedResource[];
  verifiedUrls: string[];
  webSearchFallback: boolean;
}> {
  const { system, prompt } = buildCuratorPrompt(
    params.context,
    params.firstMilestone,
  );
  try {
    const searchResult = await params.step.ai.wrap(
      "curate-study-resources",
      async (stepInput: {
        provider: AiProvider;
        model: string;
        system: string;
        prompt: string;
      }) => {
        const resolved = params.resolveTarget("roadmap_designer");
        return params.runWebSearch({
          stage: "roadmap_designer",
          provider: stepInput.provider,
          model: stepInput.model,
          apiKey: resolved.apiKey,
          system: stepInput.system,
          prompt: stepInput.prompt,
        });
      },
      {
        provider: params.designerTarget.provider,
        model: params.designerTarget.model,
        system,
        prompt,
      },
    );

    addUsage(params.usageTotals, searchResult.usage);

    const filtered = await filterAndCheckCuratedSources(searchResult.sources, {
      checkUrlReachable: params.checkUrlReachable,
    });
    return {
      curatedResources: filtered.resources,
      verifiedUrls: filtered.verifiedUrls,
      webSearchFallback: filtered.verifiedUrls.length === 0,
    };
  } catch (error) {
    logger.warn(
      {
        proposalId: params.context.proposal.id,
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Web search curation unavailable; falling back to searchQuery cues",
    );
    return {
      curatedResources: [],
      verifiedUrls: [],
      webSearchFallback: true,
    };
  }
}

function resolveJourneySlots(
  outlineSlots: readonly FullJourneyOutlineSlot[],
  openDays: readonly { date: string; minutes: number }[],
  context: RoadmapContext,
  fallbackMilestone: MilestoneArchitectItem,
): FullJourneyOutlineSlot[] {
  const slots: FullJourneyOutlineSlot[] =
    outlineSlots.length > 0
      ? [...outlineSlots]
      : [
          {
            tempId: "slot-1",
            milestoneTempId: fallbackMilestone.tempId,
            weekNumber: 1,
            dayNumber: 1,
            date: openDays[0]!.date,
            scheduledDateLabel: openDays[0]!.date,
            title: context.goal.firstChallenge,
            modality: "practice",
            durationMinutes: Math.min(45, openDays[0]!.minutes),
            focusSummary: fallbackMilestone.competencyGoal,
            targetSubSkill:
              fallbackMilestone.subSkills[0]?.topic ?? fallbackMilestone.title,
            isReferenceChallenge: context.goal.baselineStatus === "pending",
          },
        ];

  if (context.goal.baselineStatus === "pending" && slots.length > 0) {
    slots[0] = { ...slots[0]!, isReferenceChallenge: true };
  }
  return slots;
}

function selectOpeningHydrationIndices(
  slots: readonly FullJourneyOutlineSlot[],
): number[] {
  if (slots.length === 0) return [];
  const indices = [0];
  const openingWeekStart = getWeekStart(slots[0]!.date);
  for (
    let index = 1;
    index < slots.length && indices.length < MAX_OPENING_HYDRATED_SESSIONS;
    index += 1
  ) {
    if (getWeekStart(slots[index]!.date) === openingWeekStart) {
      indices.push(index);
    }
  }
  return indices;
}

async function designSingleOpeningChallenge(params: {
  step: RoadmapStep;
  context: RoadmapContext;
  slot: FullJourneyOutlineSlot;
  index: number;
  milestone: MilestoneArchitectItem;
  curatedResources: readonly CuratedResource[];
  designerTarget: ResolvedAiTarget;
  resolveTarget: (stage: AiStageRole) => ResolvedAiTarget;
  runStructuredAi: NonNullable<RoadmapJobDeps["runStructuredAi"]>;
}): Promise<{ output: ChallengeDesignOutput; usage: AiStepUsage }> {
  const forceReferenceChallenge =
    params.context.goal.baselineStatus === "pending" && params.index === 0;
  const challengePrompt = buildChallengeDesignPrompt({
    context: params.context,
    slot: params.slot,
    slotIndex: params.index,
    milestone: params.milestone,
    curatedCatalog: params.curatedResources,
    forceReferenceChallenge,
  });

  const result = await params.step.ai.wrap(
    `design-opening-challenge-${params.index}`,
    async (stepInput: {
      provider: AiProvider;
      model: string;
      system: string;
      prompt: string;
    }) => {
      const resolved = params.resolveTarget("roadmap_designer");
      return params.runStructuredAi({
        stage: "roadmap_designer",
        provider: stepInput.provider,
        model: stepInput.model,
        apiKey: resolved.apiKey,
        schema: challengeDesignOutputSchema,
        system: stepInput.system,
        prompt: stepInput.prompt,
      });
    },
    {
      provider: params.designerTarget.provider,
      model: params.designerTarget.model,
      system: challengePrompt.system,
      prompt: challengePrompt.prompt,
    },
  );

  return {
    output: forceReferenceChallenge
      ? { ...result.output, isReferenceChallenge: true }
      : result.output,
    usage: result.usage,
  };
}

async function runOutlineStep(params: {
  step: RoadmapStep;
  context: RoadmapContext;
  architect: MilestoneArchitectOutput;
  journeyAvailability: readonly { date: string; minutes: number }[];
  today: string;
  designerTarget: ResolvedAiTarget;
  resolveTarget: (stage: AiStageRole) => ResolvedAiTarget;
  runStructuredAi: NonNullable<RoadmapJobDeps["runStructuredAi"]>;
  usageTotals: UsageTotals;
}): Promise<FullJourneyOutlineSlot[]> {
  const outlinePrompt = buildFullJourneyOutlinePrompt(
    params.context,
    params.architect.milestones,
    params.journeyAvailability,
    params.today,
  );
  const outlineResult = await params.step.ai.wrap(
    "outline-full-journey",
    async (stepInput: {
      provider: AiProvider;
      model: string;
      system: string;
      prompt: string;
    }) => {
      const resolved = params.resolveTarget("roadmap_designer");
      return params.runStructuredAi({
        stage: "roadmap_designer",
        provider: stepInput.provider,
        model: stepInput.model,
        apiKey: resolved.apiKey,
        schema: fullJourneyOutlineOutputSchema,
        system: stepInput.system,
        prompt: stepInput.prompt,
      });
    },
    {
      provider: params.designerTarget.provider,
      model: params.designerTarget.model,
      system: outlinePrompt.system,
      prompt: outlinePrompt.prompt,
    },
  );
  addUsage(params.usageTotals, outlineResult.usage);
  return outlineResult.output.slots;
}

async function runStage2bFullJourneyAndOpening(params: {
  step: RoadmapStep;
  context: RoadmapContext;
  architect: MilestoneArchitectOutput;
  journeyAvailability: readonly { date: string; minutes: number }[];
  today: string;
  designerTarget: ResolvedAiTarget;
  curatedResources: readonly CuratedResource[];
  resolveTarget: (stage: AiStageRole) => ResolvedAiTarget;
  runStructuredAi: NonNullable<RoadmapJobDeps["runStructuredAi"]>;
  usageTotals: UsageTotals;
}): Promise<{
  outlineSlots: FullJourneyOutlineSlot[];
  openingIndices: number[];
  openingChallenges: ChallengeDesignOutput[];
}> {
  const openDays = params.journeyAvailability.filter((day) => day.minutes > 0);
  if (openDays.length === 0) {
    return { outlineSlots: [], openingIndices: [], openingChallenges: [] };
  }

  const rawSlots = await runOutlineStep(params);
  const fallbackMilestone = params.architect.milestones[0]!;
  const outlineSlots = resolveJourneySlots(
    rawSlots,
    openDays,
    params.context,
    fallbackMilestone,
  );
  const openingIndices = selectOpeningHydrationIndices(outlineSlots);
  const milestoneById = new Map(
    params.architect.milestones.map((m) => [m.tempId, m]),
  );

  const sessionResults = await Promise.all(
    openingIndices.map((slotIndex) => {
      const slot = outlineSlots[slotIndex]!;
      return designSingleOpeningChallenge({
        step: params.step,
        context: params.context,
        slot,
        index: slotIndex,
        milestone: milestoneById.get(slot.milestoneTempId) ?? fallbackMilestone,
        curatedResources: params.curatedResources,
        designerTarget: params.designerTarget,
        resolveTarget: params.resolveTarget,
        runStructuredAi: params.runStructuredAi,
      });
    }),
  );

  return {
    outlineSlots,
    openingIndices,
    openingChallenges: sessionResults.map((res) => {
      addUsage(params.usageTotals, res.usage);
      return res.output;
    }),
  };
}

async function runCriticStep(params: {
  step: RoadmapStep;
  context: RoadmapContext;
  architect: MilestoneArchitectOutput;
  outlineSlots: readonly FullJourneyOutlineSlot[];
  challenges: readonly ChallengeDesignOutput[];
  criticTarget: ResolvedAiTarget;
  resolveTarget: (stage: AiStageRole) => ResolvedAiTarget;
  runStructuredAi: NonNullable<RoadmapJobDeps["runStructuredAi"]>;
  usageTotals: UsageTotals;
}): Promise<RoadmapCriticOutput> {
  const criticPrompt = buildCriticPrompt({
    context: params.context,
    architect: params.architect,
    outlineSlots: params.outlineSlots,
    challenges: params.challenges,
  });
  const criticResult = await params.step.ai.wrap(
    "verify-and-critique",
    async (stepInput: {
      provider: AiProvider;
      model: string;
      system: string;
      prompt: string;
    }) => {
      const resolved = params.resolveTarget("roadmap_critic");
      return params.runStructuredAi({
        stage: "roadmap_critic",
        provider: stepInput.provider,
        model: stepInput.model,
        apiKey: resolved.apiKey,
        schema: roadmapCriticOutputSchema,
        system: stepInput.system,
        prompt: stepInput.prompt,
      });
    },
    {
      provider: params.criticTarget.provider,
      model: params.criticTarget.model,
      system: criticPrompt.system,
      prompt: criticPrompt.prompt,
    },
  );
  addUsage(params.usageTotals, criticResult.usage);
  return criticResult.output;
}

async function runBoundedRepairPass(params: {
  step: RoadmapStep;
  context: RoadmapContext;
  architect: MilestoneArchitectOutput;
  workingChallenges: ChallengeDesignOutput[];
  defects: readonly RoadmapCriticDefect[];
  curatedResources: readonly CuratedResource[];
  designerTarget: ResolvedAiTarget;
  resolveTarget: (stage: AiStageRole) => ResolvedAiTarget;
  runStructuredAi: NonNullable<RoadmapJobDeps["runStructuredAi"]>;
  usageTotals: UsageTotals;
}): Promise<void> {
  const indexSet = new Set<number>();
  for (const defect of params.defects) {
    if (
      typeof defect.challengeIndex === "number" &&
      Number.isInteger(defect.challengeIndex) &&
      defect.challengeIndex >= 0 &&
      defect.challengeIndex < params.workingChallenges.length
    ) {
      indexSet.add(defect.challengeIndex);
    }
  }
  const offendingIndices =
    indexSet.size > 0
      ? Array.from(indexSet).sort((a, b) => a - b)
      : params.workingChallenges.map((_, i) => i);

  const repairPrompt = buildRepairPrompt({
    context: params.context,
    architect: params.architect,
    challenges: params.workingChallenges,
    offendingIndices,
    defects: params.defects,
    curatedCatalog: params.curatedResources,
  });
  const repairResult = await params.step.ai.wrap(
    "repair-week-challenges",
    async (stepInput: {
      provider: AiProvider;
      model: string;
      system: string;
      prompt: string;
    }) => {
      const resolved = params.resolveTarget("roadmap_designer");
      return params.runStructuredAi({
        stage: "roadmap_designer",
        provider: stepInput.provider,
        model: stepInput.model,
        apiKey: resolved.apiKey,
        schema: roadmapRepairOutputSchema,
        system: stepInput.system,
        prompt: stepInput.prompt,
      });
    },
    {
      provider: params.designerTarget.provider,
      model: params.designerTarget.model,
      system: repairPrompt.system,
      prompt: repairPrompt.prompt,
    },
  );
  addUsage(params.usageTotals, repairResult.usage);

  for (const entry of repairResult.output.repairedChallenges) {
    const idx = Math.round(entry.challengeIndex);
    if (idx >= 0 && idx < params.workingChallenges.length) {
      params.workingChallenges[idx] = entry.challenge;
    }
  }
}

async function runStage3RepairAndFinalize(params: {
  step: RoadmapStep;
  context: RoadmapContext;
  architect: MilestoneArchitectOutput;
  outlineVerification: ReturnType<typeof verifyFullJourneyOutline>;
  initialVerification: ReturnType<typeof verifyAndNormalizeWeek>;
  criticOutput: RoadmapCriticOutput;
  workingChallenges: ChallengeDesignOutput[];
  verifyParams: {
    milestones: readonly MilestoneArchitectItem[];
    remainingDays: readonly { date: string; minutes: number }[];
    targetDate: string;
    baselineStatus: BaselineStatus;
    masteredTopics: readonly string[];
    verifiedUrls: readonly string[];
  };
  openingIndices: readonly number[];
  curatedResources: readonly CuratedResource[];
  designerTarget: ResolvedAiTarget;
  resolveTarget: (stage: AiStageRole) => ResolvedAiTarget;
  runStructuredAi: NonNullable<RoadmapJobDeps["runStructuredAi"]>;
  usageTotals: UsageTotals;
}) {
  if (!params.outlineVerification.ok) {
    const allDefects = [
      ...params.outlineVerification.defects,
      ...params.initialVerification.defects,
    ];
    throw new Error(
      `Roadmap verification failed: ${allDefects.map((d) => d.issue).join("; ")}`,
    );
  }

  let verification = params.initialVerification;
  const needsRepair = !verification.ok || !params.criticOutput.passes;
  let repairAttempted = false;

  if (needsRepair && params.workingChallenges.length > 0) {
    repairAttempted = true;
    await runBoundedRepairPass({
      step: params.step,
      context: params.context,
      architect: params.architect,
      workingChallenges: params.workingChallenges,
      defects: [...verification.defects, ...params.criticOutput.defects],
      curatedResources: params.curatedResources,
      designerTarget: params.designerTarget,
      resolveTarget: params.resolveTarget,
      runStructuredAi: params.runStructuredAi,
      usageTotals: params.usageTotals,
    });
    verification = verifyAndNormalizeWeek({
      challenges: params.workingChallenges,
      ...params.verifyParams,
    });
  }

  if (!verification.ok) {
    throw new Error(
      `Roadmap verification failed: ${verification.defects.map((d) => d.issue).join("; ")}`,
    );
  }

  const hydratedBySlotIndex = new Map<number, NormalizedChallengeDesign>();
  params.openingIndices.forEach((slotIndex, hydratedIdx) => {
    const normalized = verification.normalizedChallenges[hydratedIdx];
    if (normalized) hydratedBySlotIndex.set(slotIndex, normalized);
  });

  return {
    content: toPersistedJourneyRoadmapContent({
      architect: params.architect,
      slots: params.outlineVerification.normalizedSlots,
      hydratedBySlotIndex,
      locale: params.context.proposal.locale,
    }),
    normalizedChallenges: verification.normalizedChallenges,
    criticPassed: params.criticOutput.passes,
    repairAttempted,
  };
}

async function runStage3VerifyAndCritique(params: {
  step: RoadmapStep;
  context: RoadmapContext;
  architect: MilestoneArchitectOutput;
  journeyAvailability: readonly { date: string; minutes: number }[];
  outlineSlots: readonly FullJourneyOutlineSlot[];
  openingIndices: readonly number[];
  openingChallenges: ChallengeDesignOutput[];
  curatedResources: readonly CuratedResource[];
  verifiedUrls: readonly string[];
  designerTarget: ResolvedAiTarget;
  criticTarget: ResolvedAiTarget;
  resolveTarget: (stage: AiStageRole) => ResolvedAiTarget;
  runStructuredAi: NonNullable<RoadmapJobDeps["runStructuredAi"]>;
  usageTotals: UsageTotals;
}): Promise<{
  content: RoadmapContent;
  normalizedChallenges: NormalizedChallengeDesign[];
  criticPassed: boolean;
  repairAttempted: boolean;
}> {
  const outlineVerification = verifyFullJourneyOutline({
    slots: params.outlineSlots,
    milestones: params.architect.milestones,
    journeyAvailability: params.journeyAvailability,
    targetDate: params.context.goal.targetDate,
    baselineStatus: params.context.goal.baselineStatus,
    locale: params.context.proposal.locale,
  });

  const workingChallenges = [...params.openingChallenges];
  const verifyParams = {
    milestones: params.architect.milestones,
    remainingDays: params.journeyAvailability,
    targetDate: params.context.goal.targetDate,
    baselineStatus: params.context.goal.baselineStatus,
    masteredTopics: params.context.masteredTopics,
    verifiedUrls: params.verifiedUrls,
  };

  const initialVerification = verifyAndNormalizeWeek({
    challenges: workingChallenges,
    ...verifyParams,
  });

  const criticOutput = await runCriticStep({
    step: params.step,
    context: params.context,
    architect: params.architect,
    outlineSlots: outlineVerification.normalizedSlots,
    challenges: workingChallenges,
    criticTarget: params.criticTarget,
    resolveTarget: params.resolveTarget,
    runStructuredAi: params.runStructuredAi,
    usageTotals: params.usageTotals,
  });

  return runStage3RepairAndFinalize({
    step: params.step,
    context: params.context,
    architect: params.architect,
    outlineVerification,
    initialVerification,
    criticOutput,
    workingChallenges,
    verifyParams,
    openingIndices: params.openingIndices,
    curatedResources: params.curatedResources,
    designerTarget: params.designerTarget,
    resolveTarget: params.resolveTarget,
    runStructuredAi: params.runStructuredAi,
    usageTotals: params.usageTotals,
  });
}

async function saveGeneratedRoadmap(params: {
  userId: string;
  proposalId: string;
  today: string;
  timezone: string;
  content: RoadmapContent;
  generationMetadata: Record<string, unknown>;
  db?: Database;
  now?: Date;
}) {
  const {
    userId,
    proposalId,
    today,
    timezone,
    content,
    generationMetadata,
    db,
    now,
  } = params;
  const latestContext = await loadRoadmapGenerationContext({
    userId,
    proposalId,
    db,
  });
  if (!latestContext) throw new Error("Proposal unavailable");
  const latestToday = getLocalIsoDate(latestContext.schedule.timezone, now);
  if (latestToday !== today || latestContext.schedule.timezone !== timezone)
    throw new Error("Schedule day changed during generation");
  const latestAvailability = await getAvailableMinutes(
    userId,
    latestContext,
    latestToday,
    db,
    now,
  );
  validateRoadmapContent(
    content,
    latestAvailability,
    latestContext.goal.targetDate,
  );
  await completeRoadmapProposal({
    userId,
    proposalId,
    weekStart: getWeekStart(today),
    timezone,
    content,
    generationMetadata,
    db,
  });
}

async function recordFailure(
  step: RoadmapStep,
  userId: string,
  proposalId: string,
  goalId: string | undefined,
  startedAt: number,
  error: unknown,
  db?: Database,
) {
  await step.run("mark-failed", async () => {
    await failRoadmapProposal({ userId, proposalId, db });
    try {
      await recordLearningAnalyticsEvent({
        userId,
        goalId,
        eventType: "ai_roadmap_error",
        metadata: {
          durationMs: Date.now() - startedAt,
          errorName: error instanceof Error ? error.name : "UnknownError",
        },
        db,
      });
    } catch {
      logger.warn({ userId }, "Roadmap failure analytics unavailable");
    }
  });
  logger.warn(
    {
      userId,
      proposalId,
      errorName: error instanceof Error ? error.name : "UnknownError",
    },
    "Roadmap generation failed",
  );
}

interface RawLoadedRoadmapContext {
  goal: {
    id: string;
    outcome: string;
    targetDate: string;
    currentLevel: string | null;
    successCriterion: string;
    targetValue: string | null;
    baselineStatus: string;
    baselineValue: string | null;
    firstChallenge: string;
    diagnosticContextJson: string | null;
  };
  schedule: DailyMinutesFields & { timezone: string };
  proposal: { id: string; locale: string; weekStart: string };
  diagnosticContext: DiagnosticBrief | null;
  masteredTopics: string[];
}

function buildRoadmapContext(
  rawContext: RawLoadedRoadmapContext,
  proposalId: string,
  today: string,
  remainingDays: { date: string; minutes: number }[],
): RoadmapContext {
  return {
    goal: {
      id: rawContext.goal.id,
      outcome: rawContext.goal.outcome,
      targetDate: rawContext.goal.targetDate,
      currentLevel: rawContext.goal.currentLevel,
      successCriterion: rawContext.goal.successCriterion,
      targetValue: rawContext.goal.targetValue,
      baselineStatus: normalizeBaselineStatus(rawContext.goal.baselineStatus),
      baselineValue: rawContext.goal.baselineValue,
      firstChallenge: rawContext.goal.firstChallenge,
      diagnosticContext:
        rawContext.diagnosticContext ??
        parseDiagnosticContextJson(rawContext.goal.diagnosticContextJson),
    },
    schedule: {
      timezone: rawContext.schedule.timezone,
      mondayMinutes: rawContext.schedule.mondayMinutes,
      tuesdayMinutes: rawContext.schedule.tuesdayMinutes,
      wednesdayMinutes: rawContext.schedule.wednesdayMinutes,
      thursdayMinutes: rawContext.schedule.thursdayMinutes,
      fridayMinutes: rawContext.schedule.fridayMinutes,
      saturdayMinutes: rawContext.schedule.saturdayMinutes,
      sundayMinutes: rawContext.schedule.sundayMinutes,
    },
    proposal: {
      id: rawContext.proposal.id ?? proposalId,
      locale: rawContext.proposal.locale,
      weekStart: rawContext.proposal.weekStart ?? getWeekStart(today),
    },
    remainingDays,
    masteredTopics: rawContext.masteredTopics,
  };
}

function buildGenerationMetadata(params: {
  plannerTarget: ResolvedAiTarget;
  designerTarget: ResolvedAiTarget;
  criticTarget: ResolvedAiTarget;
  usageTotals: UsageTotals;
  durationMs: number;
  verifiedResourceCount: number;
  fallbackActive: boolean;
  criticPassed: boolean;
  repairAttempted: boolean;
}): Record<string, unknown> {
  return {
    stages: {
      planner: {
        provider: params.plannerTarget.provider,
        model: params.plannerTarget.model,
      },
      designer: {
        provider: params.designerTarget.provider,
        model: params.designerTarget.model,
      },
      critic: {
        provider: params.criticTarget.provider,
        model: params.criticTarget.model,
      },
    },
    usage: params.usageTotals,
    durationMs: params.durationMs,
    webSearch: {
      verifiedResourceCount: params.verifiedResourceCount,
      fallbackActive: params.fallbackActive,
    },
    critic: {
      passed: params.criticPassed,
      repairAttempted: params.repairAttempted,
    },
  };
}

async function persistAndTrackGeneratedRoadmap(params: {
  step: RoadmapStep;
  userId: string;
  proposalId: string;
  goalId: string;
  today: string;
  context: RoadmapContext;
  startedAt: number;
  deps: RoadmapJobDeps;
  plannerTarget: ResolvedAiTarget;
  designerTarget: ResolvedAiTarget;
  criticTarget: ResolvedAiTarget;
  usageTotals: UsageTotals;
  verifiedResourceCount: number;
  webSearchFallback: boolean;
  stage3: {
    content: RoadmapContent;
    criticPassed: boolean;
    repairAttempted: boolean;
  };
}): Promise<void> {
  const durationMs = Date.now() - params.startedAt;
  const generationMetadata = buildGenerationMetadata({
    plannerTarget: params.plannerTarget,
    designerTarget: params.designerTarget,
    criticTarget: params.criticTarget,
    usageTotals: params.usageTotals,
    durationMs,
    verifiedResourceCount: params.verifiedResourceCount,
    fallbackActive: params.webSearchFallback,
    criticPassed: params.stage3.criticPassed,
    repairAttempted: params.stage3.repairAttempted,
  });

  await params.step.run("save-proposal", () =>
    saveGeneratedRoadmap({
      userId: params.userId,
      proposalId: params.proposalId,
      today: params.today,
      timezone: params.context.schedule.timezone,
      content: params.stage3.content,
      generationMetadata,
      db: params.deps.db,
      now: params.deps.now?.(),
    }),
  );

  await params.step.run("record-success", async () => {
    try {
      await recordLearningAnalyticsEvent({
        userId: params.userId,
        goalId: params.goalId,
        eventType: "ai_roadmap_generated",
        metadata: {
          locale: params.context.proposal.locale,
          provider: params.designerTarget.provider,
          model: params.designerTarget.model,
          inputTokens: params.usageTotals.inputTokens,
          outputTokens: params.usageTotals.outputTokens,
          totalTokens: params.usageTotals.totalTokens,
          durationMs,
          milestoneCount: params.stage3.content.milestones.length,
          challengeCount: params.stage3.content.challenges.length,
          verifiedResourceCount: params.verifiedResourceCount,
          criticPassed: params.stage3.criticPassed,
          repairAttempted: params.stage3.repairAttempted,
          webSearchFallback: params.webSearchFallback,
        },
        db: params.deps.db,
      });
    } catch {
      logger.warn(
        { userId: params.userId, goalId: params.goalId },
        "Roadmap analytics unavailable",
      );
    }
  });
}

async function executeAllRoadmapStages(params: {
  step: RoadmapStep;
  today: string;
  context: RoadmapContext;
  deps: RoadmapJobDeps;
  plannerTarget: ResolvedAiTarget;
  designerTarget: ResolvedAiTarget;
  criticTarget: ResolvedAiTarget;
  usageTotals: UsageTotals;
}) {
  const {
    step,
    today,
    context,
    deps,
    plannerTarget,
    designerTarget,
    criticTarget,
    usageTotals,
  } = params;
  const resolveTarget = deps.resolveStageTarget ?? resolveStageAiTarget;
  const runStructuredAi = deps.runStructuredAi ?? defaultRunStructuredAi;
  const runWebSearch = deps.runWebSearch ?? defaultRunWebSearch;

  const journeyAvailability = buildJourneyAvailability({
    today,
    targetDate: context.goal.targetDate,
    schedule: context.schedule,
    remainingDays: context.remainingDays,
  });

  const architect = await runStage1Architect({
    step,
    context,
    today,
    plannerTarget,
    resolveTarget,
    runStructuredAi,
    usageTotals,
  });
  const curation = await runStage2aCurator({
    step,
    context,
    firstMilestone: architect.milestones[0]!,
    designerTarget,
    resolveTarget,
    runWebSearch,
    checkUrlReachable: deps.checkUrlReachable,
    usageTotals,
  });
  const stage2b = await runStage2bFullJourneyAndOpening({
    step,
    context,
    architect,
    journeyAvailability,
    today,
    designerTarget,
    curatedResources: curation.curatedResources,
    resolveTarget,
    runStructuredAi,
    usageTotals,
  });
  const stage3 = await runStage3VerifyAndCritique({
    step,
    context,
    architect,
    journeyAvailability,
    outlineSlots: stage2b.outlineSlots,
    openingIndices: stage2b.openingIndices,
    openingChallenges: stage2b.openingChallenges,
    curatedResources: curation.curatedResources,
    verifiedUrls: curation.verifiedUrls,
    designerTarget,
    criticTarget,
    resolveTarget,
    runStructuredAi,
    usageTotals,
  });
  return { architect, curation, stage3 };
}

export interface RoadmapPipelineEvalResult {
  architect: MilestoneArchitectOutput;
  challenges: NormalizedChallengeDesign[];
  verifiedUrls: string[];
  content: RoadmapContent;
  criticPassed: boolean;
  repairAttempted: boolean;
  webSearchFallback: boolean;
  usage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
}

function createDirectPipelineStep(): RoadmapStep {
  return {
    run: async (_id: string, fn: () => unknown) => fn(),
    ai: {
      wrap: async (
        _id: string,
        fn: (...args: unknown[]) => Promise<unknown>,
        ...args: unknown[]
      ) => fn(...args),
    },
  } as unknown as RoadmapStep;
}

/**
 * Runs the 3-stage Roadmap AI pipeline (Architect -> Curator + Week Designer -> Verifier + Critic)
 * directly for an in-memory `RoadmapContext`, without database persistence.
 */
export async function executeRoadmapPipelineForContext(params: {
  context: RoadmapContext;
  today: string;
  deps?: RoadmapJobDeps;
}): Promise<RoadmapPipelineEvalResult> {
  const deps = params.deps ?? {};
  const resolveTarget = deps.resolveStageTarget ?? resolveStageAiTarget;
  const plannerTarget = resolveTarget("roadmap_planner");
  const designerTarget = resolveTarget("roadmap_designer");
  const criticTarget = resolveTarget("roadmap_critic");
  const usageTotals: UsageTotals = {
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
  };

  const { architect, curation, stage3 } = await executeAllRoadmapStages({
    step: createDirectPipelineStep(),
    today: params.today,
    context: params.context,
    deps,
    plannerTarget,
    designerTarget,
    criticTarget,
    usageTotals,
  });

  return {
    architect,
    challenges: stage3.normalizedChallenges,
    verifiedUrls: curation.verifiedUrls,
    content: stage3.content,
    criticPassed: stage3.criticPassed,
    repairAttempted: stage3.repairAttempted,
    webSearchFallback: curation.webSearchFallback,
    usage: { ...usageTotals },
  };
}

async function runRoadmapStagesAndPersist(params: {
  step: RoadmapStep;
  userId: string;
  proposalId: string;
  goalId: string;
  today: string;
  context: RoadmapContext;
  startedAt: number;
  deps: RoadmapJobDeps;
}): Promise<void> {
  const resolveTarget = params.deps.resolveStageTarget ?? resolveStageAiTarget;
  const plannerTarget = resolveTarget("roadmap_planner");
  const designerTarget = resolveTarget("roadmap_designer");
  const criticTarget = resolveTarget("roadmap_critic");
  const usageTotals: UsageTotals = {
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
  };

  const { curation, stage3 } = await executeAllRoadmapStages({
    step: params.step,
    today: params.today,
    context: params.context,
    deps: params.deps,
    plannerTarget,
    designerTarget,
    criticTarget,
    usageTotals,
  });

  await persistAndTrackGeneratedRoadmap({
    ...params,
    plannerTarget,
    designerTarget,
    criticTarget,
    usageTotals,
    verifiedResourceCount: curation.verifiedUrls.length,
    webSearchFallback: curation.webSearchFallback,
    stage3,
  });
}

/**
 * Durable 2-tier Learning Roadmap generation workflow:
 * 1. `architect-milestones`: Full Milestone arc through goal.targetDate + deterministic topology check
 * 2a. `curate-study-resources`: Native provider web search + safe HTTPS URL grounding
 * 2b. `outline-full-journey` + opening `design-opening-challenge-*`: Full scheduled outline + pre-hydrated opening sessions (`jitGenerated = true`)
 * 3. `verify-and-critique` + max 1 bounded `repair-week-challenges`: Symbolic verifier + Critic
 */
export async function executeRoadmapGeneration(
  {
    event,
    step,
  }: {
    event: { data?: unknown };
    step: RoadmapStep;
  },
  deps: RoadmapJobDeps = {},
): Promise<{ status: "completed" | "failed" | "unavailable" }> {
  const parsed = eventSchema.safeParse(event.data);
  if (!parsed.success) throw new Error("Invalid roadmap event");
  const { userId, proposalId } = parsed.data;
  const startedAt = Date.now();
  const currentTime = deps.now?.();
  let goalId: string | undefined;

  try {
    const rawContext = await step.run("load-owned-goal", async () => {
      if (!(await getEntitlementForUser(userId, { db: deps.db })).isPro)
        throw new Error("Subscription unavailable");
      return loadRoadmapGenerationContext({
        userId,
        proposalId,
        db: deps.db,
      });
    });
    if (!rawContext) return { status: "unavailable" };
    goalId = rawContext.goal.id;
    const today = getLocalIsoDate(rawContext.schedule.timezone, currentTime);
    if (rawContext.goal.targetDate < today)
      throw new Error("Goal deadline passed");

    const remainingDays = await step.run("load-available-capacity", () =>
      getAvailableMinutes(userId, rawContext, today, deps.db, currentTime),
    );
    const context = buildRoadmapContext(
      rawContext,
      proposalId,
      today,
      remainingDays,
    );

    await runRoadmapStagesAndPersist({
      step,
      userId,
      proposalId,
      goalId,
      today,
      context,
      startedAt,
      deps,
    });

    return { status: "completed" };
  } catch (error) {
    await recordFailure(
      step,
      userId,
      proposalId,
      goalId,
      startedAt,
      error,
      deps.db,
    );
    return { status: "failed" };
  }
}

export const generateRoadmapJob = inngest.createFunction(
  {
    id: "generate-learning-roadmap",
    name: "Generate Learning Roadmap",
    retries: 0,
    idempotency: "event.data.proposalId",
    onFailure: async ({ event }) => {
      const original = eventSchema.safeParse(event.data.event.data);
      if (!original.success) return;
      await failRoadmapProposal(original.data);
      logger.warn(
        { userId: original.data.userId, proposalId: original.data.proposalId },
        "Roadmap job exhausted retries",
      );
    },
  },
  { event: "app/roadmap.generate" },
  ({ event, step }) => executeRoadmapGeneration({ event, step }),
);
