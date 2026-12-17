// shadcn-ignore: Server Component composing the unified roadmap workspace
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { UnifiedGoalsWorkspace } from "@/features/goals/components/unified-goals-workspace";
import { getUserGoalsDashboardData } from "@/features/goals/server/goals-queries.server";
import {
  getActiveRoadmapForGoal,
  getOtherGoalChallengesForGoal,
  getRoadmapProposalForGoal,
} from "@/features/roadmap/server/roadmap-queries.server";
import { routing } from "@/i18n/routing";
import { requireAuthenticatedSession } from "@/lib/auth/session.server";

export default async function RoadmapPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; goalId: string }>;
  searchParams: Promise<{ session?: string }>;
}) {
  const [{ locale, goalId }, query] = await Promise.all([params, searchParams]);
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  await requireAuthenticatedSession(locale);
  const [
    { goals, studySchedule, entitlement },
    proposal,
    activeRoadmap,
    otherGoalChallenges,
  ] = await Promise.all([
    getUserGoalsDashboardData(),
    getRoadmapProposalForGoal(goalId),
    getActiveRoadmapForGoal(goalId),
    getOtherGoalChallengesForGoal(goalId),
  ]);
  const goal = goals.find((item) => item.id === goalId);
  if (!goal) notFound();
  return (
    <main className="mx-auto flex w-full min-w-0 max-w-[var(--conteudo)] flex-1 flex-col px-4 py-4 md:py-6 lg:px-6">
      <UnifiedGoalsWorkspace
        goals={goals}
        selectedGoalId={goal.id}
        studySchedule={studySchedule}
        entitlement={entitlement}
        locale={locale}
        proposal={proposal}
        activeRoadmap={activeRoadmap}
        otherGoalChallenges={otherGoalChallenges}
        initialSessionId={query.session ?? null}
      />
    </main>
  );
}
