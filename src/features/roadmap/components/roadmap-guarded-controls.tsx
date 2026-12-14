"use client";
import { RoadmapControls } from "./roadmap-controls";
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
  resetPanel,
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
  resetPanel: () => void;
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
          resetPanel();
          changeView(v);
        })
      }
      onActive={() =>
        guard(() => {
          resetPanel();
          setShowActive(true);
          setCopyWarning(false);
        })
      }
      onDraft={(id) =>
        guard(() => {
          resetPanel();
          setSelectedId(id);
          setShowActive(false);
          setCopyWarning(false);
          setError(null);
        })
      }
    />
  ) : null;
}
