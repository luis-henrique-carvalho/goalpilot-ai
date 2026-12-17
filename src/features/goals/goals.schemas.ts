import { z } from "zod";
import { aiProviderSchema } from "@/lib/ai/ai.schemas";

export const BASELINE_STATUSES = ["pending", "recorded"] as const;
export type BaselineStatus = (typeof BASELINE_STATUSES)[number];

export const DIAGNOSTIC_LOCALES = ["en", "pt-BR"] as const;
export type DiagnosticLocale = (typeof DIAGNOSTIC_LOCALES)[number];

export const DIAGNOSTIC_MESSAGE_ROLES = ["user", "assistant"] as const;
export type DiagnosticMessageRole = (typeof DIAGNOSTIC_MESSAGE_ROLES)[number];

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
  "ai_roadmap_generated",
  "ai_roadmap_error",
  "ai_roadmap_coach_turn",
  "ai_roadmap_coach_error",
] as const;
export type LearningAnalyticsEventType =
  (typeof LEARNING_ANALYTICS_EVENT_TYPES)[number];

export const DEFAULT_MINIMUM_RECOMMENDED_HOURS = 10;

export const MAX_DIAGNOSTIC_BRIEF_ITEMS = 20;
export const MAX_DIAGNOSTIC_BRIEF_ITEM_LENGTH = 200;
export const MAX_DIAGNOSTIC_BRIEF_NOTES_LENGTH = 1000;

export const DIAGNOSTIC_BRIEF_LIST_KEYS = [
  "toolsOrStack",
  "blockers",
  "studyPreferences",
  "constraints",
] as const;

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_DAILY_MINUTES = 720;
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

export const ZERO_WEEKLY_MINUTES_MESSAGE =
  "Weekly study minutes must be greater than 0";

export type GoalValidationErrorCode =
  "INVALID_INPUT" | "INVALID_TARGET_DATE" | "ZERO_WEEKLY_MINUTES";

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
    message: ZERO_WEEKLY_MINUTES_MESSAGE,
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

const diagnosticBriefItemSchema = z
  .string()
  .trim()
  .min(1, "Diagnostic brief item cannot be empty")
  .max(MAX_DIAGNOSTIC_BRIEF_ITEM_LENGTH);

export const diagnosticBriefSchema = z.object({
  toolsOrStack: z
    .array(diagnosticBriefItemSchema)
    .max(MAX_DIAGNOSTIC_BRIEF_ITEMS)
    .default([]),
  blockers: z
    .array(diagnosticBriefItemSchema)
    .max(MAX_DIAGNOSTIC_BRIEF_ITEMS)
    .default([]),
  studyPreferences: z
    .array(diagnosticBriefItemSchema)
    .max(MAX_DIAGNOSTIC_BRIEF_ITEMS)
    .default([]),
  constraints: z
    .array(diagnosticBriefItemSchema)
    .max(MAX_DIAGNOSTIC_BRIEF_ITEMS)
    .default([]),
  notes: z
    .string()
    .trim()
    .max(MAX_DIAGNOSTIC_BRIEF_NOTES_LENGTH)
    .nullable()
    .default(null)
    .transform((value) => normalizeOptionalText(value)),
});

export type DiagnosticBrief = z.output<typeof diagnosticBriefSchema>;
export type DiagnosticBriefInput = z.input<typeof diagnosticBriefSchema>;

export interface RawDiagnosticBriefLike {
  toolsOrStack?: readonly string[] | null;
  blockers?: readonly string[] | null;
  studyPreferences?: readonly string[] | null;
  constraints?: readonly string[] | null;
  notes?: string | null;
}

function normalizeDiagnosticBriefList(
  items: readonly string[] | null | undefined,
): string[] {
  if (!items) {
    return [];
  }
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const rawItem of items) {
    const trimmed = rawItem.trim().slice(0, MAX_DIAGNOSTIC_BRIEF_ITEM_LENGTH);
    if (trimmed.length > 0 && !seen.has(trimmed)) {
      seen.add(trimmed);
      normalized.push(trimmed);
      if (normalized.length >= MAX_DIAGNOSTIC_BRIEF_ITEMS) {
        break;
      }
    }
  }
  return normalized;
}

/**
 * Normalizes a partial or raw DiagnosticBrief by trimming/deduping list items,
 * normalizing blank notes to `null`, and returning `null` when all fields are empty.
 */
