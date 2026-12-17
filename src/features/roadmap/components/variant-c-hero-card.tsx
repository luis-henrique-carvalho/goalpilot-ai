"use client";

import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import type { DerivedRoadmapMetrics } from "@/features/roadmap/roadmap-metrics";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

/**
 * Single `--acao` hero card (or final proof summary) in the Variant C Studio.
 */
export function VariantCHeroCard({
  roadmap,
  metrics,
  goalSuccessCriterion,
  goalBaselineValue,
  locale,
  isPreview,
  isPro,
  onOpenSession,
  onOpenFinalProof,
}: {
  roadmap: RoadmapProposalDTO;
  metrics: DerivedRoadmapMetrics;
  goalSuccessCriterion: string;
  goalBaselineValue: string | null;
  locale: string;
  isPreview: boolean;
  isPro: boolean;
  onOpenSession: (sessionId: string) => void;
  onOpenFinalProof: () => void;
}) {
  const t = useTranslations("Goals.roadmap");
  if (isPreview) return null;

  const todaySession = metrics.todaySession;
  if (todaySession) {
    return (
      <Card className="bg-primary py-6 text-primary-foreground ring-0">
        <CardContent className="px-6">
          <p className="num font-mono text-[var(--t-rotulo)] uppercase opacity-90">
            {t("nextSessionOverline")} ·{" "}
            {todaySession.scheduledDateLabel ||
              formatCalendarDate(todaySession.date, locale)}{" "}
            · {t("minutes", { minutes: todaySession.durationMinutes })}
          </p>
          <h2 className="mt-2 font-display text-[var(--t-2)] leading-tight font-bold">
            {todaySession.title}
          </h2>
          <p className="mt-2 text-[15px] opacity-90">
            {todaySession.focusSummary || todaySession.instructions}
          </p>
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenSession(todaySession.id)}
            className="mt-5 min-h-12 bg-card px-6 text-[15px] font-semibold text-foreground hover:bg-muted"
          >
            <span>{t("startNow")}</span>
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

  if (metrics.allSessionsCompleted && !roadmap.finalProofTaken) {
    return (
      <Card className="bg-primary py-6 text-primary-foreground ring-0">
        <CardContent className="px-6">
          <p className="font-mono text-[var(--t-rotulo)] uppercase opacity-90">
            {t("readyForProofOverline")}
          </p>
          <h2 className="mt-2 font-display text-[var(--t-2)] font-bold">
            {goalSuccessCriterion}
          </h2>
          {isPro ? (
            <Button
              type="button"
              variant="secondary"
              onClick={onOpenFinalProof}
              className="mt-5 min-h-12 bg-card px-6 text-[15px] font-semibold text-foreground hover:bg-muted"
            >
              {t("recordFinalProof")}
            </Button>
          ) : null}
        </CardContent>
      </Card>
    );
  }

  if (roadmap.finalProofTaken) {
    return (
      <Card className="border-ok bg-ok-suave py-6">
        <CardContent className="space-y-2 px-6">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-ok">
              <CheckCircle2 className="size-5" aria-hidden="true" />
              <span>{t("finalProofRecordedTitle")}</span>
            </span>
            {roadmap.finalProofScore !== null ? (
              <Badge className="num bg-ok font-mono text-[var(--t-rotulo)] text-primary-foreground">
                {t("finalProofScoreValue", { score: roadmap.finalProofScore })}
              </Badge>
            ) : null}
          </div>
          <p className="text-[15px] text-foreground">{goalSuccessCriterion}</p>
          {goalBaselineValue ? (
            <p className="font-mono text-[var(--t-rotulo)] text-muted-foreground">
              {t("finalProofBaselineComparison", {
                baseline: goalBaselineValue,
              })}
            </p>
          ) : null}
        </CardContent>
      </Card>
    );
  }

  return null;
}
