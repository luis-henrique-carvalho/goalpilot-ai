import { z } from "zod";
import {
  roadmapContentSchema,
  type RoadmapContent,
  type RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";

export const ROADMAP_COACH_MAX_PROMPT_LENGTH = 1500;
export const ROADMAP_COACH_MAX_HISTORY_ITEMS = 20;
export const ROADMAP_COACH_MAX_HISTORY_TEXT_LENGTH = 2000;

export const roadmapCoachRouteParamsSchema = z.object({
  goalId: z.string().trim().min(1).max(200),
});

export const roadmapCoachScopeSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("week") }),
  z.object({
    kind: z.literal("milestone"),
    id: z.string().trim().min(1).max(100),
  }),
  z.object({
    kind: z.literal("challenge"),
    id: z.string().trim().min(1).max(100),
  }),
]);

export type RoadmapCoachScope = z.infer<typeof roadmapCoachScopeSchema>;

export const roadmapCoachHistoryItemSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().trim().min(1).max(ROADMAP_COACH_MAX_HISTORY_TEXT_LENGTH),
});

export type RoadmapCoachHistoryItem = z.infer<
  typeof roadmapCoachHistoryItemSchema
>;

export const roadmapCoachRequestBodySchema = z.object({
  proposalId: z.string().trim().min(1).max(200).optional(),
  prompt: z.string().trim().min(1).max(ROADMAP_COACH_MAX_PROMPT_LENGTH),
  scope: roadmapCoachScopeSchema,
  currentContent: roadmapContentSchema,
  history: z
    .array(roadmapCoachHistoryItemSchema)
    .max(ROADMAP_COACH_MAX_HISTORY_ITEMS)
    .default([]),
  locale: z.enum(["en", "pt-BR"]).optional(),
});

export type RoadmapCoachRequestBody = z.infer<
  typeof roadmapCoachRequestBodySchema
>;

/**
 * Strict JSON-Schema compliant output schema for synchronous Roadmap Coach
 * adjustments via Vercel AI SDK `Output.object`. All properties are required
 * and use `.nullable()` instead of `.optional()`.
 */
export const roadmapCoachMilestonePatchSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  whyThisPhaseNow: z.string().nullable(),
  targetDate: z.string(),
  durationWeeks: z.number().nullable(),
  estimatedHours: z.number().nullable(),
  competencyGoal: z.string().nullable(),
  exitProof: z.string().nullable(),
  exitCriteria: z.array(z.string()).nullable(),
  subSkills: z
    .array(
      z.object({
        topic: z.string(),
        whatYouWillMaster: z.string(),
        commonMistake: z.string(),
      }),
    )
    .nullable(),
  topics: z.array(z.string()),
  prerequisiteMilestoneIds: z.array(z.string()).nullable(),
});

export const roadmapCoachChallengePatchSchema = z.object({
  id: z.string(),
  milestoneId: z.string(),
  title: z.string(),
  date: z.string(),
  durationMinutes: z.number(),
  instructions: z.string(),
  completionCriterion: z.string(),
  whyItMatters: z.string().nullable(),
  conceptBriefing: z
    .object({
      summary: z.string(),
      mentalModel: z.string(),
      keyTakeaways: z.array(z.string()).nullable(),
    })
    .nullable(),
  commonPitfalls: z
    .array(
      z.object({
        pitfall: z.string(),
        howToAvoid: z.string(),
      }),
    )
    .nullable(),
  steps: z
    .array(
      z.object({
        title: z.string(),
        minutes: z.number(),
        instructions: z.string(),
        starterPromptOrCode: z.string().nullable(),
        checkpoint: z.string(),
      }),
    )
    .nullable(),
  deliverable: z
    .object({
      artifact: z.string(),
      constraints: z.array(z.string()),
    })
    .nullable(),
  hint: z.string().nullable(),
  workedExample: z
    .object({
      title: z.string(),
      scenario: z.string(),
      annotatedExample: z.string(),
      explanation: z.string().nullable(),
    })
    .nullable(),
  selfCheckRubric: z
    .array(
      z.object({
        criterion: z.string(),
        doneWell: z.string(),
        doneShallow: z.string(),
      }),
    )
    .nullable(),
  resources: z
    .array(
      z.object({
        title: z.string(),
        url: z.string().nullable(),
        sourceType: z.string().nullable(),
        verifiedByWebSearch: z.boolean().nullable(),
        searchQuery: z.string(),
        focusSection: z.string(),
        whyReadThis: z.string(),
      }),
    )
    .nullable(),
  isReferenceChallenge: z.boolean().nullable(),
});

export const roadmapCoachOutputSchema = z.object({
  reply: z.string(),
  changeSummary: z.string(),
  pedagogicalSummary: z.string().nullable(),
  milestones: z.array(roadmapCoachMilestonePatchSchema),
  challenges: z.array(roadmapCoachChallengePatchSchema),
  removedMilestoneIds: z.array(z.string()),
  removedChallengeIds: z.array(z.string()),
});

export type RoadmapCoachMilestonePatch = z.infer<
  typeof roadmapCoachMilestonePatchSchema
>;
export type RoadmapCoachChallengePatch = z.infer<
  typeof roadmapCoachChallengePatchSchema
>;
export type RoadmapCoachOutput = z.infer<typeof roadmapCoachOutputSchema>;

export interface RoadmapCoachSuccessResponse {
  ok: true;
  reply: string;
  changeSummary: string;
  changedNodeIds: string[];
  proposedContent: RoadmapContent;
  draftProposal: RoadmapProposalDTO | null;
}
