import type { Metadata } from "next";
import { CheckCircle2Icon, ClockIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CurrentPlanCard } from "@/features/billing/components/current-plan-card";
import { TodayDashboardView } from "@/features/dashboard/components/today-dashboard-view";
import { getUserGoalsDashboardData } from "@/features/goals/server/goals-queries.server";
import { getUserRoadmapsByGoal } from "@/features/roadmap/server/roadmap-queries.server";
import { resolveAppLocale, routing } from "@/i18n/routing";
import { requireAuthenticatedSession } from "@/lib/auth/session.server";
import { getAppConfig } from "@/lib/shared/app-config";

/**
 * Resolves localized metadata for the protected `Hoje.` (`/dashboard`) route.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: resolveAppLocale(locale),
    namespace: "Dashboard.metadata",
  });

  return {
    title: t("title", { appName: getAppConfig().name }),
    description: t("description"),
  };
}

/**
 * Consolidated `Hoje.` (`/dashboard`) route rendering the `8/4` Decision Poster
 * with the active goal's next session, goal progress list, plan status, and verified session badge.
 */
export default async function DashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const session = await requireAuthenticatedSession(locale);
  const [
    tDashboard,
    tCommon,
    { goals, studySchedule, entitlement },
    roadmapsByGoal,
  ] = await Promise.all([
    getTranslations("Dashboard"),
    getTranslations("Common"),
    getUserGoalsDashboardData(),
    getUserRoadmapsByGoal(),
  ]);

  const accountAndPlanSlot = (
    <div className="space-y-5">
      <CurrentPlanCard entitlement={entitlement} locale={locale} />

      <Card className="py-5">
        <CardContent className="space-y-3 px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="rotulo">{tDashboard("today.accountStatusTitle")}</p>
            <Badge
              variant={session.user.emailVerified ? "secondary" : "outline"}
            >
              {session.user.emailVerified ? (
                <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
              ) : (
                <ClockIcon data-icon="inline-start" aria-hidden="true" />
              )}
              {session.user.emailVerified
                ? tDashboard("verifiedBadge")
                : tDashboard("unverifiedBadge")}
            </Badge>
          </div>
          <p className="break-all text-[var(--t-rotulo)] text-muted-foreground">
            {session.user.name} · {session.user.email} ·{" "}
            {tCommon(`locales.${locale}`)}
          </p>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-[var(--conteudo)] flex-1 flex-col px-4 py-4 md:py-6 lg:px-6">
      <TodayDashboardView
        goals={goals}
        roadmapsByGoal={roadmapsByGoal}
        studySchedule={studySchedule}
        isPro={entitlement.isPro}
        locale={locale}
        accountAndPlanSlot={accountAndPlanSlot}
      />
    </main>
  );
}
