"use client";

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { Calendar, Target } from "lucide-react";
import { Typography } from "@/components/ui/typography";

export type GoalNodeData = {
  kind: "goal";
  badge: string;
  title: string;
  targetDate: string;
};

export function GoalFlowNode({ data }: NodeProps<Node<GoalNodeData>>) {
  return (
    <div className="w-60 rounded-2xl border-2 border-primary bg-primary p-4 text-primary-foreground shadow-lg">
      <Handle
        id="left"
        type="source"
        position={Position.Left}
        className="!size-2.5 !border-2 !border-primary-foreground !bg-primary"
      />
      <Handle
        id="right"
        type="source"
        position={Position.Right}
        className="!size-2.5 !border-2 !border-primary-foreground !bg-primary"
      />
      <div className="flex items-center gap-1.5 text-xs font-medium text-primary-foreground/85">
        <Target className="size-3.5 shrink-0" />
        <span>{data.badge}</span>
      </div>
      <Typography
        variant="unstyled"
        className="mt-1.5 line-clamp-3 text-sm font-semibold leading-snug break-words"
      >
        {data.title}
      </Typography>
      {data.targetDate ? (
        <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-primary-foreground/15 px-2 py-0.5 text-[11px] font-medium">
          <Calendar className="size-3" />
          <span>{data.targetDate}</span>
        </div>
      ) : null}
    </div>
  );
}
