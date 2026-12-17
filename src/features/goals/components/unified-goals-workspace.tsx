"use client";

import { useState } from "react";
import { ArrowRightIcon, LockIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { EntitlementDTO } from "@/features/billing/billing.schemas";
import { GoalCreationWizard } from "@/features/goals/components/goal-creation-wizard";
import { GoalSubscriptionRequiredCard } from "@/features/goals/components/goal-subscription-required-card";
import { ScheduleDrawer } from "@/features/goals/components/schedule-drawer";
import { UnifiedGoalsEmptyState } from "@/features/goals/components/unified-goals-empty-state";
import { UnifiedGoalsHeader } from "@/features/goals/components/unified-goals-header";
import {
  getLocalIsoDate,
  type LearningGoalDTO,
  type StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import type {
  OtherGoalChallenge,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import { RoadmapWorkspace } from "@/features/roadmap/components/roadmap-workspace";
import { Link, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

interface UnifiedGoalsWorkspaceProps {
  goals: LearningGoalDTO[];
  selectedGoalId: string | null;
  studySchedule: StudyScheduleDTO | null;
  entitlement: EntitlementDTO;
  locale: AppLocale;
  proposal: RoadmapProposalDTO | null;
  activeRoadmap: RoadmapProposalDTO | null;
  otherGoalChallenges: OtherGoalChallenge[];
  initialShowWizard?: boolean;
  initialBlockedNew?: boolean;
  initialSessionId?: string | null;
}

/**
 * Unified `/goals` workspace displaying the selected Learning Goal's roadmap directly,
 * goal selector tabs, a shared Study Schedule drawer, empty/read-only states, and the
 * inline 3-step GoalCreationWizard.
 */
export function UnifiedGoalsWorkspace({
  goals,
  selectedGoalId,
  studySchedule,
  entitlement,
  locale,
  proposal,
  activeRoadmap,
  otherGoalChallenges,
  initialShowWizard = false,
  initialBlockedNew = false,
  initialSessionId = null,
}: UnifiedGoalsWorkspaceProps) {
  const router = useRouter();
  const t = useTranslations("Goals.unified");
  const tDash = useTranslations("Goals.dashboard");

  const [showWizard, setShowWizard] = useState(
    initialShowWizard && entitlement.isPro,
  );
  const [prevInitialShowWizard, setPrevInitialShowWizard] =
    useState(initialShowWizard);
  const [scheduleDrawerOpen, setScheduleDrawerOpen] = useState(false);

  if (initialShowWizard !== prevInitialShowWizard) {
    setPrevInitialShowWizard(initialShowWizard);
    setShowWizard(initialShowWizard && entitlement.isPro);
  }

  const selectedGoal =
    goals.find((goal) => goal.id === selectedGoalId) ?? goals[0] ?? null;
  const overlineKey = !selectedGoal
    ? "overlineEmpty"
    : activeRoadmap
      ? "overlineActive"
      : proposal?.status === "completed"
        ? "overlinePreview"
        : "overlineDraft";

  function handleOpenWizard() {
    if (entitlement.isPro) setShowWizard(true);
  }

  function handleCancelWizard() {
    setShowWizard(false);
    if (initialShowWizard) {
      router.replace(
        selectedGoal
          ? `/goals?goalId=${encodeURIComponent(selectedGoal.id)}`
          : "/goals",
      );
    }
  }

  function handleGoalCreated(goal: LearningGoalDTO) {
    setShowWizard(false);
    router.push(`/goals?goalId=${encodeURIComponent(goal.id)}`);
    router.refresh();
  }

  function handleSelectGoal(goalId: string) {
    if (goalId !== selectedGoal?.id) {
      router.push(`/goals?goalId=${encodeURIComponent(goalId)}`);
    }
  }

  if (showWizard && entitlement.isPro) {
    return (
      <div className="space-y-6">
        <GoalCreationWizard
          initialStudySchedule={studySchedule}
          onCancel={handleCancelWizard}
          onCreated={handleGoalCreated}
        />
      </div>
    );
  }

  if (initialBlockedNew && !entitlement.isPro) {
    return (
      <div className="space-y-6">
        <GoalSubscriptionRequiredCard />
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      <UnifiedGoalsHeader
        selectedGoal={selectedGoal}
        overlineKey={overlineKey}
        isPro={entitlement.isPro}
        hasGoals={goals.length > 0}
        locale={locale}
        onOpenSchedule={() => setScheduleDrawerOpen(true)}
        onOpenWizard={handleOpenWizard}
      />

      {!entitlement.isPro ? (
        <Alert>
          <LockIcon aria-hidden="true" />
          <AlertTitle>{tDash("upgradeBannerTitle")}</AlertTitle>
          <AlertDescription className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{tDash("upgradeBannerDescription")}</span>
            <Button
              size="sm"
              className="min-h-11 w-fit shrink-0"
              render={<Link href="/billing" />}
              nativeButton={false}
            >
              <span>{tDash("upgradeBannerCta")}</span>
              <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {!selectedGoal ? (
        <UnifiedGoalsEmptyState
          isPro={entitlement.isPro}
          onOpenWizard={handleOpenWizard}
        />
      ) : (
        <div className="min-w-0 space-y-6">
          <Tabs
            value={selectedGoal.id}
            onValueChange={(nextId) => {
              if (typeof nextId === "string") handleSelectGoal(nextId);
            }}
          >
            <TabsList
              variant="line"
              aria-label={t("goalSelectorLabel")}
              className="!h-auto w-full flex-wrap justify-start gap-2 border-b border-border pb-3 group-data-horizontal/tabs:!h-auto"
            >
              {goals.map((goal) => {
                const isSelected = goal.id === selectedGoal.id;
                const statusLabel = isSelected
                  ? activeRoadmap
                    ? t("activeBadge")
                    : proposal?.status === "completed"
                      ? t("previewBadge")
                      : null
                  : null;
                return (
                  <TabsTrigger
                    key={goal.id}
                    value={goal.id}
                    className="!h-auto min-h-11 max-w-full flex-none flex-wrap rounded-full border border-border bg-card px-4 py-2 text-left text-[15px] whitespace-normal data-active:border-primary data-active:bg-accent data-active:text-primary"
                  >
                    <span className="break-words">{goal.outcome}</span>
                    {statusLabel ? (
                      <Badge
                        variant="secondary"
                        className="ml-1.5 text-[var(--t-rotulo)]"
                      >
                        {statusLabel}
                      </Badge>
                    ) : null}
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>

          <RoadmapWorkspace
            key={selectedGoal.id}
            goalId={selectedGoal.id}
            goalTitle={selectedGoal.outcome}
            goalTargetDate={selectedGoal.targetDate}
            goalSuccessCriterion={selectedGoal.successCriterion}
            goalBaselineValue={selectedGoal.baselineValue}
            diagnosticContext={selectedGoal.diagnosticContext ?? null}
            locale={locale}
            proposal={proposal}
            activeRoadmap={activeRoadmap}
            otherGoalChallenges={otherGoalChallenges}
            schedule={studySchedule}
            localToday={
              studySchedule ? getLocalIsoDate(studySchedule.timezone) : null
            }
            isPro={entitlement.isPro}
            initialSessionId={initialSessionId}
          />
        </div>
      )}

      <ScheduleDrawer
        open={scheduleDrawerOpen}
        goals={goals}
        studySchedule={studySchedule}
        isPro={entitlement.isPro}
        locale={locale}
        onClose={() => setScheduleDrawerOpen(false)}
      />
    </div>
  );
}