export function normalizeDiagnosticBrief(
  raw: RawDiagnosticBriefLike | null | undefined,
): DiagnosticBrief | null {
  if (!raw) {
    return null;
  }

  const toolsOrStack = normalizeDiagnosticBriefList(raw.toolsOrStack);
  const blockers = normalizeDiagnosticBriefList(raw.blockers);
  const studyPreferences = normalizeDiagnosticBriefList(raw.studyPreferences);
  const constraints = normalizeDiagnosticBriefList(raw.constraints);
  const rawNotes = normalizeOptionalText(raw.notes);
  const notes = rawNotes
    ? rawNotes.slice(0, MAX_DIAGNOSTIC_BRIEF_NOTES_LENGTH)
    : null;

  if (
    toolsOrStack.length === 0 &&
    blockers.length === 0 &&
    studyPreferences.length === 0 &&
    constraints.length === 0 &&
    notes === null
  ) {
    return null;
  }

  return {
    toolsOrStack,
    blockers,
    studyPreferences,
    constraints,
    notes,
  };
}

/**
 * Safely parses and normalizes a serialized `diagnosticContextJson` column into
 * a `DiagnosticBrief`, returning `null` for null, malformed, or empty payloads.
 */
export function parseDiagnosticContextJson(
  raw: string | null | undefined,
): DiagnosticBrief | null {
  if (!raw) {
    return null;
  }
  try {
    const parsedJson: unknown = JSON.parse(raw);
    const validated = diagnosticBriefSchema.safeParse(parsedJson);
    if (!validated.success) {
      return null;
    }
    return normalizeDiagnosticBrief(validated.data);
  } catch {
    return null;
  }
}

const targetDateSchema = z
  .string()
  .trim()
  .refine(isValidIsoCalendarDate, "Target date must be a valid YYYY-MM-DD");

function validateTargetDateInTimezone(
  targetDate: string,
  timezone: string,
  ctx: z.RefinementCtx,
  todayOverride?: string,
): void {
  const today = todayOverride ?? getLocalIsoDate(timezone);
  if (isValidIsoCalendarDate(targetDate) && targetDate <= today) {
    ctx.addIssue({
      code: "custom",
      path: ["targetDate"],
      message: "Target date must be in the future",
    });
  }
}

export function resolveGoalValidationErrorCode(
  issues: readonly {
    code?: string;
    path: readonly PropertyKey[];
    message?: string;
  }[],
): GoalValidationErrorCode {
  const firstIssue = issues[0];
  if (!firstIssue) {
    return "INVALID_INPUT";
  }
  if (firstIssue.path[0] === "targetDate") {
    return "INVALID_TARGET_DATE";
  }
  if (
    firstIssue.path[0] === "studySchedule" &&
    firstIssue.code === "custom" &&
    firstIssue.message === ZERO_WEEKLY_MINUTES_MESSAGE
  ) {
    return "ZERO_WEEKLY_MINUTES";
  }
  return "INVALID_INPUT";
}

export function deriveDefaultFirstChallenge(outcome: string): string {
  const trimmed = outcome.trim();
  const base = trimmed || "your learning goal";
  return `First practical step toward: ${base}`.slice(0, 500);
}

export function createLearningGoalInputSchemaForToday(today?: string) {
  return z
    .object({
      outcome: z.string().trim().min(1, "Outcome is required").max(500),
      targetDate: targetDateSchema,
      currentLevel: z.string().trim().max(300).optional().nullable(),
      successCriterion: z
        .string()
        .trim()
        .min(1, "Success criterion is required")
        .max(500),
      targetValue: z.string().trim().max(200).optional().nullable(),
      baselineValue: z.string().trim().max(200).optional().nullable(),
      baselineStatus: z.enum(BASELINE_STATUSES).optional(),
      firstChallenge: z.string().trim().max(500).optional().nullable(),
      studySchedule: studyScheduleInputSchema,
      diagnosticContext: diagnosticBriefSchema.optional().nullable(),
    })
    .superRefine((data, ctx) => {
      validateTargetDateInTimezone(
        data.targetDate,
        data.studySchedule.timezone,
        ctx,
        today,
      );

      const normalizedBaseline = normalizeOptionalText(data.baselineValue);
      if (data.baselineStatus === "recorded" && !normalizedBaseline) {
        ctx.addIssue({
          code: "custom",
          path: ["baselineValue"],
          message:
            "Baseline value is required when baseline status is recorded",
        });
      }
    })
    .transform((data) => {
      const rawBaselineValue = normalizeOptionalText(data.baselineValue);
      const baselineStatus: BaselineStatus =
        data.baselineStatus ?? (rawBaselineValue ? "recorded" : "pending");
      const baselineValue =
        baselineStatus === "pending" ? null : rawBaselineValue;
      const firstChallenge =
        normalizeOptionalText(data.firstChallenge) ??
        deriveDefaultFirstChallenge(data.outcome);

      return {
        outcome: data.outcome,
        targetDate: data.targetDate,
        currentLevel: normalizeOptionalText(data.currentLevel),
        successCriterion: data.successCriterion,
        targetValue: normalizeOptionalText(data.targetValue),
        baselineValue,
        baselineStatus,
        firstChallenge,
        studySchedule: data.studySchedule,
        diagnosticContext: normalizeDiagnosticBrief(data.diagnosticContext),
      };
    });
}

