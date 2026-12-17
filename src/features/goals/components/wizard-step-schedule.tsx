"use client";

import { useState } from "react";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { WizardScheduleHorizonFields } from "@/features/goals/components/wizard-schedule-horizon-fields";
import {
  getLocalIsoDate,
  isValidIsoCalendarDate,
} from "@/features/goals/goals.schemas";
import {
  WIZARD_DAY_FIELDS,
  type WizardDayKey,
  type WizardDraftState,
} from "@/features/goals/wizard-utils";

interface WizardStepScheduleProps {
  draft: WizardDraftState;
  hasExistingSchedule: boolean;
  onChange: (updater: (prev: WizardDraftState) => WizardDraftState) => void;
  onBack: () => void;
  onNext: () => void;
}

/**
 * Step 2 of the 3-step Learning Goal wizard: days of the week, minutes per session,
 * target horizon (2/3/6 months or custom date), and weekly capacity summary.
 */
export function WizardStepSchedule({
  draft,
  hasExistingSchedule,
  onChange,
  onBack,
  onNext,
}: WizardStepScheduleProps) {
  const t = useTranslations("Goals.wizard.step2");
  const tDays = useTranslations("Goals.schedule.days");
  const tErrors = useTranslations("Goals.errors");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function toggleDay(dayKey: WizardDayKey) {
    onChange((prev) => ({
      ...prev,
      selectedDays: prev.selectedDays.includes(dayKey)
        ? prev.selectedDays.filter((item) => item !== dayKey)
        : [...prev.selectedDays, dayKey],
    }));
    setErrorMsg(null);
  }

  function handleContinue() {
    if (draft.selectedDays.length === 0) {
      setErrorMsg(tErrors("weeklyMinutesPositive"));
      return;
    }
    if (draft.horizonMode === "custom") {
      const todayIso = getLocalIsoDate(draft.timezone);
      if (!isValidIsoCalendarDate(draft.customTargetDate)) {
        setErrorMsg(tErrors("targetDateInvalid"));
        document.getElementById("wizard-custom-date")?.focus();
        return;
      }
      if (draft.customTargetDate <= todayIso) {
        setErrorMsg(tErrors("targetDateFuture"));
        document.getElementById("wizard-custom-date")?.focus();
        return;
      }
    }
    setErrorMsg(null);
    onNext();
  }

  const weeklyHours = (
    (draft.selectedDays.length * draft.minutesPerSession) /
    60
  ).toFixed(1);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[15px] font-semibold text-foreground">
          {t("daysLabel")}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {WIZARD_DAY_FIELDS.map(({ key, labelKey }) => {
            const active = draft.selectedDays.includes(key);
            return (
              <Button
                key={key}
                type="button"
                variant={active ? "default" : "secondary"}
                aria-pressed={active}
                onClick={() => toggleDay(key)}
                className="min-h-11 min-w-14 font-mono text-[15px]"
              >
                {tDays(labelKey)}
              </Button>
            );
          })}
        </div>
      </div>

      <WizardScheduleHorizonFields
        draft={draft}
        onChange={onChange}
        onClearError={() => setErrorMsg(null)}
      />

      <div className="space-y-1.5 rounded-lg border border-border bg-muted px-4 py-3">
        <p className="num font-mono text-[var(--t-rotulo)] text-foreground">
          {t("capacitySummary", {
            hours: weeklyHours,
            days: draft.selectedDays.length,
            minutes: draft.minutesPerSession,
          })}
        </p>
        {hasExistingSchedule ? (
          <p className="text-[var(--t-rotulo)] text-muted-foreground">
            {t("sharedScheduleHint")}
          </p>
        ) : null}
      </div>

      {errorMsg ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMsg}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          className="min-h-11 px-4 text-[15px]"
        >
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          <span>{t("previousCta")}</span>
        </Button>
        <Button
          type="button"
          onClick={handleContinue}
          className="min-h-12 px-6 text-[15px] font-semibold"
        >
          <span>{t("nextCta")}</span>
          <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
