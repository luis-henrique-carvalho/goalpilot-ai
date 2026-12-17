import { z } from "zod";

/**
 * Strict JSON-Schema compliant Zod schemas for the 3-stage Learning Roadmap AI pipeline.
 * Every object property is required and uses `.nullable()` instead of `.optional()`,
 * ensuring compatibility with `Output.object` across OpenAI, Gemini, and Anthropic.
 */

export const milestoneSubSkillAiSchema = z.object({
  topic: z.string(),
  whatYouWillMaster: z.string(),
  commonMistake: z.string(),
});

export const milestoneArchitectItemSchema = z.object({
  tempId: z.string(),
  title: z.string(),
  targetDate: z.string(),
  durationWeeks: z.number(),
  estimatedHours: z.number(),
  whyThisPhaseNow: z.string(),
  description: z.string(),
  competencyGoal: z.string(),
  exitProof: z.string(),
  exitCriteria: z.array(z.string()),
  prerequisiteTempIds: z.array(z.string()),
  subSkills: z.array(milestoneSubSkillAiSchema),
});

export const milestoneArchitectOutputSchema = z.object({
  pedagogicalSummary: z.string(),
  milestones: z.array(milestoneArchitectItemSchema),
});

export type MilestoneArchitectItem = z.infer<
  typeof milestoneArchitectItemSchema
>;
export type MilestoneArchitectOutput = z.infer<
  typeof milestoneArchitectOutputSchema
>;

export const challengeModalitySchema = z.enum([
  "speaking",
  "practice",
  "reading",
  "simulation",
  "review",
]);

export type ChallengeModality = z.infer<typeof challengeModalitySchema>;

export const fullJourneyOutlineSlotSchema = z.object({
  tempId: z.string(),
  milestoneTempId: z.string(),
  weekNumber: z.number(),
  dayNumber: z.number(),
  date: z.string(),
  scheduledDateLabel: z.string(),
  title: z.string(),
  modality: challengeModalitySchema,
  durationMinutes: z.number(),
  focusSummary: z.string(),
  targetSubSkill: z.string(),
  isReferenceChallenge: z.boolean(),
});

export const fullJourneyOutlineOutputSchema = z.object({
  slots: z.array(fullJourneyOutlineSlotSchema),
});

export type FullJourneyOutlineSlot = z.infer<
  typeof fullJourneyOutlineSlotSchema
>;
export type FullJourneyOutlineOutput = z.infer<
  typeof fullJourneyOutlineOutputSchema
>;

export const challengeDesignOutputSchema = z.object({
  title: z.string(),
  date: z.string(),
  durationMinutes: z.number(),
  milestoneTempId: z.string(),
  isReferenceChallenge: z.boolean(),
  instructions: z.string(),
  completionCriterion: z.string(),
  whyItMatters: z.string(),
  conceptBriefing: z.object({
    title: z.string(),
    explanation: z.string(),
    mentalModelSummary: z.string(),
  }),
  commonPitfalls: z.array(
    z.object({
      mistake: z.string(),
      howToAvoid: z.string(),
    }),
  ),
  steps: z.array(
    z.object({
      title: z.string(),
      instruction: z.string(),
      minutes: z.number(),
      starterPromptOrCode: z.string().nullable(),
      checkpoint: z.string(),
    }),
  ),
  deliverable: z.object({
    artifact: z.string(),
    constraints: z.array(z.string()),
  }),
  hint: z.string(),
  workedExample: z.object({
    title: z.string(),
    codeOrSample: z.string(),
    walkthrough: z.array(z.string()),
  }),
  selfCheckRubric: z.array(
    z.object({
      criterion: z.string(),
      goodSignal: z.string(),
      shallowWarning: z.string(),
    }),
  ),
  resources: z.array(
    z.object({
      title: z.string(),
      url: z.string().nullable(),
      sourceType: z.string(),
      focusSection: z.string(),
      whyReadThis: z.string(),
      searchQuery: z.string(),
    }),
  ),
});

export type ChallengeDesignOutput = z.infer<typeof challengeDesignOutputSchema>;

export const roadmapCriticDefectSchema = z.object({
  challengeIndex: z.number().nullable(),
  field: z.string(),
  issue: z.string(),
  repairInstruction: z.string(),
});

export const roadmapCriticOutputSchema = z.object({
  passes: z.boolean(),
  summary: z.string(),
  defects: z.array(roadmapCriticDefectSchema),
});

export type RoadmapCriticDefect = z.infer<typeof roadmapCriticDefectSchema>;
export type RoadmapCriticOutput = z.infer<typeof roadmapCriticOutputSchema>;

export const roadmapRepairOutputSchema = z.object({
  repairedChallenges: z.array(
    z.object({
      challengeIndex: z.number(),
      challenge: challengeDesignOutputSchema,
    }),
  ),
});

export type RoadmapRepairOutput = z.infer<typeof roadmapRepairOutputSchema>;
