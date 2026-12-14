import { useTranslations } from "next-intl";
import { Typography } from "@/components/ui/typography";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

export function CompletedRoadmap({
  proposal,
  locale,
  masteredTopics = [],
  onToggleMastery,
  masteryPending = false,
  onSelect,
}: {
  proposal: RoadmapProposalDTO;
  locale: string;
  masteredTopics?: string[];
  onToggleMastery?: (topic: string, mastered: boolean) => void;
  masteryPending?: boolean;
  onSelect?: (type: "milestone" | "challenge", id: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const milestones = [...proposal.milestones].sort((a, b) =>
    a.targetDate.localeCompare(b.targetDate),
  );
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>
            {t("milestonesTitle")}
          </CardTitle>
          <CardDescription>{t("milestonesDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="space-y-5">
            {milestones.map((milestone, index) => (
              <li
                key={milestone.id}
                className="min-w-0 border-l-2 border-primary/40 pl-4"
              >
                <Typography
                  variant="unstyled"
                  className="text-xs font-medium text-muted-foreground"
                >
                  {t("milestoneNumber", { number: index + 1 })}
                </Typography>
                <Typography
                  variant="unstyled"
                  as="h3"
                  className="break-words font-medium"
                >
                  {milestone.title}
                </Typography>
                <Typography
                  variant="unstyled"
                  className="text-sm text-muted-foreground"
                >
                  {t("targetDate", {
                    date: formatCalendarDate(milestone.targetDate, locale),
                  })}
                </Typography>
                <Typography
                  variant="unstyled"
                  className="mt-1 break-words text-sm"
                >
                  {milestone.description}
                </Typography>
                {onSelect && (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={t("viewDetails", { title: milestone.title })}
                    onClick={() => onSelect("milestone", milestone.id)}
                  >
                    {t("viewNode")}
                  </Button>
                )}
                {milestone.topics.length ? (
                  <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-muted-foreground">
                    {[...new Set(milestone.topics)].map((topic) => (
                      <li key={topic} className="break-words">
                        {onToggleMastery ? (
                          <label className="inline-flex items-start gap-2">
                            <Checkbox
                              checked={masteredTopics.includes(topic)}
                              disabled={masteryPending}
                              onCheckedChange={(checked) =>
                                onToggleMastery(topic, checked)
                              }
                            />
                            <span>
                              {topic}{" "}
                              <span className="text-muted-foreground">
                                ({t("alreadyMastered")})
                              </span>
                            </span>
                          </label>
                        ) : (
                          <>
                            {topic}
                            {masteredTopics.includes(topic)
                              ? ` (${t("alreadyMastered")})`
                              : ""}
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>
            {t("challengesTitle")}
          </CardTitle>
          <CardDescription>
            {t("weekOf", {
              date: formatCalendarDate(proposal.weekStart, locale),
              timezone: proposal.timezone,
            })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {proposal.challenges.length ? (
            <ol className="space-y-5">
              {proposal.challenges.map((challenge) => {
                const milestone = proposal.milestones.find(
                  (item) => item.id === challenge.milestoneId,
                );
                return (
                  <li
                    key={challenge.id}
                    className="min-w-0 rounded-lg border p-4"
                  >
                    <Typography
                      variant="unstyled"
                      as="h3"
                      className="break-words font-medium"
                    >
                      {challenge.title}
                    </Typography>
                    {onSelect && (
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={t("viewDetails", {
                          title: challenge.title,
                        })}
                        onClick={() => onSelect("challenge", challenge.id)}
                      >
                        {t("viewNode")}
                      </Button>
                    )}
                    <Typography
                      variant="unstyled"
                      className="mt-1 text-sm text-muted-foreground"
                    >
                      {t("challengeTime", {
                        date: formatCalendarDate(challenge.date, locale),
                        minutes: challenge.durationMinutes,
                      })}
                    </Typography>
                    {milestone ? (
                      <Typography
                        variant="unstyled"
                        className="mt-1 break-words text-sm"
                      >
                        {t("milestoneLabel", { title: milestone.title })}
                      </Typography>
                    ) : null}
                    <Typography
                      variant="unstyled"
                      className="mt-3 break-words text-sm"
                    >
                      {challenge.instructions}
                    </Typography>
                    <Typography
                      variant="unstyled"
                      className="mt-2 break-words text-sm"
                    >
                      <strong>{t("criterionLabel")}</strong>{" "}
                      {challenge.completionCriterion}
                    </Typography>
                  </li>
                );
              })}
            </ol>
          ) : (
            <Typography
              variant="unstyled"
              className="text-sm text-muted-foreground"
            >
              {t("noChallenges")}
            </Typography>
          )}
        </CardContent>
      </Card>
    </>
  );
}
