"use client";

import { Calendar, Clock, Flag, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Typography } from "@/components/ui/typography";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

export function RoadmapNodeDetails({
  selectedMilestone,
  milestoneIndex = 0,
  selectedChallenge,
  challengeMilestoneTitle,
  locale,
  masteredTopics,
  onToggleMastery,
  masteryPending,
  onClose,
  embedded = false,
}: {
  selectedMilestone?: RoadmapProposalDTO["milestones"][number];
  milestoneIndex?: number;
  selectedChallenge?: RoadmapProposalDTO["challenges"][number];
  challengeMilestoneTitle?: string;
  locale: string;
  masteredTopics: string[];
  onToggleMastery?: (topic: string, mastered: boolean) => void;
  masteryPending: boolean;
  onClose: () => void;
  embedded?: boolean;
}) {
  const t = useTranslations("Goals.roadmap");
  const Wrapper = embedded ? "div" : "aside";
  const uniqueTopics = selectedMilestone
    ? [...new Set(selectedMilestone.topics)]
    : [];

  return (
    <Wrapper
      aria-label={embedded ? undefined : t("nodeDetails")}
      className={
        embedded
          ? "space-y-4"
          : "fixed inset-x-0 bottom-0 z-40 max-h-[65vh] space-y-4 overflow-y-auto rounded-t-xl border bg-card p-4 shadow-lg md:absolute md:inset-x-auto md:top-4 md:right-4 md:bottom-auto md:w-80 md:rounded-lg"
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          {selectedMilestone ? (
            <Badge variant="secondary" className="gap-1">
              <Flag className="size-3" />
              {t("milestoneNumber", { number: milestoneIndex + 1 })}
            </Badge>
          ) : selectedChallenge ? (
            <Badge variant="outline" className="gap-1">
              <Clock className="size-3" />
              {t("minutes", { minutes: selectedChallenge.durationMinutes })}
            </Badge>
          ) : null}
          <Typography
            as="h3"
            variant="unstyled"
            className="text-base font-semibold leading-snug break-words text-foreground"
          >
            {selectedMilestone?.title ?? selectedChallenge?.title}
          </Typography>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => onClose()}
          aria-label={t("closeDetails")}
        >
          <X />
        </Button>
      </div>

      {selectedMilestone ? (
        <div className="space-y-3 text-sm">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Calendar className="size-3.5" />
            <span>
              {t("targetDate", {
                date: formatCalendarDate(selectedMilestone.targetDate, locale),
              })}
            </span>
          </div>
          <Typography
            variant="unstyled"
            as="p"
            className="text-sm leading-relaxed text-muted-foreground break-words"
          >
            {selectedMilestone.description}
          </Typography>
          {uniqueTopics.length > 0 ? (
            // shadcn-ignore: layout
            <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
              <Typography
                variant="unstyled"
                className="text-xs font-medium text-foreground"
              >
                {t("markMasteredHint")}
              </Typography>
              <div className="space-y-2">
                {uniqueTopics.map((topic) => {
                  const checked = masteredTopics.includes(topic);
                  return onToggleMastery ? (
                    <label
                      key={topic}
                      className="flex cursor-pointer items-start gap-2.5 text-sm leading-snug"
                    >
                      <Checkbox
                        checked={checked}
                        disabled={masteryPending}
                        aria-label={`${topic} (${t("alreadyMastered")})`}
                        onCheckedChange={(val) =>
                          onToggleMastery(topic, Boolean(val))
                        }
                        className="mt-0.5"
                      />
                      <span className="break-words">
                        {topic}
                        {checked ? (
                          <span className="ml-1.5 text-xs font-medium text-primary">
                            · {t("alreadyMastered")}
                          </span>
                        ) : null}
                      </span>
                    </label>
                  ) : (
                    <div
                      key={topic}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="break-words">{topic}</span>
                      {checked ? (
                        <Badge variant="secondary" className="text-[11px]">
                          {t("alreadyMastered")}
                        </Badge>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {selectedChallenge ? (
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1">
              <Calendar className="size-3.5" />
              {formatCalendarDate(selectedChallenge.date, locale)}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1">
              <Clock className="size-3.5" />
              {t("minutes", { minutes: selectedChallenge.durationMinutes })}
            </span>
          </div>
          {challengeMilestoneTitle ? (
            <div className="text-xs text-muted-foreground">
              {t("milestoneLabel", { title: challengeMilestoneTitle })}
            </div>
          ) : null}
          <div className="space-y-1">
            <div className="text-xs font-medium text-muted-foreground">
              {t("fieldInstructions")}
            </div>
            <Typography
              variant="unstyled"
              as="p"
              className="leading-relaxed text-foreground break-words"
            >
              {selectedChallenge.instructions}
            </Typography>
          </div>
          {/* shadcn-ignore: layout */}
          <div className="space-y-1 rounded-lg border border-border bg-muted/30 p-3">
            <div className="text-xs font-medium text-foreground">
              {t("criterionLabel")}
            </div>
            <Typography
              variant="unstyled"
              as="p"
              className="text-xs leading-relaxed text-muted-foreground break-words"
            >
              {selectedChallenge.completionCriterion}
            </Typography>
          </div>
        </div>
      ) : null}
    </Wrapper>
  );
}
