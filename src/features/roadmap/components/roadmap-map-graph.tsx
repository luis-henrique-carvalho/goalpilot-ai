// shadcn-ignore: pure React Flow graph builder
import { MarkerType, Position, type Edge, type Node } from "@xyflow/react";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import type { ChallengeNodeData } from "./flow-challenge-node";
import type { GoalNodeData } from "./flow-goal-node";
import type { MilestoneNodeData } from "./flow-milestone-node";
import { layoutRoadmap, type NodePlacement } from "./roadmap-map-layout";

export type MapNodeSelection = {
  type: "milestone" | "challenge";
  id: string;
};

type GraphLabels = {
  goalBadge: string;
  milestoneNumberLabel: (number: number) => string;
  estimatedHoursLabel: (hours: number) => string;
  topicsCountLabel: (count: number) => string;
  challengesCountLabel: (count: number) => string;
  expandLabel: string;
  collapseLabel: string;
  expandForLabel: (title: string) => string;
  collapseForLabel: (title: string) => string;
  noChallengesLabel: string;
  durationLabel: (minutes: number) => string;
  viewDetailsLabel: (title: string) => string;
  referenceBadgeLabel: string;
  stepsCountLabel: (count: number) => string;
  resourcesCountLabel: (count: number) => string;
};

function formatChallengeMetaSummary(
  challenge: RoadmapProposalDTO["challenges"][number],
  labels: GraphLabels,
): string | undefined {
  const parts: string[] = [];
  if (challenge.steps && challenge.steps.length > 0) {
    parts.push(labels.stepsCountLabel(challenge.steps.length));
  }
  if (challenge.resources && challenge.resources.length > 0) {
    parts.push(labels.resourcesCountLabel(challenge.resources.length));
  }
  return parts.length > 0 ? parts.join(" · ") : undefined;
}

function appendChallenges({
  milestoneId,
  mId,
  children,
  positions,
  isLeft,
  locale,
  selectedNode,
  highlightedSet,
  labels,
  nodes,
  edges,
}: {
  milestoneId: string;
  mId: string;
  children: RoadmapProposalDTO["challenges"];
  positions: Map<string, NodePlacement>;
  isLeft: boolean;
  locale: string;
  selectedNode?: MapNodeSelection | null;
  highlightedSet: ReadonlySet<string>;
  labels: GraphLabels;
  nodes: Node[];
  edges: Edge[];
}) {
  children.forEach((c) => {
    const childId = `challenge-${c.id}`;
    const cPos = positions.get(childId)!;
    nodes.push({
      id: childId,
      type: "challengeNode",
      style: { pointerEvents: "all" },
      position: { x: cPos.x, y: cPos.y },
      draggable: false,
      selectable: false,
      data: {
        kind: "challenge",
        id: c.id,
        title: c.title,
        detailsLabel: labels.viewDetailsLabel(c.title),
        dateLabel: formatCalendarDate(c.date, locale),
        durationLabel: labels.durationLabel(c.durationMinutes),
        criterion: c.completionCriterion,
        isReferenceChallenge: Boolean(c.isReferenceChallenge),
        referenceBadgeLabel: labels.referenceBadgeLabel,
        metaSummary: formatChallengeMetaSummary(c, labels),
        selected:
          selectedNode?.type === "challenge" && selectedNode.id === c.id,
        highlighted: highlightedSet.has(c.id),
        targetPosition: isLeft ? Position.Right : Position.Left,
      } satisfies ChallengeNodeData,
    });
    edges.push({
      id: `edge-${milestoneId}-${c.id}`,
      source: mId,
      target: childId,
      type: "smoothstep",
      style: {
        stroke: "var(--primary)",
        strokeOpacity: 0.45,
        strokeWidth: 1.75,
        strokeDasharray: "4 4",
      },
    });
  });
}

