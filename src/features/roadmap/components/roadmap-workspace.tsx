"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRoadmapRefresh } from "./use-roadmap-refresh";
import { Button } from "@/components/ui/button";
import type { AppLocale } from "@/i18n/routing";
import { useRoadmapView } from "@/features/roadmap/components/roadmap-display";
import { RoadmapMessages } from "@/features/roadmap/components/roadmap-messages";
import { RoadmapActiveDisplay } from "@/features/roadmap/components/roadmap-active-display";
import { GuardedControls } from "./roadmap-guarded-controls";
import { RoadmapIntroduction } from "@/features/roadmap/components/roadmap-introduction";
import { DraftArea } from "./roadmap-draft-area";
import { GenerationStatus } from "@/features/roadmap/components/generation-status";
import {
  RoadmapAvailability,
  type OtherGoalChallenge,
} from "@/features/roadmap/components/roadmap-availability";
import { type StudyScheduleDTO } from "@/features/goals/goals.schemas";
import {
  roadmapContentSchema,
  type RoadmapContent,
  type RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import { UnsavedDialog } from "./roadmap-unsaved-dialog";
import { type NodeSelection } from "./roadmap-draft-panel";

import { useRoadmapActions } from "@/features/roadmap/hooks/use-roadmap-actions";

interface RoadmapWorkspaceProps {
  goalId: string;
  goalTitle?: string;
  goalTargetDate: string;
  locale: AppLocale;
  proposal: RoadmapProposalDTO | null;
  proposals?: RoadmapProposalDTO[];
  masteredTopics?: string[];
  activeRoadmap?: RoadmapProposalDTO | null;
  otherGoalChallenges?: OtherGoalChallenge[];
  schedule: StudyScheduleDTO | null;
  localToday: string | null;
  isPro: boolean;
}

export function RoadmapWorkspace({
  goalId,
  goalTitle = "Learning goal",
  goalTargetDate,
  locale,
  proposal,
  proposals,
  masteredTopics = [],
  activeRoadmap = null,
  otherGoalChallenges = [],
  schedule,
  localToday,
  isPro,
}: RoadmapWorkspaceProps) {
  const t = useTranslations("Goals.roadmap");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [snapshot, setSnapshot] = useState<{
    id: string;
    content: RoadmapContent;
  } | null>(null);
  const [copyWarning, setCopyWarning] = useState(false);
  const [showActive, setShowActive] = useState(true);
  const [view, changeView] = useRoadmapView();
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
  const panel = useDraftPanelState();
  const {
    isSubmitting,
    error,
    setError,
    generate,
    copyActive,
    approve,
    save,
    toggleMastery,
  } = useRoadmapActions({
    goalId,
    locale,
    selected,
    setSelectedId,
    setEditing,
    onApproved: () => {
      panel.resetPanel();
      setSnapshot(null);
      setShowActive(true);
      setCopyWarning(false);
    },
    onCopied: (id, removedPastChallenges) => {
      panel.resetPanel();
      setSnapshot(null);
      setSelectedId(id);
      setShowActive(false);
      setCopyWarning(removedPastChallenges);
    },
  });

  useRoadmapRefresh(isPending, schedule, localToday);

  const handleGenerate = () => {
    panel.resetPanel();
    generate();
  };
  const selectNode = (type: "milestone" | "challenge", id: string) =>
    panel.selectNode(type, id, currentDraft, setSelectedId);
  const savePanel = (
    afterSave?: (saved: RoadmapContent) => void,
    override?: RoadmapContent,
    onError?: () => void,
  ) =>
    panel.savePanel({
      selected,
      save,
      setError,
      setSnapshot,
      afterSave,
      override,
      onError,
    });
  const active = activeRoadmap ?? (proposal?.isActive ? proposal : null);
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(15rem,1fr)]">
      <section className="min-w-0 space-y-6" aria-label={t("title")}>
        <RoadmapIntroduction
          isPro={isPro}
          empty={!proposal && !active && !drafts.length && !generation}
          submitting={isSubmitting}
          onGenerate={handleGenerate}
        />
        <GuardedControls
          active={active}
          selected={currentDraft}
          drafts={drafts}
          editing={editing}
          isSubmitting={isSubmitting}
          showActive={showActive}
          view={view}
          guard={panel.guard}
          resetPanel={panel.resetPanel}
          changeView={changeView}
          setShowActive={setShowActive}
          setCopyWarning={setCopyWarning}
          setSelectedId={setSelectedId}
          setError={setError}
        />
        {active && showActive && !editing ? (
          <RoadmapActiveDisplay
            proposal={active}
            view={view}
            goalTitle={goalTitle}
            locale={locale}
            masteredTopics={masteredTopics}
            onToggleMastery={isPro ? toggleMastery : undefined}
            isPro={isPro}
            isSubmitting={isSubmitting}
            masteryPending={isSubmitting}
            onCopy={copyActive}
          />
        ) : null}
        <GenerationStatus
          proposal={generation}
          isPro={isPro}
          isSubmitting={isSubmitting || editing}
          onRetry={handleGenerate}
        />
        <RoadmapMessages copyWarning={copyWarning} error={error} />
        <DraftArea
          selected={currentDraft}
          active={active}
          showActive={showActive}
          editing={editing}
          localToday={localToday}
          isSubmitting={isSubmitting}
          setEditing={setEditing}
          setError={setError}
          view={view}
          goalTitle={goalTitle}
          locale={locale}
          masteredTopics={masteredTopics}
          isPro={isPro}
          toggleMastery={toggleMastery}
          {...panel.draftAreaProps}
          savePanel={savePanel}
          onCancelEdit={() => panel.cancelPanelEdit(currentDraft)}
          selectNode={selectNode}
          approve={approve}
          setSelectedId={setSelectedId}
        />
        {isPro &&
        (active || selected) &&
        !isPending &&
        generation?.status !== "failed" ? (
          <Button
            variant="outline"
            onClick={() => panel.guard(handleGenerate)}
            disabled={isSubmitting || editing}
          >
            {t("generateAnother")}
          </Button>
        ) : null}
      </section>
      <UnsavedDialog
        pending={panel.pending}
        setPending={panel.setPending}
        setDirty={panel.setDirty}
        isSubmitting={isSubmitting}
        savePanel={savePanel}
      />
      <RoadmapAvailability
        {...{
          goalTargetDate,
          schedule,
          localToday,
          otherGoalChallenges,
          locale,
        }}
        proposal={active && showActive && !editing ? active : currentDraft}
      />
    </div>
  );
}

