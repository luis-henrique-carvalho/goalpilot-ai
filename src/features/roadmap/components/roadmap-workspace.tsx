"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Typography } from "@/components/ui/typography";
import { useRouter } from "@/i18n/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { STUDY_SCHEDULE_DAYS } from "@/features/goals/goal-date-utils";
import type { AppLocale } from "@/i18n/routing";
import { CompletedRoadmap } from "@/features/roadmap/components/completed-roadmap";
import {
  getLocalIsoDate,
  type StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import {
  getRemainingAvailability,
  getWeekStart,
  type RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import { generateRoadmapAction } from "@/features/roadmap/server/roadmap.actions";

interface RoadmapWorkspaceProps {
  goalId: string;
  locale: AppLocale;
  proposal: RoadmapProposalDTO | null;
  schedule: StudyScheduleDTO | null;
  localToday: string | null;
  isPro: boolean;
}

function getWeekSummary(
  proposal: RoadmapProposalDTO | null,
  schedule: StudyScheduleDTO | null,
  localToday: string | null,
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
      ? getRemainingAvailability(localToday, schedule).reduce(
          (sum, day) => sum + day.minutes,
          0,
        )
      : 0;
  return { isCurrentWeek, totalMinutes, availableMinutes };
}

/** Displays a saved proposal and tracks a durable generation while the page is open. */
export function RoadmapWorkspace({
  goalId,
  locale,
  proposal,
  schedule,
  localToday,
  isPro,
}: RoadmapWorkspaceProps) {
  const t = useTranslations("Goals.roadmap");
  const tDays = useTranslations("Goals.schedule.days");
  const router = useRouter();
  const [isSubmitting, startTransition] = useTransition();
  const [error, setError] = useState<
    "requestError" | "subscriptionError" | null
  >(null);
  const isPending = proposal?.status === "pending";

  useEffect(() => {
    const refreshIfNeeded = () => {
      if (document.visibilityState !== "visible") return;
      if (
        isPending ||
        (schedule && getLocalIsoDate(schedule.timezone) !== localToday)
      ) {
        router.refresh();
      }
    };
    const timer = window.setInterval(refreshIfNeeded, isPending ? 3000 : 60000);
    document.addEventListener("visibilitychange", refreshIfNeeded);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfNeeded);
    };
  }, [isPending, localToday, router, schedule]);

  function generate() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await generateRoadmapAction({ goalId, locale });
        if (!result.ok) {
          if (result.errorCode === "IN_PROGRESS") {
            router.refresh();
            return;
          }
          setError(
            result.errorCode === "FORBIDDEN"
              ? "subscriptionError"
              : "requestError",
          );
          return;
        }
        router.refresh();
      } catch {
        setError("requestError");
      }
    });
  }

  const { isCurrentWeek, totalMinutes, availableMinutes } = getWeekSummary(
    proposal,
    schedule,
    localToday,
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(15rem,1fr)]">
      <section className="min-w-0 space-y-6" aria-label={t("title")}>
        {!isPro ? (
          <Card>
            <CardHeader>
              <CardTitle role="heading" aria-level={2}>
                {t("readOnlyTitle")}
              </CardTitle>
              <CardDescription>{t("readOnlyDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/billing"
                className={buttonVariants({ variant: "outline" })}
              >
                {t("manageSubscription")}
              </Link>
            </CardContent>
          </Card>
        ) : null}
        {!proposal ? (
          <Card>
            <CardHeader>
              <CardTitle role="heading" aria-level={2}>
                {t("emptyTitle")}
              </CardTitle>
              <CardDescription>{t("emptyDescription")}</CardDescription>
            </CardHeader>
            {isPro ? (
              <CardContent>
                <Button onClick={generate} disabled={isSubmitting}>
                  {isSubmitting ? t("starting") : t("generate")}
                </Button>
              </CardContent>
            ) : null}
          </Card>
        ) : null}
        {proposal?.status === "pending" ? (
          <Card>
            <CardHeader>
              <CardTitle role="heading" aria-level={2}>
                {t("pendingTitle")}
              </CardTitle>
              <CardDescription role="status" aria-live="polite">
                {t("pendingDescription")}
              </CardDescription>
            </CardHeader>
          </Card>
        ) : null}
        {proposal?.status === "failed" ? (
          <Card>
            <CardHeader>
              <CardTitle role="heading" aria-level={2}>
                {t("failedTitle")}
              </CardTitle>
              <CardDescription role="status">
                {t("failedDescription")}
              </CardDescription>
            </CardHeader>
            {isPro ? (
              <CardContent>
                <Button onClick={generate} disabled={isSubmitting}>
                  {isSubmitting ? t("starting") : t("retry")}
                </Button>
              </CardContent>
            ) : null}
          </Card>
        ) : null}
        {error ? (
          <Typography
            variant="unstyled"
            role="alert"
            className="text-sm text-destructive"
          >
            {t(error)}
          </Typography>
        ) : null}
        {proposal?.status === "completed" ? (
          <CompletedRoadmap proposal={proposal} locale={locale} />
        ) : null}
      </section>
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
    </div>
  );
}
