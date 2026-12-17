"use client";
// shadcn-ignore: workspace body switcher delegating UI to Shadcn subcomponents

import type { DiagnosticBrief } from "@/features/goals/goals.schemas";
import { RoadmapDisplay } from "@/features/roadmap/components/roadmap-display";
import type { AppLocale } from "@/i18n/routing";
import { RoadmapDiagnosticBriefSummary } from "./roadmap-diagnostic-brief-summary";
import { RoadmapEditor } from "./roadmap-editor";
import { RoadmapFocusedStudyView } from "./roadmap-focused-study-view";
import type { useRoadmapWorkspaceController } from "./use-roadmap-workspace-controller";

export function RoadmapWorkspaceBody({
  c,
  goalTitle,
  goalTargetDate,
  diagnosticContext,
  locale,
  masteredTopics,
  localToday,
  isPro,
  focusedNodeOpen,
}: {
  c: ReturnType<typeof useRoadmapWorkspaceController>;
  goalTitle: string;
  goalTargetDate: string;
  diagnosticContext: DiagnosticBrief | null;
  locale: AppLocale;
  masteredTopics: string[];
  localToday: string | null;
  isPro: boolean;
  focusedNodeOpen: boolean;
}) {
  if (c.editing && c.currentDraft) {
    return (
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
    );
  }

  if (
    focusedNodeOpen &&
    c.displayedProposal &&
    c.panel.node &&
    c.effectivePanelContent
  ) {
    return (
      <RoadmapFocusedStudyView
        proposal={c.displayedProposal}
        selection={c.panel.node}
        content={c.effectivePanelContent}
        view={c.view}
        locale={locale}
        masteredTopics={masteredTopics}
        highlightedNodeIds={c.highlightedNodeIds}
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
          if (c.hasUnsavedCoachDraft && c.currentDraft) {
            c.setUnsavedDraft({ id: c.currentDraft.id, content: value });
          }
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
        onSelectNode={c.selectNode}
        onAdd={(id) => c.panel.setNode({ type: "challenge", id })}
        onRemove={(value) => c.savePanel(undefined, value)}
      />
    );
  }

  if (!c.displayedProposal) return null;

  return (
    <>
      <div className="lg:hidden">
        <RoadmapDiagnosticBriefSummary
          brief={diagnosticContext}
          pedagogicalSummary={c.displayedProposal.pedagogicalSummary}
        />
      </div>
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
        highlightedNodeIds={c.highlightedNodeIds}
        onSelect={c.selectNode}
      />
    </>
  );
}
