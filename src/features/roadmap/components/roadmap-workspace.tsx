"use client";
// shadcn-ignore: workspace orchestrator composing Shadcn subcomponents

import { useTranslations } from "next-intl";
import type { StudyScheduleDTO } from "@/features/goals/goals.schemas";
import { GenerationStatus } from "@/features/roadmap/components/generation-status";
import { type OtherGoalChallenge } from "@/features/roadmap/components/roadmap-availability";
import { RoadmapDisplay } from "@/features/roadmap/components/roadmap-display";
import { RoadmapIntroduction } from "@/features/roadmap/components/roadmap-introduction";
import { RoadmapMessages } from "@/features/roadmap/components/roadmap-messages";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import type { AppLocale } from "@/i18n/routing";
import { RoadmapEditor } from "./roadmap-editor";
import { GuardedControls } from "./roadmap-guarded-controls";
import { RoadmapMobileActions } from "./roadmap-mobile-actions";
import { RoadmapMobileBudgetSheet } from "./roadmap-mobile-budget-sheet";
import { RoadmapNodeModal } from "./roadmap-node-modal";
import { RoadmapSidebar } from "./roadmap-sidebar";
import { UnsavedDialog } from "./roadmap-unsaved-dialog";
import { useRoadmapWorkspaceController } from "./use-roadmap-workspace-controller";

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

  const modalOpen = Boolean(
    c.displayedProposal && c.panel.node && c.panel.content,
  );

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
            isSubmitting={c.actions.isSubmitting}
            showActive={c.showActive || c.waitingForCopy}
            view={c.view}
            budget={c.budget}
            guard={c.panel.guard}
            resetPanel={c.panel.resetPanel}
            changeView={c.changeView}
            setShowActive={c.setShowActive}
            setCopyWarning={c.setCopyWarning}
            setSelectedId={c.setSelectedId}
            setError={c.actions.setError}
            onOpenMobileBudget={() => c.setMobileBudgetOpen(true)}
            onCopyActive={c.actions.copyActive}
            onApprove={c.actions.approve}
          />
          <GenerationStatus
            proposal={c.generation}
            isPro={isPro}
            isSubmitting={c.actions.isSubmitting || c.editing}
            onRetry={c.handleGenerate}
          />
          <RoadmapMessages
            copyWarning={c.copyWarning}
            error={modalOpen ? null : c.actions.error}
          />
          {c.editing && c.currentDraft ? (
            <RoadmapEditor
              key={c.currentDraft.id}
              proposal={c.currentDraft}
              localToday={localToday}
              saving={c.actions.isSubmitting}
              onSave={(value) => c.savePanel(undefined, value)}
              onCancel={() => {
                c.setEditing(false);
                c.actions.setError(null);
              }}
            />
          ) : c.displayedProposal ? (
            <RoadmapDisplay
              view={c.view}
              proposal={c.displayedProposal}
              goalTitle={goalTitle}
              goalTargetDate={goalTargetDate}
              locale={locale}
              masteredTopics={masteredTopics}
              onToggleMastery={isPro ? c.actions.toggleMastery : undefined}
              masteryPending={c.actions.isSubmitting}
              selectedNode={c.panel.node}
              onSelect={c.selectNode}
            />
          ) : null}
          <RoadmapMobileActions
            isPro={isPro}
            editing={c.editing}
            hasDisplayedProposal={Boolean(c.displayedProposal)}
            isViewingActive={c.isViewingActive}
            showGenerateAnother={c.showGenerateAnother}
            isSubmitting={c.actions.isSubmitting}
            onEditProposal={c.handleEditProposal}
            onGenerateAnother={() => c.panel.guard(c.handleGenerate)}
          />
        </section>

        <RoadmapSidebar
          budget={c.budget}
          displayedProposal={c.displayedProposal}
          schedule={schedule}
          localToday={localToday}
          goalTargetDate={goalTargetDate}
          otherGoalChallenges={otherGoalChallenges}
          locale={locale}
          isPro={isPro}
          isViewingActive={c.isViewingActive}
          isSubmitting={c.actions.isSubmitting}
          editing={c.editing}
          showGenerateAnother={c.showGenerateAnother}
          onCopyActive={c.actions.copyActive}
          onApprove={() => c.panel.guard(c.actions.approve)}
          onEditProposal={c.handleEditProposal}
          onGenerateAnother={() => c.panel.guard(c.handleGenerate)}
        />
      </div>

      <RoadmapNodeModal
        proposal={c.displayedProposal}
        selection={c.panel.node}
        content={c.panel.content}
        locale={locale}
        masteredTopics={masteredTopics}
        onToggleMastery={isPro ? c.actions.toggleMastery : undefined}
        masteryPending={c.actions.isSubmitting}
        isPro={isPro}
        isViewingActive={c.isViewingActive}
        localToday={localToday}
        editing={c.panel.panelEditing}
        setEditing={c.panel.setPanelEditing}
        error={c.actions.error}
        onChange={(value) => {
          c.panel.setContent(value);
          c.panel.setDirty(true);
        }}
        onSave={() => c.savePanel()}
        onCancelEdit={() =>
          c.panel.guard((saved) => {
            c.actions.setError(null);
            c.panel.cancelPanelEdit(c.displayedProposal, saved);
          })
        }
        onClose={() =>
          c.panel.guard(() => {
            c.actions.setError(null);
            c.panel.resetPanel();
          })
        }
        onAdd={(id) => c.panel.setNode({ type: "challenge", id })}
        onRemove={(value) => c.savePanel(undefined, value)}
      />

      <UnsavedDialog
        pending={c.panel.pending}
        setPending={c.panel.setPending}
        setDirty={c.panel.setDirty}
        isSubmitting={c.actions.isSubmitting}
        savePanel={c.savePanel}
      />

      <RoadmapMobileBudgetSheet
        open={c.mobileBudgetOpen}
        onOpenChange={c.setMobileBudgetOpen}
        budget={c.budget}
        proposal={c.displayedProposal}
        schedule={schedule}
        localToday={localToday}
        goalTargetDate={goalTargetDate}
        otherGoalChallenges={otherGoalChallenges}
        locale={locale}
      />
    </div>
  );
}
