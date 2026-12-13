import { z } from "zod";

export const BASELINE_STATUSES = ["pending", "recorded"] as const;
export type BaselineStatus = (typeof BASELINE_STATUSES)[number];

export const FEASIBILITY_REASON_CODES = [
  "OK",
  "DEADLINE_TOO_SHORT",
  "ZERO_WEEKLY_MINUTES",
] as const;
export type FeasibilityReasonCode = (typeof FEASIBILITY_REASON_CODES)[number];

export const LEARNING_ANALYTICS_EVENT_TYPES = [
  "diagnostic_completed",
  "ai_diagnostic_turn",
  "ai_diagnostic_error",
] as const;
export type LearningAnalyticsEventType =
  (typeof LEARNING_ANALYTICS_EVENT_TYPES)[number];

export const DEFAULT_MINIMUM_RECOMMENDED_HOURS = 10;

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAILY_MINUTES = 720;
const MS_PER_DAY = 86_400_000;

export function isValidIanaTimeZone(timezone: string): boolean {
  const trimmed = timezone.trim();
  if (!trimmed) {
    return false;
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export function isValidIsoCalendarDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) {
    return false;
  }

  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() + 1 === month &&
    utcDate.getUTCDate() === day
  );
}

export function getLocalIsoDate(
  timezone: string,
  now: Date = new Date(),
): string {
  const resolvedZone = isValidIanaTimeZone(timezone) ? timezone.trim() : "UTC";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: resolvedZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((part) => part.type === "year")?.value ?? "1970";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  const day = parts.find((part) => part.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export interface DailyMinutesFields {
  mondayMinutes: number;
  tuesdayMinutes: number;
  wednesdayMinutes: number;
  thursdayMinutes: number;
  fridayMinutes: number;
  saturdayMinutes: number;
  sundayMinutes: number;
}

export function calculateWeeklyMinutes(schedule: DailyMinutesFields): number {
  return (
    schedule.mondayMinutes +
    schedule.tuesdayMinutes +
    schedule.wednesdayMinutes +
    schedule.thursdayMinutes +
    schedule.fridayMinutes +
    schedule.saturdayMinutes +
    schedule.sundayMinutes
  );
}

const dailyMinutesSchema = z.number().int().min(0).max(MAX_DAILY_MINUTES);

export const studyScheduleInputSchema = z
  .object({
    timezone: z
      .string()
      .trim()
      .min(1, "Timezone is required")
      .refine(isValidIanaTimeZone, "Invalid IANA timezone"),
    mondayMinutes: dailyMinutesSchema,
    tuesdayMinutes: dailyMinutesSchema,
    wednesdayMinutes: dailyMinutesSchema,
    thursdayMinutes: dailyMinutesSchema,
    fridayMinutes: dailyMinutesSchema,
    saturdayMinutes: dailyMinutesSchema,
    sundayMinutes: dailyMinutesSchema,
  })
  .refine((data) => calculateWeeklyMinutes(data) > 0, {
    message: "Weekly study minutes must be greater than 0",
    path: ["mondayMinutes"],
  });

export type StudyScheduleInput = z.infer<typeof studyScheduleInputSchema>;

function normalizeOptionalText(
  value: string | null | undefined,
): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const createLearningGoalInputSchema = z
  .object({
    outcome: z.string().trim().min(1, "Outcome is required").max(500),
    targetDate: z
      .string()
      .trim()
      .refine(isValidIsoCalendarDate, "Target date must be a valid YYYY-MM-DD"),
    currentLevel: z.string().trim().max(300).optional().nullable(),
    successCriterion: z
      .string()
      .trim()
      .min(1, "Success criterion is required")
      .max(500),
    targetValue: z.string().trim().max(200).optional().nullable(),
    baselineValue: z.string().trim().max(200).optional().nullable(),
    baselineStatus: z.enum(BASELINE_STATUSES).optional(),
    firstChallenge: z
      .string()
      .trim()
      .min(1, "First challenge is required")
      .max(500),
    studySchedule: studyScheduleInputSchema,
  })
  .superRefine((data, ctx) => {
    const today = getLocalIsoDate(data.studySchedule.timezone);
    if (isValidIsoCalendarDate(data.targetDate) && data.targetDate <= today) {
      ctx.addIssue({
        code: "custom",
        path: ["targetDate"],
        message: "Target date must be in the future",
      });
    }

    const normalizedBaseline = normalizeOptionalText(data.baselineValue);
    if (data.baselineStatus === "recorded" && !normalizedBaseline) {
      ctx.addIssue({
        code: "custom",
        path: ["baselineValue"],
        message: "Baseline value is required when baseline status is recorded",
      });
    }
  })
  .transform((data) => {
    const rawBaselineValue = normalizeOptionalText(data.baselineValue);
    const baselineStatus: BaselineStatus =
      data.baselineStatus ?? (rawBaselineValue ? "recorded" : "pending");
    const baselineValue =
      baselineStatus === "pending" ? null : rawBaselineValue;

    return {
      outcome: data.outcome,
      targetDate: data.targetDate,
      currentLevel: normalizeOptionalText(data.currentLevel),
      successCriterion: data.successCriterion,
      targetValue: normalizeOptionalText(data.targetValue),
      baselineValue,
      baselineStatus,
      firstChallenge: data.firstChallenge,
      studySchedule: data.studySchedule,
    };
  });

export type CreateLearningGoalInput = z.input<
  typeof createLearningGoalInputSchema
>;
export type ParsedLearningGoalInput = z.output<
  typeof createLearningGoalInputSchema
>;

export interface StudyScheduleDTO {
  id: string;
  userId: string;
  timezone: string;
  mondayMinutes: number;
  tuesdayMinutes: number;
  wednesdayMinutes: number;
  thursdayMinutes: number;
  fridayMinutes: number;
  saturdayMinutes: number;
  sundayMinutes: number;
  weeklyMinutes: number;
  createdAt: string;
  updatedAt: string;
}

export interface LearningGoalDTO {
  id: string;
  userId: string;
  outcome: string;
  targetDate: string;
  currentLevel: string | null;
  successCriterion: string;
  targetValue: string | null;
  baselineValue: string | null;
  baselineStatus: BaselineStatus;
  firstChallenge: string;
  createdAt: string;
  updatedAt: string;
}

export interface GoalFeasibilityResult {
  isFeasible: boolean;
  weeksRemaining: number;
  weeklyMinutes: number;
  totalAvailableHours: number;
  minimumRecommendedHours: number;
  reasonCode: FeasibilityReasonCode;
}

export interface EvaluateGoalFeasibilityParams {
  targetDate: string;
  weeklyMinutes: number;
  today?: string;
  minimumRecommendedHours?: number;
}

function parseUtcMidnightMs(isoDate: string): number {
  const [year, month, day] = isoDate.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

export function evaluateGoalFeasibility({
  targetDate,
  weeklyMinutes,
  today = getLocalIsoDate("UTC"),
  minimumRecommendedHours = DEFAULT_MINIMUM_RECOMMENDED_HOURS,
}: EvaluateGoalFeasibilityParams): GoalFeasibilityResult {
  const normalizedMinutes = Math.max(0, weeklyMinutes);
  const daysRemaining =
    isValidIsoCalendarDate(targetDate) && isValidIsoCalendarDate(today)
      ? Math.max(
          0,
          Math.round(
            (parseUtcMidnightMs(targetDate) - parseUtcMidnightMs(today)) /
              MS_PER_DAY,
          ),
        )
      : 0;

  const rawWeeks = daysRemaining / 7;
  const weeksRemaining = Number(rawWeeks.toFixed(2));
  const totalAvailableHours = Number(
    ((rawWeeks * normalizedMinutes) / 60).toFixed(1),
  );

  if (normalizedMinutes <= 0) {
    return {
      isFeasible: false,
      weeksRemaining,
      weeklyMinutes: 0,
      totalAvailableHours: 0,
      minimumRecommendedHours,
      reasonCode: "ZERO_WEEKLY_MINUTES",
    };
  }

  if (daysRemaining <= 0 || totalAvailableHours < minimumRecommendedHours) {
    return {
      isFeasible: false,
      weeksRemaining,
      weeklyMinutes: normalizedMinutes,
      totalAvailableHours,
      minimumRecommendedHours,
      reasonCode: "DEADLINE_TOO_SHORT",
    };
  }

  return {
    isFeasible: true,
    weeksRemaining,
    weeklyMinutes: normalizedMinutes,
    totalAvailableHours,
    minimumRecommendedHours,
    reasonCode: "OK",
  };
}
