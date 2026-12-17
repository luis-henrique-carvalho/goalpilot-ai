"use client";

import { useState } from "react";
import type {
  RoadmapContent,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import { cloneRoadmapContent } from "./roadmap-draft-helpers";
import type { NodeSelection } from "./roadmap-draft-panel";

export function useDraftPanelState() {
  const [node, setNode] = useState<NodeSelection | null>(null);
  const [content, setContent] = useState<RoadmapContent | null>(null);

  const resetPanel = () => {
    setNode(null);
    setContent(null);
  };

  function selectNode(
    type: "milestone" | "challenge",
    id: string,
    sourceProposal: RoadmapProposalDTO | null,
  ) {
    if (!sourceProposal) return;
    setContent(cloneRoadmapContent(sourceProposal));
    setNode({ type, id });
  }

  return {
    node,
    content,
    setContent,
    setNode,
    resetPanel,
    selectNode,
  };
}
