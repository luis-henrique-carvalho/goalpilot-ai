"use client";

import { useContext } from "react";
import {
  Handle,
  type Node,
  type NodeProps,
  type Position,
} from "@xyflow/react";
import { Calendar, Clock, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Typography } from "@/components/ui/typography";
import { cn } from "@/lib/utils";
import { SelectNodeContext } from "./roadmap-map-context";

export type ChallengeNodeData = {
  kind: "challenge";
  id: string;
  title: string;
  detailsLabel: string;
  dateLabel: string;
  durationLabel: string;
  criterion: string;
  isReferenceChallenge?: boolean;
  referenceBadgeLabel?: string;
  metaSummary?: string;
  selected: boolean;
  highlighted?: boolean;
  targetPosition: Position;
};

export function ChallengeFlowNode({
  data,
}: NodeProps<Node<ChallengeNodeData>>) {
  const selectNode = useContext(SelectNodeContext);

  return (
    <Button
      type="button"
      variant="ghost"
      aria-label={data.detailsLabel}
      data-highlighted={data.highlighted ? "true" : undefined}
      onClick={(event) => {
        event.stopPropagation();
        selectNode("challenge", data.id);
      }}
      className={cn(
        "nodrag nopan relative block h-auto w-60 cursor-pointer whitespace-normal rounded-xl border border-dashed bg-muted/40 p-3 text-left font-normal text-card-foreground shadow-xs transition-all hover:bg-muted/70",
        data.highlighted
          ? "border-solid border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/30"
          : data.selected
            ? "border-solid border-primary bg-card ring-2 ring-primary/35"
            : "border-border",
      )}
    >
      <Handle
        type="target"
        position={data.targetPosition}
        className="!size-2 !border-border !bg-primary"
      />
      <div className="flex items-center justify-between gap-1.5 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Calendar className="size-3" />
          {data.dateLabel}
        </span>
        <div className="flex items-center gap-1">
          {data.isReferenceChallenge && data.referenceBadgeLabel ? (
            <Badge
              variant="secondary"
              className="gap-1 px-1.5 py-0 text-[10px]"
            >
              <Sparkles className="size-2.5" />
              {data.referenceBadgeLabel}
            </Badge>
          ) : null}
          <Badge
            variant="secondary"
            className="gap-1 bg-background px-2 py-0.5 text-[11px] font-medium text-foreground tabular-nums"
          >
            <Clock className="size-3" />
            {data.durationLabel}
          </Badge>
        </div>
      </div>
      <div className="mt-1.5 line-clamp-2 text-xs font-semibold leading-snug break-words text-foreground">
        {data.title}
      </div>
      <Typography
        variant="unstyled"
        className="mt-1 line-clamp-1 text-[11px] text-muted-foreground break-words"
      >
        {data.metaSummary ?? data.criterion}
      </Typography>
    </Button>
  );
}
