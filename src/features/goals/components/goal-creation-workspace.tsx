"use client";

import {
  type FormEvent,
  type ReactNode,
  useState,
  useSyncExternalStore,
} from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { GoalFeasibilityAlert } from "@/features/goals/components/goal-feasibility-alert";
import { GoalServerErrorAlert } from "@/features/goals/components/goal-server-error-alert";
import { GoalSummaryFields } from "@/features/goals/components/goal-summary-fields";
import { StudyScheduleFields } from "@/features/goals/components/study-schedule-fields";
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
}

/**
 * Interactive Learning Goal and Study Schedule summary builder workspace.
 * Supports mounting an adjacent AI Coach panel in subsequent stages.
 */
export function GoalCreationWorkspace({
  initialStudySchedule,
  coachPanel,
}: GoalCreationWorkspaceProps) {
  const router = useRouter();
  const tSummary = useTranslations("Goals.summary");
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
    <div
      className={cn(
        "w-full",
        coachPanel
          ? "grid grid-cols-1 gap-6 xl:grid-cols-12"
          : "mx-auto max-w-3xl",
      )}
    >
      {coachPanel ? <div className="xl:col-span-5">{coachPanel}</div> : null}

      <Card className={coachPanel ? "xl:col-span-7" : undefined}>
        <CardHeader>
          <CardTitle>{tSummary("title")}</CardTitle>
          <CardDescription>{tSummary("description")}</CardDescription>
        </CardHeader>
        <Separator />
        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="flex flex-col gap-6 pt-6">
            <GoalServerErrorAlert error={serverError} />

            <GoalSummaryFields
              draft={draft}
              errors={fieldErrors}
              onFieldChange={handleFieldChange}
            />

            <Separator />

            <StudyScheduleFields
              schedule={effectiveSchedule}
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
          </CardContent>

          <CardFooter className="mt-6 justify-end">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <Spinner data-icon="inline-start" /> : null}
              <span>
                {isSubmitting
                  ? tSummary("submittingButton")
                  : tSummary("submitButton")}
              </span>
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
