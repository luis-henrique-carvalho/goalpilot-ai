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
          <div className="flex min-w-0 items-center gap-2">
            <ClockIcon
              className="size-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <CardTitle className="min-w-0 break-words">
              {tDash("scheduleCardTitle")}
            </CardTitle>
          </div>
          <CardDescription className="min-w-0 break-words">
            {tDash("scheduleEmptyTitle")}
          </CardDescription>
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
      <CardHeader className="has-data-[slot=card-action]:grid-cols-1 sm:has-data-[slot=card-action]:grid-cols-[1fr_auto]">
        <div className="flex min-w-0 items-center gap-2">
          <ClockIcon
            className="size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <CardTitle className="min-w-0 break-words">
            {tDash("scheduleCardTitle")}
          </CardTitle>
        </div>
        <CardAction className="order-last col-start-1 row-auto justify-self-start pt-1 sm:order-none sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:justify-self-end sm:pt-0">
          <Badge
            variant="secondary"
            className="h-auto max-w-full whitespace-normal text-left"
          >
            {tSchedule("weeklyTotal", {
              hours: weeklyHours,
              minutes: studySchedule.weeklyMinutes,
            })}
          </Badge>
        </CardAction>
        <CardDescription className="min-w-0 break-words">
          {tDash("scheduleCardDescription")}
        </CardDescription>
      </CardHeader>
      <Separator />
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
            <GlobeIcon className="size-3.5" aria-hidden="true" />
            <span>{tDash("timezoneLabel")}</span>
          </span>
          <Badge variant="outline" className="max-w-full truncate">
            {studySchedule.timezone}
          </Badge>
        </div>

        <dl className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4 lg:grid-cols-7 lg:gap-1.5">
          {STUDY_SCHEDULE_DAYS.map(({ field, dayKey }) => (
            <div
              key={field}
              className="flex min-w-0 flex-col gap-1 rounded-md bg-muted/40 px-1.5 py-1.5"
            >
              <dt className="text-xs font-medium text-muted-foreground">
                {tSchedule(`days.${dayKey}`)}
              </dt>
              <dd className="text-xs font-semibold tabular-nums break-words text-foreground">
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
