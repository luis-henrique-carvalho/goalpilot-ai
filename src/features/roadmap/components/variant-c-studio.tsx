"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import type { StudyScheduleDTO } from "@/features/goals/goals.schemas";
import {
  normalizeModalityKey,
  type DerivedRoadmapMetrics,
} from "@/features/roadmap/roadmap-metrics";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { VariantCAside } from "./variant-c-aside";
import { VariantCHeroCard } from "./variant-c-hero-card";
import { VariantCRibbon } from "./variant-c-ribbon";

/**
 * Variant C Studio (`Fita de Capítulos + Estúdio 7/5`) displaying the milestone
 * ribbon, the single `--acao` next session poster, current milestone sessions, and pace aside.
 */
export function VariantCStudio({
  roadmap,
  metrics,
  goalTargetDate,
  goalSuccessCriterion,
  goalBaselineValue,
  schedule,
  locale,
  isPreview,
  isPro,
  highlightedIds,
  onOpenDrawer,
  onOpenSession,
  onOpenFinalProof,
}: {
  roadmap: RoadmapProposalDTO;
  metrics: DerivedRoadmapMetrics;
  goalTargetDate: string;
  goalSuccessCriterion: string;
  goalBaselineValue: string | null;
  schedule: StudyScheduleDTO | null;
  locale: string;
  isPreview: boolean;
  isPro: boolean;
  highlightedIds: ReadonlySet<string>;
  onOpenDrawer: (milestoneId: string) => void;
  onOpenSession: (sessionId: string) => void;
  onOpenFinalProof: () => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const currentMilestoneIndex = Math.max(
    0,
    roadmap.milestones.findIndex((m) => m.id === metrics.currentMilestoneId),
  );
  const currentMilestone = roadmap.milestones[currentMilestoneIndex];
  const currentSessions = roadmap.challenges.filter(
    (s) => s.milestoneId === currentMilestone?.id,
  );

  return (
    <div className="min-w-0 space-y-6">
      <VariantCRibbon
        roadmap={roadmap}
        metrics={metrics}
        goalSuccessCriterion={goalSuccessCriterion}
        locale={locale}
        isPreview={isPreview}
        highlightedIds={highlightedIds}
        onOpenDrawer={onOpenDrawer}
      />

      <div className="grid min-w-0 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 space-y-5 lg:col-span-7">
          <VariantCHeroCard
            roadmap={roadmap}
            metrics={metrics}
            goalSuccessCriterion={goalSuccessCriterion}
            goalBaselineValue={goalBaselineValue}
            locale={locale}
            isPreview={isPreview}
            isPro={isPro}
            onOpenSession={onOpenSession}
            onOpenFinalProof={onOpenFinalProof}
          />

          {currentMilestone ? (
            <Card className="gap-0 py-0">
              <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border px-5 py-4">
                <div className="min-w-0">
                  <p className="rotulo text-primary">
                    {t("milestoneSessionsHeader", {
                      number: String(currentMilestoneIndex + 1).padStart(
                        2,
                        "0",
                      ),
                    })}
                  </p>
                  <CardTitle className="text-base font-semibold">
                    {currentMilestone.title}
                  </CardTitle>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenDrawer(currentMilestone.id)}
                  className="min-h-11 shrink-0 px-3.5 text-[var(--t-rotulo)] font-medium"
                >
                  {t("detailsButton")}
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                <ol className="divide-y divide-border">
                  {currentSessions.map((session) => {
                    const modalityKey = normalizeModalityKey(session.modality);
                    const modalityLabel = modalityKey
                      ? t(`modalities.${modalityKey}`)
                      : session.modality;
                    const isHighlighted = highlightedIds.has(session.id);

                    return (
                      <li
                        key={session.id}
                        data-highlighted={isHighlighted ? "true" : undefined}
                        className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 ${
                          isHighlighted ? "bg-alerta-suave" : ""
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p
                              className={`text-[15px] ${
                                session.completed
                                  ? "text-muted-foreground line-through"
                                  : "font-medium text-foreground"
                              }`}
                            >
                              {session.title}
                            </p>
                            {session.isReferenceChallenge ? (
                              <Badge
                                variant="secondary"
                                className="bg-accent text-[var(--t-rotulo)] font-medium text-primary"
                              >
                                {t("referenceChallengeBadge")}
                              </Badge>
                            ) : null}
                            {isHighlighted ? (
                              <Badge
                                variant="secondary"
                                className="bg-alerta-suave text-[var(--t-rotulo)] font-medium text-alerta"
                              >
                                {t("adjustedBadge")}
                              </Badge>
                            ) : null}
                          </div>
                          <p className="num mt-0.5 font-mono text-[var(--t-rotulo)] text-muted-foreground">
                            {session.scheduledDateLabel ||
                              formatCalendarDate(session.date, locale)}{" "}
                            ·{" "}
                            {t("minutes", { minutes: session.durationMinutes })}
                            {modalityLabel ? ` · ${modalityLabel}` : ""}
                            {session.jitGenerated === false
                              ? ` · ${t("onDemandTag")}`
                              : ""}
                          </p>
                        </div>
                        {!isPreview ? (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenSession(session.id)}
                            className="min-h-11 px-3.5 text-[var(--t-rotulo)] font-medium"
                          >
                            {session.completed
                              ? t("reviewSession")
                              : t("openSession")}
                          </Button>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              </CardContent>
            </Card>
          ) : null}
        </div>

        <VariantCAside
          metrics={metrics}
          currentMilestone={currentMilestone}
          goalTargetDate={goalTargetDate}
          schedule={schedule}
          locale={locale}
          isPreview={isPreview}
          onOpenSession={onOpenSession}
        />
      </div>
    </div>
  );
}
