import type { Metadata } from "next";
import { ArrowRightIcon, PlusIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LearningGoalsDashboard } from "@/features/goals/components/learning-goals-dashboard";
import { getUserGoalsDashboardData } from "@/features/goals/server/goals-queries.server";
import { Link } from "@/i18n/navigation";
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
 * Protected Learning Goals and Study Schedule management route (`/goals`).
 */
export default async function GoalsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  await requireAuthenticatedSession(locale);
  const [{ goals, studySchedule, entitlement }, t] = await Promise.all([
    getUserGoalsDashboardData(),
    getTranslations("Goals.dashboard"),
  ]);

  return (
    <div className="flex flex-1 flex-col gap-6 px-4 py-4 md:py-6 lg:px-6">
      <PageHeader
        title={t("sectionTitle")}
        description={t("sectionDescription")}
        badge={
          !entitlement.isPro && goals.length > 0 ? (
            <Badge variant="secondary">{t("readOnlyBadge")}</Badge>
          ) : undefined
        }
        actions={
          entitlement.isPro ? (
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
          )
        }
      />

      <LearningGoalsDashboard
        goals={goals}
        studySchedule={studySchedule}
        entitlement={entitlement}
        locale={locale}
      />
    </div>
  );
}
