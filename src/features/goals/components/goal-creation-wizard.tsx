"use client";

import { useState, useSyncExternalStore } from "react";
import { ArrowLeftIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/components/ui/toast";
import { GoalServerErrorAlert } from "@/features/goals/components/goal-server-error-alert";
import { WizardStepCriterion } from "@/features/goals/components/wizard-step-criterion";
import { WizardStepOutcome } from "@/features/goals/components/wizard-step-outcome";
import { WizardStepSchedule } from "@/features/goals/components/wizard-step-schedule";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import {
  getLocalIsoDate,
  type LearningGoalDTO,
  type StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import {
  createLearningGoalAction,
  suggestGoalCriterionAction,
} from "@/features/goals/server/goals.actions";
import {
  buildInitialWizardDraft,
  buildWizardCreateGoalPayload,
  detectBrowserTimezone,
  resolveWizardTargetDate,
  type WizardDraftState,
} from "@/features/goals/wizard-utils";
import { useRouter } from "@/i18n/navigation";
import { resolveAppLocale } from "@/i18n/routing";

const emptySubscribe = () => () => {};

interface GoalCreationWizardProps {
  initialStudySchedule: StudyScheduleDTO | null;
  onCancel?: () => void;
  onCreated?: (goal: LearningGoalDTO) => void;
}

/**
 * Guided 3-step Learning Goal creation wizard that collects outcome & starting level,
 * shared weekly study schedule & target horizon, and final proof with AI suggestion,
 * then creates the goal and queues the initial Roadmap Preview.
 */
export function GoalCreationWizard({
  initialStudySchedule,
  onCancel,
  onCreated,
}: GoalCreationWizardProps) {
  const locale = resolveAppLocale(useLocale());
  const router = useRouter();
  const t = useTranslations("Goals.wizard");
  const tErrors = useTranslations("Goals.errors");
  const tToast = useTranslations("Goals.toast");

  const browserTimezone = useSyncExternalStore(
    emptySubscribe,
    detectBrowserTimezone,
    () => "UTC",
  );

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [draft, setDraft] = useState<WizardDraftState>(() =>
    buildInitialWizardDraft(initialStudySchedule, browserTimezone),
  );
  const [criterionError, setCriterionError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<{
    message: string;
    isForbidden: boolean;
  } | null>(null);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const effectiveTimezone = initialStudySchedule?.timezone || browserTimezone;
  const effectiveDraft: WizardDraftState = {
    ...draft,
    timezone: draft.timezone === "UTC" ? effectiveTimezone : draft.timezone,
  };
  const todayIso = getLocalIsoDate(effectiveDraft.timezone);
  const targetDateIso = resolveWizardTargetDate(effectiveDraft, todayIso);
  const weeklyHours = (
    (effectiveDraft.selectedDays.length * effectiveDraft.minutesPerSession) /
    60
  ).toFixed(1);

  async function handleSuggestCriterion() {
    if (isSuggesting) return;
    setIsSuggesting(true);
    setCriterionError(null);
    setServerError(null);
    try {
      const levelTitle = t(`step1.levels.${effectiveDraft.level}.title`);
      const result = await suggestGoalCriterionAction({
        outcome: effectiveDraft.outcome.trim() || t("step1.examples.one"),
        currentLevel: levelTitle,
        locale,
      });
      if (result.ok) {
        setDraft((prev) => ({
          ...prev,
          successCriterion: result.successCriterion,
        }));
      } else {
        setServerError({
          message: tErrors(result.errorCode),
          isForbidden: result.errorCode === "FORBIDDEN",
        });
      }
    } catch {
      setServerError({ message: tErrors("GENERIC"), isForbidden: false });
    } finally {
      setIsSuggesting(false);
    }
  }

  async function handleSubmit() {
    if (isSubmitting) return;
    if (effectiveDraft.successCriterion.trim().length === 0) {
      setCriterionError(tErrors("successCriterionRequired"));
      document.getElementById("wizard-criterion")?.focus();
      return;
    }

    setCriterionError(null);
    setServerError(null);
    setIsSubmitting(true);

    try {
      const levelTitle = t(`step1.levels.${effectiveDraft.level}.title`);
      const payload = buildWizardCreateGoalPayload(
        effectiveDraft,
        levelTitle,
        todayIso,
      );
      const result = await createLearningGoalAction(payload, { locale });
      if (!result.ok) {
        setServerError({
          message: tErrors(result.errorCode),
          isForbidden: result.errorCode === "FORBIDDEN",
        });
        return;
      }

      toast.add({ type: "success", title: tToast("created") });
      if (onCreated) {
        onCreated(result.goal);
      } else {
        router.push(`/goals?goalId=${encodeURIComponent(result.goal.id)}`);
        router.refresh();
      }
    } catch {
      setServerError({ message: tErrors("GENERIC"), isForbidden: false });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section
      aria-label={t("title")}
      className="mx-auto w-full max-w-3xl space-y-6"
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="rotulo text-primary">— {t("overline", { step })}</p>
          <h1 className="mt-2 font-display text-[var(--t-3)] font-bold tracking-[-0.028em] text-foreground">
            {t("title")}
            <span className="text-primary">.</span>
          </h1>
          <p className="mt-1 text-base text-muted-foreground">
            {t("subtitle")}
          </p>
        </div>
        {onCancel ? (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="min-h-11 px-4 text-[15px]"
          >
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            <span>{t("backToGoals")}</span>
          </Button>
        ) : null}
      </header>

      <Progress
        value={Math.round((step / 3) * 100)}
        aria-label={t("progressLabel")}
      />

      <GoalServerErrorAlert error={serverError} />

      <Card className="py-6 sm:py-8">
        <CardContent className="px-6 sm:px-8">
          {step === 1 ? (
            <WizardStepOutcome
              draft={effectiveDraft}
              onChange={setDraft}
              onNext={() => setStep(2)}
            />
          ) : null}

          {step === 2 ? (
            <WizardStepSchedule
              draft={effectiveDraft}
              hasExistingSchedule={Boolean(initialStudySchedule)}
              onChange={setDraft}
              onBack={() => setStep(1)}
              onNext={() => setStep(3)}
            />
          ) : null}

          {step === 3 ? (
            <WizardStepCriterion
              draft={effectiveDraft}
              weeklyHours={weeklyHours}
              formattedTargetDate={formatCalendarDate(targetDateIso, locale)}
              criterionError={criterionError}
              isSuggesting={isSuggesting}
              isSubmitting={isSubmitting}
              onChangeCriterion={(value) => {
                setDraft((prev) => ({ ...prev, successCriterion: value }));
                if (criterionError && value.trim().length > 0) {
                  setCriterionError(null);
                }
              }}
              onSuggestWithAi={handleSuggestCriterion}
              onBack={() => setStep(2)}
              onSubmit={handleSubmit}
            />
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
}
