"use client";

import { Flag, Target } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Typography } from "@/components/ui/typography";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { RoadmapMilestoneSubSkills } from "./roadmap-milestone-subskills";

type Milestone = RoadmapProposalDTO["milestones"][number];
type Challenge = RoadmapProposalDTO["challenges"][number];

export function RoadmapMilestoneDetails({
  milestone,
  allMilestones,
  milestoneChallenges,
  locale,
  masteredTopics,
  masteryPending,
  onToggleMastery,
  onSelectNode,
}: {
  milestone: Milestone;
  allMilestones: Milestone[];
  milestoneChallenges: Challenge[];
  locale: string;
  masteredTopics: string[];
  masteryPending: boolean;
  onToggleMastery?: (topic: string, mastered: boolean) => void;
  onSelectNode?: (type: "milestone" | "challenge", id: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const prerequisites = allMilestones.filter((m) =>
    (milestone.prerequisiteMilestoneIds ?? []).includes(m.id),
  );

  return (
    <div className="space-y-4 text-sm">
      <Typography
        variant="unstyled"
        as="p"
        className="text-sm leading-relaxed text-muted-foreground break-words"
      >
        {milestone.description}
      </Typography>

      {milestone.whyThisPhaseNow ? (
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-xs tracking-wide text-muted-foreground uppercase">
              {t("whyThisPhaseNowLabel")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Typography
              variant="unstyled"
              as="p"
              className="text-sm leading-relaxed text-foreground break-words"
            >
              {milestone.whyThisPhaseNow}
            </Typography>
          </CardContent>
        </Card>
      ) : null}

      {milestone.competencyGoal ? (
        <Card size="sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5 text-xs tracking-wide text-muted-foreground uppercase">
              <Target className="size-3.5" />
              {t("competencyGoalLabel")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Typography
              variant="unstyled"
              as="p"
              className="text-sm leading-relaxed text-foreground break-words"
            >
              {milestone.competencyGoal}
            </Typography>
          </CardContent>
        </Card>
      ) : null}

      {milestone.exitProof ||
      (milestone.exitCriteria && milestone.exitCriteria.length > 0) ? (
        <Card size="sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5 text-xs tracking-wide text-primary uppercase">
              <Flag className="size-3.5" />
              {t("exitProofTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {milestone.exitProof ? (
              <Typography
                variant="unstyled"
                as="p"
                className="text-sm leading-relaxed text-foreground break-words"
              >
                {milestone.exitProof}
              </Typography>
            ) : null}
            {milestone.exitCriteria && milestone.exitCriteria.length > 0 ? (
              <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                {milestone.exitCriteria.map((criterion) => (
                  <li key={criterion} className="break-words">
                    {criterion}
                  </li>
                ))}
              </ul>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {prerequisites.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Typography
            variant="unstyled"
            as="span"
            className="font-semibold text-foreground"
          >
            {t("prerequisitesLabel")}
          </Typography>
          {prerequisites.map((prereq) =>
            onSelectNode ? (
              <Button
                key={prereq.id}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onSelectNode("milestone", prereq.id)}
                className="h-7 text-xs"
              >
                {prereq.title}
              </Button>
            ) : (
              <Badge key={prereq.id} variant="outline">
                {prereq.title}
              </Badge>
            ),
          )}
        </div>
      ) : null}

      <RoadmapMilestoneSubSkills
        milestone={milestone}
        masteredTopics={masteredTopics}
        masteryPending={masteryPending}
        onToggleMastery={onToggleMastery}
      />

      <div className="space-y-2 border-t border-border pt-4">
        <Typography
          variant="unstyled"
          as="h3"
          className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
        >
          {t("milestoneChallengesTitle")}
        </Typography>
        {milestoneChallenges.length === 0 ? (
          <Typography
            variant="unstyled"
            as="p"
            className="text-xs text-muted-foreground"
          >
            {t("milestoneFutureNote")}
          </Typography>
        ) : (
          <div className="grid gap-2 md:grid-cols-2">
            {milestoneChallenges.map((c) => (
              <Button
                key={c.id}
                type="button"
                variant="outline"
                onClick={() => onSelectNode?.("challenge", c.id)}
                className="h-auto flex-col items-start gap-1 rounded-lg p-3 text-left font-normal whitespace-normal"
              >
                <div className="flex w-full flex-wrap items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold text-foreground break-words">
                    {c.title}
                  </span>
                  {c.isReferenceChallenge ? (
                    <Badge variant="secondary" className="text-[10px]">
                      {t("referenceChallengeBadge")}
                    </Badge>
                  ) : null}
                </div>
                <Typography
                  variant="unstyled"
                  as="span"
                  className="text-[11px] text-muted-foreground"
                >
                  {formatCalendarDate(c.date, locale)} ·{" "}
                  {t("minutes", { minutes: c.durationMinutes })}
                  {c.steps && c.steps.length > 0
                    ? ` · ${t("stepsCountShort", { count: c.steps.length })}`
                    : ""}
                </Typography>
              </Button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
