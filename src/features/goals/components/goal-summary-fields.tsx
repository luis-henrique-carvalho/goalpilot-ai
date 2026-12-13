"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type {
  GoalDraftValues,
  GoalFormErrors,
} from "@/features/goals/goal-date-utils";

interface GoalSummaryFieldsProps {
  draft: GoalDraftValues;
  errors: GoalFormErrors;
  onFieldChange: <K extends keyof Omit<GoalDraftValues, "studySchedule">>(
    field: K,
    value: GoalDraftValues[K],
  ) => void;
}

/**
 * Editable Learning Goal summary form fields (outcome, target date, optional current level,
 * success criterion, optional target value, optional Baseline with Pending badge, and first Challenge).
 */
export function GoalSummaryFields({
  draft,
  errors,
  onFieldChange,
}: GoalSummaryFieldsProps) {
  const tSummary = useTranslations("Goals.summary");
  const hasBaselineValue = draft.baselineValue.trim().length > 0;

  return (
    <FieldGroup>
      <Field data-invalid={Boolean(errors.outcome)}>
        <FieldLabel htmlFor="goal-outcome">
          {tSummary("outcomeLabel")}
        </FieldLabel>
        <Textarea
          id="goal-outcome"
          name="outcome"
          value={draft.outcome}
          placeholder={tSummary("outcomePlaceholder")}
          aria-invalid={Boolean(errors.outcome)}
          onChange={(event) => onFieldChange("outcome", event.target.value)}
        />
        <FieldDescription>{tSummary("outcomeHint")}</FieldDescription>
        {errors.outcome ? <FieldError>{errors.outcome}</FieldError> : null}
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field data-invalid={Boolean(errors.targetDate)}>
          <FieldLabel htmlFor="goal-target-date">
            {tSummary("targetDateLabel")}
          </FieldLabel>
          <Input
            id="goal-target-date"
            name="targetDate"
            type="date"
            value={draft.targetDate}
            aria-invalid={Boolean(errors.targetDate)}
            onChange={(event) =>
              onFieldChange("targetDate", event.target.value)
            }
          />
          <FieldDescription>{tSummary("targetDateHint")}</FieldDescription>
          {errors.targetDate ? (
            <FieldError>{errors.targetDate}</FieldError>
          ) : null}
        </Field>

        <Field>
          <FieldLabel htmlFor="goal-current-level">
            {tSummary("currentLevelLabel")}
          </FieldLabel>
          <Input
            id="goal-current-level"
            name="currentLevel"
            type="text"
            value={draft.currentLevel}
            placeholder={tSummary("currentLevelPlaceholder")}
            onChange={(event) =>
              onFieldChange("currentLevel", event.target.value)
            }
          />
        </Field>
      </div>

      <Field data-invalid={Boolean(errors.successCriterion)}>
        <FieldLabel htmlFor="goal-success-criterion">
          {tSummary("successCriterionLabel")}
        </FieldLabel>
        <Textarea
          id="goal-success-criterion"
          name="successCriterion"
          value={draft.successCriterion}
          placeholder={tSummary("successCriterionPlaceholder")}
          aria-invalid={Boolean(errors.successCriterion)}
          onChange={(event) =>
            onFieldChange("successCriterion", event.target.value)
          }
        />
        <FieldDescription>{tSummary("successCriterionHint")}</FieldDescription>
        {errors.successCriterion ? (
          <FieldError>{errors.successCriterion}</FieldError>
        ) : null}
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="goal-target-value">
            {tSummary("targetValueLabel")}
          </FieldLabel>
          <Input
            id="goal-target-value"
            name="targetValue"
            type="text"
            value={draft.targetValue}
            placeholder={tSummary("targetValuePlaceholder")}
            onChange={(event) =>
              onFieldChange("targetValue", event.target.value)
            }
          />
        </Field>

        <Field>
          <div className="flex items-center justify-between gap-2">
            <FieldLabel htmlFor="goal-baseline-value">
              {tSummary("baselineValueLabel")}
            </FieldLabel>
            <Badge variant={hasBaselineValue ? "outline" : "secondary"}>
              {hasBaselineValue
                ? tSummary("baselineRecordedBadge")
                : tSummary("baselinePendingBadge")}
            </Badge>
          </div>
          <Input
            id="goal-baseline-value"
            name="baselineValue"
            type="text"
            value={draft.baselineValue}
            placeholder={tSummary("baselineValuePlaceholder")}
            onChange={(event) =>
              onFieldChange("baselineValue", event.target.value)
            }
          />
          <FieldDescription>{tSummary("baselineValueHint")}</FieldDescription>
        </Field>
      </div>

      <Field data-invalid={Boolean(errors.firstChallenge)}>
        <FieldLabel htmlFor="goal-first-challenge">
          {tSummary("firstChallengeLabel")}
        </FieldLabel>
        <Textarea
          id="goal-first-challenge"
          name="firstChallenge"
          value={draft.firstChallenge}
          placeholder={tSummary("firstChallengePlaceholder")}
          aria-invalid={Boolean(errors.firstChallenge)}
          onChange={(event) =>
            onFieldChange("firstChallenge", event.target.value)
          }
        />
        <FieldDescription>{tSummary("firstChallengeHint")}</FieldDescription>
        {errors.firstChallenge ? (
          <FieldError>{errors.firstChallenge}</FieldError>
        ) : null}
      </Field>
    </FieldGroup>
  );
}
