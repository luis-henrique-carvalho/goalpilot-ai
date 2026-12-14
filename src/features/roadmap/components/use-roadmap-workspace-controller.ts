"use client";

import { useMemo, useState } from "react";
import type { StudyScheduleDTO } from "@/features/goals/goals.schemas";
import { useRoadmapView } from "@/features/roadmap/components/roadmap-display";
import { useRoadmapActions } from "@/features/roadmap/hooks/use-roadmap-actions";
import type {
  RoadmapContent,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import type { AppLocale } from "@/i18n/routing";
import type { OtherGoalChallenge } from "./roadmap-availability";
import { buildWeeklyBudgetSummary } from "./roadmap-budget";
import { useDraftPanelState } from "./use-draft-panel-state";
import { useRoadmapRefresh } from "./use-roadmap-refresh";

type Snapshot = { id: string; content: RoadmapContent } | null;

function deriveVersions({
  proposal,
  proposals,
  activeRoadmap,
  selectedId,
  pendingCopiedId,
  snapshot,
  showActive,
  editing,
  isPro,
}: {
  proposal: RoadmapProposalDTO | null;
  proposals?: RoadmapProposalDTO[];
  activeRoadmap: RoadmapProposalDTO | null;
  selectedId: string | null;
  pendingCopiedId: string | null;
  snapshot: Snapshot;
  showActive: boolean;
  editing: boolean;
  isPro: boolean;
}) {
  const allProposals =
    proposals ?? (proposal && !proposal.isActive ? [proposal] : []);
  const drafts = allProposals.filter(
    (item) => item.status === "completed" && !item.isActive,
  );
  const selected =
    drafts.find((item) => item.id === selectedId) ?? drafts[0] ?? null;
  const currentDraft =
    selected && snapshot?.id === selected.id
      ? { ...selected, ...snapshot.content }
      : selected;
  const generation =
    proposal?.status === "pending" || proposal?.status === "failed"
      ? proposal
      : null;
  const isPending = generation?.status === "pending";
  const active = activeRoadmap ?? (proposal?.isActive ? proposal : null);
  const waitingForCopy = Boolean(
    pendingCopiedId && !drafts.some((d) => d.id === pendingCopiedId),
  );
  const isViewingActive = Boolean(
    active && (showActive || waitingForCopy) && !editing,
  );
  const displayedProposal = isViewingActive ? active : currentDraft;
  const showGenerateAnother = Boolean(
    isPro &&
    (active || selected) &&
    !isPending &&
    generation?.status !== "failed",
  );
  return {
    active,
    drafts,
    selected,
    currentDraft,
    generation,
    isPending,
    waitingForCopy,
    isViewingActive,
    displayedProposal,
    showGenerateAnother,
  };
}

function createWorkspaceHandlers({
  panel,
  actions,
  currentDraft,
  selected,
  displayedProposal,
  isViewingActive,
  setSelectedId,
  setEditing,
  setSnapshot,
}: {
  panel: ReturnType<typeof useDraftPanelState>;
  actions: ReturnType<typeof useRoadmapActions>;
  currentDraft: RoadmapProposalDTO | null;
  selected: RoadmapProposalDTO | null;
  displayedProposal: RoadmapProposalDTO | null;
  isViewingActive: boolean;
  setSelectedId: React.Dispatch<React.SetStateAction<string | null>>;
  setEditing: React.Dispatch<React.SetStateAction<boolean>>;
  setSnapshot: React.Dispatch<React.SetStateAction<Snapshot>>;
}) {
  return {
    handleGenerate: () => {
      panel.resetPanel();
      actions.generate();
    },
    handleEditProposal: () => {
      if (!currentDraft) return;
      panel.guard(() => {
        panel.resetPanel();
        setSelectedId(currentDraft.id);
        setEditing(true);
      });
    },
    selectNode: (type: "milestone" | "challenge", id: string) =>
      panel.guard((saved) => {
        actions.setError(null);
        panel.selectNode(
          type,
          id,
          displayedProposal,
          isViewingActive,
          setSelectedId,
          saved,
        );
      }),
    savePanel: (
      afterSave?: (saved: RoadmapContent) => void,
      override?: RoadmapContent,
      onError?: () => void,
    ) =>
      panel.savePanel({
        selected,
        save: actions.save,
        setError: actions.setError,
        setSnapshot,
        afterSave,
        override,
        onError,
      }),
  };
}

function useWorkspaceLocalState() {
  const [selectedId, setSelectedIdState] = useState<string | null>(null);
  const [pendingCopiedId, setPendingCopiedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [mobileBudgetOpen, setMobileBudgetOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot>(null);
  const [copyWarning, setCopyWarning] = useState(false);
  const [showActive, setShowActiveState] = useState(true);
  const [view, changeView] = useRoadmapView();

  const setSelectedId: React.Dispatch<React.SetStateAction<string | null>> = (
    value,
  ) => {
    setPendingCopiedId(null);
    setSelectedIdState(value);
  };

  const setShowActive: React.Dispatch<React.SetStateAction<boolean>> = (
    value,
  ) => {
    setPendingCopiedId(null);
    setShowActiveState(value);
  };

  const startCopyPending = (id: string) => {
    setSelectedIdState(id);
    setShowActiveState(false);
    setPendingCopiedId(id);
  };

  return {
    selectedId,
    setSelectedId,
    pendingCopiedId,
    startCopyPending,
    editing,
    setEditing,
    mobileBudgetOpen,
    setMobileBudgetOpen,
    snapshot,
    setSnapshot,
    copyWarning,
    setCopyWarning,
    showActive,
    setShowActive,
    view,
    changeView,
  };
}

type ControllerProps = {
  goalId: string;
  goalTargetDate: string;
  locale: AppLocale;
  proposal: RoadmapProposalDTO | null;
  proposals?: RoadmapProposalDTO[];
  activeRoadmap: RoadmapProposalDTO | null;
  otherGoalChallenges: OtherGoalChallenge[];
  schedule: StudyScheduleDTO | null;
  localToday: string | null;
  isPro: boolean;
};

export function useRoadmapWorkspaceController(props: ControllerProps) {
  const state = useWorkspaceLocalState();
  const versions = deriveVersions({
    proposal: props.proposal,
    proposals: props.proposals,
    activeRoadmap: props.activeRoadmap,
    selectedId: state.selectedId,
    pendingCopiedId: state.pendingCopiedId,
    snapshot: state.snapshot,
    showActive: state.showActive,
    editing: state.editing,
    isPro: props.isPro,
  });
  const panel = useDraftPanelState();
  const actions = useRoadmapActions({
    goalId: props.goalId,
    locale: props.locale,
    selected: versions.selected,
    setSelectedId: state.setSelectedId,
    setEditing: state.setEditing,
    onApproved: () => {
      panel.resetPanel();
      state.setSnapshot(null);
      state.setShowActive(true);
      state.setCopyWarning(false);
    },
    onCopied: (id, removedPastChallenges) => {
      panel.resetPanel();
      state.setSnapshot(null);
      state.startCopyPending(id);
      state.setCopyWarning(removedPastChallenges);
    },
  });

  useRoadmapRefresh(versions.isPending, props.schedule, props.localToday);

  const budget = useMemo(
    () =>
      buildWeeklyBudgetSummary({
        proposal: versions.displayedProposal,
        schedule: props.schedule,
        localToday: props.localToday,
        goalTargetDate: props.goalTargetDate,
        otherGoalChallenges: props.otherGoalChallenges,
        locale: props.locale,
      }),
    [
      versions.displayedProposal,
      props.schedule,
      props.localToday,
      props.goalTargetDate,
      props.otherGoalChallenges,
      props.locale,
    ],
  );

  return {
    ...versions,
    ...state,
    budget,
    panel,
    actions,
    ...createWorkspaceHandlers({
      panel,
      actions,
      currentDraft: versions.currentDraft,
      selected: versions.selected,
      displayedProposal: versions.displayedProposal,
      isViewingActive: versions.isViewingActive,
      setSelectedId: state.setSelectedId,
      setEditing: state.setEditing,
      setSnapshot: state.setSnapshot,
    }),
  };
}
