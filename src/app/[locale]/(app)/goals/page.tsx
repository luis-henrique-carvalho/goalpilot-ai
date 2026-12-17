import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { UnifiedGoalsWorkspace } from "@/features/goals/components/unified-goals-workspace";
import { getUserGoalsDashboardData } from "@/features/goals/server/goals-queries.server";
import {
  getActiveRoadmapForGoal,
  getOtherGoalChallengesForGoal,
  getRoadmapProposalForGoal,
} from "@/features/roadmap/server/roadmap-queries.server";
import { resolveAppLocale, routing } from "@/i18n/routing";
import { requireAuthenticatedSession } from "@/lib/auth/session.server";
import { getAppConfig } from "@/lib/shared/app-config";

/**
 * Resolves localized metadata for the protected `/goals` route.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: resolveAppLocale(locale),
    namespace: "Goals.listMetadata",
  });

  return {
    title: t("title", { appName: getAppConfig().name }),
    description: t("description"),
  };
}

/**
 * Unified protected Goals & Roadmaps route (`/goals`), displaying the selected
 * Learning Goal's roadmap directly with goal selector tabs, shared Study Schedule drawer,
 * and inline 3-step GoalCreationWizard.
 */
export default async function GoalsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ goalId?: string; new?: string; session?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  await requireAuthenticatedSession(locale);

  const { goals, studySchedule, entitlement } =
    await getUserGoalsDashboardData();

  const selectedGoal =
    (query.goalId ? goals.find((item) => item.id === query.goalId) : null) ??
    goals[0] ??
    null;

  const [proposal, activeRoadmap, otherGoalChallenges] = selectedGoal
    ? await Promise.all([
        getRoadmapProposalForGoal(selectedGoal.id),
        getActiveRoadmapForGoal(selectedGoal.id),
        getOtherGoalChallengesForGoal(selectedGoal.id),
      ])
    : [null, null, []];

  const isNewRequested = query.new === "1" || query.new === "true";

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-[var(--conteudo)] flex-1 flex-col px-4 py-4 md:py-6 lg:px-6">
      <UnifiedGoalsWorkspace
        goals={goals}
        selectedGoalId={selectedGoal?.id ?? null}
        studySchedule={studySchedule}
        entitlement={entitlement}
        locale={locale}
        proposal={proposal}
        activeRoadmap={activeRoadmap}
        otherGoalChallenges={otherGoalChallenges}
        initialShowWizard={isNewRequested && entitlement.isPro}
        initialBlockedNew={isNewRequested && !entitlement.isPro}
        initialSessionId={query.session ?? null}
      />
    </main>
  );
}
