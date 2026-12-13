// shadcn-ignore: Server Component page composing Shadcn goal workspace and subscription gate
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { GoalCreationWorkspace } from "@/features/goals/components/goal-creation-workspace";
import { GoalSubscriptionRequiredCard } from "@/features/goals/components/goal-subscription-required-card";
import { getUserGoalsDashboardData } from "@/features/goals/server/goals-queries.server";
import { resolveAppLocale, routing } from "@/i18n/routing";
import { requireAuthenticatedSession } from "@/lib/auth/session.server";

/**
 * Resolves localized metadata for the protected `/goals/new` route.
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
 * Protected Learning Goal creation and Study Schedule setup route.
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
  const [{ studySchedule, entitlement }, t] = await Promise.all([
    getUserGoalsDashboardData(),
    getTranslations("Goals"),
  ]);

  return (
    <main className="flex flex-1 flex-col gap-6 px-4 py-4 md:py-6 lg:px-6">
      <PageHeader
        title={t("newPage.title")}
        description={t("newPage.description")}
      />

      {entitlement.isPro ? (
        <GoalCreationWorkspace initialStudySchedule={studySchedule} />
      ) : (
        <GoalSubscriptionRequiredCard />
      )}
    </main>
  );
}