export const suggestGoalCriterionInputSchema = z.object({
  outcome: z.string().trim().min(1, "Outcome is required").max(500),
  currentLevel: z.string().trim().max(300).optional().nullable(),
  locale: z.enum(DIAGNOSTIC_LOCALES).default("en"),
});

export type SuggestGoalCriterionInput = z.input<
  typeof suggestGoalCriterionInputSchema
>;

export const createLearningGoalInputSchema =
  createLearningGoalInputSchemaForToday();

export type CreateLearningGoalInput = z.input<
  typeof createLearningGoalInputSchema
>;
export type ParsedLearningGoalInput = z.output<
  typeof createLearningGoalInputSchema
>;

export function updateLearningGoalInputSchemaForToday(today?: string) {
  return z
    .object({
      goalId: z.string().trim().min(1, "Goal ID is required"),
      targetDate: targetDateSchema,
      studySchedule: studyScheduleInputSchema,
      diagnosticContext: diagnosticBriefSchema.optional().nullable(),
    })
    .superRefine((data, ctx) => {
      validateTargetDateInTimezone(
        data.targetDate,
        data.studySchedule.timezone,
        ctx,
        today,
      );
    })
    .transform((data) => {
      if (data.diagnosticContext === undefined) {
        return {
          goalId: data.goalId,
          targetDate: data.targetDate,
          studySchedule: data.studySchedule,
        };
      }
      return {
        goalId: data.goalId,
        targetDate: data.targetDate,
        studySchedule: data.studySchedule,
        diagnosticContext: normalizeDiagnosticBrief(data.diagnosticContext),
      };
    });
}

export const updateLearningGoalInputSchema =
  updateLearningGoalInputSchemaForToday();

export type UpdateLearningGoalInput = z.input<
  typeof updateLearningGoalInputSchema
>;
export type ParsedUpdateLearningGoalInput = z.output<
  typeof updateLearningGoalInputSchema
>;

export const deleteLearningGoalInputSchema = z.object({
  goalId: z.string().trim().min(1, "Goal ID is required"),
});

export type DeleteLearningGoalInput = z.input<
  typeof deleteLearningGoalInputSchema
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
  diagnosticContext?: DiagnosticBrief | null;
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

export const goalFeasibilityResultSchema = z.object({
  isFeasible: z.boolean(),
  weeksRemaining: z.number().nonnegative(),
  weeklyMinutes: z.number().int().nonnegative(),
  totalAvailableHours: z.number().nonnegative(),
  minimumRecommendedHours: z.number().nonnegative(),
  reasonCode: z.enum(FEASIBILITY_REASON_CODES),
});

export const diagnosticMessageSchema = z.object({
  role: z.enum(DIAGNOSTIC_MESSAGE_ROLES),
  content: z.string().trim().min(1, "Message cannot be empty").max(4000),
});

export type DiagnosticMessage = z.infer<typeof diagnosticMessageSchema>;

export const diagnosticStudyScheduleUpdatesSchema = z.object({
  mondayMinutes: dailyMinutesSchema.optional(),
  tuesdayMinutes: dailyMinutesSchema.optional(),
  wednesdayMinutes: dailyMinutesSchema.optional(),
  thursdayMinutes: dailyMinutesSchema.optional(),
  fridayMinutes: dailyMinutesSchema.optional(),
  saturdayMinutes: dailyMinutesSchema.optional(),
  sundayMinutes: dailyMinutesSchema.optional(),
  timezone: z.string().optional(),
});

export type DiagnosticStudyScheduleUpdates = z.infer<
  typeof diagnosticStudyScheduleUpdatesSchema
>;

