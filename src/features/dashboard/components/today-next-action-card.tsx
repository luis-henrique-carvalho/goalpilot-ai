"use client";

import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { LearningGoalDTO } from "@/features/goals/goals.schemas";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { Link } from "@/i18n/navigation";
import { TodayActiveRoadmapCard } from "./today-active-roadmap-card";

/**
 * Left `8/12` decision poster on `/dashboard` (`Hoje.`), featuring the single filled
 * `--acao` card for the learner's immediate next session or next setup action.
 */
export function TodayNextActionCard({
  primaryGoal,
  activeRoadmap,
  latestProposal,
  isPro,
  locale,
}: {
  primaryGoal: LearningGoalDTO | null;
  activeRoadmap: RoadmapProposalDTO | null;
  latestProposal: RoadmapProposalDTO | null;
  isPro: boolean;
  locale: string;
}) {
  const t = useTranslations("Dashboard.today");

  if (!primaryGoal) {
    return (
      <Card className="bg-primary py-6 text-primary-foreground ring-0 sm:py-8">
        <CardContent className="px-6 sm:px-8">
          <h2 className="font-display text-[var(--t-2)] leading-tight font-bold">
            {t("emptyTitle")}
          </h2>
          <p className="mt-2 max-w-[58ch] text-base opacity-90">
            {isPro ? t("emptyDescriptionPro") : t("emptyDescriptionFree")}
          </p>
          <div className="mt-6">
            <Button
              variant="secondary"
              render={<Link href={isPro ? "/goals?new=1" : "/billing"} />}
              nativeButton={false}
              className="min-h-12 bg-card px-6 text-[15px] font-semibold text-foreground hover:bg-muted"
            >
              <span>{isPro ? t("createFirstGoal") : t("upgradeCta")}</span>
              <ArrowRight
                data-icon="inline-end"
                className="text-primary"
                aria-hidden="true"
              />
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (activeRoadmap) {
    return (
      <TodayActiveRoadmapCard
        primaryGoal={primaryGoal}
        activeRoadmap={activeRoadmap}
        locale={locale}
      />
    );
  }

  const isPreviewReady =
    latestProposal?.status === "completed" && !latestProposal.isActive;

  return (
    <Card className="bg-primary py-6 text-primary-foreground ring-0 sm:py-8">
      <CardContent className="px-6 sm:px-8">
        <p className="font-mono text-[var(--t-rotulo)] opacity-90">
          {primaryGoal.outcome}
        </p>
        <h2 className="mt-3 font-display text-[var(--t-2)] leading-tight font-bold">
          {isPreviewReady ? t("previewReadyTitle") : t("generateRoadmapTitle")}
        </h2>
        <p className="mt-2 max-w-[58ch] text-base opacity-90">
          {isPreviewReady
            ? t("previewReadyDescription")
            : t("generateRoadmapDescription", { goal: primaryGoal.outcome })}
        </p>
        <div className="mt-6">
          <Button
            variant="secondary"
            render={
              <Link
                href={`/goals?goalId=${encodeURIComponent(primaryGoal.id)}`}
              />
            }
            nativeButton={false}
            className="min-h-12 bg-card px-6 text-[15px] font-semibold text-foreground hover:bg-muted"
          >
            <span>
              {isPreviewReady ? t("reviewAndConfirm") : t("openGoalRoadmap")}
            </span>
            <ArrowRight
              data-icon="inline-end"
              className="text-primary"
              aria-hidden="true"
            />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
