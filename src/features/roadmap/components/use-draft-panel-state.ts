"use client";

import { useState } from "react";
import {
  roadmapContentSchema,
  type RoadmapContent,
  type RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import type { NodeSelection } from "./roadmap-draft-panel";

function normalizeContent(content: RoadmapContent): RoadmapContent {
  return {
    ...content,
    milestones: content.milestones.map((m) => ({
      ...m,
      topics: m.topics.map((t) => t.trim()).filter(Boolean),
    })),
  };
}

function cloneProposalContent(proposal: RoadmapContent): RoadmapContent {
  return structuredClone({
    milestones: proposal.milestones,
    challenges: proposal.challenges,
  });
}

function submitPanelSave({
  selected,
  content,
  save,
  setError,
  setSnapshot,
  setDirty,
  setPanelEditing,
  resetPanel,
  afterSave,
  override,
  onError,
}: {
  selected: RoadmapProposalDTO | null;
  content: RoadmapContent | null;
  save: (
    content: RoadmapContent,
    afterSave?: () => void,
    onError?: () => void,
  ) => void;
  setError: (error: "saveError") => void;
  setSnapshot: React.Dispatch<
    React.SetStateAction<{ id: string; content: RoadmapContent } | null>
  >;
  setDirty: React.Dispatch<React.SetStateAction<boolean>>;
  setPanelEditing: React.Dispatch<React.SetStateAction<boolean>>;
  resetPanel: () => void;
  afterSave?: (saved: RoadmapContent) => void;
  override?: RoadmapContent;
  onError?: () => void;
}) {
  const value = override ?? content;
  if (!value) return onError?.();
  const normalized = normalizeContent(value);
  if (!roadmapContentSchema.safeParse(normalized).success) {
    setError("saveError");
    return onError?.();
  }
  save(
    normalized,
    () => {
      if (selected) setSnapshot({ id: selected.id, content: normalized });
      if (override) {
        resetPanel();
      } else {
        setDirty(false);
        setPanelEditing(false);
      }
      afterSave?.(normalized);
    },
    onError,
  );
}

export function useDraftPanelState() {
  const [node, setNode] = useState<NodeSelection | null>(null);
  const [panelEditing, setPanelEditing] = useState(false);
  const [content, setContent] = useState<RoadmapContent | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<
    ((saved?: RoadmapContent) => void) | null
  >(null);

  const resetPanel = () => {
    setNode(null);
    setContent(null);
    setPanelEditing(false);
    setDirty(false);
  };

  const guard = (action: (saved?: RoadmapContent) => void) =>
    dirty ? setPending(() => action) : action();

  function selectNode(
    type: "milestone" | "challenge",
    id: string,
    sourceProposal: RoadmapProposalDTO | null,
    isViewingActive: boolean,
    setSelectedId: React.Dispatch<React.SetStateAction<string | null>>,
  ) {
    guard((saved) => {
      if (!sourceProposal) return;
      const source = !isViewingActive && saved ? saved : sourceProposal;
      if (!isViewingActive) setSelectedId(sourceProposal.id);
      setContent(cloneProposalContent(source));
      setNode({ type, id });
      setPanelEditing(false);
      setDirty(false);
    });
  }

  function savePanel(
    params: Omit<
      Parameters<typeof submitPanelSave>[0],
      "content" | "setDirty" | "setPanelEditing" | "resetPanel"
    >,
  ) {
    submitPanelSave({
      ...params,
      content,
      setDirty,
      setPanelEditing,
      resetPanel,
    });
  }

  function cancelPanelEdit(currentProposal: RoadmapProposalDTO | null) {
    guard((saved) => {
      const source = saved ?? currentProposal;
      if (!source || !node) return resetPanel();
      const exists =
        node.type === "milestone"
          ? source.milestones.some((m) => m.id === node.id)
          : source.challenges.some((c) => c.id === node.id);
      if (!exists) return resetPanel();
      setContent(cloneProposalContent(source));
      setPanelEditing(false);
      setDirty(false);
    });
  }

  return {
    node,
    content,
    panelEditing,
    setPanelEditing,
    setContent,
    setDirty,
    setNode,
    pending,
    setPending,
    resetPanel,
    guard,
    selectNode,
    savePanel,
    cancelPanelEdit,
  };
}
