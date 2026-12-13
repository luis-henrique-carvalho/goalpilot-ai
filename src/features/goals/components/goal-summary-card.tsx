"use client";

import type { FormEvent } from "react";
import { CheckCircle2Icon, SparklesIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { GoalFeasibilityAlert } from "@/features/goals/components/goal-feasibility-alert";
import { GoalServerErrorAlert } from "@/features/goals/components/goal-server-error-alert";
import { GoalSummaryFields } from "@/features/goals/components/goal-summary-fields";
import { StudyScheduleFields } from "@/features/goals/components/study-schedule-fields";
import type {
  GoalDraftValues,
  GoalFormErrors,
} from "@/features/goals/goal-date-utils";
import type { GoalFeasibilityResult } from "@/features/goals/goals.schemas";
import { cn } from "@/lib/utils";

interface GoalSummaryCardProps {
  draft: GoalDraftValues;
  effectiveSchedule: GoalDraftValues["studySchedule"];
  fieldErrors: GoalFormErrors;
  serverError: { message: string; isForbidden: boolean } | null;
  feasibility: GoalFeasibilityResult;
  showFeasibilityAlert: boolean;
  isSubmitting: boolean;
  hasCoachSynced: boolean;
  isSummaryReady: boolean;
  hasPrefilledSchedule?: boolean;
  onFieldChange: <K extends keyof Omit<GoalDraftValues, "studySchedule">>(
    field: K,
    value: GoalDraftValues[K],
  ) => void;
  onScheduleChange: (nextSchedule: GoalDraftValues["studySchedule"]) => void;
  onExtendDeadline: () => void;
  onApplyBalancedSchedule: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  className?: string;
}

/**
 * Editable Learning Goal and Study Schedule summary card paired alongside the Diagnostic Coach.
 */
export function GoalSummaryCard({
  draft,
  effectiveSchedule,
  fieldErrors,
  serverError,
  feasibility,
  showFeasibilityAlert,
  isSubmitting,
  hasCoachSynced,
  isSummaryReady,
  hasPrefilledSchedule = false,
  onFieldChange,
  onScheduleChange,
  onExtendDeadline,
  onApplyBalancedSchedule,
  onSubmit,
  className,
}: GoalSummaryCardProps) {
  const tSummary = useTranslations("Goals.summary");
  const tCoach = useTranslations("Goals.coach");

  return (
    <Card className={cn(isSummaryReady && "border-primary/40", className)}>
      <CardHeader className="has-data-[slot=card-action]:grid-cols-1 sm:has-data-[slot=card-action]:grid-cols-[1fr_auto]">
        <CardTitle className="min-w-0 break-words">
          {tSummary("title")}
        </CardTitle>
        {isSummaryReady ? (
          <CardAction className="order-last col-start-1 row-auto justify-self-start pt-1 sm:order-none sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:justify-self-end sm:pt-0">
            <Badge
              variant="secondary"
              className="h-auto max-w-full whitespace-normal text-left"
            >
              <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
              <span>{tCoach("readyToConfirmBadge")}</span>
            </Badge>
          </CardAction>
        ) : hasCoachSynced ? (
          <CardAction className="order-last col-start-1 row-auto justify-self-start pt-1 sm:order-none sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:justify-self-end sm:pt-0">
            <Badge
              variant="outline"
              className="h-auto max-w-full whitespace-normal text-left"
            >
              <SparklesIcon data-icon="inline-start" aria-hidden="true" />
              <span>{tCoach("draftSyncedHint")}</span>
            </Badge>
          </CardAction>
        ) : null}
        <CardDescription className="min-w-0 break-words">
          {tSummary("description")}
        </CardDescription>
      </CardHeader>
      <Separator />
      <form onSubmit={onSubmit} noValidate>
        <CardContent className="flex flex-col gap-6 pt-6">
          <GoalServerErrorAlert error={serverError} />

          <GoalSummaryFields
            draft={draft}
            errors={fieldErrors}
            onFieldChange={onFieldChange}
          />

          <Separator />

          <StudyScheduleFields
            schedule={effectiveSchedule}
            isPrefilled={hasPrefilledSchedule}
            errors={{
              timezone: fieldErrors.timezone,
              weeklyMinutes: fieldErrors.weeklyMinutes,
            }}
            onChange={onScheduleChange}
          />

          {showFeasibilityAlert ? (
            <GoalFeasibilityAlert
              feasibility={feasibility}
              onExtendDeadline={onExtendDeadline}
              onApplyBalancedSchedule={onApplyBalancedSchedule}
            />
          ) : null}
        </CardContent>

        <CardFooter className="mt-6 justify-end">
          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto"
          >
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
  );
}
