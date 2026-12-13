"use client";

import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  toStudyScheduleInput,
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
  type CreateLearningGoalInput,
  type StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import { createLearningGoalAction } from "@/features/goals/server/goals.actions";
import { useRouter } from "@/i18n/navigation";
import { resolveAppLocale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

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
    studySchedule: toStudyScheduleInput(initialSchedule),
  };
}

function applyCoachOutcomeErrors(
  prev: GoalFormErrors,
  updates: DiagnosticCoachTurnOutcome["draftUpdates"],
  nextSchedule: GoalDraftValues["studySchedule"],
  hasValidTargetDateUpdate: boolean,
  hasValidTimezoneUpdate: boolean,
): GoalFormErrors {
  return {
    ...prev,
    outcome: updates.outcome?.trim() ? undefined : prev.outcome,
    targetDate: hasValidTargetDateUpdate ? undefined : prev.targetDate,
    successCriterion: updates.successCriterion?.trim()
      ? undefined
      : prev.successCriterion,
    firstChallenge: updates.firstChallenge?.trim()
      ? undefined
      : prev.firstChallenge,
    timezone: hasValidTimezoneUpdate ? undefined : prev.timezone,
    weeklyMinutes:
      calculateWeeklyMinutes(nextSchedule) > 0 ? undefined : prev.weeklyMinutes,
  };
}

function resolveCoachOutcome(
  draft: GoalDraftValues,
  outcome: DiagnosticCoachTurnOutcome,
) {
  const nextDraft = mergeCoachDraftUpdates(draft, outcome.draftUpdates);
  const nextTargetDate = outcome.draftUpdates.targetDate?.trim() ?? "";
  const nextTimezone =
    outcome.draftUpdates.studySchedule?.timezone?.trim() ?? "";
  return {
    nextDraft,
    hasValidTargetDateUpdate:
      nextTargetDate.length > 0 && isValidIsoCalendarDate(nextTargetDate),
    hasValidTimezoneUpdate:
      nextTimezone.length > 0 && isValidIanaTimeZone(nextTimezone),
  };
}

function deriveWorkspaceState(
  draft: GoalDraftValues,
  browserTimezone: string,
  timezoneEdited: boolean,
  submitAttempted: boolean,
) {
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
  const isSummaryReady = hasRequiredGoalSummaryFields(
    draft,
    weeklyMinutes,
    resolvedTimezone,
  );
  const diagnosticDraft = buildDiagnosticDraftPayload(
    draft,
    weeklyMinutes,
    resolvedTimezone,
  );

  return {
    resolvedTimezone,
    effectiveSchedule,
    weeklyMinutes,
    feasibility,
    showFeasibilityAlert,
    isSummaryReady,
    diagnosticDraft,
  };
}

async function submitLearningGoalDraft(
  payload: CreateLearningGoalInput,
  tErrors: (key: string) => string,
): Promise<
  { ok: true } | { ok: false; error: { message: string; isForbidden: boolean } }
