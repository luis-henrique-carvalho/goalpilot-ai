"use client";
import { RoadmapControls } from "./roadmap-controls";
import type { NodeSelection } from "./roadmap-draft-panel";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
export function GuardedControls({
  active,
  selected,
  drafts,
  editing,
  isSubmitting,
  showActive,
  view,
  guard,
  setNode,
  changeView,
  setShowActive,
  setCopyWarning,
  setSelectedId,
  setError,
}: {
  active: RoadmapProposalDTO | null;
  selected: RoadmapProposalDTO | null;
  drafts: RoadmapProposalDTO[];
  editing: boolean;
  isSubmitting: boolean;
  showActive: boolean;
  view: "map" | "list";
  guard: (a: () => void) => void;
  setNode: React.Dispatch<React.SetStateAction<NodeSelection | null>>;
  changeView: (v: "map" | "list") => void;
  setShowActive: React.Dispatch<React.SetStateAction<boolean>>;
  setCopyWarning: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedId: React.Dispatch<React.SetStateAction<string | null>>;
  setError: (v: null) => void;
}) {
  return active || selected ? (
    <RoadmapControls
      disabled={editing || isSubmitting}
      active={active}
      drafts={drafts}
      selected={selected}
      showActive={showActive}
      view={view}
      onView={(v) =>
        guard(() => {
          setNode(null);
          changeView(v);
        })
      }
      onActive={() =>
        guard(() => {
          setNode(null);
          setShowActive(true);
          setCopyWarning(false);
        })
      }
      onDraft={(id) =>
        guard(() => {
          setNode(null);
          setSelectedId(id);
          setShowActive(false);
          setCopyWarning(false);
          setError(null);
        })
      }
    />
  ) : null;
}
