import type { GoalDraftValues } from "@/features/goals/goal-date-utils";
import {
  isValidIanaTimeZone,
  isValidIsoCalendarDate,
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
    timezone: pickNonEmptyTrimmed(timezone),
  };
}

/**
 * Returns true when all required Learning Goal summary and Study Schedule fields are populated.
 */
export function hasRequiredGoalSummaryFields(
  draft: GoalDraftValues,
  weeklyMinutes: number,
  timezone: string,
): boolean {
  return (
    draft.outcome.trim().length > 0 &&
    isValidIsoCalendarDate(draft.targetDate.trim()) &&
    draft.successCriterion.trim().length > 0 &&
    draft.firstChallenge.trim().length > 0 &&
    weeklyMinutes > 0 &&
    isValidIanaTimeZone(timezone)
  );
}