> {
  try {
    const result = await createLearningGoalAction(payload);
    if (!result.ok) {
      return {
        ok: false,
        error: {
          message: tErrors(result.errorCode),
          isForbidden: result.errorCode === "FORBIDDEN",
        },
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: { message: tErrors("GENERIC"), isForbidden: false },
    };
  }
}

export interface GoalCreationWorkspaceProps {
  initialStudySchedule: StudyScheduleDTO | null;
  coachPanel?: ReactNode;
  requestDiagnosticTurn?: DiagnosticTurnFetcher;
}

function useGoalCreationDraft(initialStudySchedule: StudyScheduleDTO | null) {
  const browserTimezone = useSyncExternalStore(
    emptySubscribe,
    getBrowserTimezoneSnapshot,
    () => "",
  );
  const [draft, setDraft] = useState<GoalDraftValues>(() =>
    buildInitialDraft(initialStudySchedule),
  );
  const draftRef = useRef<GoalDraftValues>(draft);
  const [timezoneEdited, setTimezoneEdited] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<GoalFormErrors>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [hasCoachSynced, setHasCoachSynced] = useState(false);
  const [coachFeasibilityNote, setCoachFeasibilityNote] = useState<
    string | null
  >(null);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  const workspaceState = deriveWorkspaceState(
    draft,
    browserTimezone,
    timezoneEdited,
    submitAttempted,
  );

  function setDraftAndRef(
    updater: (prev: GoalDraftValues) => GoalDraftValues,
  ): GoalDraftValues {
    const nextDraft = updater(draftRef.current);
    draftRef.current = nextDraft;
    setDraft(nextDraft);
    return nextDraft;
  }

  function clearFieldError(key: keyof GoalFormErrors) {
    setFieldErrors((prev) =>
      prev[key] ? { ...prev, [key]: undefined } : prev,
    );
  }

  function handleExtendDeadline() {
    setDraftAndRef((prev) => ({
      ...prev,
      targetDate: addDaysToCalendarDate(
        prev.targetDate,
        28,
        prev.studySchedule.timezone || workspaceState.resolvedTimezone || "UTC",
      ),
    }));
    clearFieldError("targetDate");
  }

  function handleApplyBalancedSchedule() {
    setDraftAndRef((prev) => ({
      ...prev,
      studySchedule: applyBalancedWeekdaySchedule(
        prev.studySchedule,
        calculateWeeklyMinutes(prev.studySchedule),
      ),
    }));
    clearFieldError("weeklyMinutes");
  }

  function handleFieldChange<
    K extends keyof Omit<GoalDraftValues, "studySchedule">,
  >(field: K, value: GoalDraftValues[K]) {
    setDraftAndRef((prev) => ({ ...prev, [field]: value }));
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
    if (nextSchedule.timezone !== workspaceState.resolvedTimezone) {
      setTimezoneEdited(true);
      clearFieldError("timezone");
    }
    if (calculateWeeklyMinutes(nextSchedule) > 0) {
      clearFieldError("weeklyMinutes");
    }
    setDraftAndRef((prev) => ({ ...prev, studySchedule: nextSchedule }));
  }

  function handleCoachResult(outcome: DiagnosticCoachTurnOutcome) {
    const { nextDraft, hasValidTargetDateUpdate, hasValidTimezoneUpdate } =
      resolveCoachOutcome(draftRef.current, outcome);
    draftRef.current = nextDraft;
    setDraft(nextDraft);
    if (hasValidTimezoneUpdate) {
      setTimezoneEdited(true);
    }
    setHasCoachSynced(true);
    setCoachFeasibilityNote(outcome.feasibilityNote?.trim() || null);
    setFieldErrors((prev) =>
      applyCoachOutcomeErrors(
        prev,
        outcome.draftUpdates,
        nextDraft.studySchedule,
        hasValidTargetDateUpdate,
        hasValidTimezoneUpdate,
      ),
    );
  }

  return {
    draft,
    fieldErrors,
    setFieldErrors,
    setSubmitAttempted,
    hasCoachSynced,
    coachFeasibilityNote,
    ...workspaceState,
    handleExtendDeadline,
    handleApplyBalancedSchedule,
    handleFieldChange,
    handleScheduleChange,
    handleCoachResult,
  };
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
  const tWorkspace = useTranslations("Goals.workspace");

  const [serverError, setServerError] = useState<{
    message: string;
    isForbidden: boolean;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mobileTab, setMobileTab] = useState<"coach" | "summary">("coach");

  const {
    draft,
    fieldErrors,
    setFieldErrors,
    setSubmitAttempted,
    hasCoachSynced,
    coachFeasibilityNote,
    effectiveSchedule,
    feasibility,
    showFeasibilityAlert,
    isSummaryReady,
    diagnosticDraft,
    handleExtendDeadline,
    handleApplyBalancedSchedule,
    handleFieldChange,
    handleScheduleChange,
    handleCoachResult,
  } = useGoalCreationDraft(initialStudySchedule);

  const hasPrefilledSchedule = Boolean(initialStudySchedule);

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
      setMobileTab("summary");
      setFieldErrors(validationErrors);
      focusFirstInvalidGoalField(validationErrors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    const outcome = await submitLearningGoalDraft(payload, tErrors);
    setIsSubmitting(false);
    if (!outcome.ok) {
      setServerError(outcome.error);
      return;
    }
    toast.add({ type: "success", title: tToast("created") });
    router.push("/goals");
    router.refresh();
  }

  const showSummaryUpdatedBadge = hasCoachSynced || isSummaryReady;

  return (
    <div className="flex w-full flex-col gap-4 lg:gap-0">
      <div
        role="group"
        aria-label={`${tWorkspace("coachTab")} / ${tWorkspace("summaryTab")}`}
        className="grid w-full grid-cols-2 gap-1 rounded-lg bg-muted p-1 lg:hidden"
      >
        <Button
          type="button"
          size="lg"
          variant={mobileTab === "coach" ? "secondary" : "ghost"}
          aria-pressed={mobileTab === "coach"}
          onClick={() => setMobileTab("coach")}
          className="h-10 min-w-0 gap-1.5 px-2"
        >
          <span className="truncate">{tWorkspace("coachTab")}</span>
        </Button>
        <Button
          type="button"
          size="lg"
          variant={mobileTab === "summary" ? "secondary" : "ghost"}
          aria-pressed={mobileTab === "summary"}
          onClick={() => setMobileTab("summary")}
          className="h-10 min-w-0 gap-1.5 px-2"
        >
          <span className="truncate">{tWorkspace("summaryTab")}</span>
          {showSummaryUpdatedBadge ? (
            <Badge
              variant={
                isSummaryReady
                  ? "default"
                  : mobileTab === "summary"
                    ? "outline"
                    : "secondary"
              }
              className="shrink-0"
            >
              {tWorkspace("updatedBadge")}
            </Badge>
          ) : null}
        </Button>
      </div>

      <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div
          className={cn(
            "min-w-0 lg:col-span-5",
            mobileTab === "coach" ? "block" : "hidden lg:block",
          )}
        >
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
          className={cn(
            "min-w-0 lg:col-span-7",
            mobileTab === "summary" ? "block" : "hidden lg:block",
          )}
          draft={draft}
          effectiveSchedule={effectiveSchedule}
          fieldErrors={fieldErrors}
          serverError={serverError}
          feasibility={feasibility}
          showFeasibilityAlert={showFeasibilityAlert}
          isSubmitting={isSubmitting}
          hasCoachSynced={hasCoachSynced}
          isSummaryReady={isSummaryReady}
          hasPrefilledSchedule={hasPrefilledSchedule}
          onFieldChange={handleFieldChange}
          onScheduleChange={handleScheduleChange}
          onExtendDeadline={handleExtendDeadline}
          onApplyBalancedSchedule={handleApplyBalancedSchedule}
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  );
}
