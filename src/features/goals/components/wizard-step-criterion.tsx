"use client";

import { ArrowLeftIcon, SparklesIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { WizardDraftState } from "@/features/goals/wizard-utils";

interface WizardStepCriterionProps {
  draft: WizardDraftState;
  weeklyHours: string;
  formattedTargetDate: string;
  criterionError: string | null;
  isSuggesting: boolean;
  isSubmitting: boolean;
  onChangeCriterion: (value: string) => void;
  onSuggestWithAi: () => void;
  onBack: () => void;
  onSubmit: () => void;
}

/**
 * Step 3 of the 3-step Learning Goal wizard: final proof / success criterion
 * with AI suggestion helper and submission button.
 */
export function WizardStepCriterion({
  draft,
  weeklyHours,
  formattedTargetDate,
  criterionError,
  isSuggesting,
  isSubmitting,
  onChangeCriterion,
  onSuggestWithAi,
  onBack,
  onSubmit,
}: WizardStepCriterionProps) {
  const t = useTranslations("Goals.wizard.step3");

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="wizard-criterion"
            className="text-[15px] font-semibold text-foreground"
          >
            {t("criterionLabel")}
          </label>
          <Button
            type="button"
            variant="secondary"
            disabled={isSuggesting || isSubmitting}
            onClick={onSuggestWithAi}
            className="min-h-11 px-3 text-[var(--t-rotulo)] text-primary"
          >
            {isSuggesting ? (
              <Spinner aria-hidden="true" />
            ) : (
              <SparklesIcon data-icon="inline-start" aria-hidden="true" />
            )}
            <span>
              {isSuggesting ? t("suggestingWithAi") : t("suggestWithAi")}
            </span>
          </Button>
        </div>

        <Textarea
          id="wizard-criterion"
          rows={3}
          value={draft.successCriterion}
          aria-invalid={Boolean(criterionError)}
          onChange={(event) => onChangeCriterion(event.target.value)}
          placeholder={t("criterionPlaceholder")}
          className="mt-2 bg-muted p-3.5 text-base"
        />

        {criterionError ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {criterionError}
          </p>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge
            variant="outline"
            className="num font-mono text-[var(--t-rotulo)]"
          >
            {t("summaryPill", {
              hours: weeklyHours,
              date: formattedTargetDate,
            })}
          </Badge>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <Button
          type="button"
          variant="outline"
          disabled={isSubmitting}
          onClick={onBack}
          className="min-h-11 px-4 text-[15px]"
        >
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          <span>{t("previousCta")}</span>
        </Button>
        <Button
          type="button"
          disabled={isSubmitting}
          onClick={onSubmit}
          className="min-h-12 px-6 text-[15px] font-semibold"
        >
          {isSubmitting ? (
            <Spinner aria-hidden="true" />
          ) : (
            <SparklesIcon data-icon="inline-start" aria-hidden="true" />
          )}
          <span>{isSubmitting ? t("submittingCta") : t("submitCta")}</span>
        </Button>
      </div>
    </div>
  );
}
