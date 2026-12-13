"use client";

import { ArrowRightIcon, ClockIcon, PlusIcon, TargetIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Typography } from "@/components/ui/typography";
import { formatMinutesAsHours } from "@/features/goals/goal-date-utils";
import type { StudyScheduleDTO } from "@/features/goals/goals.schemas";
import { Link } from "@/i18n/navigation";

export interface GoalsDashboardOverviewCardProps {
  goalsCount: number;
  studySchedule: StudyScheduleDTO | null;
  isPro: boolean;
}

/**
 * Lightweight dashboard summary card showing saved Learning Goal count, weekly Study Schedule hours,
 * and direct navigation CTAs to `/goals` and `/goals/new` (or `/billing` when unsubscribed).
 */
export function GoalsDashboardOverviewCard({
  goalsCount,
  studySchedule,
  isPro,
}: GoalsDashboardOverviewCardProps) {
  const t = useTranslations("Goals.overview");
  const hasSchedule = Boolean(studySchedule && studySchedule.weeklyMinutes > 0);
  const weeklyHours = studySchedule
    ? formatMinutesAsHours(studySchedule.weeklyMinutes)
    : "0";

  return (
    <Card>
      <CardHeader className="has-data-[slot=card-action]:grid-cols-1 sm:has-data-[slot=card-action]:grid-cols-[1fr_auto]">
        <div className="flex min-w-0 items-center gap-2">
          <TargetIcon
            className="size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <CardTitle className="min-w-0 break-words">{t("title")}</CardTitle>
        </div>
        <CardAction className="order-last col-start-1 row-auto justify-self-start pt-1 sm:order-none sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:justify-self-end sm:pt-0">
          <Badge variant="secondary">
            {t("goalsCount", { count: goalsCount })}
          </Badge>
        </CardAction>
        <CardDescription className="min-w-0 break-words">
          {t("description")}
        </CardDescription>
      </CardHeader>

      <Separator />

      <CardContent className="flex flex-col gap-2">
        {hasSchedule && studySchedule ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="flex items-center gap-1.5 font-medium text-foreground">
              <ClockIcon
                className="size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>{t("weeklyHours", { hours: weeklyHours })}</span>
            </span>
            <Badge variant="outline" className="max-w-full truncate">
              {studySchedule.timezone}
            </Badge>
          </div>
        ) : (
          <Typography variant="muted">{t("noScheduleHint")}</Typography>
        )}
      </CardContent>

      <CardFooter className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          render={<Link href="/goals" />}
          nativeButton={false}
        >
          <span>{t("manageCta")}</span>
          <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
        </Button>

        {isPro ? (
          <Button render={<Link href="/goals/new" />} nativeButton={false}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            <span>{t("newGoalCta")}</span>
          </Button>
        ) : (
          <Button render={<Link href="/billing" />} nativeButton={false}>
            <span>{t("upgradeCta")}</span>
            <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
