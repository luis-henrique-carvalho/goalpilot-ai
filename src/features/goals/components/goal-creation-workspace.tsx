"use client";

import {
  type FormEvent,
  type ReactNode,
  useState,
  useSyncExternalStore,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "@/components/ui/toast";
import {
  DiagnosticCoachPanel,
  type DiagnosticCoachTurnOutcome,
} from "@/features/goals/components/diagnostic-coach-panel";
import { GoalSummaryCard } from "@/features/goals/components/goal-summary-card";
import type { DiagnosticTurnFetcher } from "@/features/goals/diagnostic-coach-client";
import {
  buildDiagnosticDraftPayload,
  hasRequiredGoalSummaryFields,
  mergeCoachDraftUpdates,
} from "@/features/goals/diagnostic-draft-utils";
import {
  addDaysToCalendarDate,
  applyBalancedWeekdaySchedule,
  buildCreateGoalPayload,
  focusFirstInvalidGoalField,
  type GoalDraftValues,
  type GoalFormErrors,
  validateGoalPayload,
} from "@/features/goals/goal-date-utils";
import {
  calculateWeeklyMinutes,
  evaluateGoalFeasibility,
  getLocalIsoDate,
  isValidIanaTimeZone,
  isValidIsoCalendarDate,
  type StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import { createLearningGoalAction } from "@/features/goals/server/goals.actions";
import { useRouter } from "@/i18n/navigation";
import { resolveAppLocale } from "@/i18n/routing";

const emptySubscribe = () => () => {};

function getBrowserTimezoneSnapshot(): string {
  try {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return detected && isValidIanaTimeZone(detected) ? detected : "UTC";
  } catch {
    return "UTC";
  }
}

function buildInitialDraft(
  initialSchedule: StudyScheduleDTO | null,
): GoalDraftValues {
  return {
    outcome: "",
    targetDate: "",
    currentLevel: "",
    successCriterion: "",
    targetValue: "",
    baselineValue: "",
    firstChallenge: "",
    studySchedule: initialSchedule
      ? {
          timezone: initialSchedule.timezone,
          mondayMinutes: initialSchedule.mondayMinutes,
          tuesdayMinutes: initialSchedule.tuesdayMinutes,
          wednesdayMinutes: initialSchedule.wednesdayMinutes,
          thursdayMinutes: initialSchedule.thursdayMinutes,
          fridayMinutes: initialSchedule.fridayMinutes,
          saturdayMinutes: initialSchedule.saturdayMinutes,
          sundayMinutes: initialSchedule.sundayMinutes,
        }
      : {
          timezone: "",
          mondayMinutes: 0,
          tuesdayMinutes: 0,
          wednesdayMinutes: 0,
          thursdayMinutes: 0,
          fridayMinutes: 0,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
  };
}

export interface GoalCreationWorkspaceProps {
  initialStudySchedule: StudyScheduleDTO | null;
  coachPanel?: ReactNode;
  requestDiagnosticTurn?: DiagnosticTurnFetcher;
}

/**
 * Interactive Diagnostic Coach + live editable Learning Goal and Study Schedule workspace.
 */
export function GoalCreationWorkspace({
  initialStudySchedule,
  coachPanel,
  requestDiagnosticTurn,
}: GoalCreationWorkspaceProps) {
  const router = useRouter();
  const locale = resolveAppLocale(useLocale());
  const tErrors = useTranslations("Goals.errors");
  const tToast = useTranslations("Goals.toast");

  const browserTimezone = useSyncExternalStore(
    emptySubscribe,
    getBrowserTimezoneSnapshot,
    () => "",
  );
  const [draft, setDraft] = useState<GoalDraftValues>(() =>
    buildInitialDraft(initialStudySchedule),
  );
  const [timezoneEdited, setTimezoneEdited] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<GoalFormErrors>({});
  const [serverError, setServerError] = useState<{
    message: string;
    isForbidden: boolean;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [hasCoachSynced, setHasCoachSynced] = useState(false);
  const [coachReadyToConfirm, setCoachReadyToConfirm] = useState(false);
  const [coachFeasibilityNote, setCoachFeasibilityNote] = useState<
    string | null
  >(null);

  const resolvedTimezone = timezoneEdited
    ? draft.studySchedule.timezone
    : draft.studySchedule.timezone || browserTimezone;
  const effectiveSchedule = {
    ...draft.studySchedule,
    timezone: resolvedTimezone,
  };
  const weeklyMinutes = calculateWeeklyMinutes(effectiveSchedule);
  const feasibility = evaluateGoalFeasibility({
    targetDate: draft.targetDate,
    weeklyMinutes,
    today: getLocalIsoDate(resolvedTimezone || "UTC"),
  });
  const showFeasibilityAlert =
    !feasibility.isFeasible &&
    (isValidIsoCalendarDate(draft.targetDate) || submitAttempted);
  const isSummaryReady =
    coachReadyToConfirm ||
    hasRequiredGoalSummaryFields(draft, weeklyMinutes, resolvedTimezone);
  const diagnosticDraft = buildDiagnosticDraftPayload(
    draft,
    weeklyMinutes,
    resolvedTimezone,
  );

  function clearFieldError(key: keyof GoalFormErrors) {
    setFieldErrors((prev) =>
      prev[key] ? { ...prev, [key]: undefined } : prev,
    );
  }

  function handleExtendDeadline() {
    const nextDate = addDaysToCalendarDate(
      draft.targetDate,
      28,
      resolvedTimezone || "UTC",
    );
    setDraft((prev) => ({ ...prev, targetDate: nextDate }));
    clearFieldError("targetDate");
  }

  function handleApplyBalancedSchedule() {
    setDraft((prev) => ({
      ...prev,
      studySchedule: applyBalancedWeekdaySchedule(
        prev.studySchedule,
        weeklyMinutes,
      ),
    }));
    clearFieldError("weeklyMinutes");
  }

  function handleFieldChange<
    K extends keyof Omit<GoalDraftValues, "studySchedule">,
  >(field: K, value: GoalDraftValues[K]) {
    setDraft((prev) => ({ ...prev, [field]: value }));
    if (
      field === "outcome" ||
      field === "targetDate" ||
      field === "successCriterion" ||
      field === "firstChallenge"
    ) {
      clearFieldError(field);
    }
  }

  function handleScheduleChange(
    nextSchedule: GoalDraftValues["studySchedule"],
  ) {
    if (nextSchedule.timezone !== resolvedTimezone) {
      setTimezoneEdited(true);
      clearFieldError("timezone");
    }
    if (calculateWeeklyMinutes(nextSchedule) > 0) {
      clearFieldError("weeklyMinutes");
    }
    setDraft((prev) => ({ ...prev, studySchedule: nextSchedule }));
  }

  function handleCoachResult(outcome: DiagnosticCoachTurnOutcome) {
    setDraft((prev) => mergeCoachDraftUpdates(prev, outcome.draftUpdates));
    setHasCoachSynced(true);
    setCoachReadyToConfirm(outcome.readyToConfirm);
    setCoachFeasibilityNote(outcome.feasibilityNote?.trim() || null);
    setFieldErrors((prev) => ({
      ...prev,
      outcome: outcome.draftUpdates.outcome?.trim() ? undefined : prev.outcome,
      targetDate: outcome.draftUpdates.targetDate?.trim()
        ? undefined
        : prev.targetDate,
      successCriterion: outcome.draftUpdates.successCriterion?.trim()
        ? undefined
        : prev.successCriterion,
      firstChallenge: outcome.draftUpdates.firstChallenge?.trim()
        ? undefined
        : prev.firstChallenge,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitAttempted(true);
    setServerError(null);

    const payload = buildCreateGoalPayload({
      ...draft,
      studySchedule: effectiveSchedule,
    });
    const validationErrors = validateGoalPayload(payload, (key) =>
      tErrors(key),
    );

    if (validationErrors) {
      setFieldErrors(validationErrors);
      focusFirstInvalidGoalField(validationErrors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const result = await createLearningGoalAction(payload);
      if (!result.ok) {
        setServerError({
          message: tErrors(result.errorCode),
          isForbidden: result.errorCode === "FORBIDDEN",
        });
        return;
      }
      toast.add({ type: "success", title: tToast("created") });
      router.push("/dashboard");
      router.refresh();
    } catch {
      setServerError({ message: tErrors("GENERIC"), isForbidden: false });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      <div className="min-w-0 lg:col-span-5">
        {coachPanel ?? (
          <DiagnosticCoachPanel
            locale={locale}
            draft={diagnosticDraft}
            feasibilityNote={coachFeasibilityNote}
            readyToConfirm={isSummaryReady}
            onCoachResult={handleCoachResult}
            requestTurn={requestDiagnosticTurn}
          />
        )}
      </div>

      <GoalSummaryCard
        className="min-w-0 lg:col-span-7"
        draft={draft}
        effectiveSchedule={effectiveSchedule}
        fieldErrors={fieldErrors}
        serverError={serverError}
        feasibility={feasibility}
        showFeasibilityAlert={showFeasibilityAlert}
        isSubmitting={isSubmitting}
        hasCoachSynced={hasCoachSynced}
        isSummaryReady={isSummaryReady}
        onFieldChange={handleFieldChange}
        onScheduleChange={handleScheduleChange}
        onExtendDeadline={handleExtendDeadline}
        onApplyBalancedSchedule={handleApplyBalancedSchedule}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
