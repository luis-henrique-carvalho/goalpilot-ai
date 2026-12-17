import {
  createLearningGoalInputSchema,
  getLocalIsoDate,
  isValidIsoCalendarDate,
  normalizeDiagnosticBrief,
  updateLearningGoalInputSchema,
  type CreateLearningGoalInput,
  type DailyMinutesFields,
  type DiagnosticBrief,
  type StudyScheduleDTO,
  type StudyScheduleInput,
  type UpdateLearningGoalInput,
} from "@/features/goals/goals.schemas";

export const COMMON_TIMEZONES = [
  "America/Sao_Paulo",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Lisbon",
  "Europe/Berlin",
  "Europe/Paris",
  "Asia/Tokyo",
  "UTC",
] as const;

export const STUDY_SCHEDULE_DAYS: ReadonlyArray<{
  field: keyof DailyMinutesFields;
  dayKey:
    | "monday"
    | "tuesday"
    | "wednesday"
    | "thursday"
    | "friday"
    | "saturday"
    | "sunday";
}> = [
  { field: "mondayMinutes", dayKey: "monday" },
  { field: "tuesdayMinutes", dayKey: "tuesday" },
  { field: "wednesdayMinutes", dayKey: "wednesday" },
  { field: "thursdayMinutes", dayKey: "thursday" },
  { field: "fridayMinutes", dayKey: "friday" },
  { field: "saturdayMinutes", dayKey: "saturday" },
  { field: "sundayMinutes", dayKey: "sunday" },
];

/**
 * Formats an ISO calendar date (`YYYY-MM-DD`) in UTC so calendar dates never drift across local timezones.
 */
export function formatCalendarDate(isoDate: string, locale: string): string {
  if (!isValidIsoCalendarDate(isoDate)) {
    return isoDate;
  }

  const [year, month, day] = isoDate.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(utcDate);
}

/**
 * Adds a whole number of calendar days to an ISO `YYYY-MM-DD` date (or today in the given timezone if empty/invalid).
 */
export function addDaysToCalendarDate(
  isoDate: string,
  days: number,
  timezone = "UTC",
): string {
  const baseIso = isValidIsoCalendarDate(isoDate)
    ? isoDate
    : getLocalIsoDate(timezone);
  const [year, month, day] = baseIso.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  const nextYear = String(next.getUTCFullYear()).padStart(4, "0");
  const nextMonth = String(next.getUTCMonth() + 1).padStart(2, "0");
  const nextDay = String(next.getUTCDate()).padStart(2, "0");
  return `${nextYear}-${nextMonth}-${nextDay}`;
}

/**
 * Formats total weekly minutes as decimal hours (up to 1 decimal place).
 */
export function formatMinutesAsHours(minutes: number): string {
  return String(Number((Math.max(0, minutes) / 60).toFixed(1)));
}

export interface GoalDraftValues {
  outcome: string;
  targetDate: string;
  currentLevel: string;
  successCriterion: string;
  targetValue: string;
  baselineValue: string;
  firstChallenge: string;
  studySchedule: StudyScheduleInput;
  diagnosticContext?: DiagnosticBrief | null;
}

export interface GoalFormErrors {
  outcome?: string;
  targetDate?: string;
  successCriterion?: string;
  firstChallenge?: string;
  timezone?: string;
  weeklyMinutes?: string;
}

export interface GoalErrorMessages {
  outcomeRequired: string;
  targetDateInvalid: string;
  targetDateFuture: string;
  successCriterionRequired: string;
  firstChallengeRequired: string;
  timezoneRequired: string;
  weeklyMinutesPositive: string;
}

/**
 * Builds the `CreateLearningGoalInput` payload from editable draft state.
 */
