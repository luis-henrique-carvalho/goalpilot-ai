"use client";
// shadcn-ignore: guard wrapper delegating UI to RoadmapControls

import type { ReactNode } from "react";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import type { WeeklyBudgetSummary } from "./roadmap-budget";
import { RoadmapControls } from "./roadmap-controls";

export function GuardedControls({
  active,
  selected,
  drafts,
  editing,
  isPro,
  isSubmitting,
  showActive,
  view,
  budget,
  guard,
  guardDraft,
  resetPanel,
  changeView,
  setShowActive,
  setCopyWarning,
  setSelectedId,
  setError,
  onOpenMobileBudget,
  onCopyActive,
  onApprove,
  trailingSlot,
}: {
  active: RoadmapProposalDTO | null;
  selected: RoadmapProposalDTO | null;
  drafts: RoadmapProposalDTO[];
  editing: boolean;
  isPro: boolean;
  isSubmitting: boolean;
  showActive: boolean;
  view: "map" | "list";
  budget: WeeklyBudgetSummary;
  guard: (a: () => void) => void;
  guardDraft?: (a: () => void) => void;
  resetPanel: () => void;
  changeView: (v: "map" | "list") => void;
  setShowActive: React.Dispatch<React.SetStateAction<boolean>>;
  setCopyWarning: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedId: React.Dispatch<React.SetStateAction<string | null>>;
  setError: (v: null) => void;
  onOpenMobileBudget: () => void;
  onCopyActive: () => void;
  onApprove: () => void;
  trailingSlot?: ReactNode;
}) {
  const versionGuard = guardDraft ?? guard;
  return active || selected ? (
    <RoadmapControls
      disabled={editing || isSubmitting}
      editing={editing}
      isPro={isPro}
      isSubmitting={isSubmitting}
      active={active}
      drafts={drafts}
      selected={selected}
      showActive={showActive}
      view={view}
      budget={budget}
      trailingSlot={trailingSlot}
      onView={(v) =>
        guard(() => {
          resetPanel();
          changeView(v);
        })
      }
      onActive={() =>
        versionGuard(() => {
          resetPanel();
          setShowActive(true);
          setCopyWarning(false);
          setError(null);
        })
      }
      onDraft={(id) =>
        versionGuard(() => {
          resetPanel();
          setSelectedId(id);
          setShowActive(false);
          setCopyWarning(false);
          setError(null);
        })
      }
      onOpenMobileBudget={onOpenMobileBudget}
      onCopyActive={onCopyActive}
      onApprove={() => versionGuard(onApprove)}
    />
  ) : null;
}
