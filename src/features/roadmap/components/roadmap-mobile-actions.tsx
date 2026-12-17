"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export function RoadmapMobileActions({
  isPro,
  hasDisplayedProposal,
  showGenerateAnother,
  isSubmitting,
  onGenerateAnother,
}: {
  isPro: boolean;
  hasDisplayedProposal: boolean;
  showGenerateAnother: boolean;
  isSubmitting: boolean;
  onGenerateAnother: () => void;
}) {
  const t = useTranslations("Goals.roadmap");
  if (!isPro || !hasDisplayedProposal || !showGenerateAnother) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-2 lg:hidden">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={isSubmitting}
        onClick={onGenerateAnother}
      >
        {t("generateAnother")}
      </Button>
    </div>
  );
}
