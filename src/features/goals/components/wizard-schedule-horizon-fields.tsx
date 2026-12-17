"use client";

import { CalendarIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  WIZARD_HORIZON_MONTHS,
  WIZARD_MINUTE_PRESETS,
  type WizardDraftState,
} from "@/features/goals/wizard-utils";

interface WizardScheduleHorizonFieldsProps {
  draft: WizardDraftState;
  onChange: (updater: (prev: WizardDraftState) => WizardDraftState) => void;
  onClearError: () => void;
}

/**
 * Session duration presets and target horizon selector (2/3/6 months or custom date)
 * used inside Step 2 of the GoalCreationWizard.
 */
export function WizardScheduleHorizonFields({
  draft,
  onChange,
  onClearError,
}: WizardScheduleHorizonFieldsProps) {
  const t = useTranslations("Goals.wizard.step2");

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-[15px] font-semibold text-foreground">
            {t("minutesLabel")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {WIZARD_MINUTE_PRESETS.map((minutes) => {
              const active = draft.minutesPerSession === minutes;
              return (
                <Button
                  key={minutes}
                  type="button"
                  variant="outline"
                  aria-pressed={active}
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      minutesPerSession: minutes,
                    }))
                  }
                  className={`min-h-11 flex-1 font-mono text-[15px] ${
                    active
                      ? "border-primary bg-accent font-semibold text-primary"
                      : "text-muted-foreground"
                  }`}
                >
                  {t("minutesOption", { minutes })}
                </Button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[15px] font-semibold text-foreground">
            {t("horizonLabel")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {WIZARD_HORIZON_MONTHS.map((months) => {
              const active =
                draft.horizonMode === "months" && draft.targetMonths === months;
              return (
                <Button
                  key={months}
                  type="button"
                  variant="outline"
                  aria-pressed={active}
                  onClick={() => {
                    onClearError();
                    onChange((prev) => ({
                      ...prev,
                      horizonMode: "months",
                      targetMonths: months,
                    }));
                  }}
                  className={`min-h-11 flex-1 font-mono text-[15px] ${
                    active
                      ? "border-primary bg-accent font-semibold text-primary"
                      : "text-muted-foreground"
                  }`}
                >
                  {t("horizonMonths", { months })}
                </Button>
              );
            })}
            <Button
              type="button"
              variant="outline"
              aria-pressed={draft.horizonMode === "custom"}
              onClick={() => {
                onClearError();
                onChange((prev) => ({ ...prev, horizonMode: "custom" }));
              }}
              className={`min-h-11 px-3 text-[15px] ${
                draft.horizonMode === "custom"
                  ? "border-primary bg-accent font-semibold text-primary"
                  : "text-muted-foreground"
              }`}
            >
              <CalendarIcon data-icon="inline-start" aria-hidden="true" />
              <span>{t("customDateOption")}</span>
            </Button>
          </div>
        </div>
      </div>

      {draft.horizonMode === "custom" ? (
        <div>
          <label
            htmlFor="wizard-custom-date"
            className="block text-[15px] font-semibold text-foreground"
          >
            {t("customDateLabel")}
          </label>
          <Input
            id="wizard-custom-date"
            type="date"
            value={draft.customTargetDate}
            onChange={(event) => {
              onClearError();
              onChange((prev) => ({
                ...prev,
                customTargetDate: event.target.value,
              }));
            }}
            className="mt-2 min-h-11 max-w-xs bg-muted px-3 font-mono text-base"
          />
        </div>
      ) : null}
    </div>
  );
}
