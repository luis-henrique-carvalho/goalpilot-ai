"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Typography } from "@/components/ui/typography";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

type Milestone = RoadmapProposalDTO["milestones"][number];

export function RoadmapMilestoneSubSkills({
  milestone,
}: {
  milestone: Milestone;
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
        {t("subSkillsTitle")}
      </Typography>

      {subSkills.map((skill) => (
        <Card key={skill.topic} size="sm">
          <CardContent className="space-y-1.5 text-xs">
            <Typography
              variant="unstyled"
              as="span"
              className="text-sm font-semibold text-foreground break-words"
            >
              {skill.topic}
            </Typography>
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
      ))}

      {extraTopics.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {extraTopics.map((topic) => (
            <Badge
              key={topic}
              variant="outline"
              className="rounded-full px-2.5 py-1 text-xs font-normal"
            >
              {topic}
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  );
}
