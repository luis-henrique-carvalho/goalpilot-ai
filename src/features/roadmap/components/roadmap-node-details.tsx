"use client";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Typography } from "@/components/ui/typography";
import { Checkbox } from "@/components/ui/checkbox";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

export function RoadmapNodeDetails({
  selectedMilestone,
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
  return (
    <Wrapper
      aria-label={embedded ? undefined : t("nodeDetails")}
      className={
        embedded
          ? undefined
          : "fixed inset-x-0 bottom-0 z-40 max-h-[65vh] overflow-y-auto rounded-t-xl border bg-card p-4 shadow-lg md:absolute md:inset-x-auto md:top-4 md:right-4 md:bottom-auto md:w-80 md:rounded-lg"
      }
    >
      <div className="flex items-start justify-between gap-3">
        <Typography
          as="h3"
          variant="unstyled"
          className="break-words text-base font-semibold"
        >
          {selectedMilestone?.title ?? selectedChallenge?.title}
        </Typography>
        <Button variant="ghost" size="sm" onClick={() => onClose()}>
          {t("closeDetails")}
        </Button>
      </div>
      {selectedMilestone && (
        <div className="mt-3 space-y-3 text-sm">
          <Typography variant="unstyled">
            {selectedMilestone.description}
          </Typography>
          <Typography variant="unstyled">
            {t("targetDate", {
              date: formatCalendarDate(selectedMilestone.targetDate, locale),
            })}
          </Typography>
          <ul className="space-y-2">
            {selectedMilestone.topics.map((topic) => (
              <li key={topic}>
                {onToggleMastery ? (
                  <label className="flex items-start gap-2">
                    <Checkbox
                      checked={masteredTopics.includes(topic)}
                      disabled={masteryPending}
                      onCheckedChange={(checked) =>
                        onToggleMastery(topic, checked)
                      }
                    />
                    <span>
                      {topic} ({t("alreadyMastered")})
                    </span>
                  </label>
                ) : (
                  <span>
                    {topic}
                    {masteredTopics.includes(topic)
                      ? ` (${t("alreadyMastered")})`
                      : ""}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {selectedChallenge && (
        <div className="mt-3 space-y-3 text-sm">
          <Typography variant="unstyled">
            {t("challengeTime", {
              date: formatCalendarDate(selectedChallenge.date, locale),
              minutes: selectedChallenge.durationMinutes,
            })}
          </Typography>
          {challengeMilestoneTitle && (
            <Typography variant="unstyled">
              {t("milestoneLabel", { title: challengeMilestoneTitle })}
            </Typography>
          )}
          <Typography variant="unstyled">
            {selectedChallenge.instructions}
          </Typography>
          <Typography variant="unstyled">
            <strong>{t("criterionLabel")}</strong>{" "}
            {selectedChallenge.completionCriterion}
          </Typography>
        </div>
      )}
    </Wrapper>
  );
}
