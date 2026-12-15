"use client";

import { Copy, Pencil, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type {
  DiagnosticBrief,
  StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import type { RoadmapCoachSessionMessage } from "@/features/roadmap/hooks/use-roadmap-coach";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import {
  RoadmapAvailability,
  type OtherGoalChallenge,
} from "./roadmap-availability";
import type { WeeklyBudgetSummary } from "./roadmap-budget";
import { RoadmapCoachHistoryCard } from "./roadmap-coach-history-card";
import { RoadmapDiagnosticBriefSummary } from "./roadmap-diagnostic-brief-summary";

export function RoadmapSidebar({
  budget,
  displayedProposal,
  diagnosticContext = null,
  schedule,
  localToday,
  goalTargetDate,
  otherGoalChallenges,
  locale,
  coachMessages = [],
  isPro,
  isViewingActive,
  isSubmitting,
  editing,
  showGenerateAnother,
  onCopyActive,
  onApprove,
  onEditProposal,
  onGenerateAnother,
}: {
  budget: WeeklyBudgetSummary;
  displayedProposal: RoadmapProposalDTO | null;
  diagnosticContext?: DiagnosticBrief | null;
  schedule: StudyScheduleDTO | null;
  localToday: string | null;
  goalTargetDate: string;
  otherGoalChallenges: OtherGoalChallenge[];
  locale: string;
  coachMessages?: RoadmapCoachSessionMessage[];
  isPro: boolean;
  isViewingActive: boolean;
  isSubmitting: boolean;
  editing: boolean;
  showGenerateAnother: boolean;
  onCopyActive: () => void;
  onApprove: () => void;
  onEditProposal: () => void;
  onGenerateAnother: () => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const actionsDisabled = isSubmitting || editing;

  return (
    <aside
      aria-label={t("budgetTitle")}
      className="hidden rounded-xl border border-border bg-card shadow-xs lg:sticky lg:top-4 lg:flex lg:flex-col"
    >
      {/* shadcn-ignore: layout */}
      <div className="max-h-[calc(100vh-11rem)] space-y-4 overflow-y-auto p-4">
        <RoadmapDiagnosticBriefSummary
          brief={diagnosticContext}
          pedagogicalSummary={displayedProposal?.pedagogicalSummary}
        />
        <RoadmapAvailability
          budget={budget}
          proposal={displayedProposal}
          schedule={schedule}
          localToday={localToday}
          goalTargetDate={goalTargetDate}
          otherGoalChallenges={otherGoalChallenges}
          locale={locale}
        />
        <RoadmapCoachHistoryCard messages={coachMessages} />
      </div>

      {isPro && displayedProposal ? (
        <div className="flex flex-col gap-2 border-t border-border bg-muted/20 p-3">
          {isViewingActive ? (
            <Button
              type="button"
              size="sm"
              className="w-full"
              disabled={actionsDisabled}
              onClick={onCopyActive}
            >
              <Copy data-icon="inline-start" />
              {t("copyActive")}
            </Button>
          ) : (
            <>
              <Button
                type="button"
                size="sm"
                className="w-full"
                disabled={actionsDisabled}
                onClick={onApprove}
              >
                <Sparkles data-icon="inline-start" />
                {isSubmitting ? t("approving") : t("approve")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="w-full"
                disabled={actionsDisabled}
                onClick={onEditProposal}
              >
                <Pencil data-icon="inline-start" />
                {t("editProposal")}
              </Button>
            </>
          )}
          {showGenerateAnother ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-full"
              disabled={actionsDisabled}
              onClick={onGenerateAnother}
            >
              {t("generateAnother")}
            </Button>
          ) : null}
        </div>
      ) : !isPro ? (
        <div className="border-t border-border bg-muted/20 p-3 text-xs text-muted-foreground">
          {t("readOnlyDescription")}
        </div>
      ) : null}
    </aside>
  );
}