export const diagnosticDraftSchema = z.object({
  outcome: z.string().trim().max(500).optional().nullable(),
  targetDate: z.string().trim().max(32).optional().nullable(),
  currentLevel: z.string().trim().max(300).optional().nullable(),
  successCriterion: z.string().trim().max(500).optional().nullable(),
  targetValue: z.string().trim().max(200).optional().nullable(),
  baselineValue: z.string().trim().max(200).optional().nullable(),
  baselineStatus: z.enum(BASELINE_STATUSES).optional().nullable(),
  firstChallenge: z.string().trim().max(500).optional().nullable(),
  weeklyMinutes: z
    .number()
    .int()
    .min(0)
    .max(MAX_DAILY_MINUTES * 7)
    .optional()
    .nullable(),
  timezone: z.string().trim().max(100).optional().nullable(),
  studySchedule: diagnosticStudyScheduleUpdatesSchema.optional().nullable(),
  diagnosticContext: diagnosticBriefSchema.optional().nullable(),
});

export type DiagnosticDraft = z.infer<typeof diagnosticDraftSchema>;

export const diagnosticTurnRequestSchema = z.object({
  messages: z
    .array(diagnosticMessageSchema)
    .min(1, "At least one message is required")
    .max(40, "Conversation exceeds maximum turn limit"),
  draft: diagnosticDraftSchema.optional().default({}),
  locale: z.enum(DIAGNOSTIC_LOCALES),
});

export type DiagnosticTurnRequestInput = z.input<
  typeof diagnosticTurnRequestSchema
>;
export type DiagnosticTurnRequest = z.output<
  typeof diagnosticTurnRequestSchema
>;

export const diagnosticCoachDraftUpdatesSchema = z.object({
  outcome: z.string().optional(),
  targetDate: z.string().optional(),
  currentLevel: z.string().optional(),
  successCriterion: z.string().optional(),
  targetValue: z.string().optional(),
  baselineValue: z.string().optional(),
  baselineStatus: z.enum(BASELINE_STATUSES).optional(),
  firstChallenge: z.string().optional(),
  studySchedule: diagnosticStudyScheduleUpdatesSchema.optional(),
  diagnosticContext: diagnosticBriefSchema.optional().nullable(),
});

export type DiagnosticCoachDraftUpdates = z.infer<
  typeof diagnosticCoachDraftUpdatesSchema
>;

export const DAILY_MINUTE_KEYS = [
  "mondayMinutes",
  "tuesdayMinutes",
  "wednesdayMinutes",
  "thursdayMinutes",
  "fridayMinutes",
  "saturdayMinutes",
  "sundayMinutes",
] as const;

/**
 * Resolves effective weekly study minutes by merging `draftUpdates.studySchedule`
 * over `draft.studySchedule`, falling back to `draft.weeklyMinutes` when neither
 * supplies daily values.
 */
export function resolveEffectiveDiagnosticWeeklyMinutes(
  draft: DiagnosticDraft,
  draftUpdates?: DiagnosticCoachDraftUpdates,
): number | undefined {
  let hasDailyMinutes = false;
  let totalMinutes = 0;

  for (const key of DAILY_MINUTE_KEYS) {
    const dayMinutes =
      draftUpdates?.studySchedule?.[key] ?? draft.studySchedule?.[key];
    if (typeof dayMinutes === "number") {
      hasDailyMinutes = true;
      totalMinutes += dayMinutes;
    }
  }

  if (hasDailyMinutes) {
    return totalMinutes;
  }

  return draft.weeklyMinutes ?? undefined;
}

export const diagnosticCoachModelOutputSchema = z.object({
  reply: z.string().min(1),
  draftUpdates: diagnosticCoachDraftUpdatesSchema,
  feasibilityNote: z.string().optional(),
  readyToConfirm: z.boolean(),
});

export type DiagnosticCoachModelOutput = z.infer<
  typeof diagnosticCoachModelOutputSchema
>;

const diagnosticRawStudyScheduleUpdatesSchema = z.object({
  mondayMinutes: z.number().nullable(),
  tuesdayMinutes: z.number().nullable(),
  wednesdayMinutes: z.number().nullable(),
  thursdayMinutes: z.number().nullable(),
  fridayMinutes: z.number().nullable(),
  saturdayMinutes: z.number().nullable(),
  sundayMinutes: z.number().nullable(),
  timezone: z.string().nullable(),
});

const diagnosticRawDiagnosticContextSchema = z.object({
  toolsOrStack: z.array(z.string()).nullable(),
  blockers: z.array(z.string()).nullable(),
  studyPreferences: z.array(z.string()).nullable(),
  constraints: z.array(z.string()).nullable(),
  notes: z.string().nullable(),
});