function useDraftPanelState() {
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
    currentDraft: RoadmapProposalDTO | null,
    setSelectedId: React.Dispatch<React.SetStateAction<string | null>>,
  ) {
    guard((saved) => {
      if (!currentDraft) return;
      const source = saved ?? currentDraft;
      setSelectedId(currentDraft.id);
      setContent(
        structuredClone({
          milestones: source.milestones,
          challenges: source.challenges,
        }),
      );
      setNode({ type, id });
      setPanelEditing(false);
      setDirty(false);
    });
  }
  function savePanel({
    selected,
    save,
    setError,
    setSnapshot,
    afterSave,
    override,
    onError,
  }: {
    selected: RoadmapProposalDTO | null;
    save: (
      content: RoadmapContent,
      afterSave?: () => void,
      onError?: () => void,
    ) => void;
    setError: (error: "saveError") => void;
    setSnapshot: React.Dispatch<
      React.SetStateAction<{ id: string; content: RoadmapContent } | null>
    >;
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
  function cancelPanelEdit(currentDraft: RoadmapProposalDTO | null) {
    guard((saved) => {
      const source = saved ?? currentDraft;
      if (!source || !node) return resetPanel();
      const exists =
        node.type === "milestone"
          ? source.milestones.some((m) => m.id === node.id)
          : source.challenges.some((c) => c.id === node.id);
      if (!exists) return resetPanel();
      setContent(
        structuredClone({
          milestones: source.milestones,
          challenges: source.challenges,
        }),
      );
      setPanelEditing(false);
      setDirty(false);
    });
  }
  return {
    draftAreaProps: {
      node,
      content,
      panelEditing,
      setPanelEditing,
      setContent,
      setDirty,
      resetPanel,
      setNode,
      guard,
    },
    setDirty,
    pending,
    setPending,
    resetPanel,
    guard,
    selectNode,
    savePanel,
    cancelPanelEdit,
  };
}

function normalizeContent(content: RoadmapContent): RoadmapContent {
  return {
    ...content,
    milestones: content.milestones.map((m) => ({
      ...m,
      topics: m.topics.map((t) => t.trim()).filter(Boolean),
    })),
  };
}
