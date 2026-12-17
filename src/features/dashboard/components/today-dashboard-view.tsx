"use client";

import { useState, type ReactNode } from "react";
import { CalendarClock } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ScheduleDrawer } from "@/features/goals/components/schedule-drawer";
import type {
  LearningGoalDTO,
  StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import type { GoalRoadmapSummaryEntry } from "@/features/roadmap/roadmap.schemas";
import { TodayGoalsAside } from "./today-goals-aside";
import { TodayNextActionCard } from "./today-next-action-card";

/**
 * Consolidated `Hoje.` (`/dashboard`) 8/4 Decision Poster screen with shared
 * Study Schedule drawer trigger, active session CTA, and real goal progress aside.
 */
export function TodayDashboardView({
  goals,
  roadmapsByGoal,
  studySchedule,
  isPro,
  locale,
  accountAndPlanSlot,
}: {
  goals: LearningGoalDTO[];
  roadmapsByGoal: Record<string, GoalRoadmapSummaryEntry>;
  studySchedule: StudyScheduleDTO | null;
  isPro: boolean;
  locale: string;
  accountAndPlanSlot?: ReactNode;
}) {
  const t = useTranslations("Dashboard.today");
  const [scheduleOpen, setScheduleOpen] = useState(false);

  const primaryGoal =
    goals.find((goal) => Boolean(roadmapsByGoal[goal.id]?.activeRoadmap)) ??
    goals[0] ??
    null;
  const primaryEntry = primaryGoal ? roadmapsByGoal[primaryGoal.id] : undefined;

  return (
    <section aria-label={t("title")} className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="rotulo text-primary">— {t("overline")}</p>
          <h1 className="mt-2 font-display text-[var(--t-4)] leading-[1.1] font-bold tracking-[-0.032em] text-foreground">
            {t("title")}
            <span className="text-primary">.</span>
          </h1>
          <p className="mt-1 text-base text-muted-foreground">
            {t("subtitle")}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setScheduleOpen(true)}
          className="min-h-11 px-4 text-[15px]"
        >
          <CalendarClock
            data-icon="inline-start"
            className="text-primary"
            aria-hidden="true"
          />
          <span>{t("viewSchedule")}</span>
        </Button>
      </header>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-8">
          <TodayNextActionCard
            primaryGoal={primaryGoal}
            activeRoadmap={primaryEntry?.activeRoadmap ?? null}
            latestProposal={primaryEntry?.latestProposal ?? null}
            isPro={isPro}
            locale={locale}
          />
        </div>

        <aside className="min-w-0 space-y-5 lg:col-span-4">
          <TodayGoalsAside
            goals={goals}
            roadmapsByGoal={roadmapsByGoal}
            studySchedule={studySchedule}
          />
          {accountAndPlanSlot}
        </aside>
      </div>

      <ScheduleDrawer
        open={scheduleOpen}
        goals={goals}
        studySchedule={studySchedule}
        isPro={isPro}
        locale={locale}
        onClose={() => setScheduleOpen(false)}
      />
    </section>
  );
}
