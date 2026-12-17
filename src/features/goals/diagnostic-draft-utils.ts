import type { GoalDraftValues } from "@/features/goals/goal-date-utils";
import {
  DAILY_MINUTE_KEYS,
  DIAGNOSTIC_BRIEF_LIST_KEYS,
  MAX_DAILY_MINUTES,
  getLocalIsoDate,
  isValidIanaTimeZone,
  isValidIsoCalendarDate,
  normalizeDiagnosticBrief,
  type DiagnosticBrief,
  type DiagnosticCoachDraftUpdates,
  type DiagnosticDraft,
} from "@/features/goals/goals.schemas";

const TEXT_DRAFT_FIELDS = [
  "outcome",
  "currentLevel",
  "successCriterion",
  "targetValue",
  "firstChallenge",
] as const;

function pickNonEmptyTrimmed(value: string | undefined): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function clampDailyMinutes(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(MAX_DAILY_MINUTES, Math.max(0, Math.round(value)));
}

function mergeDiagnosticBrief(
  current: DiagnosticBrief | null | undefined,
  incoming: DiagnosticBrief | null | undefined,
): DiagnosticBrief | null | undefined {
  const normalizedIncoming = normalizeDiagnosticBrief(incoming);
  if (!normalizedIncoming) {
    return current;
  }

  const normalizedCurrent = normalizeDiagnosticBrief(current);
  if (!normalizedCurrent) {
    return normalizedIncoming;
  }

  const merged: DiagnosticBrief = {
    toolsOrStack: normalizedCurrent.toolsOrStack,
    blockers: normalizedCurrent.blockers,
    studyPreferences: normalizedCurrent.studyPreferences,
    constraints: normalizedCurrent.constraints,
    notes: normalizedIncoming.notes ?? normalizedCurrent.notes,
  };

  for (const key of DIAGNOSTIC_BRIEF_LIST_KEYS) {
    if (normalizedIncoming[key].length > 0) {
      merged[key] = normalizedIncoming[key];
    }
  }

  return merged;
}

/**
 * Merges partial Coach `draftUpdates` into editable `GoalDraftValues` without clobbering untouched fields.
 */
export function mergeCoachDraftUpdates(
  current: GoalDraftValues,
  updates: DiagnosticCoachDraftUpdates,
): GoalDraftValues {
  const next: GoalDraftValues = { ...current };

  for (const field of TEXT_DRAFT_FIELDS) {
    const updated = pickNonEmptyTrimmed(updates[field]);
    if (updated !== null) {
      next[field] = updated;
    }
  }

  const nextTargetDate = pickNonEmptyTrimmed(updates.targetDate);
  if (nextTargetDate !== null && isValidIsoCalendarDate(nextTargetDate)) {
    next.targetDate = nextTargetDate;
  }

  const nextBaseline = pickNonEmptyTrimmed(updates.baselineValue);
  if (nextBaseline !== null) {
    next.baselineValue = nextBaseline;
  } else if (
    updates.baselineStatus === "pending" &&
    updates.baselineValue === ""
  ) {
    next.baselineValue = "";
  }

  if (updates.studySchedule) {
    const nextSchedule = { ...current.studySchedule };
    for (const day of DAILY_MINUTE_KEYS) {
      const value = updates.studySchedule[day];
      if (typeof value === "number" && Number.isFinite(value)) {
        nextSchedule[day] = clampDailyMinutes(value);
      }
    }

    const nextTimezone = pickNonEmptyTrimmed(updates.studySchedule.timezone);
    if (nextTimezone !== null && isValidIanaTimeZone(nextTimezone)) {
      nextSchedule.timezone = nextTimezone;
    }

    next.studySchedule = nextSchedule;
  }

  const nextDiagnosticContext = mergeDiagnosticBrief(
    current.diagnosticContext,
    updates.diagnosticContext,
  );
  if (nextDiagnosticContext !== undefined) {
    next.diagnosticContext = nextDiagnosticContext;
  }

  return next;
}

/**
 * Serializes current workspace draft state into the `DiagnosticDraft` snapshot sent to `/api/diagnostic`.
 */
export function buildDiagnosticDraftPayload(
  draft: GoalDraftValues,
  weeklyMinutes: number,
  timezone: string,
): DiagnosticDraft {
  const baselineValue = pickNonEmptyTrimmed(draft.baselineValue);
  const resolvedTimezone = pickNonEmptyTrimmed(timezone);
  const studySchedule = {
    mondayMinutes: clampDailyMinutes(draft.studySchedule.mondayMinutes),
    tuesdayMinutes: clampDailyMinutes(draft.studySchedule.tuesdayMinutes),
    wednesdayMinutes: clampDailyMinutes(draft.studySchedule.wednesdayMinutes),
    thursdayMinutes: clampDailyMinutes(draft.studySchedule.thursdayMinutes),
    fridayMinutes: clampDailyMinutes(draft.studySchedule.fridayMinutes),
    saturdayMinutes: clampDailyMinutes(draft.studySchedule.saturdayMinutes),
    sundayMinutes: clampDailyMinutes(draft.studySchedule.sundayMinutes),
    ...(resolvedTimezone ? { timezone: resolvedTimezone } : {}),
  };
  const diagnosticContext = normalizeDiagnosticBrief(draft.diagnosticContext);

  return {
    outcome: pickNonEmptyTrimmed(draft.outcome),
    targetDate: pickNonEmptyTrimmed(draft.targetDate),
    currentLevel: pickNonEmptyTrimmed(draft.currentLevel),
    successCriterion: pickNonEmptyTrimmed(draft.successCriterion),
    targetValue: pickNonEmptyTrimmed(draft.targetValue),
    baselineValue,
    baselineStatus: baselineValue ? "recorded" : "pending",
    firstChallenge: pickNonEmptyTrimmed(draft.firstChallenge),
    weeklyMinutes: Math.max(0, Math.round(weeklyMinutes)),
    timezone: resolvedTimezone,
    studySchedule,
    ...(diagnosticContext ? { diagnosticContext } : {}),
  };
}

/**
 * Returns true when all required Learning Goal summary and Study Schedule fields are populated and targetDate is in the future.
 */
export function hasRequiredGoalSummaryFields(
  draft: GoalDraftValues,
  weeklyMinutes: number,
  timezone: string,
  today?: string,
): boolean {
  if (!isValidIanaTimeZone(timezone)) {
    return false;
  }

  const trimmedDate = draft.targetDate.trim();
  const resolvedToday = today ?? getLocalIsoDate(timezone);

  return (
    draft.outcome.trim().length > 0 &&
    isValidIsoCalendarDate(trimmedDate) &&
    trimmedDate > resolvedToday &&
    draft.successCriterion.trim().length > 0 &&
    draft.firstChallenge.trim().length > 0 &&
    weeklyMinutes > 0
  );
}
