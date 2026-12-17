"use client";

import { useState } from "react";
import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  WizardDraftState,
  WizardLevelKey,
} from "@/features/goals/wizard-utils";

const LEVEL_KEYS: readonly WizardLevelKey[] = [
  "beginner",
  "practicing",
  "intermediate",
];

const EXAMPLE_KEYS = ["one", "two", "three"] as const;

interface WizardStepOutcomeProps {
  draft: WizardDraftState;
  onChange: (updater: (prev: WizardDraftState) => WizardDraftState) => void;
  onNext: () => void;
}

/**
 * Step 1 of the 3-step Learning Goal wizard: desired outcome, example chips, and starting level.
 */
export function WizardStepOutcome({
  draft,
  onChange,
  onNext,
}: WizardStepOutcomeProps) {
  const t = useTranslations("Goals.wizard.step1");
  const tErrors = useTranslations("Goals.errors");
  const [outcomeError, setOutcomeError] = useState<string | null>(null);

  function handleOutcomeChange(value: string) {
    onChange((prev) => ({ ...prev, outcome: value }));
    if (outcomeError && value.trim().length > 0) {
      setOutcomeError(null);
    }
  }

  function handleContinue() {
    if (draft.outcome.trim().length === 0) {
      setOutcomeError(tErrors("outcomeRequired"));
      document.getElementById("wizard-outcome")?.focus();
      return;
    }
    setOutcomeError(null);
    onNext();
  }

  return (
    <div className="space-y-6">
      <div>
        <label
          htmlFor="wizard-outcome"
          className="block text-[15px] font-semibold text-foreground"
        >
          {t("outcomeLabel")}
        </label>
        <Input
          id="wizard-outcome"
          type="text"
          value={draft.outcome}
          aria-invalid={Boolean(outcomeError)}
          onChange={(event) => handleOutcomeChange(event.target.value)}
          placeholder={t("outcomePlaceholder")}
          className="mt-2 min-h-12 bg-muted px-4 text-base"
        />
        {outcomeError ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {outcomeError}
          </p>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLE_KEYS.map((exampleKey) => {
            const example = t(`examples.${exampleKey}`);
            return (
              <Button
                key={exampleKey}
                type="button"
                variant="outline"
                onClick={() => handleOutcomeChange(example)}
                className="min-h-11 bg-background px-3 text-[var(--t-rotulo)] text-muted-foreground hover:text-foreground"
              >
                {example}
              </Button>
            );
          })}
        </div>
      </div>

      <fieldset className="space-y-3">
        <legend className="text-[15px] font-semibold text-foreground">
          {t("levelLegend")}
        </legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {LEVEL_KEYS.map((levelKey) => {
            const active = draft.level === levelKey;
            return (
              <Button
                key={levelKey}
                type="button"
                variant="outline"
                aria-pressed={active}
                onClick={() =>
                  onChange((prev) => ({ ...prev, level: levelKey }))
                }
                className={`h-auto min-h-20 flex-col items-start justify-start p-4 text-left whitespace-normal ${
                  active
                    ? "border-primary bg-accent text-foreground"
                    : "border-border bg-card text-muted-foreground"
                }`}
              >
                <span className="block text-[15px] font-semibold text-foreground">
                  {t(`levels.${levelKey}.title`)}
                </span>
                <span className="mt-1 block text-[var(--t-rotulo)] font-normal text-muted-foreground">
                  {t(`levels.${levelKey}.description`)}
                </span>
              </Button>
            );
          })}
        </div>
      </fieldset>

      <div className="flex justify-end pt-2">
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
