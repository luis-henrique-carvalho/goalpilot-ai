"use client";

import { ArrowRightIcon, LockIcon, PlusIcon, TargetIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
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
    <section aria-label={t("sectionTitle")} className="flex flex-col gap-6">
      {!entitlement.isPro ? (
        <Alert>
          <LockIcon aria-hidden="true" />
          <AlertTitle>{t("upgradeBannerTitle")}</AlertTitle>
          <AlertDescription className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{t("upgradeBannerDescription")}</span>
            <Button
              size="sm"
              className="w-fit shrink-0"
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
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-8">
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
                    render={<Link href="/goals?new=1" />}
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

        <div className="order-first min-w-0 lg:order-last lg:col-span-4">
          <StudyScheduleSummaryCard studySchedule={studySchedule} />
        </div>
      </div>
    </section>
  );
}
