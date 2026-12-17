import { z } from "zod";
import { isValidIsoCalendarDate } from "@/features/goals/goals.schemas";

const isoDate = z.string().refine(isValidIsoCalendarDate, "Invalid date");
const shortText = z.string().trim().min(1).max(2000);
const longText = z.string().trim().min(1).max(4000);

export const milestoneSubSkillSchema = z.object({
  topic: shortText,
  whatYouWillMaster: shortText,
  commonMistake: shortText,
});

export const conceptBriefingSchema = z.object({
  summary: longText,
  mentalModel: longText,
  keyTakeaways: z.array(shortText).max(10).optional(),
});

export const commonPitfallSchema = z.object({
  pitfall: shortText,
  howToAvoid: shortText,
});

export const challengeStepSchema = z.object({
  title: shortText,
  minutes: z.number().int().positive().max(720),
  instructions: longText,
  starterPromptOrCode: longText.optional(),
  checkpoint: shortText,
});

export const challengeDeliverableSchema = z.object({
  artifact: shortText,
  constraints: z.array(shortText).max(20),
});

export const workedExampleSchema = z.object({
  title: shortText,
  scenario: longText,
  annotatedExample: longText,
  explanation: longText.optional(),
});

export const selfCheckRubricItemSchema = z.object({
  criterion: shortText,
  doneWell: shortText,
  doneShallow: shortText,
});

export const studyResourceSchema = z.object({
  title: shortText,
  url: z.string().url().max(2000).nullable().optional(),
  sourceType: shortText.optional(),
  verifiedByWebSearch: z.boolean().optional(),
  searchQuery: shortText,
  focusSection: shortText,
  whyReadThis: shortText,
});

export const roadmapGenerationInputSchema = z.object({
  goalId: z.string().trim().min(1).max(200),
  locale: z.enum(["pt-BR", "en"]),
});

export const completeSessionInputSchema = z.object({
  goalId: z.string().trim().min(1).max(200),
  challengeId: z.string().trim().uuid(),
  note: z.string().trim().max(4000).optional(),
});

export const recordFinalProofInputSchema = z.object({
  goalId: z.string().trim().min(1).max(200),
  score: z.number().int().min(0).max(100),
});

export const roadmapContentSchema = z.object({
  pedagogicalSummary: longText.optional(),
  milestones: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(100),
        title: shortText,
        description: shortText,
        whyThisPhaseNow: longText.optional(),
        targetDate: isoDate,
        durationWeeks: z.number().int().positive().max(260).optional(),
        estimatedHours: z.number().int().positive().max(5000).optional(),
        competencyGoal: longText.optional(),
        exitProof: longText.optional(),
        exitCriteria: z.array(shortText).max(20).optional(),
        subSkills: z.array(milestoneSubSkillSchema).max(30).optional(),
        topics: z.array(shortText).max(30),
        prerequisiteMilestoneIds: z
          .array(z.string().trim().min(1).max(100))
          .max(40)
          .optional(),
      }),
    )
    .min(1)
    .max(40),
  challenges: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(100),
        milestoneId: z.string().trim().min(1).max(100),
        title: shortText,
        date: isoDate,
        durationMinutes: z.number().int().positive().max(720),
        instructions: z.string().trim().max(2000),
        completionCriterion: z.string().trim().max(2000),
        weekNumber: z.number().int().positive().max(260).optional(),
        dayNumber: z.number().int().positive().max(2000).optional(),
        scheduledDateLabel: z.string().trim().max(120).optional(),
        modality: z.string().trim().min(1).max(100).optional(),
        focusSummary: z.string().trim().max(2000).optional(),
        jitGenerated: z.boolean().optional(),
        completed: z.boolean().optional(),
        completedNote: z.string().trim().max(4000).nullable().optional(),
        whyItMatters: longText.optional(),
        conceptBriefing: conceptBriefingSchema.optional(),
        commonPitfalls: z.array(commonPitfallSchema).max(15).optional(),
        steps: z.array(challengeStepSchema).max(20).optional(),
        deliverable: challengeDeliverableSchema.optional(),
        hint: longText.optional(),
        workedExample: workedExampleSchema.optional(),
        selfCheckRubric: z.array(selfCheckRubricItemSchema).max(15).optional(),
        resources: z.array(studyResourceSchema).max(10).optional(),
        isReferenceChallenge: z.boolean().optional(),
      }),
    )
    .max(500),
});

