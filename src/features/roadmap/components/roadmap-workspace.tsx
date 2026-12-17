"use client";

import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type {
  DiagnosticBrief,
  StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import { GenerationStatus } from "@/features/roadmap/components/generation-status";
import { getMilestoneStatus } from "@/features/roadmap/roadmap-metrics";
import type {
  OtherGoalChallenge,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import type { AppLocale } from "@/i18n/routing";
import { CoachPreviewBanner } from "./coach-preview-banner";
import { FinalProofDialog } from "./final-proof-dialog";
import { MilestoneDrawer } from "./milestone-drawer";
import { RoadmapEmptyState } from "./roadmap-empty-state";
import { SessionStudyView } from "./session-study-view";
import { useRoadmapWorkspaceState } from "./use-roadmap-workspace-state";
import { VariantCStudio } from "./variant-c-studio";

interface RoadmapWorkspaceProps {
  goalId: string;
  goalTitle?: string;
  goalTargetDate: string;
  goalSuccessCriterion?: string;
  goalBaselineValue?: string | null;
  diagnosticContext?: DiagnosticBrief | null;
  locale: AppLocale;
  proposal: RoadmapProposalDTO | null;
  activeRoadmap?: RoadmapProposalDTO | null;
  otherGoalChallenges?: OtherGoalChallenge[];
  schedule: StudyScheduleDTO | null;
  localToday: string | null;
  isPro: boolean;
  initialSessionId?: string | null;
}

/**
 * Production Variant C (`Fita de Capítulos + Estúdio 7/5`) roadmap workspace supporting
 * empty/pending/failed states, pre-confirmation Coach preview, locked linear execution,
 * MilestoneDrawer, JIT SessionStudyView, and FinalProofDialog.
 */
export function RoadmapWorkspace({
  goalId,
  goalTitle = "Learning goal",
  goalTargetDate,
  goalSuccessCriterion = "",
  goalBaselineValue = null,
  locale,
  proposal,
  activeRoadmap = null,
  schedule,
  localToday,
  isPro,
  initialSessionId = null,
}: RoadmapWorkspaceProps) {
  const t = useTranslations("Goals.roadmap");
  const s = useRoadmapWorkspaceState({
    goalId,
    locale,
    proposal,
    activeRoadmap,
    schedule,
    localToday,
    isPro,
    initialSessionId,
  });

  const activeStudySession =
    !s.isPreview && s.openSessionId && s.displayedRoadmap
      ? (s.displayedRoadmap.challenges.find((c) => c.id === s.openSessionId) ??
        null)
      : null;

  if (activeStudySession && s.displayedRoadmap) {
    const sessionMilestone = s.displayedRoadmap.milestones.find(
      (m) => m.id === activeStudySession.milestoneId,
    );
    return (
      <SessionStudyView
        goalTitle={goalTitle}
        milestone={sessionMilestone}
        session={activeStudySession}
        locale={locale}
        isPro={isPro}
        isGeneratingJit={s.actions.enrichingSessionId === activeStudySession.id}
        jitError={s.actions.jitError}
        isCompleting={s.actions.isSubmitting}
        completeError={s.actions.error}
        onBack={() => {
          s.actions.setError(null);
          s.actions.setJitError(null);
          s.setOpenSessionId(null);
        }}
        onRetryJit={() => {
          void s.actions.ensureSessionDetail(
            activeStudySession.id,
            s.mergeEnrichedChallenge,
          );
        }}
        onComplete={(note) => {
          s.actions.completeSession(activeStudySession.id, note, (updated) => {
            s.setLocalOverride(updated);
            s.setOpenSessionId(null);
          });
        }}
      />
    );
  }

  const drawerIndex =
    s.drawerMilestoneId && s.displayedRoadmap
      ? s.displayedRoadmap.milestones.findIndex(
          (m) => m.id === s.drawerMilestoneId,
        )
      : -1;
  const drawerMilestone =
    drawerIndex >= 0 && s.displayedRoadmap
      ? s.displayedRoadmap.milestones[drawerIndex]
      : null;
  const drawerSessions =
    drawerMilestone && s.displayedRoadmap
      ? s.displayedRoadmap.challenges.filter(
          (c) => c.milestoneId === drawerMilestone.id,
        )
      : [];

  return (
    <section aria-label={t("title")} className="min-w-0 space-y-6">
      {!s.displayedRoadmap && !s.serverGeneration ? (
        <RoadmapEmptyState
          isPro={isPro}
          isSubmitting={s.actions.isSubmitting}
          onGenerate={() => {
            s.setLocalOverride(null);
            s.actions.generate();
          }}
        />
      ) : null}

      <GenerationStatus
        proposal={s.serverGeneration}
        isPro={isPro}
        isSubmitting={s.actions.isSubmitting}
        onRetry={() => {
          s.setLocalOverride(null);
          s.actions.generate();
        }}
      />

      {s.actions.error ? (
        <Alert variant="destructive">
          <AlertDescription>{t(s.actions.error)}</AlertDescription>
        </Alert>
      ) : null}

      {s.isPreview && s.displayedRoadmap ? (
        <CoachPreviewBanner
          isPro={isPro}
          isCoachSubmitting={s.coach.isSubmitting}
          isMutating={s.actions.isSubmitting}
          lastTurn={s.coach.lastTurn}
          coachError={s.coach.error}
          onClearCoachError={s.coach.clearError}
          onAskCoach={(prompt) => {
            const target = s.displayedRoadmap!;
            return s.coach.submit({
              proposalId: target.id,
              prompt,
              scope: { kind: "week" },
              currentContent: {
                ...(target.pedagogicalSummary
                  ? { pedagogicalSummary: target.pedagogicalSummary }
                  : {}),
                milestones: target.milestones,
                challenges: target.challenges,
              },
              onPreviewUpdated: (draft, proposedContent, changedNodeIds) => {
                s.setHighlightedIds(changedNodeIds);
                s.setLocalOverride(draft ?? { ...target, ...proposedContent });
              },
            });
          }}
          onConfirm={s.actions.approve}
          onRegenerate={() => {
            s.setLocalOverride(null);
            s.setHighlightedIds([]);
            s.coach.resetCoach();
            s.actions.generate();
          }}
        />
      ) : null}

      {s.displayedRoadmap ? (
        <VariantCStudio
          roadmap={s.displayedRoadmap}
          metrics={s.metrics}
          goalTargetDate={goalTargetDate}
          goalSuccessCriterion={goalSuccessCriterion || goalTitle}
          goalBaselineValue={goalBaselineValue}
          schedule={schedule}
          locale={locale}
          isPreview={s.isPreview}
          isPro={isPro}
          highlightedIds={new Set(s.highlightedIds)}
          onOpenDrawer={s.setDrawerMilestoneId}
          onOpenSession={s.openSession}
          onOpenFinalProof={() => s.setFinalProofOpen(true)}
        />
      ) : null}

      <MilestoneDrawer
        milestone={drawerMilestone}
        milestoneOrder={drawerIndex + 1}
        sessions={drawerSessions}
        status={
          drawerMilestone
            ? getMilestoneStatus(drawerMilestone.id, s.metrics)
            : "available"
        }
        todaySessionId={s.metrics.todaySession?.id ?? null}
        locale={locale}
        isPreview={s.isPreview}
        onClose={() => s.setDrawerMilestoneId(null)}
        onOpenSession={s.openSession}
      />

      <FinalProofDialog
        open={s.finalProofOpen}
        goalSuccessCriterion={goalSuccessCriterion || goalTitle}
        goalBaselineValue={goalBaselineValue}
        isSubmitting={s.actions.isSubmitting}
        serverError={s.actions.error}
        onOpenChange={s.setFinalProofOpen}
        onConfirm={(score) => {
          s.actions.recordFinalProof(score, (updated) => {
            s.setLocalOverride(updated);
            s.setFinalProofOpen(false);
          });
        }}
      />
    </section>
  );
}
