"use client";

import { Check, Sparkles, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Typography } from "@/components/ui/typography";
import type { PendingCoachPreview } from "@/features/roadmap/hooks/use-roadmap-coach";

export function RoadmapCoachPreviewBanner({
  preview,
  disabled,
  onApply,
  onDiscard,
}: {
  preview: PendingCoachPreview;
  disabled: boolean;
  onApply: () => void;
  onDiscard: () => void;
}) {
  const t = useTranslations("Goals.roadmap");

  return (
    <Card
      size="sm"
      role="region"
      aria-label={t("coachPreviewTitle")}
      className="border-amber-500/40 bg-amber-500/10"
    >
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="size-4 shrink-0 text-amber-700 dark:text-amber-300" />
            <Typography
              variant="unstyled"
              as="span"
              className="text-sm font-semibold text-foreground"
            >
              {t("coachPreviewTitle")}
            </Typography>
            <Badge variant="secondary" className="text-[11px]">
              {t("coachChangedNodesCount", {
                count: preview.changedNodeIds.length,
              })}
            </Badge>
          </div>
          <Typography
            variant="unstyled"
            as="p"
            className="text-xs font-medium text-foreground"
          >
            {preview.reply}
          </Typography>
          {preview.changeSummary && preview.changeSummary !== preview.reply ? (
            <Typography
              variant="unstyled"
              as="p"
              className="text-xs text-muted-foreground"
            >
              {preview.changeSummary}
            </Typography>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled}
            onClick={onDiscard}
          >
            <Undo2 data-icon="inline-start" />
            {t("coachDiscardPreview")}
          </Button>
          <Button type="button" size="sm" disabled={disabled} onClick={onApply}>
            <Check data-icon="inline-start" />
            {t("coachApplyToDraft")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