export type OtherGoalChallenge = {
  id: string;
  date: string;
  durationMinutes: number;
  title: string;
  goalId: string;
  goalOutcome: string;
};

export interface GoalRoadmapSummaryEntry {
  activeRoadmap: RoadmapProposalDTO | null;
  latestProposal: RoadmapProposalDTO | null;
}

export type RoadmapContent = z.infer<typeof roadmapContentSchema>;
export type RoadmapProposalDTO = RoadmapContent & {
  id: string;
  goalId: string;
  status: "pending" | "completed" | "failed";
  isActive: boolean;
  weekStart: string;
  timezone: string;
  progressDayIndex: number;
  finalProofTaken: boolean;
  finalProofScore: number | null;
};

type WeeklySchedule = {
  mondayMinutes: number;
  tuesdayMinutes: number;
  wednesdayMinutes: number;
  thursdayMinutes: number;
  fridayMinutes: number;
  saturdayMinutes: number;
  sundayMinutes: number;
};

/** Returns available dates in the current local Monday–Sunday week, starting today. */
export function getRemainingAvailability(
  today: string,
  schedule: WeeklySchedule,
) {
  if (!isValidIsoCalendarDate(today)) throw new Error("Invalid local date");
  const start = new Date(`${today}T00:00:00.000Z`);
  const day = (start.getUTCDay() + 6) % 7;
  const minutes = [
    schedule.mondayMinutes,
    schedule.tuesdayMinutes,
    schedule.wednesdayMinutes,
    schedule.thursdayMinutes,
    schedule.fridayMinutes,
    schedule.saturdayMinutes,
    schedule.sundayMinutes,
  ];
  return minutes.slice(day).map((value, index) => {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + index);
    return { date: date.toISOString().slice(0, 10), minutes: value };
  });
}

export function getWeekStart(today: string): string {
  if (!isValidIsoCalendarDate(today)) throw new Error("Invalid local date");
  const date = new Date(`${today}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

/** Reject model output violating calendar, daily capacity or milestone references. */
export function validateRoadmapContent(
  input: unknown,
  availability: { date: string; minutes: number }[],
  targetDate: string,
): RoadmapContent {
  const result = roadmapContentSchema.parse(input);
  const milestoneIds = new Set(
    result.milestones.map((milestone) => milestone.id),
  );
  if (
    milestoneIds.size !== result.milestones.length ||
    new Set(result.challenges.map((challenge) => challenge.id)).size !==
      result.challenges.length
  )
    throw new Error("Duplicate IDs");
  if (
    result.milestones.some(
      (milestone, index) =>
        milestone.targetDate > targetDate ||
        (availability[0] && milestone.targetDate < availability[0].date) ||
        (index > 0 &&
          milestone.targetDate < result.milestones[index - 1].targetDate) ||
        milestone.prerequisiteMilestoneIds?.some(
          (prereqId) =>
            prereqId === milestone.id || !milestoneIds.has(prereqId),
        ),
    )
  )
    throw new Error("Invalid milestone dates or prerequisites");
  if (
    availability.some((day) => day.minutes > 0) &&
    result.challenges.length === 0
  )
    throw new Error("Challenge required when time is available");
  const capacity = new Map(availability.map((day) => [day.date, day.minutes]));
  for (const challenge of result.challenges) {
    const left = capacity.get(challenge.date);
    if (
      !milestoneIds.has(challenge.milestoneId) ||
      left === undefined ||
      challenge.date > targetDate ||
      challenge.durationMinutes > left
    )
      throw new Error("Invalid challenge or capacity");
    capacity.set(challenge.date, left - challenge.durationMinutes);
  }
  return result;
}
