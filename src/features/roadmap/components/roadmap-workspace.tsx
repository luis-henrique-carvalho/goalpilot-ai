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
import { AddMilestoneDialogButton } from "./roadmap-add-milestone-dialog";
import { RoadmapCoachBar } from "./roadmap-coach-bar";
import { RoadmapCoachPreviewBanner } from "./roadmap-coach-preview-banner";
import { GuardedControls } from "./roadmap-guarded-controls";
import { RoadmapMobileActions } from "./roadmap-mobile-actions";
import { RoadmapMobileBudgetSheet } from "./roadmap-mobile-budget-sheet";
import { RoadmapSidebar } from "./roadmap-sidebar";
import { RoadmapUnsavedCoachBanner } from "./roadmap-unsaved-coach-banner";
import { UnsavedDialog } from "./roadmap-unsaved-dialog";
import { RoadmapWorkspaceBody } from "./roadmap-workspace-body";
import { useRoadmapWorkspaceController } from "./use-roadmap-workspace-controller";

interface RoadmapWorkspaceProps {
  goalId: string;
  goalTitle?: string;
  goalTargetDate: string;
  diagnosticContext?: DiagnosticBrief | null;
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
  diagnosticContext = null,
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
  const c = useRoadmapWorkspaceController({
    goalId,
    goalTargetDate,
    locale,
    proposal,
    proposals,
    activeRoadmap,
    otherGoalChallenges,
    schedule,
    localToday,
    isPro,
  });

  const focusedNodeOpen = Boolean(
    !c.editing &&
    c.displayedProposal &&
    c.panel.node &&
    c.effectivePanelContent,
  );
  const addMilestoneSlot =
    !focusedNodeOpen &&
    !c.editing &&
    isPro &&
    !c.isViewingActive &&
    c.currentDraft ? (
      <AddMilestoneDialogButton
        proposal={c.currentDraft}
        goalTargetDate={goalTargetDate}
        disabled={c.actions.isSubmitting || c.coach.isSubmitting}
        onSaveContent={(next) => c.savePanel(undefined, next)}
      />
    ) : null;

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <section className="min-w-0 space-y-4" aria-label={t("title")}>
          <RoadmapIntroduction
            isPro={isPro}
            empty={!proposal && !c.active && !c.drafts.length && !c.generation}
            submitting={c.actions.isSubmitting}
            onGenerate={c.handleGenerate}
          />
          <GuardedControls
            active={c.active}
            selected={c.currentDraft}
            drafts={c.drafts}
            editing={c.editing}
            isPro={isPro}
            isSubmitting={c.actions.isSubmitting || c.coach.isSubmitting}
            showActive={c.showActive || c.waitingForCopy}
            view={c.view}
            budget={c.budget}
            guard={c.panel.guard}
            guardDraft={c.guardDraft}
            resetPanel={c.panel.resetPanel}
            changeView={c.changeView}
            setShowActive={c.setShowActive}
            setCopyWarning={c.setCopyWarning}
            setSelectedId={c.setSelectedId}
            setError={c.actions.setError}
            onOpenMobileBudget={() => c.setMobileBudgetOpen(true)}
            onCopyActive={c.actions.copyActive}
            onApprove={c.actions.approve}
            trailingSlot={addMilestoneSlot}
          />
          <GenerationStatus
            proposal={c.generation}
            isPro={isPro}
            isSubmitting={c.actions.isSubmitting || c.editing}
            onRetry={c.handleGenerate}
          />
          <RoadmapMessages
            copyWarning={c.copyWarning}
            error={focusedNodeOpen ? null : c.actions.error}
          />
          {!c.editing && c.displayedProposal ? (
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
          {!c.editing && c.activeCoachPreview ? (
            <RoadmapCoachPreviewBanner
              preview={c.activeCoachPreview}
              disabled={c.actions.isSubmitting || c.coach.isSubmitting}
              onApply={c.applyCoachPreview}
              onDiscard={c.coach.discardPreview}
            />
          ) : null}
          {!c.editing &&
          !c.panel.panelEditing &&
          !c.activeCoachPreview &&
          c.hasUnsavedCoachDraft ? (
            <RoadmapUnsavedCoachBanner
              isSubmitting={c.actions.isSubmitting || c.coach.isSubmitting}
              onDiscard={c.discardUnsavedCoachDraft}
              onSave={() => c.savePanel()}
            />
          ) : null}
          <RoadmapWorkspaceBody
            c={c}
            goalTitle={goalTitle}
            goalTargetDate={goalTargetDate}
            diagnosticContext={diagnosticContext}
            locale={locale}
            masteredTopics={masteredTopics}
            localToday={localToday}
            isPro={isPro}
            focusedNodeOpen={focusedNodeOpen}
          />
          <RoadmapMobileActions
            isPro={isPro}
            editing={c.editing}
            hasDisplayedProposal={Boolean(c.displayedProposal)}
            isViewingActive={c.isViewingActive}
            showGenerateAnother={c.showGenerateAnother}
            isSubmitting={c.actions.isSubmitting || c.coach.isSubmitting}
            onEditProposal={c.handleEditProposal}
            onGenerateAnother={() => c.guardDraft(c.handleGenerate)}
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
          editing={c.editing}
          showGenerateAnother={c.showGenerateAnother}
          onCopyActive={c.actions.copyActive}
          onApprove={() => c.guardDraft(c.actions.approve)}
          onEditProposal={c.handleEditProposal}
          onGenerateAnother={() => c.guardDraft(c.handleGenerate)}
        />
      </div>

      <UnsavedDialog
        pending={c.panel.pending}
        setPending={c.panel.setPending}
        setDirty={c.panel.setDirty}
        onDiscard={c.discardUnsavedCoachDraft}
        isSubmitting={c.actions.isSubmitting}
        savePanel={c.savePanel}
      />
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
