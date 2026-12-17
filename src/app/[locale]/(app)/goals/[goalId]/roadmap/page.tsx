// shadcn-ignore: Server Component composing the roadmap workspace
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { getLocalIsoDate } from "@/features/goals/goals.schemas";
import { getUserGoalsDashboardData } from "@/features/goals/server/goals-queries.server";
import { RoadmapWorkspace } from "@/features/roadmap/components/roadmap-workspace";
import {
  getActiveRoadmapForGoal,
  getOtherGoalChallengesForGoal,
  getRoadmapProposalForGoal,
  getRoadmapProposalsForGoal,
  getMasteredTopicsForGoal,
} from "@/features/roadmap/server/roadmap-queries.server";
import { routing } from "@/i18n/routing";
import { requireAuthenticatedSession } from "@/lib/auth/session.server";

export default async function RoadmapPage({
  params,
}: {
  params: Promise<{ locale: string; goalId: string }>;
}) {
  const { locale, goalId } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  await requireAuthenticatedSession(locale);
  const [
    { goals, studySchedule, entitlement },
    proposal,
    proposals,
    masteredTopics,
    activeRoadmap,
    otherGoalChallenges,
    t,
  ] = await Promise.all([
    getUserGoalsDashboardData(),
    getRoadmapProposalForGoal(goalId),
    getRoadmapProposalsForGoal(goalId),
    getMasteredTopicsForGoal(goalId),
    getActiveRoadmapForGoal(goalId),
    getOtherGoalChallengesForGoal(goalId),
    getTranslations("Goals.roadmap"),
  ]);
  const goal = goals.find((item) => item.id === goalId);
  if (!goal) notFound();
  return (
    <main className="flex flex-1 flex-col gap-6 px-4 py-4 md:py-6 lg:px-6">
      <PageHeader title={t("title")} description={goal.outcome} />
      <RoadmapWorkspace
        goalId={goalId}
        goalTitle={goal.outcome}
        goalTargetDate={goal.targetDate}
        diagnosticContext={goal.diagnosticContext ?? null}
        locale={locale}
        proposal={proposal}
        proposals={proposals}
        masteredTopics={masteredTopics}
        activeRoadmap={activeRoadmap}
        otherGoalChallenges={otherGoalChallenges}
        schedule={studySchedule}
        localToday={
          studySchedule ? getLocalIsoDate(studySchedule.timezone) : null
        }
        isPro={entitlement.isPro}
      />
    </main>
  );
}
