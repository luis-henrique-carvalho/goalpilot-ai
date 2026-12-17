import { ArrowRightIcon } from "lucide-react";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getConfiguredTrialDays } from "@/features/billing/billing.plans";
import { PricingSection } from "@/features/billing/components/pricing-section";
import { LandingFooter } from "@/features/landing/components/landing-footer";
import { LandingFrieze } from "@/features/landing/components/landing-frieze";
import { LandingHeader } from "@/features/landing/components/landing-header";
import { LandingHero } from "@/features/landing/components/landing-hero";
import { LandingComparison } from "@/features/landing/components/landing-method";
import { LandingShowcase } from "@/features/landing/components/landing-showcase";
import { LandingWorkflowTrail } from "@/features/landing/components/landing-workflow-trail";
import { loadMessages, pickMessages } from "@/i18n/messages";
import { Link } from "@/i18n/navigation";
import { resolveAppLocale } from "@/i18n/routing";
import { getCurrentSession } from "@/lib/auth/session.server";
import { getAppConfig } from "@/lib/shared/app-config";

/**
 * Localized landing page entry route rendered inside the [locale] layout.
 */
export default async function LocaleHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const resolvedLocale = resolveAppLocale(locale);
  setRequestLocale(resolvedLocale);

  const [tLanding, allMessages, session] = await Promise.all([
    getTranslations("Landing"),
    loadMessages(resolvedLocale),
    getCurrentSession(),
  ]);
  const trialDays = getConfiguredTrialDays();
  const appName = getAppConfig().name;

  return (
    <div className="flex min-h-dvh flex-col bg-fundo text-tinta">
      <LandingHeader />

      <main className="flex-1">
        <LandingHero />
        <LandingFrieze />
        <NextIntlClientProvider
          locale={resolvedLocale}
          messages={pickMessages(allMessages, ["Landing"])}
        >
          <LandingShowcase />
          <LandingWorkflowTrail />
        </NextIntlClientProvider>
        <LandingComparison />

        <PricingSection
          trialDays={trialDays}
          isAuthenticated={Boolean(session)}
        />

        {/* Chamada final de ponta a ponta com borda rasgada em --acao */}
        <section className="papel-rasgado bg-acao pt-16 pb-16 text-acao-texto md:pt-24 md:pb-24">
          <div className="mx-auto flex w-full max-w-[72rem] flex-col items-start justify-between gap-8 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
            <div className="flex max-w-2xl flex-col gap-3">
              <p className="font-mono text-[13px] font-semibold tracking-[0.06em] text-acao-texto uppercase">
                — {tLanding("cta.eyebrow")}
              </p>
              <h2 className="font-display text-[31px] font-bold tracking-tight text-acao-texto md:text-[39px]">
                {tLanding("cta.title")}.
              </h2>
              <p className="max-w-[66ch] text-base text-acao-texto">
                {tLanding("cta.description", { appName })}
              </p>
            </div>
            <Link
              href="/sign-up"
              className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-[var(--r-controle)] bg-superficie px-6 text-base font-semibold text-tinta transition-colors duration-150 hover:bg-rebaixo"
            >
              <span>{tLanding("cta.button")}</span>
              <ArrowRightIcon className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
