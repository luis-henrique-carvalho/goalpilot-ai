"use client";

import { startTransition, useMemo, useState } from "react";
import type { StudyScheduleDTO } from "@/features/goals/goals.schemas";
import { useRoadmapView } from "@/features/roadmap/components/roadmap-display";
import { useRoadmapActions } from "@/features/roadmap/hooks/use-roadmap-actions";
import {
  useRoadmapCoach,
  type PendingCoachPreview,
} from "@/features/roadmap/hooks/use-roadmap-coach";
import type {
  RoadmapContent,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import type { RoadmapCoachScope } from "@/features/roadmap/roadmap-coach.schemas";
import { useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { OtherGoalChallenge } from "./roadmap-availability";
import { buildWeeklyBudgetSummary } from "./roadmap-budget";
import { cloneRoadmapContent } from "./roadmap-draft-helpers";
import type { NodeSelection } from "./roadmap-draft-panel";
import { useDraftPanelState } from "./use-draft-panel-state";
import { useRoadmapRefresh } from "./use-roadmap-refresh";

type DraftContentState = { id: string; content: RoadmapContent } | null;

function mergeProposalsWithLocalDrafts(
  proposal: RoadmapProposalDTO | null,
  proposals: RoadmapProposalDTO[] | undefined,
  activeRoadmap: RoadmapProposalDTO | null,
  localDrafts: RoadmapProposalDTO[],
): RoadmapProposalDTO[] {
  const base = proposals ?? (proposal && !proposal.isActive ? [proposal] : []);
  const seenIds = new Set(base.map((item) => item.id));
  const activeId =
    activeRoadmap?.id ?? (proposal?.isActive ? proposal.id : null);
  const extra = localDrafts.filter(
    (item) => !seenIds.has(item.id) && item.id !== activeId,
  );
  return [...base, ...extra];
}

function remapNodeSelectionToDraft(
  node: NodeSelection,
  previousActive: RoadmapProposalDTO | null,
  draft: RoadmapProposalDTO,
): NodeSelection | null {
  if (!previousActive) return null;
  if (node.type === "milestone") {
    const idx = previousActive.milestones.findIndex((m) => m.id === node.id);
    const matched =
      (idx >= 0 ? draft.milestones[idx] : undefined) ??
      draft.milestones.find(
        (m) =>
          m.title === previousActive.milestones[idx]?.title &&
          m.targetDate === previousActive.milestones[idx]?.targetDate,
      );
    return matched ? { type: "milestone", id: matched.id } : null;
  }

  const idx = previousActive.challenges.findIndex((c) => c.id === node.id);
  const sameLength =
    draft.challenges.length === previousActive.challenges.length;
  const matched =
    (idx >= 0 && sameLength ? draft.challenges[idx] : undefined) ??
    draft.challenges.find(
      (c) =>
        c.title === previousActive.challenges[idx]?.title &&
        c.date === previousActive.challenges[idx]?.date,
    );
  return matched ? { type: "challenge", id: matched.id } : null;
}

function contentContainsNode(
  content: RoadmapContent,
  node: NodeSelection,
): boolean {
  return node.type === "milestone"
    ? content.milestones.some((m) => m.id === node.id)
    : content.challenges.some((c) => c.id === node.id);
}

function resolveDraftSnapshots(
  selected: RoadmapProposalDTO | null,
  snapshot: DraftContentState,
  unsavedDraft: DraftContentState,
) {
  const persistedDraft =
    selected && snapshot?.id === selected.id
      ? { ...selected, ...snapshot.content }
      : selected;
  const hasUnsavedCoachDraft = Boolean(
    persistedDraft && unsavedDraft?.id === persistedDraft.id,
  );
  const currentDraft =
    persistedDraft && unsavedDraft?.id === persistedDraft.id
      ? { ...persistedDraft, ...unsavedDraft.content }
      : persistedDraft;
  return { persistedDraft, currentDraft, hasUnsavedCoachDraft };
}

function deriveVersions(params: {
  proposal: RoadmapProposalDTO | null;
  proposals?: RoadmapProposalDTO[];
  activeRoadmap: RoadmapProposalDTO | null;
  localDrafts: RoadmapProposalDTO[];
  selectedId: string | null;
  pendingCopiedId: string | null;
  snapshot: DraftContentState;
  unsavedDraft: DraftContentState;
  pendingPreview: PendingCoachPreview | null;
  showActive: boolean;
  editing: boolean;
  isPro: boolean;
}) {
  const allProposals = mergeProposalsWithLocalDrafts(
    params.proposal,
    params.proposals,
    params.activeRoadmap,
    params.localDrafts,
  );
  const drafts = allProposals.filter(
    (item) => item.status === "completed" && !item.isActive,
  );
  const selected =
    drafts.find((item) => item.id === params.selectedId) ?? drafts[0] ?? null;
  const { persistedDraft, currentDraft, hasUnsavedCoachDraft } =
    resolveDraftSnapshots(selected, params.snapshot, params.unsavedDraft);
  const generation =
    params.proposal?.status === "pending" ||
    params.proposal?.status === "failed"
      ? params.proposal
      : null;
  const isPending = generation?.status === "pending";
  const active =
    params.activeRoadmap ??
    (params.proposal?.isActive ? params.proposal : null);
  const waitingForCopy = Boolean(
    params.pendingCopiedId &&
    !drafts.some((d) => d.id === params.pendingCopiedId),
  );
  const isViewingActive = Boolean(
    active && (params.showActive || waitingForCopy) && !params.editing,
  );
  const baseDisplayed = isViewingActive ? active : currentDraft;
  const activeCoachPreview =
    params.pendingPreview &&
    !isViewingActive &&
    currentDraft?.id === params.pendingPreview.proposalId
      ? params.pendingPreview
      : null;
  const displayedProposal =
    baseDisplayed && activeCoachPreview
      ? { ...baseDisplayed, ...activeCoachPreview.proposedContent }
      : baseDisplayed;

  return {
    active,
    drafts,
    selected,
    persistedDraft,
    currentDraft,
    generation,
    isPending,
    waitingForCopy,
    isViewingActive,
    activeCoachPreview,
    displayedProposal,
    highlightedNodeIds: activeCoachPreview?.changedNodeIds ?? [],
    hasUnsavedCoachDraft,
    showGenerateAnother: Boolean(
      params.isPro &&
      (active || selected) &&
      !isPending &&
      generation?.status !== "failed",
    ),
  };
}

function useWorkspaceLocalState() {
  const [selectedId, setSelectedIdState] = useState<string | null>(null);
  const [pendingCopiedId, setPendingCopiedId] = useState<string | null>(null);
  const [localDrafts, setLocalDrafts] = useState<RoadmapProposalDTO[]>([]);
  const [editing, setEditing] = useState(false);
  const [mobileBudgetOpen, setMobileBudgetOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<DraftContentState>(null);
  const [unsavedDraft, setUnsavedDraft] = useState<DraftContentState>(null);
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
    localDrafts,
    setLocalDrafts,
    editing,
    setEditing,
    mobileBudgetOpen,
    setMobileBudgetOpen,
    snapshot,
    setSnapshot,
    unsavedDraft,
    setUnsavedDraft,
    copyWarning,
    setCopyWarning,
    showActive,
    setShowActive,
    view,
    changeView,
  };
}

function createCoachHandlers(params: {
  isPro: boolean;
  coachScope: RoadmapCoachScope;
  versions: ReturnType<typeof deriveVersions>;
  state: ReturnType<typeof useWorkspaceLocalState>;
  panel: ReturnType<typeof useDraftPanelState>;
  coach: ReturnType<typeof useRoadmapCoach>;
  refreshRoute: () => void;
}) {
  const { isPro, coachScope, versions, state, panel, coach, refreshRoute } =
    params;

  const submitCoachPrompt = async (prompt: string): Promise<boolean> => {
    if (!versions.displayedProposal || versions.isPending || !isPro) {
      return false;
    }
    const baseContent =
      !versions.isViewingActive && panel.node && panel.content
        ? panel.content
        : cloneRoadmapContent(versions.displayedProposal);
    const activeSnapshot = versions.active;
    const activeNode = panel.node;

    return coach.submit({
      proposalId: versions.displayedProposal.id,
      prompt,
      scope: coachScope,
      currentContent: baseContent,
      onClonedDraft: (draft) => {
        state.setLocalDrafts((prev) => [
          ...prev.filter((item) => item.id !== draft.id),
          draft,
        ]);
        state.setSelectedId(draft.id);
        state.setShowActive(false);
        state.setCopyWarning(false);
        const remapped = activeNode
          ? remapNodeSelectionToDraft(activeNode, activeSnapshot, draft)
          : null;
        if (remapped) {
          panel.setNode(remapped);
          panel.setContent(cloneRoadmapContent(draft));
          panel.setDirty(false);
          panel.setPanelEditing(false);
        } else if (activeNode) {
          panel.resetPanel();
        }
        startTransition(refreshRoute);
      },
    });
  };

  const applyCoachPreview = () => {
    const preview = versions.activeCoachPreview;
    if (!preview) return;
    const nextContent = cloneRoadmapContent(preview.proposedContent);
    state.setUnsavedDraft({ id: preview.proposalId, content: nextContent });
    coach.discardPreview();
    if (panel.node && contentContainsNode(nextContent, panel.node)) {
      panel.setContent(cloneRoadmapContent(nextContent));
      panel.setPanelEditing(false);
    } else if (panel.node) {
      panel.resetPanel();
    }
  };

  const discardUnsavedCoachDraft = () => {
    state.setUnsavedDraft(null);
    panel.setDirty(false);
    if (panel.node && versions.persistedDraft) {
      if (contentContainsNode(versions.persistedDraft, panel.node)) {
        panel.setContent(cloneRoadmapContent(versions.persistedDraft));
      } else {
        panel.resetPanel();
      }
    }
  };

  return { submitCoachPrompt, applyCoachPreview, discardUnsavedCoachDraft };
}

function createWorkspaceActionCallbacks(params: {
  panel: ReturnType<typeof useDraftPanelState>;
  state: ReturnType<typeof useWorkspaceLocalState>;
  coach: ReturnType<typeof useRoadmapCoach>;
  versions: ReturnType<typeof deriveVersions>;
  actions: ReturnType<typeof useRoadmapActions>;
}) {
  const { panel, state, coach, versions, actions } = params;
  const savePanel = (
    afterSave?: (saved: RoadmapContent) => void,
    override?: RoadmapContent,
    onError?: () => void,
  ) =>
    panel.savePanel({
      selected: versions.selected,
      fallbackContent: versions.hasUnsavedCoachDraft
        ? state.unsavedDraft?.content
        : null,
      save: actions.save,
      setError: actions.setError,
      setSnapshot: state.setSnapshot,
      onSaved: () => state.setUnsavedDraft(null),
      afterSave,
      override,
      onError,
    });

  return {
    savePanel,
    guardDraft: (action: (saved?: RoadmapContent) => void) =>
      panel.guard(action, versions.hasUnsavedCoachDraft),
    handleGenerate: () => {
      panel.resetPanel();
      state.setUnsavedDraft(null);
      coach.discardPreview();
      actions.generate();
    },
    handleEditProposal: () => {
      if (!versions.currentDraft) return;
      panel.guard(() => {
        panel.resetPanel();
        coach.discardPreview();
        state.setSelectedId(versions.currentDraft!.id);
        state.setEditing(true);
      });
    },
    selectNode: (type: "milestone" | "challenge", id: string) =>
      panel.guard((saved) => {
        actions.setError(null);
        panel.selectNode(
          type,
          id,
          versions.displayedProposal,
          versions.isViewingActive,
          state.setSelectedId,
          saved,
        );
      }),
  };
}

function createMutationLifecycleCallbacks(params: {
  panel: ReturnType<typeof useDraftPanelState>;
  state: ReturnType<typeof useWorkspaceLocalState>;
  coach: ReturnType<typeof useRoadmapCoach>;
  selectedId: string | undefined;
}) {
  const { panel, state, coach, selectedId } = params;
  return {
    onApproved: () => {
      panel.resetPanel();
      state.setSnapshot(null);
      state.setUnsavedDraft(null);
      state.setLocalDrafts((prev) =>
        prev.filter((item) => item.id !== selectedId),
      );
      coach.discardPreview();
      coach.clearError();
      state.setShowActive(true);
      state.setCopyWarning(false);
    },
    onCopied: (id: string, removedPastChallenges: boolean) => {
      panel.resetPanel();
      state.setSnapshot(null);
      state.setUnsavedDraft(null);
      coach.discardPreview();
      coach.clearError();
      state.startCopyPending(id);
      state.setCopyWarning(removedPastChallenges);
    },
  };
}

function resolveEffectivePanelContent(
  preview: PendingCoachPreview | null,
  node: NodeSelection | null,
  content: RoadmapContent | null,
): RoadmapContent | null {
  if (preview && node && contentContainsNode(preview.proposedContent, node)) {
    return preview.proposedContent;
  }
  return content;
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

function useWeeklyBudget(
  displayedProposal: RoadmapProposalDTO | null,
  props: ControllerProps,
) {
  return useMemo(
    () =>
      buildWeeklyBudgetSummary({
        proposal: displayedProposal,
        schedule: props.schedule,
        localToday: props.localToday,
        goalTargetDate: props.goalTargetDate,
        otherGoalChallenges: props.otherGoalChallenges,
        locale: props.locale,
      }),
    [
      displayedProposal,
      props.schedule,
      props.localToday,
      props.goalTargetDate,
      props.otherGoalChallenges,
      props.locale,
    ],
  );
}

export function useRoadmapWorkspaceController(props: ControllerProps) {
  const router = useRouter();
  const state = useWorkspaceLocalState();
  const coach = useRoadmapCoach({ goalId: props.goalId, locale: props.locale });
  const versions = deriveVersions({
    ...props,
    localDrafts: state.localDrafts,
    selectedId: state.selectedId,
    pendingCopiedId: state.pendingCopiedId,
    snapshot: state.snapshot,
    unsavedDraft: state.unsavedDraft,
    pendingPreview: coach.pendingPreview,
    showActive: state.showActive,
    editing: state.editing,
  });
  const panel = useDraftPanelState();
  const actions = useRoadmapActions({
    goalId: props.goalId,
    locale: props.locale,
    selected: versions.selected,
    setSelectedId: state.setSelectedId,
    setEditing: state.setEditing,
    ...createMutationLifecycleCallbacks({
      panel,
      state,
      coach,
      selectedId: versions.selected?.id,
    }),
  });

  useRoadmapRefresh(versions.isPending, props.schedule, props.localToday);
  const budget = useWeeklyBudget(versions.displayedProposal, props);
  const coachScope: RoadmapCoachScope =
    !state.editing && versions.displayedProposal && panel.node
      ? { kind: panel.node.type, id: panel.node.id }
      : { kind: "week" };
  const coachHandlers = createCoachHandlers({
    isPro: props.isPro,
    coachScope,
    versions,
    state,
    panel,
    coach,
    refreshRoute: () => router.refresh(),
  });
  const actionCallbacks = createWorkspaceActionCallbacks({
    panel,
    state,
    coach,
    versions,
    actions,
  });

  return {
    ...versions,
    ...state,
    budget,
    panel,
    actions,
    coach,
    coachScope,
    hasUnsavedChanges: panel.dirty || versions.hasUnsavedCoachDraft,
    effectivePanelContent: resolveEffectivePanelContent(
      versions.activeCoachPreview,
      panel.node,
      panel.content,
    ),
    ...coachHandlers,
    ...actionCallbacks,
  };
}
