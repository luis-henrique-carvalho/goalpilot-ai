import { useTranslations } from "next-intl";
import { Typography } from "@/components/ui/typography";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  formatCalendarDate,
  STUDY_SCHEDULE_DAYS,
} from "@/features/goals/goal-date-utils";
import type { StudyScheduleDTO } from "@/features/goals/goals.schemas";
import {
  getRemainingAvailability,
  getWeekStart,
  type RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";

export type OtherGoalChallenge = {
  id: string;
  date: string;
  durationMinutes: number;
  title: string;
  goalId: string;
  goalOutcome: string;
};

function getWeekSummary(
  proposal: RoadmapProposalDTO | null,
  schedule: StudyScheduleDTO | null,
  localToday: string | null,
  goalTargetDate: string,
  otherGoalChallenges: OtherGoalChallenge[],
) {
  const challenges =
    proposal?.status === "completed" ? proposal.challenges : [];
  const isCurrentWeek =
    !proposal ||
    (localToday !== null && proposal.weekStart === getWeekStart(localToday));
  const totalMinutes = challenges.reduce(
    (sum, challenge) =>
      sum +
      (localToday && challenge.date >= localToday
        ? challenge.durationMinutes
        : 0),
    0,
  );
  const availableMinutes =
    schedule && localToday
      ? getRemainingAvailability(localToday, schedule).reduce((sum, day) => {
          if (day.date > goalTargetDate) return sum;
          const occupied = otherGoalChallenges
            .filter((item) => item.date === day.date)
            .reduce((total, item) => total + item.durationMinutes, 0);
          return sum + Math.max(0, day.minutes - occupied);
        }, 0)
      : 0;
  return { isCurrentWeek, totalMinutes, availableMinutes };
}

export function RoadmapAvailability({
  proposal,
  schedule,
  localToday,
  goalTargetDate,
  otherGoalChallenges,
  locale,
}: {
  proposal: RoadmapProposalDTO | null;
  schedule: StudyScheduleDTO | null;
  localToday: string | null;
  goalTargetDate: string;
  otherGoalChallenges: OtherGoalChallenge[];
  locale: string;
}) {
  const t = useTranslations("Goals.roadmap");
  const tDays = useTranslations("Goals.schedule.days");
  const { isCurrentWeek, totalMinutes, availableMinutes } = getWeekSummary(
    proposal,
    schedule,
    localToday,
    goalTargetDate,
    otherGoalChallenges,
  );
  return (
    <aside className="min-w-0">
      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>
            {t("availabilityTitle")}
          </CardTitle>
          <CardDescription>{t("availabilityDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <Typography variant="unstyled" className="font-medium tabular-nums">
            {proposal?.status === "completed" && isCurrentWeek
              ? t("loadSummary", {
                  planned: totalMinutes,
                  available: availableMinutes,
                })
              : t("availableSummary", { available: availableMinutes })}
          </Typography>
          {proposal?.status === "completed" && !isCurrentWeek ? (
            <Typography variant="unstyled" className="text-muted-foreground">
              {t("staleWeek")}
            </Typography>
          ) : null}
          {otherGoalChallenges.length > 0 ? (
            <div className="space-y-2">
              <Typography variant="unstyled" as="h3" className="font-medium">
                {t("otherGoalChallenges")}
              </Typography>
              <ul className="space-y-2">
                {otherGoalChallenges.map((item) => (
                  <li key={`${item.goalId}:${item.id}`} className="break-words">
                    <span className="font-medium">{item.title}</span>
                    <br />
                    <span className="text-muted-foreground">
                      {t("otherGoalChallengeDetail", {
                        goal: item.goalOutcome,
                        date: formatCalendarDate(item.date, locale),
                        minutes: item.durationMinutes,
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {schedule ? (
            <dl className="space-y-1">
              {STUDY_SCHEDULE_DAYS.map(({ field, dayKey }) => (
                <div key={field} className="flex justify-between gap-3">
                  <dt>{tDays(dayKey)}</dt>
                  <dd className="tabular-nums">
                    {t("minutes", { minutes: schedule[field] })}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
          {schedule ? (
            <Typography
              variant="unstyled"
              className="break-words text-muted-foreground"
            >
              {schedule.timezone}
            </Typography>
          ) : null}
        </CardContent>
      </Card>
    </aside>
  );
}
