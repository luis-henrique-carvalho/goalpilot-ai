// shadcn-ignore: thin App Router wrapper delegating to VerifyEmailCard
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { VerifyEmailCard } from "@/features/auth/components/verify-email-card";
import { resolveAppLocale } from "@/i18n/routing";

/**
 * Resolves localized metadata for the verify-email route.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: resolveAppLocale(locale),
    namespace: "Auth.verifyEmail",
  });

  return {
    title: t("title"),
    description: t("description"),
  };
}

/**
 * Localized verify-email page, remaining accessible after auto-sign-in verification.
 */
export default async function VerifyEmailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale }, resolvedSearch] = await Promise.all([
    params,
    searchParams,
  ]);
  setRequestLocale(resolveAppLocale(locale));

  const email =
    typeof resolvedSearch.email === "string" ? resolvedSearch.email : undefined;
  const verified =
    resolvedSearch.verified === "1" || resolvedSearch.verified === "true";
  const token =
    typeof resolvedSearch.token === "string" ? resolvedSearch.token : undefined;
  const errorCode =
    typeof resolvedSearch.error === "string" ? resolvedSearch.error : undefined;

  return (
    <VerifyEmailCard
      email={email}
      verified={verified}
      token={token}
      errorCode={errorCode}
    />
  );
}
