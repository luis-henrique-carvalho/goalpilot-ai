"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Typography } from "@/components/ui/typography";

export function RoadmapUnsavedCoachBanner({
  isSubmitting,
  onDiscard,
  onSave,
}: {
  isSubmitting: boolean;
  onDiscard: () => void;
  onSave: () => void;
}) {
  const t = useTranslations("Goals.roadmap");
  return (
    <Card size="sm" role="status" className="border-primary/40 bg-primary/5">
      <CardContent className="flex flex-wrap items-center justify-between gap-2">
        <Typography
          variant="unstyled"
          as="p"
          className="text-xs font-medium text-foreground"
        >
          {t("coachUnsavedDraftNotice")}
        </Typography>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isSubmitting}
            onClick={onDiscard}
          >
            {t("discardChanges")}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isSubmitting}
            onClick={onSave}
          >
            {isSubmitting ? t("saving") : t("saveChanges")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
