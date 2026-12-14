"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Typography } from "@/components/ui/typography";
import type { StudyScheduleDTO } from "@/features/goals/goals.schemas";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { cn } from "@/lib/utils";
import {
  buildWeeklyBudgetSummary,
  type OtherGoalChallenge,
  type WeeklyBudgetSummary,
} from "./roadmap-budget";
import { RoadmapBudgetDays } from "./roadmap-budget-days";

export type { OtherGoalChallenge };

export function RoadmapAvailability({
  budget: providedBudget,
  proposal,
  schedule,
  localToday,
  goalTargetDate,
  otherGoalChallenges,
  locale,
}: {
  budget?: WeeklyBudgetSummary;
  proposal: RoadmapProposalDTO | null;
  schedule: StudyScheduleDTO | null;
  localToday: string | null;
  goalTargetDate: string;
  otherGoalChallenges: OtherGoalChallenge[];
  locale: string;
}) {
  const t = useTranslations("Goals.roadmap");
  const budget =
    providedBudget ??
    buildWeeklyBudgetSummary({
      proposal,
      schedule,
      localToday,
      goalTargetDate,
      otherGoalChallenges,
      locale,
    });

  const summaryLine =
    budget.netRemaining < 0 || budget.hasConflict
      ? t("budgetExplainerOver", {
          over:
            budget.netRemaining < 0
              ? Math.abs(budget.netRemaining)
              : budget.overCapacityMinutes,
        })
      : budget.netRemaining === 0 && budget.freeBeforeProposal > 0
        ? t("budgetExplainerExact")
        : t("budgetExplainerFree", { free: Math.max(0, budget.netRemaining) });

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pr-9 lg:pr-0">
          <Typography
            variant="unstyled"
            as="h2"
            className="text-xs font-semibold text-foreground"
          >
            {t("budgetTitle")}
          </Typography>
          <Badge
            variant={budget.hasConflict ? "destructive" : "secondary"}
            className="gap-1 text-[11px]"
          >
            {budget.hasConflict ? (
              <AlertTriangle className="size-3" />
            ) : (
              <CheckCircle2 className="size-3" />
            )}
            {budget.hasConflict ? t("conflictBadge") : t("fitsBadge")}
          </Badge>
        </div>
        <div
          className={cn(
            "text-2xl font-bold tracking-tight tabular-nums",
            budget.hasConflict ? "text-destructive" : "text-foreground",
          )}
        >
          {t("budgetHeadline", {
            used: budget.proposalTotal,
            available: budget.freeBeforeProposal,
          })}
        </div>
        <Typography
          variant="unstyled"
          as="p"
          className="text-xs leading-relaxed text-muted-foreground"
        >
          {summaryLine}
        </Typography>
      </div>

      {proposal?.status === "completed" && !budget.isCurrentWeek ? (
        <Alert>
          <AlertDescription className="text-xs">
            {t("pastWeekShort")}
          </AlertDescription>
        </Alert>
      ) : null}

      {/* shadcn-ignore: layout */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-primary" />
          {t("legendCurrent")}:{" "}
          <strong className="text-foreground tabular-nums">
            {t("minutes", { minutes: budget.proposalTotal })}
          </strong>
        </span>
        {budget.otherGoalsTotal > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-amber-500/80" />
            {t("legendOther")}:{" "}
            <strong className="text-foreground tabular-nums">
              {t("minutes", { minutes: budget.otherGoalsTotal })}
            </strong>
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full border border-border bg-muted" />
          {t("legendFree")}:{" "}
          <strong
            className={cn(
              "tabular-nums",
              budget.netRemaining < 0 ? "text-destructive" : "text-foreground",
            )}
          >
            {t("minutes", { minutes: budget.netRemaining })}
          </strong>
        </span>
      </div>

      {budget.days.length > 0 ? (
        <RoadmapBudgetDays days={budget.days} />
      ) : (
        <Typography
          variant="unstyled"
          as="p"
          className="text-xs text-muted-foreground"
        >
          {t("noSchedule")}
        </Typography>
      )}

      {budget.otherGoalsGrouped.length > 0 ? (
        <div className="space-y-2 border-t border-border/70 pt-3">
          <Typography
            variant="unstyled"
            as="h3"
            className="text-xs font-semibold text-foreground"
          >
            {t("otherGoalChallenges")}
          </Typography>
          <div className="space-y-1.5">
            {budget.otherGoalsGrouped.map((group) => (
              // shadcn-ignore: layout
              <div
                key={group.goalId}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-2.5 py-2 text-xs"
              >
                <span className="truncate text-foreground">
                  {group.goalOutcome}
                </span>
                <Badge variant="outline" className="shrink-0 tabular-nums">
                  {t("minutes", { minutes: group.totalMinutes })}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
