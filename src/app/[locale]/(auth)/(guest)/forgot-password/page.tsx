import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";
import { resolveAppLocale } from "@/i18n/routing";

/**
 * Resolves localized metadata for the forgot-password route.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: resolveAppLocale(locale),
    namespace: "Auth.forgotPassword",
  });

  return {
    title: t("title"),
    description: t("description"),
  };
}

/**
 * Localized guest-only forgot-password page.
 */
export default async function ForgotPasswordPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(resolveAppLocale(locale));

  return <ForgotPasswordForm />;
}
