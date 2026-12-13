"use client";

import { AlertTriangleIcon, CalendarPlusIcon, ClockIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { GoalFeasibilityResult } from "@/features/goals/goals.schemas";

interface GoalFeasibilityAlertProps {
  feasibility: GoalFeasibilityResult;
  onExtendDeadline: () => void;
  onApplyBalancedSchedule: () => void;
}

/**
 * Displays live workload feasibility warnings and one-click adjustment actions before Goal confirmation.
 */
export function GoalFeasibilityAlert({
  feasibility,
  onExtendDeadline,
  onApplyBalancedSchedule,
}: GoalFeasibilityAlertProps) {
  const t = useTranslations("Goals.feasibility");

  if (feasibility.isFeasible) {
    return null;
  }

  if (feasibility.reasonCode === "ZERO_WEEKLY_MINUTES") {
    return (
      <Alert variant="destructive">
        <AlertTriangleIcon aria-hidden="true" />
        <AlertTitle>{t("zeroMinutesTitle")}</AlertTitle>
        <AlertDescription className="flex flex-col gap-3">
          <span>{t("zeroMinutesDescription")}</span>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onApplyBalancedSchedule}
            >
              <ClockIcon data-icon="inline-start" aria-hidden="true" />
              <span>{t("applyStarterSchedule")}</span>
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert>
      <AlertTriangleIcon aria-hidden="true" />
      <AlertTitle>{t("deadlineTooShortTitle")}</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <span>
          {t("deadlineTooShortDescription", {
            weeklyMinutes: feasibility.weeklyMinutes,
            weeksRemaining: feasibility.weeksRemaining,
            availableHours: feasibility.totalAvailableHours,
            recommendedHours: feasibility.minimumRecommendedHours,
          })}
        </span>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onExtendDeadline}
          >
            <CalendarPlusIcon data-icon="inline-start" aria-hidden="true" />
            <span>{t("extendFourWeeks")}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={onApplyBalancedSchedule}
          >
            <ClockIcon data-icon="inline-start" aria-hidden="true" />
            <span>{t("boostWeeklySchedule")}</span>
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
