"use client";

import { useState } from "react";
import { Accordion } from "@/components/ui/accordion";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { CompletedRoadmapMilestoneItem } from "./completed-roadmap-milestone-item";

export function CompletedRoadmap({
  proposal,
  locale,
  masteredTopics = [],
  highlightedNodeIds = [],
  onToggleMastery,
  masteryPending = false,
  onSelect,
}: {
  proposal: RoadmapProposalDTO;
  locale: string;
  masteredTopics?: string[];
  highlightedNodeIds?: readonly string[];
  onToggleMastery?: (topic: string, mastered: boolean) => void;
  masteryPending?: boolean;
  onSelect?: (type: "milestone" | "challenge", id: string) => void;
}) {
  const sortedMilestones = [...proposal.milestones].sort((a, b) =>
    a.targetDate.localeCompare(b.targetDate),
  );
  const [openIds, setOpenIds] = useState<string[]>(() =>
    sortedMilestones[0] ? [sortedMilestones[0].id] : [],
  );

  if (!sortedMilestones.length) return null;

  const highlightedSet = new Set(highlightedNodeIds);
  const autoOpenIds =
    highlightedSet.size === 0
      ? openIds
      : Array.from(
          new Set([
            ...openIds,
            ...sortedMilestones
              .filter(
                (m) =>
                  highlightedSet.has(m.id) ||
                  proposal.challenges.some(
                    (c) => c.milestoneId === m.id && highlightedSet.has(c.id),
                  ),
              )
              .map((m) => m.id),
          ]),
        );

  return (
    <Accordion
      multiple
      value={autoOpenIds}
      onValueChange={setOpenIds}
      className="divide-y divide-border rounded-xl border border-border bg-card"
    >
      {sortedMilestones.map((milestone, index) => (
        <CompletedRoadmapMilestoneItem
          key={milestone.id}
          milestone={milestone}
          index={index}
          challenges={proposal.challenges.filter(
            (c) => c.milestoneId === milestone.id,
          )}
          locale={locale}
          masteredTopics={masteredTopics}
          highlightedNodeIds={highlightedNodeIds}
          onToggleMastery={onToggleMastery}
          masteryPending={masteryPending}
          onSelect={onSelect}
        />
      ))}
    </Accordion>
  );
}
