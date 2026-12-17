"use client";

import { type FormEvent, useState } from "react";
import { PencilIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { DiagnosticBriefFields } from "@/features/goals/components/diagnostic-brief-fields";
import { GoalFeasibilityAlert } from "@/features/goals/components/goal-feasibility-alert";
import { GoalServerErrorAlert } from "@/features/goals/components/goal-server-error-alert";
import { StudyScheduleFields } from "@/features/goals/components/study-schedule-fields";
import {
  addDaysToCalendarDate,
  applyBalancedWeekdaySchedule,
  buildUpdateGoalPayload,
  focusFirstInvalidEditGoalField,
  mapGoalMutationServerError,
  toStudyScheduleInput,
  validateUpdateGoalPayload,
  type EditGoalFormErrors,
} from "@/features/goals/goal-date-utils";
import {
  calculateWeeklyMinutes,
  evaluateGoalFeasibility,
  getLocalIsoDate,
  isValidIanaTimeZone,
  isValidIsoCalendarDate,
  normalizeDiagnosticBrief,
  type DiagnosticBrief,
  type LearningGoalDTO,
  type StudyScheduleDTO,
  type StudyScheduleInput,
} from "@/features/goals/goals.schemas";
import { updateLearningGoalAction } from "@/features/goals/server/goals.actions";
import { useRouter } from "@/i18n/navigation";

interface EditLearningGoalDialogProps {
  goal: LearningGoalDTO;
  studySchedule: StudyScheduleDTO | null;
}

function deriveEditGoalFeasibility(
  targetDate: string,
  schedule: StudyScheduleInput,
  submitAttempted: boolean,
) {
  const effectiveZone = isValidIanaTimeZone(schedule.timezone)
    ? schedule.timezone
    : "UTC";
  const weeklyMinutes = calculateWeeklyMinutes(schedule);
  const feasibility = evaluateGoalFeasibility({
    targetDate,
    weeklyMinutes,
    today: getLocalIsoDate(effectiveZone),
  });
  return {
    effectiveZone,
    weeklyMinutes,
    feasibility,
    showFeasibilityAlert:
      !feasibility.isFeasible &&
      (isValidIsoCalendarDate(targetDate) || submitAttempted),
  };
}

function useEditLearningGoalForm(
  goal: LearningGoalDTO,
  studySchedule: StudyScheduleDTO | null,
) {
  const router = useRouter();
  const tErrors = useTranslations("Goals.errors");
  const tToast = useTranslations("Goals.toast");

  const [open, setOpen] = useState(false);
  const [targetDate, setTargetDate] = useState(goal.targetDate);
  const [schedule, setSchedule] = useState<StudyScheduleInput>(() =>
    toStudyScheduleInput(studySchedule, "UTC"),
  );
  const [diagnosticContext, setDiagnosticContext] =
    useState<DiagnosticBrief | null>(() =>
      normalizeDiagnosticBrief(goal.diagnosticContext),
    );
  const [fieldErrors, setFieldErrors] = useState<EditGoalFormErrors>({});
  const [serverError, setServerError] = useState<{
    message: string;
    isForbidden: boolean;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const scheduleIdPrefix = `edit-goal-${goal.id}`;
  const targetDateInputId = `${scheduleIdPrefix}-target-date`;
  const feasibilityState = deriveEditGoalFeasibility(
    targetDate,
    schedule,
    submitAttempted,
  );

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isSubmitting) return;
    setOpen(nextOpen);
    if (nextOpen) {
      setTargetDate(goal.targetDate);
      setSchedule(toStudyScheduleInput(studySchedule, "UTC"));
      setDiagnosticContext(normalizeDiagnosticBrief(goal.diagnosticContext));
      setFieldErrors({});
      setServerError(null);
      setSubmitAttempted(false);
    }
  }

  function handleScheduleChange(nextSchedule: StudyScheduleInput) {
    setSchedule(nextSchedule);
    setFieldErrors((prev) => ({
      ...prev,
      timezone:
        nextSchedule.timezone !== schedule.timezone ? undefined : prev.timezone,
      weeklyMinutes:
        calculateWeeklyMinutes(nextSchedule) > 0
          ? undefined
          : prev.weeklyMinutes,
    }));
  }

  function handleExtendDeadline() {
    setTargetDate(
      addDaysToCalendarDate(targetDate, 28, feasibilityState.effectiveZone),
    );
    setFieldErrors((prev) =>
      prev.targetDate ? { ...prev, targetDate: undefined } : prev,
    );
  }

  function handleApplyBalancedSchedule() {
    setSchedule((prev) =>
      applyBalancedWeekdaySchedule(prev, feasibilityState.weeklyMinutes),
    );
    setFieldErrors((prev) =>
      prev.weeklyMinutes ? { ...prev, weeklyMinutes: undefined } : prev,
    );
  }

  function handleTargetDateChange(nextDate: string) {
    setTargetDate(nextDate);
    setFieldErrors((prev) =>
      prev.targetDate ? { ...prev, targetDate: undefined } : prev,
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitAttempted(true);
    setServerError(null);

    const payload = buildUpdateGoalPayload({
      goalId: goal.id,
      targetDate,
      studySchedule: schedule,
      diagnosticContext,
      initialDiagnosticContext: goal.diagnosticContext,
    });
    const validationErrors = validateUpdateGoalPayload(payload, (key) =>
      tErrors(key),
    );
    if (validationErrors) {
      setFieldErrors(validationErrors);
      focusFirstInvalidEditGoalField(validationErrors, {
        targetDate: targetDateInputId,
        weeklyMinutes: `${scheduleIdPrefix}-monday`,
        timezone: `${scheduleIdPrefix}-timezone`,
      });
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const result = await updateLearningGoalAction(payload);
      if (!result.ok) {
        setServerError(
          mapGoalMutationServerError(result.errorCode, (key) => tErrors(key)),
        );
        return;
      }
      toast.add({ type: "success", title: tToast("updated") });
      setOpen(false);
      router.refresh();
    } catch {
      setServerError({ message: tErrors("GENERIC"), isForbidden: false });
    } finally {
      setIsSubmitting(false);
    }
  }

  return {
    open,
    targetDate,
    schedule,
    diagnosticContext,
    setDiagnosticContext,
    fieldErrors,
    serverError,
    isSubmitting,
    scheduleIdPrefix,
    targetDateInputId,
    ...feasibilityState,
    handleOpenChange,
    handleScheduleChange,
    handleExtendDeadline,
    handleApplyBalancedSchedule,
    handleTargetDateChange,
    handleSubmit,
  };
}

/**
 * Modal dialog allowing active Pro subscribers to edit a Learning Goal's target date,
 * optional Diagnostic Brief, and shared Monday–Sunday Study Schedule with live workload feasibility feedback.
 */
export function EditLearningGoalDialog({
  goal,
  studySchedule,
}: EditLearningGoalDialogProps) {
  const tEdit = useTranslations("Goals.editDialog");
  const {
    open,
    targetDate,
    schedule,
    diagnosticContext,
    setDiagnosticContext,
    fieldErrors,
    serverError,
    isSubmitting,
    scheduleIdPrefix,
    targetDateInputId,
    feasibility,
    showFeasibilityAlert,
    handleOpenChange,
    handleScheduleChange,
    handleExtendDeadline,
    handleApplyBalancedSchedule,
    handleTargetDateChange,
    handleSubmit,
  } = useEditLearningGoalForm(goal, studySchedule);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11 px-3"
            aria-label={tEdit("triggerAriaLabel", { outcome: goal.outcome })}
          >
            <PencilIcon data-icon="inline-start" aria-hidden="true" />
            <span>{tEdit("triggerButton")}</span>
          </Button>
        }
      />
      <DialogContent className="max-h-[88dvh] overflow-y-auto overscroll-contain p-4 sm:max-w-2xl sm:p-6">
        <DialogHeader className="pr-8">
          <DialogTitle className="leading-snug">{tEdit("title")}</DialogTitle>
          <DialogDescription className="break-words">
            {tEdit("description", { outcome: goal.outcome })}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-5"
        >
          <GoalServerErrorAlert error={serverError} />

          <FieldGroup>
            <Field data-invalid={Boolean(fieldErrors.targetDate)}>
              <FieldLabel htmlFor={targetDateInputId}>
                {tEdit("targetDateLabel")}
              </FieldLabel>
              <Input
                id={targetDateInputId}
                name="targetDate"
                type="date"
                value={targetDate}
                aria-invalid={Boolean(fieldErrors.targetDate)}
                disabled={isSubmitting}
                onChange={(event) => handleTargetDateChange(event.target.value)}
              />
              <FieldDescription>{tEdit("targetDateHint")}</FieldDescription>
              {fieldErrors.targetDate ? (
                <FieldError>{fieldErrors.targetDate}</FieldError>
              ) : null}
            </Field>
          </FieldGroup>

          <DiagnosticBriefFields
            idPrefix={`${scheduleIdPrefix}-brief`}
            value={diagnosticContext}
            disabled={isSubmitting}
            onChange={setDiagnosticContext}
          />

          <Separator />

          <StudyScheduleFields
            idPrefix={scheduleIdPrefix}
            schedule={schedule}
            errors={{
              timezone: fieldErrors.timezone,
              weeklyMinutes: fieldErrors.weeklyMinutes,
            }}
            onChange={handleScheduleChange}
          />

          {showFeasibilityAlert ? (
            <GoalFeasibilityAlert
              feasibility={feasibility}
              onExtendDeadline={handleExtendDeadline}
              onApplyBalancedSchedule={handleApplyBalancedSchedule}
            />
          ) : null}

          <DialogFooter className="flex-col-reverse gap-2 sm:-mx-6 sm:-mb-6 sm:flex-row sm:px-6">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 w-full sm:w-auto"
                  disabled={isSubmitting}
                >
                  {tEdit("cancelButton")}
                </Button>
              }
            />
            <Button
              type="submit"
              className="min-h-11 w-full sm:w-auto"
              disabled={isSubmitting}
            >
              {isSubmitting ? <Spinner data-icon="inline-start" /> : null}
              <span>
                {isSubmitting ? tEdit("savingButton") : tEdit("saveButton")}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
