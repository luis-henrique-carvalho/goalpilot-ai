"use client";
// shadcn-ignore: React Flow canvas delegating Shadcn UI primitives to custom nodes and details

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  ReactFlowProvider,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useTranslations } from "next-intl";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { ChallengeFlowNode } from "./flow-challenge-node";
import { GoalFlowNode } from "./flow-goal-node";
import { MilestoneFlowNode } from "./flow-milestone-node";
import { FlowViewportFitter } from "./flow-viewport-fitter";
import { SelectNodeContext } from "./roadmap-map-context";
import { buildRoadmapGraph, type MapNodeSelection } from "./roadmap-map-graph";
import { RoadmapNodeDetails } from "./roadmap-node-details";

const nodeTypes = {
  goalNode: GoalFlowNode,
  milestoneNode: MilestoneFlowNode,
  challengeNode: ChallengeFlowNode,
};

const FLOW_THEME_VARS = {
  "--xy-background-color": "transparent",
  "--xy-controls-button-background-color": "var(--card)",
  "--xy-controls-button-background-color-hover": "var(--muted)",
  "--xy-controls-button-color": "var(--foreground)",
  "--xy-controls-button-border-color": "var(--border)",
  "--xy-attribution-background-color": "transparent",
} as CSSProperties;

export function RoadmapMap({
  proposal,
  goalTitle,
  goalTargetDate,
  locale,
  masteredTopics,
  onToggleMastery,
  masteryPending,
  selectedNode,
  onSelect,
}: {
  proposal: RoadmapProposalDTO;
  goalTitle: string;
  goalTargetDate?: string;
  locale: string;
  masteredTopics: string[];
  onToggleMastery?: (topic: string, mastered: boolean) => void;
  masteryPending: boolean;
  selectedNode?: MapNodeSelection | null;
  onSelect?: (type: "milestone" | "challenge", id: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const [expanded, setExpanded] = useState<string[]>([]);
  const [localSelection, setLocalSelection] = useState<MapNodeSelection | null>(
    null,
  );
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

  const activeSelection = selectedNode ?? localSelection;
  const selectedMilestone =
    !onSelect && localSelection?.type === "milestone"
      ? milestones.find((m) => m.id === localSelection.id)
      : undefined;
  const selectedChallenge =
    !onSelect && localSelection?.type === "challenge"
      ? proposal.challenges.find((c) => c.id === localSelection.id)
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
      else setLocalSelection({ type, id });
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
        goalTargetDate,
        locale,
        selectedNode: activeSelection,
        labels: {
          goalBadge: t("goalBadge"),
          milestoneNumberLabel: (number) => t("milestoneNumber", { number }),
          topicsCountLabel: (count) => t("topicsCount", { count }),
          challengesCountLabel: (count) => t("challengesCount", { count }),
          expandLabel: t("expandChallenges"),
          collapseLabel: t("collapseChallenges"),
          expandForLabel: (title) => t("expandFor", { title }),
          collapseForLabel: (title) => t("collapseFor", { title }),
          noChallengesLabel: t("noChallenges"),
          durationLabel: (minutes) => t("minutes", { minutes }),
          viewDetailsLabel: (title) => t("viewDetails", { title }),
        },
        onToggleExpand: handleToggleExpand,
      }),
    [
      milestones,
      proposal.challenges,
      expanded,
      goalTitle,
      goalTargetDate,
      locale,
      activeSelection,
      t,
      handleToggleExpand,
    ],
  );

  return (
    <div className="relative min-w-0">
      <div
        role="region"
        style={FLOW_THEME_VARS}
        className="relative h-[38rem] w-full overflow-hidden rounded-xl border border-border bg-muted/20"
        aria-label={t("mapRegion")}
      >
        <SelectNodeContext.Provider value={handleSelectNode}>
          <ReactFlowProvider>
            <FlowViewportFitter
              triggerKey={`${proposal.id}:${expanded.join(",")}`}
            />
            <ReactFlow
              ariaLabelConfig={{
                "controls.ariaLabel": t("mapControls"),
                "controls.zoomIn.ariaLabel": t("zoomIn"),
                "controls.zoomOut.ariaLabel": t("zoomOut"),
                "controls.fitView.ariaLabel": t("fitMap"),
              }}
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              fitView
              fitViewOptions={{ padding: 0.24, maxZoom: 1.05 }}
              minZoom={0.15}
              maxZoom={1.5}
              nodesDraggable={false}
              nodesConnectable={false}
              elementsSelectable={false}
              panOnDrag
              zoomOnPinch
              onNodeClick={(_event, node) => {
                if (node.id.startsWith("milestone-")) {
                  handleSelectNode(
                    "milestone",
                    node.id.replace("milestone-", ""),
                  );
                } else if (node.id.startsWith("challenge-")) {
                  handleSelectNode(
                    "challenge",
                    node.id.replace("challenge-", ""),
                  );
                }
              }}
              attributionPosition="bottom-right"
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={20}
                size={1.2}
                color="var(--border)"
              />
              <Controls
                showInteractive={false}
                className="!rounded-lg !border !border-border !bg-card !shadow-sm"
              />
            </ReactFlow>
          </ReactFlowProvider>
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
          onClose={() => setLocalSelection(null)}
        />
      )}
    </div>
  );
}