const diagnosticCoachRawDraftUpdatesSchema = z.object({
  outcome: z.string().nullable(),
  targetDate: z.string().nullable(),
  currentLevel: z.string().nullable(),
  successCriterion: z.string().nullable(),
  targetValue: z.string().nullable(),
  baselineValue: z.string().nullable(),
  baselineStatus: z.enum(BASELINE_STATUSES).nullable(),
  firstChallenge: z.string().nullable(),
  studySchedule: diagnosticRawStudyScheduleUpdatesSchema.nullable(),
  diagnosticContext: diagnosticRawDiagnosticContextSchema.nullable(),
});

/**
 * OpenAI strict-JSON-Schema-compatible structured output schema for LLM turns.
 * Every object property is required and `.nullable()` instead of `.optional()`,
 * and numeric schedule minutes avoid integer/range constraints so provider decoding
 * cannot fail on floats before `normalizeCoachModelOutput` sanitizes them.
 */
export const diagnosticCoachRawModelOutputSchema = z.object({
  reply: z.string().min(1),
  draftUpdates: diagnosticCoachRawDraftUpdatesSchema,
  feasibilityNote: z.string().nullable(),
  readyToConfirm: z.boolean(),
});

export type DiagnosticCoachRawModelOutput = z.infer<
  typeof diagnosticCoachRawModelOutputSchema
>;

type DiagnosticRawStudyScheduleUpdates = z.infer<
  typeof diagnosticRawStudyScheduleUpdatesSchema
>;

function normalizeCoachStudySchedule(
  rawSchedule: DiagnosticRawStudyScheduleUpdates | null,
): DiagnosticStudyScheduleUpdates | undefined {
  if (!rawSchedule) {
    return undefined;
  }

  const normalized: DiagnosticStudyScheduleUpdates = {};
  for (const key of DAILY_MINUTE_KEYS) {
    const rawValue = rawSchedule[key];
    if (typeof rawValue === "number" && Number.isFinite(rawValue)) {
      normalized[key] = Math.min(
        MAX_DAILY_MINUTES,
        Math.max(0, Math.round(rawValue)),
      );
    }
  }

  const timezone = normalizeOptionalText(rawSchedule.timezone);
  if (timezone) {
    normalized.timezone = timezone;
  }

  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

const DRAFT_UPDATE_TEXT_KEYS = [
  "outcome",
  "targetDate",
  "currentLevel",
  "successCriterion",
  "targetValue",
  "baselineValue",
  "firstChallenge",
] as const;

/**
 * Sanitizes raw strict-JSON-Schema LLM output into `DiagnosticCoachModelOutput`:
 * omits `null`/blank fields, trims strings, and rounds/clamps daily study minutes
 * into `0..MAX_DAILY_MINUTES`.
 */
export function normalizeCoachModelOutput(
  raw: DiagnosticCoachRawModelOutput,
): DiagnosticCoachModelOutput {
  const draftUpdates: DiagnosticCoachDraftUpdates = {};
  for (const key of DRAFT_UPDATE_TEXT_KEYS) {
    const normalizedText = normalizeOptionalText(raw.draftUpdates[key]);
    if (normalizedText) {
      draftUpdates[key] = normalizedText;
    }
  }

  if (raw.draftUpdates.baselineStatus !== null) {
    draftUpdates.baselineStatus = raw.draftUpdates.baselineStatus;
  }

  const studySchedule = normalizeCoachStudySchedule(
    raw.draftUpdates.studySchedule,
  );
  if (studySchedule) {
    draftUpdates.studySchedule = studySchedule;
  }

  const diagnosticContext = normalizeDiagnosticBrief(
    raw.draftUpdates.diagnosticContext,
  );
  if (diagnosticContext) {
    draftUpdates.diagnosticContext = diagnosticContext;
  }

  const feasibilityNote = normalizeOptionalText(raw.feasibilityNote);

  return {
    reply: raw.reply,
    draftUpdates,
    ...(feasibilityNote ? { feasibilityNote } : {}),
    readyToConfirm: raw.readyToConfirm,
  };
}

export const diagnosticTurnResponseSchema = z.object({
  ok: z.literal(true),
  reply: z.string().min(1),
  draftUpdates: diagnosticCoachDraftUpdatesSchema,
  feasibilityNote: z.string().optional(),
  readyToConfirm: z.boolean(),
  feasibility: goalFeasibilityResultSchema.optional(),
  meta: z.object({
    provider: aiProviderSchema,
    model: z.string().min(1),
    durationMs: z.number().int().nonnegative(),
  }),
});

export type DiagnosticTurnResponse = z.infer<
  typeof diagnosticTurnResponseSchema
>;
