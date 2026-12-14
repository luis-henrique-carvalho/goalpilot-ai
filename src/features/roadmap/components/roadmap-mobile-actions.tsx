"use client";

import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export function RoadmapMobileActions({
  isPro,
  editing,
  hasDisplayedProposal,
  isViewingActive,
  showGenerateAnother,
  isSubmitting,
  onEditProposal,
  onGenerateAnother,
}: {
  isPro: boolean;
  editing: boolean;
  hasDisplayedProposal: boolean;
  isViewingActive: boolean;
  showGenerateAnother: boolean;
  isSubmitting: boolean;
  onEditProposal: () => void;
  onGenerateAnother: () => void;
}) {
  const t = useTranslations("Goals.roadmap");
  if (
    !isPro ||
    editing ||
    !hasDisplayedProposal ||
    (isViewingActive && !showGenerateAnother)
  ) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-2 lg:hidden">
      {!isViewingActive ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isSubmitting}
          onClick={onEditProposal}
        >
          <Pencil data-icon="inline-start" />
          {t("editProposal")}
        </Button>
      ) : null}
      {showGenerateAnother ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isSubmitting}
          onClick={onGenerateAnother}
        >
          {t("generateAnother")}
        </Button>
      ) : null}
    </div>
  );
}
