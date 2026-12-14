"use client";
import { useTranslations } from "next-intl";
import { Typography } from "@/components/ui/typography";
import { CompletedRoadmap } from "@/features/roadmap/components/completed-roadmap";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

export function ActiveRoadmap({
  proposal,
  locale,
  masteredTopics,
  onToggleMastery,
  masteryPending,
}: {
  proposal: RoadmapProposalDTO;
  locale: string;
  masteredTopics: string[];
  onToggleMastery?: (topic: string, mastered: boolean) => void;
  masteryPending: boolean;
}) {
  const t = useTranslations("Goals.roadmap");
  return (
    <div className="space-y-4">
      <Typography variant="unstyled" as="h2" className="text-lg font-semibold">
        {t("activeRoadmap")}
      </Typography>
      <CompletedRoadmap
        proposal={proposal}
        locale={locale}
        masteredTopics={masteredTopics}
        onToggleMastery={onToggleMastery}
        masteryPending={masteryPending}
      />
    </div>
  );
}
