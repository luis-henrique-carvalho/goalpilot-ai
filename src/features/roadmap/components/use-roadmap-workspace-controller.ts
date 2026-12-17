"use client";

import { useMemo, useState } from "react";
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
import type { AppLocale } from "@/i18n/routing";
import type { OtherGoalChallenge } from "./roadmap-availability";
import { buildWeeklyBudgetSummary } from "./roadmap-budget";
import { cloneRoadmapContent } from "./roadmap-draft-helpers";
import type { NodeSelection } from "./roadmap-draft-panel";
import { useDraftPanelState } from "./use-draft-panel-state";
import { useRoadmapRefresh } from "./use-roadmap-refresh";

type DraftContentState = { id: string; content: RoadmapContent } | null;

function contentContainsNode(
  content: RoadmapContent,
  node: NodeSelection,
): boolean {
  return node.type === "milestone"
    ? content.milestones.some((m) => m.id === node.id)
    : content.challenges.some((c) => c.id === node.id);
}

function deriveVersions(params: {
  proposal: RoadmapProposalDTO | null;
  activeRoadmap: RoadmapProposalDTO | null;
  appliedPreview: DraftContentState;
  pendingPreview: PendingCoachPreview | null;
  showActive: boolean;
  isPro: boolean;
}) {
  const preview =
    params.proposal?.status === "completed" && !params.proposal.isActive
      ? params.proposal
      : null;
  const currentPreview =
    preview && params.appliedPreview?.id === preview.id
      ? { ...preview, ...params.appliedPreview.content }
      : preview;
  const generation =
    params.proposal?.status === "pending" ||
    params.proposal?.status === "failed"
      ? params.proposal
      : null;
  const isPending = generation?.status === "pending";
  const active =
    params.activeRoadmap ??
    (params.proposal?.isActive ? params.proposal : null);
  const isViewingActive = Boolean(active && params.showActive);
  const baseDisplayed = isViewingActive ? active : currentPreview;
  const activeCoachPreview =
    params.pendingPreview &&
    !isViewingActive &&
    currentPreview?.id === params.pendingPreview.proposalId
      ? params.pendingPreview
      : null;
  const displayedProposal =
    baseDisplayed && activeCoachPreview
      ? { ...baseDisplayed, ...activeCoachPreview.proposedContent }
      : baseDisplayed;

  return {
    active,
    selected: preview,
    currentPreview,
    generation,
    isPending,
    isViewingActive,
    activeCoachPreview,
    displayedProposal,
    highlightedNodeIds: activeCoachPreview?.changedNodeIds ?? [],
    showGenerateAnother: Boolean(
      params.isPro &&
      (active || preview) &&
      !isPending &&
      generation?.status !== "failed",
    ),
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

function createWorkspaceHandlers(params: {
  versions: ReturnType<typeof deriveVersions>;
  panel: ReturnType<typeof useDraftPanelState>;
  actions: ReturnType<typeof useRoadmapActions>;
  coach: ReturnType<typeof useRoadmapCoach>;
  coachScope: RoadmapCoachScope;
  isPro: boolean;
  setAppliedPreview: React.Dispatch<React.SetStateAction<DraftContentState>>;
}) {
  const {
    versions,
    panel,
    actions,
    coach,
    coachScope,
    isPro,
    setAppliedPreview,
  } = params;

  const submitCoachPrompt = async (prompt: string): Promise<boolean> => {
    if (
      !versions.displayedProposal ||
      versions.isViewingActive ||
      versions.isPending ||
      !isPro
    ) {
      return false;
    }
    const baseContent =
      panel.node && panel.content
        ? panel.content
        : cloneRoadmapContent(versions.displayedProposal);

    return coach.submit({
      proposalId: versions.displayedProposal.id,
      prompt,
      scope: coachScope,
      currentContent: baseContent,
      onClonedDraft: () => {},
    });
  };

  const applyCoachPreview = () => {
    const preview = versions.activeCoachPreview;
    if (!preview) return;
    const nextContent = cloneRoadmapContent(preview.proposedContent);
    setAppliedPreview({ id: preview.proposalId, content: nextContent });
    coach.discardPreview();
    if (panel.node && contentContainsNode(nextContent, panel.node)) {
      panel.setContent(cloneRoadmapContent(nextContent));
    } else if (panel.node) {
      panel.resetPanel();
    }
  };

  const handleGenerate = () => {
    panel.resetPanel();
    setAppliedPreview(null);
    coach.discardPreview();
    actions.generate();
  };

  const selectNode = (type: "milestone" | "challenge", id: string) => {
    actions.setError(null);
    panel.selectNode(type, id, versions.displayedProposal);
  };

  return { submitCoachPrompt, applyCoachPreview, handleGenerate, selectNode };
}

export function useRoadmapWorkspaceController(props: ControllerProps) {
  const [mobileBudgetOpen, setMobileBudgetOpen] = useState(false);
  const [appliedPreview, setAppliedPreview] = useState<DraftContentState>(null);
  const [showActive, setShowActive] = useState(true);
  const [view, changeView] = useRoadmapView();

  const coach = useRoadmapCoach({ goalId: props.goalId, locale: props.locale });
  const versions = deriveVersions({
    proposal: props.proposal,
    activeRoadmap: props.activeRoadmap,
    appliedPreview,
    pendingPreview: coach.pendingPreview,
    showActive,
    isPro: props.isPro,
  });
  const panel = useDraftPanelState();
  const actions = useRoadmapActions({
    goalId: props.goalId,
    locale: props.locale,
    selected: versions.selected,
    onApproved: () => {
      panel.resetPanel();
      setAppliedPreview(null);
      coach.discardPreview();
      coach.clearError();
      setShowActive(true);
    },
  });

  useRoadmapRefresh(versions.isPending, props.schedule, props.localToday);
  const budget = useWeeklyBudget(versions.displayedProposal, props);
  const coachScope: RoadmapCoachScope =
    versions.displayedProposal && panel.node
      ? { kind: panel.node.type, id: panel.node.id }
      : { kind: "week" };

  const handlers = createWorkspaceHandlers({
    versions,
    panel,
    actions,
    coach,
    coachScope,
    isPro: props.isPro,
    setAppliedPreview,
  });

  return {
    ...versions,
    mobileBudgetOpen,
    setMobileBudgetOpen,
    showActive,
    setShowActive,
    view,
    changeView,
    budget,
    panel,
    actions,
    coach,
    coachScope,
    effectivePanelContent: resolveEffectivePanelContent(
      versions.activeCoachPreview,
      panel.node,
      panel.content,
    ),
    ...handlers,
  };
}
