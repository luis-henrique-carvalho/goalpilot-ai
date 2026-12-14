"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Typography } from "@/components/ui/typography";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import type { AppLocale } from "@/i18n/routing";
import {
  RoadmapDisplay,
  useRoadmapView,
} from "@/features/roadmap/components/roadmap-display";
import { RoadmapMessages } from "@/features/roadmap/components/roadmap-messages";
import { RoadmapActiveDisplay } from "@/features/roadmap/components/roadmap-active-display";
import { RoadmapControls } from "@/features/roadmap/components/roadmap-controls";
import { RoadmapIntroduction } from "@/features/roadmap/components/roadmap-introduction";
import { RoadmapEditor } from "@/features/roadmap/components/roadmap-editor";
import { GenerationStatus } from "@/features/roadmap/components/generation-status";
import {
  RoadmapAvailability,
  type OtherGoalChallenge,
} from "@/features/roadmap/components/roadmap-availability";
import {
  getLocalIsoDate,
  type StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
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
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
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

  useEffect(() => {
    const refreshIfNeeded = () => {
      if (document.visibilityState !== "visible") return;
      if (
        isPending ||
        (schedule && getLocalIsoDate(schedule.timezone) !== localToday)
      )
        router.refresh();
    };
    const timer = window.setInterval(refreshIfNeeded, isPending ? 3000 : 60000);
    document.addEventListener("visibilitychange", refreshIfNeeded);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfNeeded);
    };
  }, [isPending, localToday, router, schedule]);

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
        {active || selected ? (
          <RoadmapControls
            disabled={editing || isSubmitting}
            active={active}
            drafts={drafts}
            selected={selected}
            showActive={showActive}
            view={view}
            onView={changeView}
            onActive={() => {
              setShowActive(true);
              setCopyWarning(false);
            }}
            onDraft={(id) => {
              setSelectedId(id);
              setShowActive(false);
              setCopyWarning(false);
              setError(null);
            }}
          />
        ) : null}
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
        {selected && (!active || !showActive || editing) ? (
          <div className="space-y-4">
            <Typography
              variant="unstyled"
              as="h2"
              className="text-lg font-semibold"
            >
              {t("proposedRoadmap")}
            </Typography>
            {editing ? (
              <RoadmapEditor
                {...{ key: selected.id, proposal: selected }}
                localToday={localToday}
                saving={isSubmitting}
                onSave={save}
                onCancel={() => closeEditor(setEditing, setError)}
              />
            ) : (
              <>
                <RoadmapDisplay
                  proposal={selected}
                  view={view}
                  goalTitle={goalTitle}
                  locale={locale}
                  masteredTopics={masteredTopics}
                  onToggleMastery={isPro ? toggleMastery : undefined}
                  masteryPending={isSubmitting}
                />
                {isPro ? (
                  <div className="flex flex-wrap gap-3">
                    <Button onClick={approve} disabled={isSubmitting}>
                      {isSubmitting ? t("approving") : t("approve")}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSelectedId(selected.id);
                        setEditing(true);
                      }}
                      disabled={isSubmitting}
                    >
                      {t("editProposal")}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        ) : null}
        {isPro &&
        (active || selected) &&
        !isPending &&
        generation?.status !== "failed" ? (
          <Button
            variant="outline"
            onClick={generate}
            disabled={isSubmitting || editing}
          >
            {t("generateAnother")}
          </Button>
        ) : null}
      </section>
      <RoadmapAvailability
        goalTargetDate={goalTargetDate}
        proposal={active && showActive ? active : selected}
        schedule={schedule}
        localToday={localToday}
        otherGoalChallenges={otherGoalChallenges}
        locale={locale}
      />
    </div>
  );
}

function closeEditor(
  setEditing: (value: boolean) => void,
  setError: (value: null) => void,
) {
  setEditing(false);
  setError(null);
}
