"use client";

import { CalendarClockIcon, GlobeIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { DeleteLearningGoalDialog } from "@/features/goals/components/delete-learning-goal-dialog";
import { EditLearningGoalDialog } from "@/features/goals/components/edit-learning-goal-dialog";
import {
  formatCalendarDate,
  formatMinutesAsHours,
  STUDY_SCHEDULE_DAYS,
} from "@/features/goals/goal-date-utils";
import type {
  LearningGoalDTO,
  StudyScheduleDTO,
} from "@/features/goals/goals.schemas";

interface ScheduleDrawerProps {
  open: boolean;
  goals: LearningGoalDTO[];
  studySchedule: StudyScheduleDTO | null;
  isPro: boolean;
  locale: string;
  onClose: () => void;
}

/**
 * Side Sheet drawer displaying the User's shared weekly Study Schedule across all Learning Goals.
 */
export function ScheduleDrawer({
  open,
  goals,
  studySchedule,
  isPro,
  locale,
  onClose,
}: ScheduleDrawerProps) {
  const t = useTranslations("Goals.unified.drawer");
  const tSchedule = useTranslations("Goals.schedule");

  const weeklyMinutes = studySchedule?.weeklyMinutes ?? 0;
  const weeklyHours = formatMinutesAsHours(weeklyMinutes);

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="right"
        className="w-full gap-0 p-0 shadow-[var(--sombra-gaveta)] sm:max-w-[440px]"
      >
        <SheetHeader className="border-b border-border p-5 pr-14 sm:p-6 sm:pr-14">
          <p className="rotulo text-primary">{t("overline")}</p>
          <SheetTitle className="font-display text-[var(--t-2)] font-bold">
            {t("title")}
          </SheetTitle>
          <SheetDescription className="text-[15px]">
            {t("description")}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
          <div className="space-y-4 rounded-lg border border-border bg-muted p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[15px] font-medium text-foreground">
                <CalendarClockIcon
                  className="size-4 text-primary"
                  aria-hidden="true"
                />
                <span>{t("allocationLabel")}</span>
              </span>
              <span className="num font-mono text-base font-semibold text-foreground">
                {t("allocationValue", {
                  minutes: weeklyMinutes,
                  hours: weeklyHours,
                })}
              </span>
            </div>

            {studySchedule ? (
              <>
                <div className="flex items-center gap-2 text-[var(--t-rotulo)] text-muted-foreground">
                  <GlobeIcon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {t("timezoneLabel", { timezone: studySchedule.timezone })}
                  </span>
                </div>

                <dl className="grid grid-cols-4 gap-2 text-center sm:grid-cols-7">
                  {STUDY_SCHEDULE_DAYS.map(({ field, dayKey }) => (
                    <div
                      key={field}
                      className="flex min-w-0 flex-col gap-1 rounded-md border border-border bg-card px-1.5 py-1.5"
                    >
                      <dt className="text-[var(--t-rotulo)] font-medium text-muted-foreground">
                        {tSchedule(`days.${dayKey}`)}
                      </dt>
                      <dd className="num font-mono text-[var(--t-rotulo)] font-semibold text-foreground">
                        {studySchedule[field]}
                        {tSchedule("minutesUnit")}
                      </dd>
                    </div>
                  ))}
                </dl>
              </>
            ) : (
              <p className="text-[15px] text-muted-foreground">
                {t("noSchedule")}
              </p>
            )}
          </div>

          <div className="space-y-3">
            <p className="rotulo">
              {t("goalsListLabel", { count: goals.length })}
            </p>
            {goals.length > 0 ? (
              <ul className="divide-y divide-border rounded-lg border border-border bg-card">
                {goals.map((goal) => (
                  <li key={goal.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-words text-[15px] font-medium text-foreground">
                          {goal.outcome}
                        </p>
                        <p className="mt-1 text-[var(--t-rotulo)] text-muted-foreground">
                          {goal.successCriterion}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className="num shrink-0 font-mono text-[var(--t-rotulo)]"
                      >
                        {t("targetDate", {
                          date: formatCalendarDate(goal.targetDate, locale),
                        })}
                      </Badge>
                    </div>
                    {isPro ? (
                      <div
                        aria-label={t("manageGoalActions")}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <EditLearningGoalDialog
                          goal={goal}
                          studySchedule={studySchedule}
                        />
                        <DeleteLearningGoalDialog goal={goal} />
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
