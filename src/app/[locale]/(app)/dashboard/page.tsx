import type { Metadata } from "next";
import { CheckCircle2Icon, ClockIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { CurrentPlanCard } from "@/features/billing/components/current-plan-card";
import { LearningGoalsDashboard } from "@/features/goals/components/learning-goals-dashboard";
import { getUserGoalsDashboardData } from "@/features/goals/server/goals-queries.server";
import { resolveAppLocale, routing } from "@/i18n/routing";
import { requireAuthenticatedSession } from "@/lib/auth/session.server";
import { getAppConfig } from "@/lib/shared/app-config";

/**
 * Resolves localized metadata for the protected dashboard route.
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
 * Localized protected dashboard page displaying Learning Goals, Study Schedule,
 * account session details, and current Subscription plan.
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
  const [tDashboard, tCommon, { goals, studySchedule, entitlement }] =
    await Promise.all([
      getTranslations("Dashboard"),
      getTranslations("Common"),
      getUserGoalsDashboardData(),
    ]);

  return (
    <main className="flex flex-1 flex-col gap-6 py-4 md:py-6">
      <div className="px-4 lg:px-6">
        <PageHeader
          title={tDashboard("welcome", { name: session.user.name })}
          description={tDashboard("subtitle")}
        />
      </div>

      <LearningGoalsDashboard
        goals={goals}
        studySchedule={studySchedule}
        entitlement={entitlement}
        locale={locale}
      />

      <div className="grid grid-cols-1 gap-6 px-4 lg:grid-cols-12 lg:px-6">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>{tDashboard("sessionSectionTitle")}</CardTitle>
            <CardDescription>{tDashboard("title")}</CardDescription>
          </CardHeader>
          <Separator />
          <CardContent>
            <dl className="flex flex-col gap-4 text-sm">
              <div className="flex flex-col gap-1">
                <dt className="text-xs font-medium text-muted-foreground">
                  {tDashboard("identityLabel")}
                </dt>
                <dd className="font-medium break-words text-foreground">
                  {session.user.name}
                </dd>
              </div>

              <div className="flex flex-col gap-1">
                <dt className="text-xs font-medium text-muted-foreground">
                  {tDashboard("emailLabel")}
                </dt>
                <dd className="font-medium break-all text-foreground">
                  {session.user.email}
                </dd>
              </div>

              <div className="flex flex-col gap-1.5">
                <dt className="text-xs font-medium text-muted-foreground">
                  {tDashboard("verificationStatusLabel")}
                </dt>
                <dd>
                  <Badge
                    variant={
                      session.user.emailVerified ? "secondary" : "outline"
                    }
                  >
                    {session.user.emailVerified ? (
                      <CheckCircle2Icon
                        data-icon="inline-start"
                        aria-hidden="true"
                      />
                    ) : (
                      <ClockIcon data-icon="inline-start" aria-hidden="true" />
                    )}
                    {session.user.emailVerified
                      ? tDashboard("verifiedBadge")
                      : tDashboard("unverifiedBadge")}
                  </Badge>
                </dd>
              </div>

              <div className="flex flex-col gap-1">
                <dt className="text-xs font-medium text-muted-foreground">
                  {tDashboard("languagePreference")}
                </dt>
                <dd className="font-medium text-foreground">
                  {tCommon(`locales.${locale}`)}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <CurrentPlanCard entitlement={entitlement} locale={locale} />
      </div>
    </main>
  );
}
