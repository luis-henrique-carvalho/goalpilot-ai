// shadcn-ignore: Server Component page redirecting Pro users to unified /goals?new=1 wizard or rendering subscription gate
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { GoalSubscriptionRequiredCard } from "@/features/goals/components/goal-subscription-required-card";
import { getUserGoalsDashboardData } from "@/features/goals/server/goals-queries.server";
import { redirect } from "@/i18n/navigation";
import { resolveAppLocale, routing } from "@/i18n/routing";
import { requireAuthenticatedSession } from "@/lib/auth/session.server";

/**
 * Resolves localized metadata for the legacy `/goals/new` route.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: resolveAppLocale(locale),
    namespace: "Goals.metadata",
  });

  return {
    title: t("title"),
    description: t("description"),
  };
}

/**
 * Legacy `/goals/new` route: redirects active Pro subscribers into the unified
 * `/goals?new=1` 3-step wizard and shows the Pro subscription gate for free users.
 */
export default async function NewGoalPage({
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
  const [{ entitlement }, t] = await Promise.all([
    getUserGoalsDashboardData(),
    getTranslations("Goals"),
  ]);

  if (entitlement.isPro) {
    redirect({ href: "/goals?new=1", locale });
  }

  return (
    <main className="mx-auto flex w-full max-w-[var(--conteudo)] flex-1 flex-col gap-6 px-4 py-4 md:py-6 lg:px-6">
      <PageHeader
        title={t("newPage.title")}
        description={t("newPage.description")}
      />
      <GoalSubscriptionRequiredCard />
    </main>
  );
}
