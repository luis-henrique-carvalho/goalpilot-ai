"use client";
// shadcn-ignore: guard wrapper delegating UI to RoadmapControls

import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import type { WeeklyBudgetSummary } from "./roadmap-budget";
import { RoadmapControls } from "./roadmap-controls";

export function GuardedControls({
  active,
  selected,
  isPro,
  isSubmitting,
  showActive,
  view,
  budget,
  resetPanel,
  changeView,
  setShowActive,
  setError,
  onOpenMobileBudget,
  onApprove,
}: {
  active: RoadmapProposalDTO | null;
  selected: RoadmapProposalDTO | null;
  isPro: boolean;
  isSubmitting: boolean;
  showActive: boolean;
  view: "map" | "list";
  budget: WeeklyBudgetSummary;
  resetPanel: () => void;
  changeView: (v: "map" | "list") => void;
  setShowActive: React.Dispatch<React.SetStateAction<boolean>>;
  setError: (v: null) => void;
  onOpenMobileBudget: () => void;
  onApprove: () => void;
}) {
  return active || selected ? (
    <RoadmapControls
      disabled={isSubmitting}
      isPro={isPro}
      isSubmitting={isSubmitting}
      active={active}
      selected={selected}
      showActive={showActive}
      view={view}
      budget={budget}
      onView={(v) => {
        resetPanel();
        changeView(v);
      }}
      onActive={() => {
        resetPanel();
        setShowActive(true);
        setError(null);
      }}
      onPreview={() => {
        resetPanel();
        setShowActive(false);
        setError(null);
      }}
      onOpenMobileBudget={onOpenMobileBudget}
      onApprove={onApprove}
    />
  ) : null;
}