export function buildCreateGoalPayload(
  draft: GoalDraftValues,
): CreateLearningGoalInput {
  const hasBaseline = draft.baselineValue.trim().length > 0;
  const diagnosticContext = normalizeDiagnosticBrief(draft.diagnosticContext);
  return {
    outcome: draft.outcome,
    targetDate: draft.targetDate,
    currentLevel: draft.currentLevel || null,
    successCriterion: draft.successCriterion,
    targetValue: draft.targetValue || null,
    baselineValue: draft.baselineValue || null,
    baselineStatus: hasBaseline ? "recorded" : "pending",
    firstChallenge: draft.firstChallenge,
    studySchedule: draft.studySchedule,
    ...(diagnosticContext ? { diagnosticContext } : {}),
  };
}

/**
 * Builds the `UpdateLearningGoalInput` payload, including `diagnosticContext` when populated or cleared from an existing brief.
 */
export function buildUpdateGoalPayload(params: {
  goalId: string;
  targetDate: string;
  studySchedule: StudyScheduleInput;
  diagnosticContext: DiagnosticBrief | null | undefined;
  initialDiagnosticContext?: DiagnosticBrief | null;
}): UpdateLearningGoalInput {
  const initialBrief = normalizeDiagnosticBrief(
    params.initialDiagnosticContext,
  );
  const nextBrief = normalizeDiagnosticBrief(params.diagnosticContext);
  const shouldIncludeBrief = nextBrief !== null || initialBrief !== null;

  return {
    goalId: params.goalId,
    targetDate: params.targetDate,
    studySchedule: params.studySchedule,
    ...(shouldIncludeBrief ? { diagnosticContext: nextBrief } : {}),
  };
}

export interface EditGoalFormErrors {
  targetDate?: string;
  timezone?: string;
  weeklyMinutes?: string;
}

/**
 * Converts a persisted `StudyScheduleDTO` (or null) into an editable `StudyScheduleInput`.
 */
export function toStudyScheduleInput(
  schedule: StudyScheduleDTO | null,
  fallbackTimezone = "",
): StudyScheduleInput {
  if (!schedule) {
    return {
      timezone: fallbackTimezone,
      mondayMinutes: 0,
      tuesdayMinutes: 0,
      wednesdayMinutes: 0,
      thursdayMinutes: 0,
      fridayMinutes: 0,
      saturdayMinutes: 0,
      sundayMinutes: 0,
    };
  }

  return {
    timezone: schedule.timezone,
    mondayMinutes: schedule.mondayMinutes,
    tuesdayMinutes: schedule.tuesdayMinutes,
    wednesdayMinutes: schedule.wednesdayMinutes,
    thursdayMinutes: schedule.thursdayMinutes,
    fridayMinutes: schedule.fridayMinutes,
    saturdayMinutes: schedule.saturdayMinutes,
    sundayMinutes: schedule.sundayMinutes,
  };
}

function applyScheduleValidationIssue(
  errors: Pick<GoalFormErrors, "timezone" | "weeklyMinutes">,
  nestedPath: PropertyKey | undefined,
  tError: (key: keyof GoalErrorMessages) => string,
): void {
  if (nestedPath === "timezone" && !errors.timezone) {
    errors.timezone = tError("timezoneRequired");
  } else if (nestedPath !== "timezone" && !errors.weeklyMinutes) {
    errors.weeklyMinutes = tError("weeklyMinutesPositive");
  }
}

/**
 * Validates a goal creation payload against `createLearningGoalInputSchema` and maps issues to localized strings.
 */
export function validateGoalPayload(
  payload: CreateLearningGoalInput,
  tError: (key: keyof GoalErrorMessages) => string,
): GoalFormErrors | null {
  const parsed = createLearningGoalInputSchema.safeParse(payload);
  if (parsed.success) {
    return null;
  }

  const errors: GoalFormErrors = {};
  for (const issue of parsed.error.issues) {
    const [root, nested] = issue.path;
    if (root === "outcome" && !errors.outcome) {
      errors.outcome = tError("outcomeRequired");
    } else if (root === "targetDate" && !errors.targetDate) {
      errors.targetDate = isValidIsoCalendarDate(payload.targetDate)
        ? tError("targetDateFuture")
        : tError("targetDateInvalid");
    } else if (root === "successCriterion" && !errors.successCriterion) {
      errors.successCriterion = tError("successCriterionRequired");
    } else if (root === "firstChallenge" && !errors.firstChallenge) {
      errors.firstChallenge = tError("firstChallengeRequired");
    } else if (root === "studySchedule") {
      applyScheduleValidationIssue(errors, nested, tError);
    }
  }
  return errors;
}

