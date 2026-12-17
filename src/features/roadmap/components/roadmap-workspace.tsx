"use client";
// shadcn-ignore: workspace orchestrator composing Shadcn subcomponents

import { useTranslations } from "next-intl";
import type {
  DiagnosticBrief,
  StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import { GenerationStatus } from "@/features/roadmap/components/generation-status";
import { type OtherGoalChallenge } from "@/features/roadmap/components/roadmap-availability";
import { RoadmapIntroduction } from "@/features/roadmap/components/roadmap-introduction";
import { RoadmapMessages } from "@/features/roadmap/components/roadmap-messages";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import type { AppLocale } from "@/i18n/routing";
import { RoadmapCoachBar } from "./roadmap-coach-bar";
import { RoadmapCoachPreviewBanner } from "./roadmap-coach-preview-banner";
import { GuardedControls } from "./roadmap-guarded-controls";
import { RoadmapMobileActions } from "./roadmap-mobile-actions";
import { RoadmapMobileBudgetSheet } from "./roadmap-mobile-budget-sheet";
import { RoadmapSidebar } from "./roadmap-sidebar";
import { RoadmapWorkspaceBody } from "./roadmap-workspace-body";
import { useRoadmapWorkspaceController } from "./use-roadmap-workspace-controller";

interface RoadmapWorkspaceProps {
  goalId: string;
  goalTitle?: string;
  goalTargetDate: string;
  diagnosticContext?: DiagnosticBrief | null;
  locale: AppLocale;
  proposal: RoadmapProposalDTO | null;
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
  diagnosticContext = null,
  locale,
  proposal,
  activeRoadmap = null,
  otherGoalChallenges = [],
  schedule,
  localToday,
  isPro,
}: RoadmapWorkspaceProps) {
  const t = useTranslations("Goals.roadmap");
  const c = useRoadmapWorkspaceController({
    goalId,
    goalTargetDate,
    locale,
    proposal,
    activeRoadmap,
    otherGoalChallenges,
    schedule,
    localToday,
    isPro,
  });

  const focusedNodeOpen = Boolean(
    c.displayedProposal && c.panel.node && c.effectivePanelContent,
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <section className="min-w-0 space-y-4" aria-label={t("title")}>
          <RoadmapIntroduction
            isPro={isPro}
            empty={!proposal && !c.active && !c.selected && !c.generation}
            submitting={c.actions.isSubmitting}
            onGenerate={c.handleGenerate}
          />
          <GuardedControls
            active={c.active}
            selected={c.selected}
            isPro={isPro}
            isSubmitting={c.actions.isSubmitting || c.coach.isSubmitting}
            showActive={c.showActive}
            view={c.view}
            budget={c.budget}
            resetPanel={c.panel.resetPanel}
            changeView={c.changeView}
            setShowActive={c.setShowActive}
            setError={c.actions.setError}
            onOpenMobileBudget={() => c.setMobileBudgetOpen(true)}
            onApprove={c.actions.approve}
          />
          <GenerationStatus
            proposal={c.generation}
            isPro={isPro}
            isSubmitting={c.actions.isSubmitting}
            onRetry={c.handleGenerate}
          />
          <RoadmapMessages
            copyWarning={false}
            error={focusedNodeOpen ? null : c.actions.error}
          />
          {!c.isViewingActive && c.displayedProposal ? (
            <RoadmapCoachBar
              scope={c.coachScope}
              isPro={isPro}
              isPendingGeneration={c.isPending}
              isBusy={c.actions.isSubmitting}
              isSubmitting={c.coach.isSubmitting}
              error={c.coach.error}
              onClearError={c.coach.clearError}
              onSubmit={c.submitCoachPrompt}
            />
          ) : null}
          {!c.isViewingActive && c.activeCoachPreview ? (
            <RoadmapCoachPreviewBanner
              preview={c.activeCoachPreview}
              disabled={c.actions.isSubmitting || c.coach.isSubmitting}
              onApply={c.applyCoachPreview}
              onDiscard={c.coach.discardPreview}
            />
          ) : null}
          <RoadmapWorkspaceBody
            c={c}
            goalTitle={goalTitle}
            goalTargetDate={goalTargetDate}
            diagnosticContext={diagnosticContext}
            locale={locale}
            isPro={isPro}
            focusedNodeOpen={focusedNodeOpen}
          />
          <RoadmapMobileActions
            isPro={isPro}
            hasDisplayedProposal={Boolean(c.displayedProposal)}
            showGenerateAnother={c.showGenerateAnother}
            isSubmitting={c.actions.isSubmitting || c.coach.isSubmitting}
            onGenerateAnother={c.handleGenerate}
          />
        </section>

        <RoadmapSidebar
          budget={c.budget}
          displayedProposal={c.displayedProposal}
          diagnosticContext={diagnosticContext}
          schedule={schedule}
          localToday={localToday}
          goalTargetDate={goalTargetDate}
          otherGoalChallenges={otherGoalChallenges}
          locale={locale}
          coachMessages={c.coach.messages}
          isPro={isPro}
          isViewingActive={c.isViewingActive}
          isSubmitting={c.actions.isSubmitting}
          showGenerateAnother={c.showGenerateAnother}
          onApprove={c.actions.approve}
          onGenerateAnother={c.handleGenerate}
        />
      </div>

      <RoadmapMobileBudgetSheet
        open={c.mobileBudgetOpen}
        onOpenChange={c.setMobileBudgetOpen}
        budget={c.budget}
        proposal={c.displayedProposal}
        diagnosticContext={diagnosticContext}
        schedule={schedule}
        localToday={localToday}
        goalTargetDate={goalTargetDate}
        otherGoalChallenges={otherGoalChallenges}
        locale={locale}
        coachMessages={c.coach.messages}
      />
    </div>
  );
}
