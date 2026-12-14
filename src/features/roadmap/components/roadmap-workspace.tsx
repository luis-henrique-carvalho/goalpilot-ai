"use client";

import { useRef, useState } from "react";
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
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { UnsavedDialog } from "./roadmap-unsaved-dialog";
import { type NodeSelection } from "./roadmap-draft-panel";
import type { RoadmapContent } from "@/features/roadmap/roadmap.schemas";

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
  const { snapshot, savedContent, setSnapshot } = useSavedSnapshot();
  const [node, setNode] = useState<NodeSelection | null>(null);
  const [panelEditing, setPanelEditing] = useState(false);
  const [content, setContent] = useState<RoadmapContent | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<(() => void) | null>(null);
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
  const generation =
    proposal?.status === "pending" || proposal?.status === "failed"
      ? proposal
      : null;
  const isPending = generation?.status === "pending";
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
      setShowActive(true);
      setCopyWarning(false);
    },
    onCopied: (id, removedPastChallenges) => {
      setSelectedId(id);
      setShowActive(false);
      setCopyWarning(removedPastChallenges);
    },
  });

  useRoadmapRefresh(isPending, schedule, localToday);

  const guard = (action: () => void) =>
    dirty ? setPending(() => action) : action();
  function selectNode(type: "milestone" | "challenge", id: string) {
    guard(() => {
      if (!selected) return;
      const source =
        savedContent.current?.id === selected.id
          ? savedContent.current.content
          : selected;
      setContent(structuredClone(source));
      setNode({ type, id });
      setPanelEditing(false);
      setDirty(false);
    });
  }
  function savePanel(afterSave?: () => void, override?: RoadmapContent) {
    const value = override ?? content;
    if (!value) return;
    const normalized = normalizeContent(value);
    save(normalized, () => {
      updateSnapshot(selected, normalized, savedContent, setSnapshot);
      setDirty(false);
      setPanelEditing(false);
      afterSave?.();
    });
  }
  const active = activeRoadmap ?? (proposal?.isActive ? proposal : null);
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(15rem,1fr)]">
      <section className="min-w-0 space-y-6" aria-label={t("title")}>
        <RoadmapIntroduction
          isPro={isPro}
          empty={!proposal && !active && !drafts.length && !generation}
          submitting={isSubmitting}
          onGenerate={generate}
        />
        <GuardedControls
          {...{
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
          }}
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
          onRetry={generate}
        />
        <RoadmapMessages copyWarning={copyWarning} error={error} />
        <DraftArea
          snapshot={snapshot}
          {...{
            selected,
            active,
            showActive,
            editing,
            localToday,
            isSubmitting,
            setEditing,
            setError,
            view,
            goalTitle,
            locale,
            masteredTopics,
            isPro,
            toggleMastery,
            node,
            content,
            panelEditing,
            setPanelEditing,
            setContent,
            setDirty,
            savePanel,
            setNode,
            guard,
            selectNode,
            approve,
            setSelectedId,
          }}
        />
        {isPro &&
        (active || selected) &&
        !isPending &&
        generation?.status !== "failed" ? (
          <Button
            variant="outline"
            onClick={() => guard(generate)}
            disabled={isSubmitting || editing}
          >
            {t("generateAnother")}
          </Button>
        ) : null}
      </section>
      <UnsavedDialog
        {...{ pending, setPending, setDirty, isSubmitting, savePanel }}
      />
      <RoadmapAvailability
        {...{
          goalTargetDate,
          schedule,
          localToday,
          otherGoalChallenges,
          locale,
        }}
        proposal={active && showActive ? active : selected}
      />
    </div>
  );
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

function useSavedSnapshot() {
  const [snapshot, setSnapshot] = useState<{
    id: string;
    content: RoadmapContent;
  } | null>(null);
  const savedContent = useRef<{ id: string; content: RoadmapContent } | null>(
    null,
  );
  return { snapshot, setSnapshot, savedContent };
}

function updateSnapshot(
  selected: RoadmapProposalDTO | null,
  content: RoadmapContent,
  ref: React.RefObject<{ id: string; content: RoadmapContent } | null>,
  setter: React.Dispatch<
    React.SetStateAction<{ id: string; content: RoadmapContent } | null>
  >,
) {
  if (selected) {
    ref.current = { id: selected.id, content };
    setter(ref.current);
  }
}
