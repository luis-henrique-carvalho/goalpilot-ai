"use client";

import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { RoadmapContent } from "@/features/roadmap/roadmap.schemas";
import { RoadmapNodeDetails } from "./roadmap-node-details";

export type NodeSelection = { type: "milestone" | "challenge"; id: string };

export function RoadmapDraftPanel({
  selection,
  locale,
  highlightedNodeIds = [],
  isPro,
  isViewingActive = false,
  content,
  error = null,
  onSelectNode,
}: {
  selection: NodeSelection;
  locale: string;
  highlightedNodeIds?: readonly string[];
  isPro: boolean;
  isViewingActive?: boolean;
  content: RoadmapContent;
  error?: string | null;
  onSelectNode?: (type: "milestone" | "challenge", id: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");

  const sortedMilestones = [...content.milestones].sort((a, b) =>
    a.targetDate.localeCompare(b.targetDate),
  );
  const milestoneIndex =
    selection.type === "milestone"
      ? sortedMilestones.findIndex((x) => x.id === selection.id)
      : -1;
  const m =
    selection.type === "milestone"
      ? content.milestones.find((x) => x.id === selection.id)
      : undefined;
  const c =
    selection.type === "challenge"
      ? content.challenges.find((x) => x.id === selection.id)
      : undefined;

  if (!m && !c) return null;

  return (
    <div className="space-y-4">
      <RoadmapNodeDetails
        selectedMilestone={m}
        milestoneIndex={milestoneIndex >= 0 ? milestoneIndex : 0}
        allMilestones={sortedMilestones}
        milestoneChallenges={
          m
            ? content.challenges.filter((item) => item.milestoneId === m.id)
            : []
        }
        selectedChallenge={c}
        challengeMilestoneTitle={
          content.milestones.find((x) => x.id === c?.milestoneId)?.title
        }
        locale={locale}
        isHighlighted={highlightedNodeIds.includes(selection.id)}
        onSelectNode={onSelectNode}
      />
      {error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{t(error)}</AlertDescription>
        </Alert>
      ) : null}
      {isViewingActive && isPro ? (
        <Alert>
          <AlertDescription className="text-xs">
            {t("activeImmutableHint")}
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
