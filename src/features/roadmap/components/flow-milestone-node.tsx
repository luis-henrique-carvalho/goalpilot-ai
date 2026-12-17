"use client";

import { useContext } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  Flag,
  Layers,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Typography } from "@/components/ui/typography";
import { cn } from "@/lib/utils";
import { SelectNodeContext } from "./roadmap-map-context";

export type MilestoneNodeData = {
  kind: "milestone";
  id: string;
  title: string;
  targetDate: string;
  challengeCount: number;
  expanded: boolean;
  selected: boolean;
  highlighted?: boolean;
  prefixLabel: string;
  estimatedHoursLabel?: string;
  topicsLabel: string;
  challengesLabel: string;
  toggleLabel: string;
  toggleAriaLabel: string;
  noChallengesLabel: string;
  targetPosition: Position;
  sourcePosition: Position;
  onToggleExpand: () => void;
};

export function MilestoneFlowNode({
  data,
}: NodeProps<Node<MilestoneNodeData>>) {
  const selectNode = useContext(SelectNodeContext);

  return (
    <div
      data-highlighted={data.highlighted ? "true" : undefined}
      className={cn(
        "w-60 rounded-xl border bg-card p-3 text-card-foreground shadow-sm transition-shadow hover:shadow-md",
        data.highlighted
          ? "border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/30"
          : data.selected
            ? "border-primary ring-2 ring-primary/35"
            : "border-border",
      )}
    >
      <Handle
        type="target"
        position={data.targetPosition}
        className="!size-2 !border-border !bg-muted-foreground/50"
      />
      <Handle
        id="prereq-in"
        type="target"
        position={Position.Top}
        className="!size-2 !border-border !bg-primary/70"
      />
      <Handle
        type="source"
        position={data.sourcePosition}
        className="!size-2 !border-border !bg-primary"
      />
      <Handle
        id="prereq-out"
        type="source"
        position={Position.Bottom}
        className="!size-2 !border-border !bg-primary/70"
      />
      <Button
        type="button"
        variant="ghost"
        aria-label={`${data.prefixLabel}: ${data.title}`}
        onClick={(event) => {
          event.stopPropagation();
          selectNode("milestone", data.id);
        }}
        className="nodrag nopan block h-auto w-full cursor-pointer whitespace-normal p-0 text-left font-normal hover:bg-transparent focus-visible:ring-2"
      >
        <div className="flex items-center justify-between gap-1.5">
          <Badge
            variant="secondary"
            className="gap-1 text-[11px] font-semibold"
          >
            <Flag className="size-3" />
            {data.prefixLabel}
          </Badge>
          <div className="flex items-center gap-1">
            {data.estimatedHoursLabel ? (
              <Badge
                variant="outline"
                className="px-1.5 py-0 text-[10px] tabular-nums"
              >
                {data.estimatedHoursLabel}
              </Badge>
            ) : null}
            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
              <Calendar className="size-3" />
              {data.targetDate}
            </span>
          </div>
        </div>
        <div className="mt-2 line-clamp-2 text-sm font-semibold leading-snug break-words text-foreground">
          {data.title}
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5">
            <Layers className="size-3" />
            {data.topicsLabel}
          </span>
          <span className="rounded-md bg-muted px-1.5 py-0.5">
            {data.challengesLabel}
          </span>
        </div>
      </Button>
      {data.challengeCount > 0 ? (
        <div className="mt-2.5 border-t border-border/60 pt-2">
          <Button
            type="button"
            variant={data.expanded ? "secondary" : "outline"}
            size="sm"
            aria-expanded={data.expanded}
            aria-label={data.toggleAriaLabel}
            onClick={(event) => {
              event.stopPropagation();
              data.onToggleExpand();
            }}
            className="nodrag nopan h-7 w-full cursor-pointer justify-between px-2.5 text-xs"
          >
            <span>{data.toggleLabel}</span>
            {data.expanded ? (
              <ChevronDown className="size-3.5" />
            ) : (
              <ChevronRight className="size-3.5" />
            )}
          </Button>
        </div>
      ) : (
        <Typography
          variant="unstyled"
          className="mt-2.5 border-t border-border/60 pt-2 text-[11px] text-muted-foreground"
        >
          {data.noChallengesLabel}
        </Typography>
      )}
    </div>
  );
}
