"use client";

import { createContext, useContext, type ReactNode } from "react";
import { Position, type Edge, type Node } from "@xyflow/react";
import { Button } from "@/components/ui/button";
import { Typography } from "@/components/ui/typography";
import { layoutRoadmap } from "./roadmap-map-layout";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

export const SelectNodeContext = createContext<
  (type: "milestone" | "challenge", id: string) => void
>(() => {});

function NodeActionButton({
  type,
  id,
  className,
  children,
}: {
  type: "milestone" | "challenge";
  id: string;
  className: string;
  children: ReactNode;
}) {
  const selectNode = useContext(SelectNodeContext);
  return (
    <Button
      variant="ghost"
      className={className}
      onClick={() => selectNode(type, id)}
    >
      {children}
    </Button>
  );
}

export function buildRoadmapGraph({
  milestones,
  challenges,
  expanded,
  goalTitle,
  milestoneNumberLabel,
  expandLabel,
  collapseLabel,
  expandForLabel,
  collapseForLabel,
  noChallengesLabel,
  onToggleExpand,
}: {
  milestones: RoadmapProposalDTO["milestones"];
  challenges: RoadmapProposalDTO["challenges"];
  expanded: string[];
  goalTitle: string;
  milestoneNumberLabel: (number: number) => string;
  expandLabel: string;
  collapseLabel: string;
  expandForLabel: (title: string) => string;
  collapseForLabel: (title: string) => string;
  noChallengesLabel: string;
  onToggleExpand: (id: string) => void;
}) {
  const nodes: Node[] = [
    {
      id: "goal",
      position: { x: 0, y: 0 },
      data: {
        label: (
          <div className="line-clamp-2 break-words font-semibold">
            {goalTitle}
          </div>
        ),
      },
      draggable: false,
      selectable: false,
      className:
        "!w-56 !rounded-lg !border-primary !bg-primary !p-4 !text-primary-foreground",
    },
  ];
  const edges: Edge[] = [];
  const positions = layoutRoadmap(milestones, challenges, expanded);
  milestones.forEach((m, index) => {
    const mid = `milestone-${m.id}`;
    const open = expanded.includes(m.id);
    const children = challenges.filter((c) => c.milestoneId === m.id);
    const pos = positions.get(mid)!;
    const direction = pos.x < 0 ? -1 : 1;
    nodes.push({
      id: mid,
      style: { pointerEvents: "all" },
      position: pos,
      sourcePosition: direction < 0 ? Position.Left : Position.Right,
      targetPosition: direction < 0 ? Position.Right : Position.Left,
      draggable: false,
      selectable: false,
      className:
        "!w-56 !rounded-lg !border-border !bg-card !p-3 !text-card-foreground",
      data: {
        label: (
          <div className="space-y-2 text-left">
            <NodeActionButton
              type="milestone"
              id={m.id}
              className="nodrag nopan h-auto w-full justify-start whitespace-normal break-words p-1 text-left"
            >
              <span className="line-clamp-2 break-words">
                {milestoneNumberLabel(index + 1)}: {m.title}
              </span>
            </NodeActionButton>
            {children.length > 0 ? (
              <Button
                variant="outline"
                size="sm"
                className="nodrag nopan"
                aria-expanded={open}
                aria-label={
                  open ? collapseForLabel(m.title) : expandForLabel(m.title)
                }
                onClick={() => onToggleExpand(m.id)}
              >
                {open ? collapseLabel : expandLabel}
              </Button>
            ) : (
              <Typography
                variant="unstyled"
                className="px-1 text-xs text-muted-foreground"
              >
                {noChallengesLabel}
              </Typography>
            )}
          </div>
        ),
      },
    });
    edges.push({ id: `goal-${m.id}`, source: "goal", target: mid });
    if (open)
      children.forEach((c) => {
        const childId = `challenge-${c.id}`;
        nodes.push({
          id: childId,
          style: { pointerEvents: "all" },
          position: positions.get(childId)!,
          sourcePosition: direction < 0 ? Position.Left : Position.Right,
          targetPosition: direction < 0 ? Position.Right : Position.Left,
          draggable: false,
          selectable: false,
          className:
            "!w-52 !rounded-lg !border-border !bg-card !p-2 !text-card-foreground",
          data: {
            label: (
              <NodeActionButton
                type="challenge"
                id={c.id}
                className="nodrag nopan h-auto w-full justify-start whitespace-normal break-words text-left"
              >
                <span className="line-clamp-2 break-words">{c.title}</span>
              </NodeActionButton>
            ),
          },
        });
        edges.push({ id: `${mid}-${childId}`, source: mid, target: childId });
      });
  });
  return { nodes, edges };
}
