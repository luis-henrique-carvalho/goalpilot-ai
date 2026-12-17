"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

/**
 * Displays background generation progress (`pending`) or a recoverable error (`failed`).
 */
export function GenerationStatus({
  proposal,
  isPro,
  isSubmitting,
  onRetry,
}: {
  proposal: RoadmapProposalDTO | null;
  isPro: boolean;
  isSubmitting: boolean;
  onRetry: () => void;
}) {
  const t = useTranslations("Goals.roadmap");

  if (proposal?.status === "pending") {
    return (
      <Card className="py-6">
        <CardHeader className="px-6">
          <div className="flex items-start gap-3">
            <Loader2
              className="mt-0.5 size-5 shrink-0 animate-spin text-primary motion-reduce:animate-none"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <CardTitle
                role="heading"
                aria-level={2}
                className="font-display text-[var(--t-1)] font-bold"
              >
                {t("pendingTitle")}
              </CardTitle>
              <CardDescription
                role="status"
                aria-live="polite"
                className="text-[15px]"
              >
                {t("pendingDescription")}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>
    );
  }

  if (proposal?.status === "failed") {
    return (
      <Card className="border-erro py-6">
        <CardHeader className="px-6">
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 size-5 shrink-0 text-erro"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <CardTitle
                role="heading"
                aria-level={2}
                className="font-display text-[var(--t-1)] font-bold"
              >
                {t("failedTitle")}
              </CardTitle>
              <CardDescription role="status" className="text-[15px]">
                {t("failedDescription")}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        {isPro ? (
          <CardContent className="px-6">
            <Button
              type="button"
              onClick={onRetry}
              disabled={isSubmitting}
              className="min-h-11 px-5 text-[15px] font-semibold"
            >
              {isSubmitting ? t("starting") : t("retry")}
            </Button>
          </CardContent>
        ) : null}
      </Card>
    );
  }

  return null;
}