export function buildRoadmapGraph({
  milestones,
  challenges,
  expanded,
  goalTitle,
  goalTargetDate,
  locale,
  selectedNode,
  highlightedNodeIds = [],
  labels,
  onToggleExpand,
}: {
  milestones: RoadmapProposalDTO["milestones"];
  challenges: RoadmapProposalDTO["challenges"];
  expanded: string[];
  goalTitle: string;
  goalTargetDate?: string;
  locale: string;
  selectedNode?: MapNodeSelection | null;
  highlightedNodeIds?: readonly string[];
  labels: GraphLabels;
  onToggleExpand: (id: string) => void;
}) {
  const highlightedSet = new Set(highlightedNodeIds);
  const positions = layoutRoadmap(milestones, challenges, expanded);
  const milestoneIdSet = new Set(milestones.map((m) => m.id));
  const nodes: Node[] = [
    {
      id: "goal",
      type: "goalNode",
      position: { x: -120, y: -60 },
      draggable: false,
      selectable: false,
      data: {
        kind: "goal",
        badge: labels.goalBadge,
        title: goalTitle,
        targetDate: goalTargetDate
          ? formatCalendarDate(goalTargetDate, locale)
          : "",
      } satisfies GoalNodeData,
    },
  ];
  const edges: Edge[] = [];

  milestones.forEach((m, index) => {
    const mid = `milestone-${m.id}`;
    const open = expanded.includes(m.id);
    const children = challenges.filter((c) => c.milestoneId === m.id);
    const pos = positions.get(mid)!;
    const isLeft = pos.side === "left";

    nodes.push({
      id: mid,
      type: "milestoneNode",
      style: { pointerEvents: "all" },
      position: { x: pos.x, y: pos.y },
      draggable: false,
      selectable: false,
      data: {
        kind: "milestone",
        id: m.id,
        title: m.title,
        targetDate: formatCalendarDate(m.targetDate, locale),
        challengeCount: children.length,
        expanded: open,
        selected:
          selectedNode?.type === "milestone" && selectedNode.id === m.id,
        highlighted: highlightedSet.has(m.id),
        prefixLabel: labels.milestoneNumberLabel(index + 1),
        estimatedHoursLabel:
          m.estimatedHours != null
            ? labels.estimatedHoursLabel(m.estimatedHours)
            : undefined,
        topicsLabel: labels.topicsCountLabel(m.topics.length),
        challengesLabel: labels.challengesCountLabel(children.length),
        toggleLabel: open ? labels.collapseLabel : labels.expandLabel,
        toggleAriaLabel: open
          ? labels.collapseForLabel(m.title)
          : labels.expandForLabel(m.title),
        noChallengesLabel: labels.noChallengesLabel,
        targetPosition: isLeft ? Position.Right : Position.Left,
        sourcePosition: isLeft ? Position.Left : Position.Right,
        onToggleExpand: () => onToggleExpand(m.id),
      } satisfies MilestoneNodeData,
    });

    edges.push({
      id: `edge-goal-${m.id}`,
      source: "goal",
      sourceHandle: isLeft ? "left" : "right",
      target: mid,
      type: "smoothstep",
      style: { stroke: "var(--border)", strokeWidth: 2 },
    });

    for (const prereqId of m.prerequisiteMilestoneIds ?? []) {
      if (prereqId === m.id || !milestoneIdSet.has(prereqId)) continue;
      edges.push({
        id: `edge-prereq-${prereqId}-${m.id}`,
        source: `milestone-${prereqId}`,
        sourceHandle: "prereq-out",
        target: mid,
        targetHandle: "prereq-in",
        type: "smoothstep",
        markerEnd: { type: MarkerType.ArrowClosed },
        style: {
          stroke: "var(--primary)",
          strokeOpacity: 0.7,
          strokeWidth: 1.75,
          strokeDasharray: "5 4",
        },
      });
    }

    if (open) {
      appendChallenges({
        milestoneId: m.id,
        mId: mid,
        children,
        positions,
        isLeft,
        locale,
        selectedNode,
        highlightedSet,
        labels,
        nodes,
        edges,
      });
    }
  });

  return { nodes, edges };
}
