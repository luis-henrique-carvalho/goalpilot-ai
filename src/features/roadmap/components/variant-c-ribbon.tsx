"use client";

import { Check, Flag, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import {
  getMilestoneStatus,
  type DerivedRoadmapMetrics,
} from "@/features/roadmap/roadmap-metrics";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

/**
 * Horizontal chapter ribbon (`Fita de marcos`) displaying numbered milestones,
 * `--fita` active stripe, prerequisite locks, and the Final Proof destination card.
 */
export function VariantCRibbon({
  roadmap,
  metrics,
  goalSuccessCriterion,
  locale,
  isPreview,
  highlightedIds,
  onOpenDrawer,
}: {
  roadmap: RoadmapProposalDTO;
  metrics: DerivedRoadmapMetrics;
  goalSuccessCriterion: string;
  locale: string;
  isPreview: boolean;
  highlightedIds: ReadonlySet<string>;
  onOpenDrawer: (milestoneId: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");

  return (
    <section aria-label={t("ribbonAriaLabel")} className="min-w-0 max-w-full">
      <div className="flex w-full max-w-full gap-3 overflow-x-auto pb-2">
        {roadmap.milestones.map((milestone, index) => {
          const status = getMilestoneStatus(milestone.id, metrics);
          const msSessions = roadmap.challenges.filter(
            (s) => s.milestoneId === milestone.id,
          );
          const doneCount = msSessions.filter((s) =>
            Boolean(s.completed),
          ).length;
          const isCurrent = status === "active";
          const isLocked = !isPreview && status === "locked";
          const isHighlighted = highlightedIds.has(milestone.id);
          const dateLabel = formatCalendarDate(milestone.targetDate, locale);

          return (
            <button
              key={milestone.id}
              type="button"
              data-highlighted={isHighlighted ? "true" : undefined}
              onClick={() => onOpenDrawer(milestone.id)}
              className={`relative min-h-24 w-60 shrink-0 rounded-xl border bg-card p-4 text-left transition-colors duration-150 ${
                isHighlighted
                  ? "border-alerta bg-alerta-suave"
                  : isCurrent
                    ? "border-primary"
                    : "border-border hover:border-linha-forte"
              }`}
            >
              {isCurrent ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-4 top-0 h-1 rounded-b-full bg-fita"
                />
              ) : null}
              <div className="flex items-center justify-between gap-2 font-mono text-[var(--t-rotulo)] text-muted-foreground">
                <span className="num">
                  {String(index + 1).padStart(2, "0")} · {dateLabel}
                </span>
                {status === "completed" ? (
                  <Check
                    className="size-4 shrink-0 text-ok"
                    aria-hidden="true"
                  />
                ) : isLocked ? (
                  <Lock className="size-3.5 shrink-0" aria-hidden="true" />
                ) : null}
              </div>
              <p className="mt-1.5 line-clamp-2 text-[15px] font-semibold text-foreground">
                {milestone.title}
              </p>
              <p className="num mt-2 font-mono text-[var(--t-rotulo)] text-muted-foreground">
                {t("sessionsCount", {
                  done: doneCount,
                  total: msSessions.length,
                })}
              </p>
            </button>
          );
        })}

        <Card className="flex min-h-24 w-56 shrink-0 justify-between bg-muted p-4">
          <p className="rotulo inline-flex items-center gap-1.5 text-primary">
            <Flag className="size-3.5" aria-hidden="true" />
            <span>{t("finalProofLabel")}</span>
          </p>
          <p className="line-clamp-2 text-[var(--t-rotulo)] font-medium text-foreground">
            {goalSuccessCriterion}
          </p>
        </Card>
      </div>
    </section>
  );
}
