import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SignUpForm } from "@/features/auth/components/sign-up-form";
import { resolveAppLocale } from "@/i18n/routing";

/**
 * Resolves localized metadata for the sign-up route.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: resolveAppLocale(locale),
    namespace: "Auth.signUp",
  });

  return {
    title: t("title"),
    description: t("description"),
  };
}

/**
 * Localized guest-only sign-up page.
 */
export default async function SignUpPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(resolveAppLocale(locale));

  return <SignUpForm />;
}
