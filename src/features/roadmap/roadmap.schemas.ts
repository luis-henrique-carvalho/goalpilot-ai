import { z } from "zod";
import { isValidIsoCalendarDate } from "@/features/goals/goals.schemas";

const isoDate = z.string().refine(isValidIsoCalendarDate, "Invalid date");
const shortText = z.string().trim().min(1).max(2000);

export const roadmapGenerationInputSchema = z.object({
  goalId: z.string().trim().min(1).max(200),
  locale: z.enum(["pt-BR", "en"]),
});

export const roadmapContentSchema = z.object({
  milestones: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(100),
        title: shortText,
        description: shortText,
        targetDate: isoDate,
        topics: z.array(shortText).max(30),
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
        instructions: shortText,
        completionCriterion: shortText,
      }),
    )
    .max(30),
});

export type RoadmapContent = z.infer<typeof roadmapContentSchema>;
export type RoadmapProposalDTO = RoadmapContent & {
  id: string;
  goalId: string;
  status: "pending" | "completed" | "failed";
  isActive: boolean;
  weekStart: string;
  timezone: string;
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
          milestone.targetDate < result.milestones[index - 1].targetDate),
    )
  )
    throw new Error("Invalid milestone dates");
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
