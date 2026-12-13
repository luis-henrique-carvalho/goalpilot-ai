"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Typography } from "@/components/ui/typography";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import type { AppLocale } from "@/i18n/routing";
import { ActiveRoadmap } from "@/features/roadmap/components/active-roadmap";
import { CompletedRoadmap } from "@/features/roadmap/components/completed-roadmap";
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

/** Shows the active roadmap and preserves the selected draft during generation. */
export function RoadmapWorkspace({
  goalId,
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
    approve,
    save,
    toggleMastery,
  } = useRoadmapActions({
    goalId,
    locale,
    selected,
    setSelectedId,
    setEditing,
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
        {active ? (
          <ActiveRoadmap
            proposal={active}
            locale={locale}
            masteredTopics={masteredTopics}
            onToggleMastery={isPro && !editing ? toggleMastery : undefined}
            masteryPending={isSubmitting}
          />
        ) : null}
        <GenerationStatus
          proposal={generation}
          isPro={isPro}
          isSubmitting={isSubmitting || editing}
          onRetry={generate}
        />
        {error ? (
          <Typography
            variant="unstyled"
            role="alert"
            className="text-sm text-destructive"
          >
            {t(error)}
          </Typography>
        ) : null}
        {selected ? (
          <div className="space-y-4">
            <Typography
              variant="unstyled"
              as="h2"
              className="text-lg font-semibold"
            >
              {t("proposedRoadmap")}
            </Typography>
            {drafts.length > 1 ? (
              <div
                role="group"
                aria-label={t("chooseProposal")}
                className="flex flex-wrap gap-2"
              >
                {drafts.map((item, index) => (
                  <Button
                    key={item.id}
                    variant={item.id === selected.id ? "default" : "outline"}
                    aria-pressed={item.id === selected.id}
                    disabled={editing || isSubmitting}
                    onClick={() => {
                      setSelectedId(item.id);
                      setError(null);
                    }}
                  >
                    {t("proposalOption", { number: index + 1 })}
                  </Button>
                ))}
              </div>
            ) : null}
            {editing ? (
              <RoadmapEditor
                key={selected.id}
                proposal={selected}
                localToday={localToday}
                saving={isSubmitting}
                onSave={save}
                onCancel={() => {
                  setEditing(false);
                  setError(null);
                }}
              />
            ) : (
              <>
                <CompletedRoadmap
                  proposal={selected}
                  locale={locale}
                  masteredTopics={masteredTopics}
                  onToggleMastery={
                    isPro && !editing ? toggleMastery : undefined
                  }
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
        proposal={selected}
        schedule={schedule}
        localToday={localToday}
        otherGoalChallenges={otherGoalChallenges}
        locale={locale}
      />
    </div>
  );
}
