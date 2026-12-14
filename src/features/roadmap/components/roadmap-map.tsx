"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Background, Controls, ReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useTranslations } from "next-intl";
import { RoadmapNodeDetails } from "./roadmap-node-details";
import { buildRoadmapGraph, SelectNodeContext } from "./roadmap-map-graph";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

type Selection = { type: "milestone" | "challenge"; id: string };

export function RoadmapMap({
  proposal,
  goalTitle,
  locale,
  masteredTopics,
  onToggleMastery,
  masteryPending,
  onSelect,
}: {
  proposal: RoadmapProposalDTO;
  goalTitle: string;
  locale: string;
  masteredTopics: string[];
  onToggleMastery?: (topic: string, mastered: boolean) => void;
  masteryPending: boolean;
  onSelect?: (type: "milestone" | "challenge", id: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const [expanded, setExpanded] = useState<string[]>([]);
  const [selection, setSelection] = useState<Selection | null>(null);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);
  const milestones = useMemo(
    () =>
      [...proposal.milestones].sort((a, b) =>
        a.targetDate.localeCompare(b.targetDate),
      ),
    [proposal.milestones],
  );
  const selectedMilestone =
    selection?.type === "milestone"
      ? milestones.find((m) => m.id === selection.id)
      : undefined;
  const selectedChallenge =
    selection?.type === "challenge"
      ? proposal.challenges.find((c) => c.id === selection.id)
      : undefined;
  const handleToggleExpand = useCallback((id: string) => {
    setExpanded((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }, []);
  const handleSelectNode = useCallback(
    (type: "milestone" | "challenge", id: string) => {
      if (onSelectRef.current) onSelectRef.current(type, id);
      else setSelection({ type, id });
    },
    [],
  );
  const { nodes, edges } = useMemo(
    () =>
      buildRoadmapGraph({
        milestones,
        challenges: proposal.challenges,
        expanded,
        goalTitle,
        milestoneNumberLabel: (number) => t("milestoneNumber", { number }),
        expandLabel: t("expandChallenges"),
        collapseLabel: t("collapseChallenges"),
        expandForLabel: (title) => t("expandFor", { title }),
        collapseForLabel: (title) => t("collapseFor", { title }),
        noChallengesLabel: t("noChallenges"),
        onToggleExpand: handleToggleExpand,
      }),
    [
      proposal.challenges,
      milestones,
      expanded,
      goalTitle,
      t,
      handleToggleExpand,
    ],
  );
  return (
    <div className="relative min-w-0">
      <div
        role="region"
        className="h-[36rem] w-full overflow-hidden rounded-lg border bg-background"
        aria-label={t("mapRegion")}
      >
        <SelectNodeContext.Provider value={handleSelectNode}>
          <ReactFlow
            ariaLabelConfig={{
              "controls.ariaLabel": t("mapControls"),
              "controls.zoomIn.ariaLabel": t("zoomIn"),
              "controls.zoomOut.ariaLabel": t("zoomOut"),
              "controls.fitView.ariaLabel": t("fitMap"),
            }}
            nodes={nodes}
            edges={edges}
            fitView
            minZoom={0.02}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            panOnDrag
            zoomOnPinch
            attributionPosition="bottom-right"
          >
            <Background />
            <Controls
              showInteractive={false}
              className="[&>button]:!border-border [&>button]:!bg-card [&>button]:!text-card-foreground"
            />
          </ReactFlow>
        </SelectNodeContext.Provider>
      </div>
      {(selectedMilestone || selectedChallenge) && (
        <RoadmapNodeDetails
          selectedMilestone={selectedMilestone}
          selectedChallenge={selectedChallenge}
          challengeMilestoneTitle={
            milestones.find((m) => m.id === selectedChallenge?.milestoneId)
              ?.title
          }
          locale={locale}
          masteredTopics={masteredTopics}
          onToggleMastery={onToggleMastery}
          masteryPending={masteryPending}
          onClose={() => setSelection(null)}
        />
      )}
    </div>
  );
}
