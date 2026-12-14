"use client";

import { useMemo, useState } from "react";
import {
  Background,
  Controls,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { RoadmapNodeDetails } from "./roadmap-node-details";
import { layoutRoadmap } from "./roadmap-map-layout";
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
  const { nodes, edges } = useMemo(() => {
    const nodes: Node[] = [
      {
        id: "goal",
        position: { x: 0, y: 0 },
        data: {
          label: (
            <div className="line-clamp-2 break-all font-semibold">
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
    const positions = layoutRoadmap(milestones, proposal.challenges, expanded);
    milestones.forEach((m, index) => {
      const mid = `milestone-${m.id}`;
      const open = expanded.includes(m.id);
      nodes.push({
        id: mid,
        style: { pointerEvents: "all" },
        position: positions.get(mid)!,
        draggable: false,
        selectable: false,
        className:
          "!w-56 !rounded-lg !border-border !bg-card !p-3 !text-card-foreground",
        data: {
          label: (
            <div className="space-y-2 text-left">
              <Button
                variant="ghost"
                className="nodrag nopan h-auto w-full justify-start whitespace-normal break-words p-1 text-left"
                onClick={() =>
                  onSelect
                    ? onSelect("milestone", m.id)
                    : setSelection({ type: "milestone", id: m.id })
                }
              >
                <span className="line-clamp-2 break-all">
                  {t("milestoneNumber", { number: index + 1 })}: {m.title}
                </span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="nodrag nopan"
                aria-expanded={open}
                aria-label={t(open ? "collapseFor" : "expandFor", {
                  title: m.title,
                })}
                onClick={() =>
                  setExpanded((current) =>
                    open
                      ? current.filter((id) => id !== m.id)
                      : [...current, m.id],
                  )
                }
              >
                {open ? t("collapseChallenges") : t("expandChallenges")}
              </Button>
            </div>
          ),
        },
      });
      edges.push({ id: `goal-${m.id}`, source: "goal", target: mid });
      const children = proposal.challenges.filter(
        (c) => c.milestoneId === m.id,
      );
      if (open)
        children.forEach((c) => {
          const childId = `challenge-${c.id}`;
          nodes.push({
            id: childId,
            style: { pointerEvents: "all" },
            position: positions.get(childId)!,
            draggable: false,
            selectable: false,
            className:
              "!w-52 !rounded-lg !border-border !bg-card !p-2 !text-card-foreground",
            data: {
              label: (
                <Button
                  variant="ghost"
                  className="nodrag nopan h-auto w-full justify-start whitespace-normal break-words text-left"
                  onClick={() =>
                    onSelect
                      ? onSelect("challenge", c.id)
                      : setSelection({ type: "challenge", id: c.id })
                  }
                >
                  <span className="line-clamp-2 break-all">{c.title}</span>
                </Button>
              ),
            },
          });
          edges.push({ id: `${mid}-${childId}`, source: mid, target: childId });
        });
    });
    return { nodes, edges };
  }, [proposal.challenges, milestones, expanded, goalTitle, t, onSelect]);
  return (
    <div className="relative min-w-0">
      <div
        className="h-[36rem] w-full overflow-hidden rounded-lg border bg-background"
        aria-label={t("mapRegion")}
      >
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
