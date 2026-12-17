"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Typography } from "@/components/ui/typography";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { cn } from "@/lib/utils";

type Milestone = RoadmapProposalDTO["milestones"][number];

export function RoadmapMilestoneSubSkills({
  milestone,
  masteredTopics,
  masteryPending,
  onToggleMastery,
}: {
  milestone: Milestone;
  masteredTopics: string[];
  masteryPending: boolean;
  onToggleMastery?: (topic: string, mastered: boolean) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const subSkills = milestone.subSkills ?? [];
  const subSkillTopicSet = new Set(subSkills.map((s) => s.topic));
  const extraTopics = [...new Set(milestone.topics)].filter(
    (topic) => !subSkillTopicSet.has(topic),
  );

  if (subSkills.length === 0 && extraTopics.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2.5">
      <Typography
        variant="unstyled"
        as="h3"
        className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
      >
        {subSkills.length > 0 ? t("subSkillsTitle") : t("markMasteredHint")}
      </Typography>

      {subSkills.map((skill) => {
        const checked = masteredTopics.includes(skill.topic);
        return (
          <Card
            key={skill.topic}
            size="sm"
            className={cn(checked && "bg-muted/40 opacity-80")}
          >
            <CardContent className="space-y-1.5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <Typography
                  variant="unstyled"
                  as="span"
                  className={cn(
                    "text-sm font-semibold text-foreground break-words",
                    checked && "line-through",
                  )}
                >
                  {skill.topic}
                </Typography>
                {onToggleMastery ? (
                  <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                    <Checkbox
                      checked={checked}
                      disabled={masteryPending}
                      aria-label={`${skill.topic} (${t("alreadyMastered")})`}
                      onCheckedChange={(val) =>
                        onToggleMastery(skill.topic, Boolean(val))
                      }
                    />
                    <span>{t("alreadyMastered")}</span>
                  </label>
                ) : checked ? (
                  <Badge variant="secondary" className="shrink-0 text-[11px]">
                    {t("alreadyMastered")}
                  </Badge>
                ) : null}
              </div>
              <Typography
                variant="unstyled"
                as="p"
                className="text-xs text-muted-foreground break-words"
              >
                <strong className="text-foreground">
                  {t("whatYouWillMasterLabel")}
                </strong>{" "}
                {skill.whatYouWillMaster}
              </Typography>
              <Typography
                variant="unstyled"
                as="p"
                className="text-xs text-destructive break-words"
              >
                <strong>{t("commonMistakeLabel")}</strong> {skill.commonMistake}
              </Typography>
            </CardContent>
          </Card>
        );
      })}

      {extraTopics.length > 0 ? (
        <Card size="sm">
          <CardContent className="space-y-2">
            {extraTopics.map((topic) => {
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
                      {topic} · {t("alreadyMastered")}
                    </Badge>
                  ) : null}
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
