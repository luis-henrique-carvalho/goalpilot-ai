"use client";

import { ArrowRightIcon, LockIcon, PlusIcon, TargetIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Typography } from "@/components/ui/typography";
import type { EntitlementDTO } from "@/features/billing/billing.schemas";
import { LearningGoalCard } from "@/features/goals/components/learning-goal-card";
import { StudyScheduleSummaryCard } from "@/features/goals/components/study-schedule-summary-card";
import type {
  LearningGoalDTO,
  StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import { Link } from "@/i18n/navigation";

interface LearningGoalsDashboardProps {
  goals: LearningGoalDTO[];
  studySchedule: StudyScheduleDTO | null;
  entitlement: EntitlementDTO;
  locale: string;
}

/**
 * Dashboard Learning Goals and Study Schedule section with subscription-gated creation CTAs
 * and read-only preservation for non-subscribed Users.
 */
export function LearningGoalsDashboard({
  goals,
  studySchedule,
  entitlement,
  locale,
}: LearningGoalsDashboardProps) {
  const t = useTranslations("Goals.dashboard");

  return (
    <section
      aria-labelledby="learning-goals-heading"
      className="flex flex-col gap-4 px-4 lg:px-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Typography variant="h3" as="h2" id="learning-goals-heading">
              {t("sectionTitle")}
            </Typography>
            {!entitlement.isPro && goals.length > 0 ? (
              <Badge variant="secondary">{t("readOnlyBadge")}</Badge>
            ) : null}
          </div>
          <Typography variant="muted">{t("sectionDescription")}</Typography>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {entitlement.isPro ? (
            <Button render={<Link href="/goals/new" />} nativeButton={false}>
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              <span>{t("newGoalCta")}</span>
            </Button>
          ) : (
            <Button
              variant="outline"
              render={<Link href="/billing" />}
              nativeButton={false}
            >
              <span>{t("upgradeBannerCta")}</span>
              <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      {!entitlement.isPro ? (
        <Alert>
          <LockIcon aria-hidden="true" />
          <AlertTitle>{t("upgradeBannerTitle")}</AlertTitle>
          <AlertDescription className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{t("upgradeBannerDescription")}</span>
            <Button
              size="sm"
              render={<Link href="/billing" />}
              nativeButton={false}
            >
              <span>{t("upgradeBannerCta")}</span>
              <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-8">
          {goals.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <TargetIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
                <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                {entitlement.isPro ? (
                  <Button
                    render={<Link href="/goals/new" />}
                    nativeButton={false}
                  >
                    <PlusIcon data-icon="inline-start" aria-hidden="true" />
                    <span>{t("emptyProCta")}</span>
                  </Button>
                ) : (
                  <Button
                    render={<Link href="/billing" />}
                    nativeButton={false}
                  >
                    <span>{t("emptyFreeCta")}</span>
                    <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
                  </Button>
                )}
              </EmptyContent>
            </Empty>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {goals.map((goal) => (
                <LearningGoalCard
                  key={goal.id}
                  goal={goal}
                  locale={locale}
                  isPro={entitlement.isPro}
                  studySchedule={studySchedule}
                />
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4">
          <StudyScheduleSummaryCard studySchedule={studySchedule} />
        </div>
      </div>
    </section>
  );
}
