"use client";

import { Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { cn } from "@/lib/utils";

type Challenge = RoadmapProposalDTO["challenges"][number];

export function CompletedRoadmapChallengeButton({
  challenge,
  locale,
  highlighted,
  onSelect,
}: {
  challenge: Challenge;
  locale: string;
  highlighted: boolean;
  onSelect?: (type: "milestone" | "challenge", id: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  return (
    <Button
      type="button"
      variant="outline"
      aria-label={t("viewDetails", { title: challenge.title })}
      data-highlighted={highlighted ? "true" : undefined}
      onClick={() => onSelect?.("challenge", challenge.id)}
      className={cn(
        "h-auto w-full justify-between gap-3 rounded-lg bg-muted/20 p-2.5 text-left font-normal whitespace-normal hover:border-primary/40 hover:bg-muted/40",
        highlighted &&
          "border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/40",
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold break-words text-foreground">
            {challenge.title}
          </span>
          {challenge.isReferenceChallenge ? (
            <Badge
              variant="secondary"
              className="gap-1 px-1.5 py-0 text-[10px]"
            >
              <Sparkles className="size-2.5" />
              {t("referenceChallengeBadge")}
            </Badge>
          ) : null}
          {highlighted ? (
            <Badge
              variant="secondary"
              className="border-amber-500/40 bg-amber-500/15 px-1.5 py-0 text-[10px]"
            >
              {t("coachPreviewNodeBadge")}
            </Badge>
          ) : null}
        </div>
        <div className="mt-0.5 text-[11px] text-muted-foreground">
          {formatCalendarDate(challenge.date, locale)}
          {challenge.steps && challenge.steps.length > 0
            ? ` · ${t("stepsCountShort", { count: challenge.steps.length })}`
            : ""}
        </div>
      </div>
      <Badge variant="secondary" className="shrink-0 tabular-nums">
        {t("minutes", { minutes: challenge.durationMinutes })}
      </Badge>
    </Button>
  );
}
