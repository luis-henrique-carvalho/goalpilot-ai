"use client";

import { ArrowRight, Route } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Link } from "@/i18n/navigation";

/**
 * Empty state shown when a Learning Goal has no roadmap preview or active roadmap yet.
 */
export function RoadmapEmptyState({
  isPro,
  isSubmitting,
  onGenerate,
}: {
  isPro: boolean;
  isSubmitting: boolean;
  onGenerate: () => void;
}) {
  const t = useTranslations("Goals.roadmap");

  return (
    <Empty className="border bg-card">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Route aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>{t("emptyPreviewTitle")}</EmptyTitle>
        <EmptyDescription>{t("emptyPreviewDescription")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        {isPro ? (
          <Button
            type="button"
            onClick={onGenerate}
            disabled={isSubmitting}
            className="min-h-12 px-6 text-[15px] font-semibold"
          >
            <span>{isSubmitting ? t("starting") : t("generatePreview")}</span>
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        ) : (
          <Button
            variant="outline"
            render={<Link href="/billing" />}
            nativeButton={false}
            className="min-h-11 px-5 text-[15px]"
          >
            <span>{t("manageSubscription")}</span>
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        )}
      </EmptyContent>
    </Empty>
  );
}
