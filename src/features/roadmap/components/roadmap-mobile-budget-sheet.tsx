"use client";

import { useTranslations } from "next-intl";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type {
  DiagnosticBrief,
  StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import {
  RoadmapAvailability,
  type OtherGoalChallenge,
} from "./roadmap-availability";
import type { WeeklyBudgetSummary } from "./roadmap-budget";
import { RoadmapDiagnosticBriefSummary } from "./roadmap-diagnostic-brief-summary";

export function RoadmapMobileBudgetSheet({
  open,
  onOpenChange,
  budget,
  proposal,
  diagnosticContext = null,
  schedule,
  localToday,
  goalTargetDate,
  otherGoalChallenges,
  locale,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  budget: WeeklyBudgetSummary;
  proposal: RoadmapProposalDTO | null;
  diagnosticContext?: DiagnosticBrief | null;
  schedule: StudyScheduleDTO | null;
  localToday: string | null;
  goalTargetDate: string;
  otherGoalChallenges: OtherGoalChallenge[];
  locale: string;
}) {
  const t = useTranslations("Goals.roadmap");

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[82vh] space-y-4 overflow-y-auto overscroll-contain rounded-t-2xl p-4 pb-8 lg:hidden"
      >
        <SheetHeader className="sr-only">
          <SheetTitle>{t("budgetTitle")}</SheetTitle>
        </SheetHeader>
        <RoadmapDiagnosticBriefSummary
          brief={diagnosticContext}
          pedagogicalSummary={proposal?.pedagogicalSummary}
        />
        <RoadmapAvailability
          budget={budget}
          proposal={proposal}
          schedule={schedule}
          localToday={localToday}
          goalTargetDate={goalTargetDate}
          otherGoalChallenges={otherGoalChallenges}
          locale={locale}
        />
      </SheetContent>
    </Sheet>
  );
}
