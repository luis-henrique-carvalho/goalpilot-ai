"use client";
// shadcn-ignore: workspace body switcher delegating UI to Shadcn subcomponents

import type { DiagnosticBrief } from "@/features/goals/goals.schemas";
import { RoadmapDisplay } from "@/features/roadmap/components/roadmap-display";
import type { AppLocale } from "@/i18n/routing";
import { RoadmapDiagnosticBriefSummary } from "./roadmap-diagnostic-brief-summary";
import { RoadmapFocusedStudyView } from "./roadmap-focused-study-view";
import type { useRoadmapWorkspaceController } from "./use-roadmap-workspace-controller";

export function RoadmapWorkspaceBody({
  c,
  goalTitle,
  goalTargetDate,
  diagnosticContext,
  locale,
  isPro,
  focusedNodeOpen,
}: {
  c: ReturnType<typeof useRoadmapWorkspaceController>;
  goalTitle: string;
  goalTargetDate: string;
  diagnosticContext: DiagnosticBrief | null;
  locale: AppLocale;
  isPro: boolean;
  focusedNodeOpen: boolean;
}) {
  if (
    focusedNodeOpen &&
    c.displayedProposal &&
    c.panel.node &&
    c.effectivePanelContent
  ) {
    return (
      <RoadmapFocusedStudyView
        selection={c.panel.node}
        content={c.effectivePanelContent}
        view={c.view}
        locale={locale}
        highlightedNodeIds={c.highlightedNodeIds}
        isPro={isPro}
        isViewingActive={c.isViewingActive}
        error={c.actions.error}
        onClose={() => {
          c.actions.setError(null);
          c.panel.resetPanel();
        }}
        onSelectNode={c.selectNode}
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
        selectedNode={c.panel.node}
        highlightedNodeIds={c.highlightedNodeIds}
        onSelect={c.selectNode}
      />
    </>
  );
}
