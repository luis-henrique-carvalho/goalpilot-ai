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
import { GitBranch } from "lucide-react";
import { useTranslations } from "next-intl";
import { Typography } from "@/components/ui/typography";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { ChallengeFlowNode } from "./flow-challenge-node";
import { GoalFlowNode } from "./flow-goal-node";
import { MilestoneFlowNode } from "./flow-milestone-node";
import { FlowViewportFitter } from "./flow-viewport-fitter";
import { SelectNodeContext } from "./roadmap-map-context";
import { buildRoadmapGraph, type MapNodeSelection } from "./roadmap-map-graph";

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
  selectedNode,
  highlightedNodeIds = [],
  onSelect,
}: {
  proposal: RoadmapProposalDTO;
  goalTitle: string;
  goalTargetDate?: string;
  locale: string;
  selectedNode?: MapNodeSelection | null;
  highlightedNodeIds?: readonly string[];
  onSelect: (type: "milestone" | "challenge", id: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const [expanded, setExpanded] = useState<string[]>([]);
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

  const hasPrerequisites = useMemo(
    () => milestones.some((m) => (m.prerequisiteMilestoneIds?.length ?? 0) > 0),
    [milestones],
  );

  const handleToggleExpand = useCallback((id: string) => {
    setExpanded((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }, []);

  const handleSelectNode = useCallback(
    (type: "milestone" | "challenge", id: string) => {
      onSelectRef.current(type, id);
    },
    [],
  );

  const effectiveExpanded = useMemo(() => {
    if (highlightedNodeIds.length === 0) return expanded;
    const highlightedSet = new Set(highlightedNodeIds);
    const autoExpanded = new Set(expanded);
    for (const challenge of proposal.challenges) {
      if (highlightedSet.has(challenge.id)) {
        autoExpanded.add(challenge.milestoneId);
      }
    }
    return [...autoExpanded];
  }, [expanded, highlightedNodeIds, proposal.challenges]);

  const { nodes, edges } = useMemo(
    () =>
      buildRoadmapGraph({
        milestones,
        challenges: proposal.challenges,
        expanded: effectiveExpanded,
        goalTitle,
        goalTargetDate,
        locale,
        selectedNode: selectedNode ?? null,
        highlightedNodeIds,
        labels: {
          goalBadge: t("goalBadge"),
          milestoneNumberLabel: (number) => t("milestoneNumber", { number }),
          estimatedHoursLabel: (hours) => t("estimatedHoursShort", { hours }),
          topicsCountLabel: (count) => t("topicsCount", { count }),
          challengesCountLabel: (count) => t("challengesCount", { count }),
          expandLabel: t("expandChallenges"),
          collapseLabel: t("collapseChallenges"),
          expandForLabel: (title) => t("expandFor", { title }),
          collapseForLabel: (title) => t("collapseFor", { title }),
          noChallengesLabel: t("noChallenges"),
          durationLabel: (minutes) => t("minutes", { minutes }),
          viewDetailsLabel: (title) => t("viewDetails", { title }),
          referenceBadgeLabel: t("referenceChallengeBadge"),
          stepsCountLabel: (count) => t("stepsCountShort", { count }),
          resourcesCountLabel: (count) => t("resourcesCountShort", { count }),
        },
        onToggleExpand: handleToggleExpand,
      }),
    [
      milestones,
      proposal.challenges,
      effectiveExpanded,
      goalTitle,
      goalTargetDate,
      locale,
      selectedNode,
      highlightedNodeIds,
      t,
      handleToggleExpand,
    ],
  );

  return (
    <div
      role="region"
      style={FLOW_THEME_VARS}
      className="relative flex h-[38rem] w-full min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-muted/20"
      aria-label={t("mapRegion")}
    >
      {hasPrerequisites ? (
        <div className="flex items-center gap-2 border-b border-border bg-card/85 px-3 py-1.5 text-xs text-muted-foreground">
          <GitBranch className="size-3.5 shrink-0 text-primary" />
          <Typography variant="unstyled" as="span" className="text-xs">
            {t("mapPrerequisiteLegend")}
          </Typography>
        </div>
      ) : null}
      <div className="min-h-0 flex-1">
        <SelectNodeContext.Provider value={handleSelectNode}>
          <ReactFlowProvider>
            <FlowViewportFitter
              triggerKey={`${proposal.id}:${effectiveExpanded.join(",")}`}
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
    </div>
  );
}