/**
 * Validates a goal edit payload against `updateLearningGoalInputSchema` and maps issues to localized strings.
 */
export function validateUpdateGoalPayload(
  payload: UpdateLearningGoalInput,
  tError: (key: keyof GoalErrorMessages) => string,
): EditGoalFormErrors | null {
  const parsed = updateLearningGoalInputSchema.safeParse(payload);
  if (parsed.success) {
    return null;
  }

  const errors: EditGoalFormErrors = {};
  for (const issue of parsed.error.issues) {
    const [root, nested] = issue.path;
    if (root === "targetDate" && !errors.targetDate) {
      errors.targetDate = isValidIsoCalendarDate(payload.targetDate)
        ? tError("targetDateFuture")
        : tError("targetDateInvalid");
    } else if (root === "studySchedule") {
      applyScheduleValidationIssue(errors, nested, tError);
    }
  }
  return errors;
}

/**
 * Maps a Server Action mutation error code into a localized banner message and upgrade flag.
 */
export function mapGoalMutationServerError<TCode extends string>(
  errorCode: TCode,
  tError: (key: TCode | "FORBIDDEN_MUTATION") => string,
): { message: string; isForbidden: boolean } {
  const isForbidden = errorCode === "FORBIDDEN";
  return {
    message: isForbidden ? tError("FORBIDDEN_MUTATION") : tError(errorCode),
    isForbidden,
  };
}

/**
 * Focuses the first invalid control inside the Edit Learning Goal dialog in DOM order.
 */
export function focusFirstInvalidEditGoalField(
  errors: EditGoalFormErrors,
  domIds: { targetDate: string; weeklyMinutes: string; timezone: string },
): void {
  const orderedKeys: Array<keyof EditGoalFormErrors> = [
    "targetDate",
    "weeklyMinutes",
    "timezone",
  ];
  for (const key of orderedKeys) {
    if (errors[key]) {
      document.getElementById(domIds[key])?.focus();
      break;
    }
  }
}

const FIELD_DOM_IDS: Record<keyof GoalFormErrors, string> = {
  outcome: "goal-outcome",
  targetDate: "goal-target-date",
  successCriterion: "goal-success-criterion",
  firstChallenge: "goal-first-challenge",
  timezone: "goal-timezone",
  weeklyMinutes: "study-schedule-monday",
};

/**
 * Focuses the first invalid goal creation form control in DOM order.
 */
export function focusFirstInvalidGoalField(errors: GoalFormErrors): void {
  const orderedKeys: Array<keyof GoalFormErrors> = [
    "outcome",
    "targetDate",
    "successCriterion",
    "firstChallenge",
    "weeklyMinutes",
    "timezone",
  ];
  for (const key of orderedKeys) {
    if (errors[key]) {
      document.getElementById(FIELD_DOM_IDS[key])?.focus();
      break;
    }
  }
}

/**
 * Applies a balanced weekday Study Schedule preset (30 min/day if 0, 60 min/day otherwise).
 */
export function applyBalancedWeekdaySchedule(
  schedule: StudyScheduleInput,
  currentWeeklyMinutes: number,
): StudyScheduleInput {
  const targetDailyMinutes = currentWeeklyMinutes === 0 ? 30 : 60;
  return {
    ...schedule,
    mondayMinutes: Math.max(schedule.mondayMinutes, targetDailyMinutes),
    tuesdayMinutes: Math.max(schedule.tuesdayMinutes, targetDailyMinutes),
    wednesdayMinutes: Math.max(schedule.wednesdayMinutes, targetDailyMinutes),
    thursdayMinutes: Math.max(schedule.thursdayMinutes, targetDailyMinutes),
    fridayMinutes: Math.max(schedule.fridayMinutes, targetDailyMinutes),
  };
}
