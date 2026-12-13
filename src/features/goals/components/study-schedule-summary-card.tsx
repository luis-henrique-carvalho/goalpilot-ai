"use client";

import { ClockIcon, GlobeIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Typography } from "@/components/ui/typography";
import {
  STUDY_SCHEDULE_DAYS,
  formatMinutesAsHours,
} from "@/features/goals/goal-date-utils";
import type { StudyScheduleDTO } from "@/features/goals/goals.schemas";

interface StudyScheduleSummaryCardProps {
  studySchedule: StudyScheduleDTO | null;
}

/**
 * Dashboard summary card displaying the User's shared Monday–Sunday Study Schedule and timezone.
 */
export function StudyScheduleSummaryCard({
  studySchedule,
}: StudyScheduleSummaryCardProps) {
  const tDash = useTranslations("Goals.dashboard");
  const tSchedule = useTranslations("Goals.schedule");

  if (!studySchedule) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ClockIcon className="size-4 text-primary" aria-hidden="true" />
            <CardTitle>{tDash("scheduleCardTitle")}</CardTitle>
          </div>
          <CardDescription>{tDash("scheduleEmptyTitle")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Typography variant="muted" className="text-sm">
            {tDash("scheduleEmptyDescription")}
          </Typography>
        </CardContent>
      </Card>
    );
  }

  const weeklyHours = formatMinutesAsHours(studySchedule.weeklyMinutes);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <ClockIcon className="size-4 text-primary" aria-hidden="true" />
          <CardTitle>{tDash("scheduleCardTitle")}</CardTitle>
        </div>
        <CardAction>
          <Badge variant="secondary">
            {tSchedule("weeklyTotal", {
              hours: weeklyHours,
              minutes: studySchedule.weeklyMinutes,
            })}
          </Badge>
        </CardAction>
        <CardDescription>{tDash("scheduleCardDescription")}</CardDescription>
      </CardHeader>
      <Separator />
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <GlobeIcon className="size-3.5" aria-hidden="true" />
            <span>{tDash("timezoneLabel")}</span>
          </span>
          <Badge variant="outline">{studySchedule.timezone}</Badge>
        </div>

        <dl className="grid grid-cols-7 gap-1.5 text-center">
          {STUDY_SCHEDULE_DAYS.map(({ field, dayKey }) => (
            <div key={field} className="flex flex-col gap-1">
              <dt className="text-xs font-medium text-muted-foreground">
                {tSchedule(`days.${dayKey}`)}
              </dt>
              <dd className="text-xs font-semibold tabular-nums text-foreground">
                {studySchedule[field]}
                {tSchedule("minutesUnit")}
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
