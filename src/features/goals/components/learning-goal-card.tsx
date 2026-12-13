"use client";

import {
  ArrowRightIcon,
  CalendarIcon,
  FlagIcon,
  LockIcon,
  TargetIcon,
} from "lucide-react";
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
import { DeleteLearningGoalDialog } from "@/features/goals/components/delete-learning-goal-dialog";
import { EditLearningGoalDialog } from "@/features/goals/components/edit-learning-goal-dialog";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import type {
  LearningGoalDTO,
  StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import { Link } from "@/i18n/navigation";

interface LearningGoalCardProps {
  goal: LearningGoalDTO;
  locale: string;
  isPro: boolean;
  studySchedule: StudyScheduleDTO | null;
}

/**
 * Displays a single persisted Learning Goal with its target date, success criterion,
 * Baseline (or explicit Pending badge), agreed first Challenge, and subscriber-gated controls.
 */
export function LearningGoalCard({
  goal,
  locale,
  isPro,
  studySchedule,
}: LearningGoalCardProps) {
  const t = useTranslations("Goals.dashboard");
  const formattedTargetDate = formatCalendarDate(goal.targetDate, locale);
  const isBaselinePending =
    goal.baselineStatus === "pending" || !goal.baselineValue;

  return (
    <Card>
      <CardHeader className="has-data-[slot=card-action]:grid-cols-1 sm:has-data-[slot=card-action]:grid-cols-[1fr_auto]">
        <div className="flex min-w-0 items-start gap-2">
          <TargetIcon
            className="mt-0.5 size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <CardTitle className="min-w-0 break-words">{goal.outcome}</CardTitle>
        </div>
        <CardAction className="order-last col-start-1 row-auto justify-self-start pt-1 sm:order-none sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:justify-self-end sm:pt-0">
          <Badge variant="outline">
            <CalendarIcon data-icon="inline-start" aria-hidden="true" />
            <span>{formattedTargetDate}</span>
          </Badge>
        </CardAction>
        {goal.currentLevel ? (
          <CardDescription className="min-w-0 break-words">
            {t("currentLevelLabel")}: {goal.currentLevel}
          </CardDescription>
        ) : null}
      </CardHeader>
      <Separator />
      <CardContent className="flex flex-col gap-3 text-sm">
        <div className="flex min-w-0 flex-col gap-1">
          <Typography variant="muted" className="text-xs font-medium">
            {t("successCriterionLabel")}
          </Typography>
          <Typography
            variant="small"
            as="div"
            className="min-w-0 break-words leading-snug"
          >
            {goal.successCriterion}
          </Typography>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {goal.targetValue ? (
            <div className="flex min-w-0 flex-col gap-1">
              <Typography variant="muted" className="text-xs font-medium">
                {t("targetValueLabel")}
              </Typography>
              <Typography
                variant="small"
                as="div"
                className="min-w-0 break-words"
              >
                {goal.targetValue}
              </Typography>
            </div>
          ) : null}

          <div className="flex min-w-0 flex-col gap-1">
            <Typography variant="muted" className="text-xs font-medium">
              {t("baselineLabel")}
            </Typography>
            <div className="min-w-0">
              {isBaselinePending ? (
                <Badge variant="secondary">{t("baselinePending")}</Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="h-auto max-w-full whitespace-normal break-words text-left"
                >
                  {goal.baselineValue}
                </Badge>
              )}
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex items-center gap-1.5">
            <FlagIcon
              className="size-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <Typography variant="muted" className="text-xs font-medium">
              {t("firstChallengeLabel")}
            </Typography>
          </div>
          <Typography
            variant="small"
            as="div"
            className="min-w-0 break-words leading-snug"
          >
            {goal.firstChallenge}
          </Typography>
        </div>
      </CardContent>

      <CardFooter className="flex flex-wrap items-center justify-between gap-2">
        {isPro ? (
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            <EditLearningGoalDialog goal={goal} studySchedule={studySchedule} />
            <DeleteLearningGoalDialog goal={goal} />
          </div>
        ) : (
          <>
            <Badge variant="secondary">
              <LockIcon data-icon="inline-start" aria-hidden="true" />
              <span>{t("cardReadOnlyLabel")}</span>
            </Badge>
            <Button
              size="sm"
              variant="outline"
              render={<Link href="/billing" />}
              nativeButton={false}
            >
              <span>{t("cardUpgradeCta")}</span>
              <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
          </>
        )}
      </CardFooter>
    </Card>
  );
}
