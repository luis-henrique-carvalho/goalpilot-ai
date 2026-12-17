"use client";

import { ArrowRight, CheckCircle2, Route } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import type { LearningGoalDTO } from "@/features/goals/goals.schemas";
import { deriveRoadmapMetrics } from "@/features/roadmap/roadmap-metrics";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { Link } from "@/i18n/navigation";

/**
 * Renders the primary action card on `Hoje.` when the primary goal already has
 * an active locked roadmap (next session, ready for final proof, or completed).
 */
export function TodayActiveRoadmapCard({
  primaryGoal,
  activeRoadmap,
  locale,
}: {
  primaryGoal: LearningGoalDTO;
  activeRoadmap: RoadmapProposalDTO;
  locale: string;
}) {
  const t = useTranslations("Dashboard.today");
  const tRoadmap = useTranslations("Goals.roadmap");
  const metrics = deriveRoadmapMetrics(activeRoadmap);
  const todaySession = metrics.todaySession;

  if (todaySession) {
    const dateLabel =
      todaySession.scheduledDateLabel ||
      formatCalendarDate(todaySession.date, locale);

    return (
      <Card className="bg-primary py-6 text-primary-foreground ring-0 sm:py-8">
        <CardContent className="px-6 sm:px-8">
          <div className="num flex flex-wrap items-center gap-2 font-mono text-[var(--t-rotulo)] opacity-90">
            <span>{primaryGoal.outcome}</span>
            <span aria-hidden="true">·</span>
            <span>{dateLabel}</span>
            <span aria-hidden="true">·</span>
            <span>
              {tRoadmap("minutes", { minutes: todaySession.durationMinutes })}
            </span>
          </div>
          <h2 className="mt-3 font-display text-[var(--t-2)] leading-tight font-bold">
            {todaySession.title}
          </h2>
          <p className="mt-2 max-w-[58ch] text-base opacity-90">
            {todaySession.focusSummary || todaySession.instructions}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              render={
                <Link
                  href={`/goals?goalId=${encodeURIComponent(primaryGoal.id)}&session=${encodeURIComponent(todaySession.id)}`}
                />
              }
              nativeButton={false}
              className="min-h-12 bg-card px-6 text-[15px] font-semibold text-foreground hover:bg-muted"
            >
              <span>{t("startTodaySession")}</span>
              <ArrowRight
                data-icon="inline-end"
                className="text-primary"
                aria-hidden="true"
              />
            </Button>
            <Button
              variant="outline"
              render={
                <Link
                  href={`/goals?goalId=${encodeURIComponent(primaryGoal.id)}`}
                />
              }
              nativeButton={false}
              className="min-h-11 border-primary-foreground/35 bg-transparent px-4 text-[15px] text-primary-foreground hover:bg-acao-forte hover:text-primary-foreground"
            >
              <Route data-icon="inline-start" aria-hidden="true" />
              <span>{t("openFullRoadmap")}</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (activeRoadmap.finalProofTaken) {
    return (
      <Card className="border-ok bg-ok-suave py-6 sm:py-8">
        <CardContent className="px-6 sm:px-8">
          <CheckCircle2 className="size-6 text-ok" aria-hidden="true" />
          <h2 className="mt-3 font-display text-[var(--t-2)] font-bold text-foreground">
            {t("finalProofDoneTitle", {
              score: activeRoadmap.finalProofScore ?? 100,
            })}
          </h2>
          <p className="mt-1 text-[15px] text-muted-foreground">
            {t("finalProofDoneDescription")}
          </p>
          <Button
            render={
              <Link
                href={`/goals?goalId=${encodeURIComponent(primaryGoal.id)}`}
              />
            }
            nativeButton={false}
            className="mt-5 min-h-12 px-5 text-[15px] font-semibold"
          >
            <span>{t("openFullRoadmap")}</span>
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-primary py-6 text-primary-foreground ring-0 sm:py-8">
      <CardContent className="px-6 sm:px-8">
        <CheckCircle2 className="size-6" aria-hidden="true" />
        <h2 className="mt-3 font-display text-[var(--t-2)] font-bold">
          {t("allSessionsDoneTitle")}
        </h2>
        <p className="mt-1 text-[15px] opacity-90">
          {t("allSessionsDoneDescription")}
        </p>
        <Button
          variant="secondary"
          render={
            <Link
              href={`/goals?goalId=${encodeURIComponent(primaryGoal.id)}`}
            />
          }
          nativeButton={false}
          className="mt-5 min-h-12 bg-card px-5 text-[15px] font-semibold text-foreground hover:bg-muted"
        >
          <span>{t("goToFinalProof")}</span>
          <ArrowRight
            data-icon="inline-end"
            className="text-primary"
            aria-hidden="true"
          />
        </Button>
      </CardContent>
    </Card>
  );
}
