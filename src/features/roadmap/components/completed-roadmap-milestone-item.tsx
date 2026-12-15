"use client";

import { Calendar, Check, Pencil, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Typography } from "@/components/ui/typography";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { cn } from "@/lib/utils";

type Milestone = RoadmapProposalDTO["milestones"][number];
type Challenge = RoadmapProposalDTO["challenges"][number];

export function CompletedRoadmapMilestoneItem({
  milestone,
  index,
  challenges,
  locale,
  masteredTopics,
  onToggleMastery,
  masteryPending,
  onSelect,
}: {
  milestone: Milestone;
  index: number;
  challenges: Challenge[];
  locale: string;
  masteredTopics: string[];
  onToggleMastery?: (topic: string, mastered: boolean) => void;
  masteryPending: boolean;
  onSelect?: (type: "milestone" | "challenge", id: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");

  return (
    <AccordionItem value={milestone.id} className="px-4">
      <AccordionTrigger className="py-3.5 hover:no-underline">
        <div className="flex min-w-0 flex-1 flex-col gap-1 pr-3 text-left">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="outline" className="text-[11px]">
              {t("milestoneNumber", { number: index + 1 })}
            </Badge>
            {milestone.estimatedHours != null ? (
              <Badge variant="secondary" className="text-[11px] tabular-nums">
                {t("estimatedHoursShort", { hours: milestone.estimatedHours })}
              </Badge>
            ) : null}
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Calendar className="size-3" />
              {formatCalendarDate(milestone.targetDate, locale)}
            </span>
            <span>·</span>
            <span>{t("topicsCount", { count: milestone.topics.length })}</span>
            <span>·</span>
            <span>{t("challengesCount", { count: challenges.length })}</span>
          </div>
          <span className="text-sm font-semibold break-words text-foreground">
            {milestone.title}
          </span>
        </div>
      </AccordionTrigger>
      <AccordionContent className="space-y-3 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <Typography
            variant="unstyled"
            as="p"
            className="text-sm leading-relaxed text-muted-foreground break-words"
          >
            {milestone.description}
          </Typography>
          {onSelect ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label={t("viewDetails", { title: milestone.title })}
              onClick={() => onSelect("milestone", milestone.id)}
              className="h-7 shrink-0 text-xs"
            >
              <Pencil data-icon="inline-start" />
              {t("viewNode")}
            </Button>
          ) : null}
        </div>

        {milestone.topics.length > 0 ? (
          <div className="space-y-1.5">
            <Typography
              variant="unstyled"
              className="text-xs font-medium text-muted-foreground"
            >
              {t("markMasteredHint")}
            </Typography>
            <div className="flex flex-wrap gap-1.5">
              {[...new Set(milestone.topics)].map((topic) => {
                const mastered = masteredTopics.includes(topic);
                return onToggleMastery ? (
                  <Button
                    key={topic}
                    type="button"
                    variant="outline"
                    size="sm"
                    role="checkbox"
                    aria-checked={mastered}
                    aria-label={`${topic} (${t("alreadyMastered")})`}
                    disabled={masteryPending}
                    onClick={() => onToggleMastery(topic, !mastered)}
                    className={cn(
                      "h-auto rounded-full px-2.5 py-1 text-xs font-normal whitespace-normal",
                      mastered
                        ? "border-primary bg-primary/10 font-medium text-primary hover:bg-primary/15 hover:text-primary"
                        : "bg-muted/30 text-foreground hover:bg-muted",
                    )}
                  >
                    {mastered ? <Check data-icon="inline-start" /> : null}
                    <span>{topic}</span>
                  </Button>
                ) : (
                  <Badge
                    key={topic}
                    variant={mastered ? "secondary" : "outline"}
                    className="gap-1 rounded-full px-2.5 py-1 text-xs font-normal"
                  >
                    {mastered ? (
                      <>
                        <Check className="size-3" />
                        {topic} · {t("alreadyMastered")}
                      </>
                    ) : (
                      topic
                    )}
                  </Badge>
                );
              })}
            </div>
          </div>
        ) : null}

        {challenges.length > 0 ? (
          <div className="space-y-2 border-t border-border/60 pt-3">
            <Typography
              variant="unstyled"
              className="text-xs font-medium text-foreground"
            >
              {t("thisWeekPlan")}
            </Typography>
            <div className="space-y-2">
              {challenges.map((challenge) => (
                <Button
                  key={challenge.id}
                  type="button"
                  variant="outline"
                  aria-label={t("viewDetails", { title: challenge.title })}
                  onClick={() => onSelect?.("challenge", challenge.id)}
                  className="h-auto w-full justify-between gap-3 rounded-lg bg-muted/20 p-2.5 text-left font-normal whitespace-normal hover:border-primary/40 hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold break-words text-foreground">
                        {challenge.title}
                      </span>
                      {challenge.isReferenceChallenge ? (
                        <Badge
                          variant="secondary"
                          className="gap-1 px-1.5 py-0 text-[10px]"
                        >
                          <Sparkles className="size-2.5" />
                          {t("referenceChallengeBadge")}
                        </Badge>
                      ) : null}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                      {formatCalendarDate(challenge.date, locale)}
                      {challenge.steps && challenge.steps.length > 0
                        ? ` · ${t("stepsCountShort", { count: challenge.steps.length })}`
                        : ""}
                    </div>
                  </div>
                  <Badge variant="secondary" className="shrink-0 tabular-nums">
                    {t("minutes", { minutes: challenge.durationMinutes })}
                  </Badge>
                </Button>
              ))}
            </div>
          </div>
        ) : null}
      </AccordionContent>
    </AccordionItem>
  );
}
