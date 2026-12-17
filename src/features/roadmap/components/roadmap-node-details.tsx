"use client";

import { Calendar, Clock, Flag, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Typography } from "@/components/ui/typography";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { RoadmapChallengeStudyTabs } from "./roadmap-challenge-study-tabs";
import { RoadmapMilestoneDetails } from "./roadmap-milestone-details";

type Milestone = RoadmapProposalDTO["milestones"][number];
type Challenge = RoadmapProposalDTO["challenges"][number];

export function RoadmapNodeDetails({
  selectedMilestone,
  milestoneIndex = 0,
  allMilestones = [],
  milestoneChallenges = [],
  selectedChallenge,
  challengeMilestoneTitle,
  locale,
  masteredTopics,
  isHighlighted = false,
  onToggleMastery,
  masteryPending,
  onSelectNode,
}: {
  selectedMilestone?: Milestone;
  milestoneIndex?: number;
  allMilestones?: Milestone[];
  milestoneChallenges?: Challenge[];
  selectedChallenge?: Challenge;
  challengeMilestoneTitle?: string;
  locale: string;
  masteredTopics: string[];
  isHighlighted?: boolean;
  onToggleMastery?: (topic: string, mastered: boolean) => void;
  masteryPending: boolean;
  onSelectNode?: (type: "milestone" | "challenge", id: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");

  return (
    <div className="space-y-4">
      <div className="space-y-2 border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-2">
          {selectedMilestone ? (
            <>
              <Badge variant="secondary" className="gap-1">
                <Flag className="size-3" />
                {t("milestoneNumber", { number: milestoneIndex + 1 })}
              </Badge>
              {selectedMilestone.durationWeeks != null ? (
                <Badge variant="outline" className="tabular-nums">
                  {t("durationWeeksShort", {
                    weeks: selectedMilestone.durationWeeks,
                  })}
                </Badge>
              ) : null}
              {selectedMilestone.estimatedHours != null ? (
                <Badge variant="outline" className="tabular-nums">
                  {t("estimatedHoursShort", {
                    hours: selectedMilestone.estimatedHours,
                  })}
                </Badge>
              ) : null}
              <Badge variant="outline" className="gap-1 tabular-nums">
                <Calendar className="size-3" />
                {t("targetDate", {
                  date: formatCalendarDate(
                    selectedMilestone.targetDate,
                    locale,
                  ),
                })}
              </Badge>
            </>
          ) : selectedChallenge ? (
            <>
              <Badge variant="outline" className="gap-1 tabular-nums">
                <Calendar className="size-3" />
                {formatCalendarDate(selectedChallenge.date, locale)}
              </Badge>
              <Badge variant="outline" className="gap-1 tabular-nums">
                <Clock className="size-3" />
                {t("minutes", { minutes: selectedChallenge.durationMinutes })}
              </Badge>
              {selectedChallenge.isReferenceChallenge ? (
                <Badge variant="secondary" className="gap-1">
                  <Sparkles className="size-3" />
                  {t("referenceChallengeFullBadge")}
                </Badge>
              ) : null}
            </>
          ) : null}
          {isHighlighted ? (
            <Badge
              variant="secondary"
              className="border-amber-500/40 bg-amber-500/15"
            >
              {t("coachPreviewNodeBadge")}
            </Badge>
          ) : null}
        </div>

        <Typography
          as="h2"
          variant="unstyled"
          className="text-lg leading-snug font-semibold text-foreground break-words sm:text-xl"
        >
          {selectedMilestone?.title ?? selectedChallenge?.title}
        </Typography>

        {selectedChallenge && challengeMilestoneTitle ? (
          <Typography
            variant="unstyled"
            as="p"
            className="text-xs text-muted-foreground break-words"
          >
            {t("milestoneLabel", { title: challengeMilestoneTitle })}
          </Typography>
        ) : null}

        {selectedChallenge?.whyItMatters ? (
          <Alert>
            <Sparkles />
            <AlertTitle className="text-xs font-semibold">
              {t("whyItMattersLabel")}
            </AlertTitle>
            <AlertDescription className="text-sm text-foreground break-words">
              {selectedChallenge.whyItMatters}
            </AlertDescription>
          </Alert>
        ) : null}
      </div>

      {selectedMilestone ? (
        <RoadmapMilestoneDetails
          milestone={selectedMilestone}
          allMilestones={allMilestones}
          milestoneChallenges={milestoneChallenges}
          locale={locale}
          masteredTopics={masteredTopics}
          masteryPending={masteryPending}
          onToggleMastery={onToggleMastery}
          onSelectNode={onSelectNode}
        />
      ) : null}

      {selectedChallenge ? (
        <RoadmapChallengeStudyTabs
          key={selectedChallenge.id}
          challenge={selectedChallenge}
        />
      ) : null}
    </div>
  );
}
