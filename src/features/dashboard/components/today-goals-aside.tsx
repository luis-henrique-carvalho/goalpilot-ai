"use client";

import { useTranslations } from "next-intl";
import { Card, CardContent } from "@/components/ui/card";
import { formatMinutesAsHours } from "@/features/goals/goal-date-utils";
import type {
  LearningGoalDTO,
  StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import { deriveRoadmapMetrics } from "@/features/roadmap/roadmap-metrics";
import type { GoalRoadmapSummaryEntry } from "@/features/roadmap/roadmap.schemas";
import { Link } from "@/i18n/navigation";

/**
 * Right-hand `4/12` summary list of the user's Learning Goals with real session
 * completion percentages derived from each active roadmap.
 */
export function TodayGoalsAside({
  goals,
  roadmapsByGoal,
  studySchedule,
}: {
  goals: LearningGoalDTO[];
  roadmapsByGoal: Record<string, GoalRoadmapSummaryEntry>;
  studySchedule: StudyScheduleDTO | null;
}) {
  const t = useTranslations("Dashboard.today");
  const weeklyHours = studySchedule
    ? formatMinutesAsHours(studySchedule.weeklyMinutes)
    : "0";

  return (
    <Card className="py-5">
      <CardContent className="space-y-4 px-5">
        <p className="rotulo">{t("yourGoalsTitle", { count: goals.length })}</p>
        {goals.length > 0 ? (
          <ul className="divide-y divide-border">
            {goals.map((goal) => {
              const entry = roadmapsByGoal[goal.id];
              const active = entry?.activeRoadmap ?? null;
              const latest = entry?.latestProposal ?? null;
              const metrics = active ? deriveRoadmapMetrics(active) : null;
              const pct = metrics?.percent ?? 0;

              let statusText: string;
              if (active && active.finalProofTaken) {
                statusText = t("goalStatusCompleted", {
                  score: active.finalProofScore ?? 100,
                });
              } else if (active && metrics) {
                statusText = t("goalSessionsProgress", {
                  done: metrics.completedCount,
                  total: metrics.totalCount,
                  hours: weeklyHours,
                });
              } else if (latest?.status === "completed" && !latest.isActive) {
                statusText = t("goalStatusPreview");
              } else if (latest?.status === "pending") {
                statusText = t("goalStatusPending");
              } else {
                statusText = t("goalStatusDraft");
              }

              return (
                <li key={goal.id} className="py-3.5 first:pt-0 last:pb-0">
                  <Link
                    href={`/goals?goalId=${encodeURIComponent(goal.id)}`}
                    className="group block min-h-11"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0 break-words text-[15px] font-semibold text-foreground group-hover:text-primary">
                        {goal.outcome}
                      </span>
                      <span className="num shrink-0 font-mono text-[var(--t-rotulo)] text-primary">
                        {pct}%
                      </span>
                    </div>
                    <p className="mt-1 text-[var(--t-rotulo)] text-muted-foreground">
                      {statusText}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-[15px] text-muted-foreground">{t("noGoalsYet")}</p>
        )}
      </CardContent>
    </Card>
  );
}
