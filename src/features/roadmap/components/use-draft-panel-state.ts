"use client";

import { useState } from "react";
import {
  roadmapContentSchema,
  type RoadmapContent,
  type RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import {
  cloneRoadmapContent,
  normalizeRoadmapContent,
} from "./roadmap-draft-helpers";
import type { NodeSelection } from "./roadmap-draft-panel";

function submitPanelSave({
  selected,
  content,
  fallbackContent,
  save,
  setError,
  setSnapshot,
  setDirty,
  setPanelEditing,
  resetPanel,
  onSaved,
  afterSave,
  override,
  onError,
}: {
  selected: RoadmapProposalDTO | null;
  content: RoadmapContent | null;
  fallbackContent?: RoadmapContent | null;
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
  onSaved?: () => void;
  afterSave?: (saved: RoadmapContent) => void;
  override?: RoadmapContent;
  onError?: () => void;
}) {
  const value = override ?? content ?? fallbackContent;
  if (!value) return onError?.();
  const normalized = normalizeRoadmapContent(value);
  if (!roadmapContentSchema.safeParse(normalized).success) {
    setError("saveError");
    return onError?.();
  }
  save(
    normalized,
    () => {
      if (selected) setSnapshot({ id: selected.id, content: normalized });
      onSaved?.();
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

function sourceHasNode(source: RoadmapContent, node: NodeSelection) {
  return node.type === "milestone"
    ? source.milestones.some((m) => m.id === node.id)
    : source.challenges.some((c) => c.id === node.id);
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

  const guard = (
    action: (saved?: RoadmapContent) => void,
    extraDirty = false,
  ) => (dirty || extraDirty ? setPending(() => action) : action());

  function selectNode(
    type: "milestone" | "challenge",
    id: string,
    sourceProposal: RoadmapProposalDTO | null,
    isViewingActive: boolean,
    setSelectedId: React.Dispatch<React.SetStateAction<string | null>>,
    saved?: RoadmapContent,
  ) {
    if (!sourceProposal) return;
    const source = !isViewingActive && saved ? saved : sourceProposal;
    if (!isViewingActive) setSelectedId(sourceProposal.id);
    setContent(cloneRoadmapContent(source));
    setNode({ type, id });
    setPanelEditing(false);
    setDirty(false);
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

  function cancelPanelEdit(
    currentProposal: RoadmapProposalDTO | null,
    saved?: RoadmapContent,
  ) {
    const source = saved ?? currentProposal;
    if (!source || !node || !sourceHasNode(source, node)) return resetPanel();
    setContent(cloneRoadmapContent(source));
    setPanelEditing(false);
    setDirty(false);
  }

  return {
    node,
    content,
    dirty,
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
