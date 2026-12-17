import {
  getLocalIsoDate,
  isValidIanaTimeZone,
  isValidIsoCalendarDate,
  type CreateLearningGoalInput,
  type DailyMinutesFields,
  type StudyScheduleDTO,
  type StudyScheduleInput,
} from "@/features/goals/goals.schemas";

export type WizardDayKey =
  "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export type WizardLevelKey = "beginner" | "practicing" | "intermediate";

export type WizardHorizonMonths = 2 | 3 | 6;

export interface WizardDraftState {
  outcome: string;
  level: WizardLevelKey;
  selectedDays: WizardDayKey[];
  minutesPerSession: number;
  horizonMode: "months" | "custom";
  targetMonths: WizardHorizonMonths;
  customTargetDate: string;
  timezone: string;
  successCriterion: string;
}

export const WIZARD_DAY_FIELDS: ReadonlyArray<{
  key: WizardDayKey;
  field: keyof DailyMinutesFields;
  labelKey:
    | "monday"
    | "tuesday"
    | "wednesday"
    | "thursday"
    | "friday"
    | "saturday"
    | "sunday";
}> = [
  { key: "mon", field: "mondayMinutes", labelKey: "monday" },
  { key: "tue", field: "tuesdayMinutes", labelKey: "tuesday" },
  { key: "wed", field: "wednesdayMinutes", labelKey: "wednesday" },
  { key: "thu", field: "thursdayMinutes", labelKey: "thursday" },
  { key: "fri", field: "fridayMinutes", labelKey: "friday" },
  { key: "sat", field: "saturdayMinutes", labelKey: "saturday" },
  { key: "sun", field: "sundayMinutes", labelKey: "sunday" },
];

export const WIZARD_MINUTE_PRESETS = [30, 45, 60] as const;
export const WIZARD_HORIZON_MONTHS: readonly WizardHorizonMonths[] = [2, 3, 6];

export function detectBrowserTimezone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return resolved && isValidIanaTimeZone(resolved) ? resolved : "UTC";
  } catch {
    return "UTC";
  }
}

export function addMonthsToCalendarDate(
  isoDate: string,
  months: number,
): string {
  const baseIso = isValidIsoCalendarDate(isoDate)
    ? isoDate
    : getLocalIsoDate("UTC");
  const [year, month, day] = baseIso.split("-").map(Number);
  const targetMonthIndex = month - 1 + months;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfMonth = new Date(
    Date.UTC(targetYear, normalizedMonth + 1, 0),
  ).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfMonth);
  return `${String(targetYear).padStart(4, "0")}-${String(normalizedMonth + 1).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

export function buildInitialWizardDraft(
  initialSchedule: StudyScheduleDTO | null,
  fallbackTimezone = "UTC",
): WizardDraftState {
  const resolvedZone =
    initialSchedule && isValidIanaTimeZone(initialSchedule.timezone)
      ? initialSchedule.timezone
      : isValidIanaTimeZone(fallbackTimezone)
        ? fallbackTimezone
        : "UTC";

  const activeDays = initialSchedule
    ? WIZARD_DAY_FIELDS.filter(({ field }) => initialSchedule[field] > 0)
    : [];
  const selectedDays: WizardDayKey[] =
    activeDays.length > 0
      ? activeDays.map(({ key }) => key)
      : ["tue", "thu", "sat"];
  const avgMinutes =
    activeDays.length > 0 && initialSchedule
      ? Math.round(initialSchedule.weeklyMinutes / activeDays.length)
      : 45;
  const minutesPerSession = Math.max(15, Math.min(720, avgMinutes));
  const todayIso = getLocalIsoDate(resolvedZone);

  return {
    outcome: "",
    level: "practicing",
    selectedDays,
    minutesPerSession,
    horizonMode: "months",
    targetMonths: 3,
    customTargetDate: addMonthsToCalendarDate(todayIso, 3),
    timezone: resolvedZone,
    successCriterion: "",
  };
}

export function resolveWizardTargetDate(
  draft: WizardDraftState,
  todayIso?: string,
): string {
  const resolvedToday = todayIso ?? getLocalIsoDate(draft.timezone);
  if (draft.horizonMode === "custom") {
    return draft.customTargetDate.trim();
  }
  return addMonthsToCalendarDate(resolvedToday, draft.targetMonths);
}

export function wizardDraftToStudyScheduleInput(
  draft: WizardDraftState,
): StudyScheduleInput {
  const activeSet = new Set(draft.selectedDays);
  const minutes = Math.max(
    1,
    Math.min(720, Math.round(draft.minutesPerSession)),
  );

  return {
    timezone: isValidIanaTimeZone(draft.timezone) ? draft.timezone : "UTC",
    mondayMinutes: activeSet.has("mon") ? minutes : 0,
    tuesdayMinutes: activeSet.has("tue") ? minutes : 0,
    wednesdayMinutes: activeSet.has("wed") ? minutes : 0,
    thursdayMinutes: activeSet.has("thu") ? minutes : 0,
    fridayMinutes: activeSet.has("fri") ? minutes : 0,
    saturdayMinutes: activeSet.has("sat") ? minutes : 0,
    sundayMinutes: activeSet.has("sun") ? minutes : 0,
  };
}

export function buildWizardCreateGoalPayload(
  draft: WizardDraftState,
  currentLevelLabel: string,
  todayIso?: string,
): CreateLearningGoalInput {
  return {
    outcome: draft.outcome.trim(),
    targetDate: resolveWizardTargetDate(draft, todayIso),
    currentLevel: currentLevelLabel.trim() || null,
    successCriterion: draft.successCriterion.trim(),
    baselineStatus: "pending",
    baselineValue: null,
    studySchedule: wizardDraftToStudyScheduleInput(draft),
  };
}
