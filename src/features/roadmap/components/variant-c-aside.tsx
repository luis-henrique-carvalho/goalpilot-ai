"use client";

import { Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  formatCalendarDate,
  formatMinutesAsHours,
} from "@/features/goals/goal-date-utils";
import type { StudyScheduleDTO } from "@/features/goals/goals.schemas";
import type {
  DerivedRoadmapMetrics,
  RoadmapMilestoneDTO,
} from "@/features/roadmap/roadmap-metrics";

/**
 * Right-hand `5/12` column of the Variant C studio displaying global progress,
 * current milestone exit proof, and pending sessions ready to resume.
 */
export function VariantCAside({
  metrics,
  currentMilestone,
  goalTargetDate,
  schedule,
  locale,
  isPreview,
  onOpenSession,
}: {
  metrics: DerivedRoadmapMetrics;
  currentMilestone: RoadmapMilestoneDTO | undefined;
  goalTargetDate: string;
  schedule: StudyScheduleDTO | null;
  locale: string;
  isPreview: boolean;
  onOpenSession: (sessionId: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const formattedTargetDate = formatCalendarDate(goalTargetDate, locale);
  const weeklyHours = schedule
    ? formatMinutesAsHours(schedule.weeklyMinutes)
    : null;

  return (
    <aside className="min-w-0 space-y-5 lg:col-span-5">
      <Card className="py-5">
        <CardContent className="px-5">
          <p className="rotulo">{t("globalPaceLabel")}</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="num font-display text-[var(--t-3)] font-bold text-foreground">
              {metrics.percent}%
            </span>
            <span className="num font-mono text-[var(--t-rotulo)] text-muted-foreground">
              {t("sessionsCount", {
                done: metrics.completedCount,
                total: metrics.totalCount,
              })}
            </span>
          </div>
          <p className="mt-2 text-[var(--t-rotulo)] text-muted-foreground">
            {weeklyHours
              ? t("targetHorizonSummary", {
                  hours: weeklyHours,
                  date: formattedTargetDate,
                })
              : t("noScheduleSummary", { date: formattedTargetDate })}
          </p>
          {currentMilestone?.exitProof ? (
            <div className="mt-4 border-t border-border pt-4">
              <p className="rotulo text-fita">{t("milestoneExitProofLabel")}</p>
              <p className="mt-1 text-[15px] text-foreground">
                {currentMilestone.exitProof}
              </p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {!isPreview && metrics.pendingSessions.length > 0 ? (
        <Card className="bg-muted py-5">
          <CardContent className="px-5">
            <p className="rotulo text-alerta">
              {t("pendingSessionsTitle", {
                count: metrics.pendingSessions.length,
              })}
            </p>
            <ul className="mt-3 divide-y divide-border">
              {metrics.pendingSessions.map((pending) => (
                <li
                  key={pending.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-medium text-foreground">
                      {pending.title}
                    </p>
                    <p className="font-mono text-[var(--t-rotulo)] text-muted-foreground">
                      {pending.scheduledDateLabel ||
                        formatCalendarDate(pending.date, locale)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenSession(pending.id)}
                    className="min-h-11 shrink-0 bg-card px-3.5 text-[var(--t-rotulo)] font-medium"
                  >
                    {t("resumeSession")}
                  </Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-muted py-4">
          <CardContent className="flex items-start gap-2.5 px-4 text-[var(--t-rotulo)] text-muted-foreground">
            <Sparkles
              className="mt-0.5 size-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>{t("jitExplanationNote")}</span>
          </CardContent>
        </Card>
      )}
    </aside>
  );
}
