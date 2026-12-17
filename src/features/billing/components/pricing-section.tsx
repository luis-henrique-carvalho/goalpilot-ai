"use client";

import { useState } from "react";
import { ArrowRightIcon, CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { BillingInterval } from "@/features/billing/billing.schemas";
import { Link } from "@/i18n/navigation";

interface PricingSectionProps {
  trialDays: number;
  isAuthenticated: boolean;
}

const FREE_FEATURE_KEYS = ["f1", "f2", "f3"] as const;
const PRO_FEATURE_KEYS = ["f1", "f2", "f3"] as const;

/**
 * Editorial ledger pricing table comparing Free and Pro without generic SaaS boxes.
 */
export function PricingSection({
  trialDays,
  isAuthenticated,
}: PricingSectionProps) {
  const t = useTranslations("Billing");
  const [interval, setInterval] = useState<BillingInterval>("month");

  const ctaHref = isAuthenticated ? "/billing" : "/sign-up";
  const proPrice =
    interval === "month"
      ? t("plans.pro.priceMonthly")
      : t("plans.pro.priceAnnual");
  const proPeriod =
    interval === "month"
      ? t("plans.pro.periodMonth")
      : t("plans.pro.periodYear");

  function renderProStatus() {
    if (trialDays > 0) {
      return (
        <span className="font-mono text-[13px] font-semibold text-acao uppercase">
          {t("plans.pro.trialBadge", { days: trialDays })}
        </span>
      );
    }
    if (interval === "year") {
      return (
        <span className="font-mono text-[13px] font-semibold text-ok uppercase">
          {t("plans.pro.annualSavings")}
        </span>
      );
    }
    return null;
  }

  return (
    <section id="pricing" className="bg-fundo py-16 md:py-24">
      <div className="mx-auto flex w-full max-w-[72rem] flex-col gap-10 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div className="flex max-w-2xl flex-col gap-3">
            <p className="font-mono text-[13px] font-semibold tracking-[0.06em] text-acao uppercase">
              — {t("pricing.badge")}
            </p>
            <h2 className="font-display text-[31px] font-bold tracking-tight text-tinta md:text-[39px]">
              {t("pricing.heading")}
              <span className="text-acao">.</span>
            </h2>
            <p className="max-w-[66ch] text-base text-tinta-2">
              {t("pricing.subtitle")}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={t("pricing.badge")}
            className="flex items-center border-b border-linha-forte"
          >
            <button
              type="button"
              role="tab"
              aria-selected={interval === "month"}
              onClick={() => setInterval("month")}
              className={
                interval === "month"
                  ? "min-h-11 border-b-2 border-acao px-4 font-mono text-[13px] font-semibold text-acao"
                  : "min-h-11 border-b-2 border-transparent px-4 font-mono text-[13px] font-medium text-tinta-2 hover:text-tinta"
              }
            >
              {t("billingToggle.monthly")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={interval === "year"}
              onClick={() => setInterval("year")}
              className={
                interval === "year"
                  ? "min-h-11 border-b-2 border-acao px-4 font-mono text-[13px] font-semibold text-acao"
                  : "min-h-11 border-b-2 border-transparent px-4 font-mono text-[13px] font-medium text-tinta-2 hover:text-tinta"
              }
            >
              {t("billingToggle.annual")}
            </button>
          </div>
        </div>

        {/* Folha dupla aberta de assinatura dividida por fio vertical */}
        <div className="grid grid-cols-1 divide-y divide-linha-forte border-y-2 border-linha-forte bg-superficie lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          <div className="flex flex-col justify-between gap-8 p-6 sm:p-8 lg:col-span-5">
            <div className="flex flex-col gap-6">
              <div>
                <h3 className="font-display text-[25px] font-semibold text-tinta">
                  {t("plans.free.name")}
                </h3>
                <p className="mt-1 text-base text-tinta-2">
                  {t("plans.free.description")}
                </p>
              </div>

              <div className="flex items-baseline gap-2 border-y border-linha py-4">
                <span className="font-mono text-[39px] font-semibold text-tinta num">
                  {t("plans.free.priceMonthly")}
                </span>
                <span className="text-base text-tinta-3">
                  {t("plans.free.period")}
                </span>
              </div>

              <ul className="flex flex-col gap-3 text-base text-tinta-2">
                {FREE_FEATURE_KEYS.map((key) => (
                  <li key={key} className="flex items-start gap-3">
                    <CheckIcon
                      className="mt-1 size-4 shrink-0 text-ok"
                      aria-hidden="true"
                    />
                    <span>{t(`plans.free.features.${key}`)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href={ctaHref}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-[var(--r-controle)] border border-linha-forte bg-fundo px-5 text-base font-medium text-tinta transition-colors duration-150 hover:bg-rebaixo"
            >
              {isAuthenticated
                ? t("plans.free.ctaAuth")
                : t("plans.free.ctaGuest")}
            </Link>
          </div>

          <div className="flex flex-col justify-between gap-8 border-t-4 border-t-acao p-6 sm:p-8 lg:col-span-7 lg:border-t-0">
            <div className="flex flex-col gap-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-[25px] font-semibold text-tinta">
                    {t("plans.pro.name")}
                  </h3>
                  <p className="mt-1 text-base text-tinta-2">
                    {t("plans.pro.description")}
                  </p>
                </div>
                {renderProStatus()}
              </div>

              <div className="flex items-baseline gap-2 border-y border-linha py-4">
                <span className="font-mono text-[49px] font-semibold text-tinta num">
                  {proPrice}
                </span>
                <span className="text-base text-tinta-3">{proPeriod}</span>
              </div>

              <ul className="flex flex-col gap-3 text-base text-tinta-2">
                {PRO_FEATURE_KEYS.map((key) => (
                  <li key={key} className="flex items-start gap-3">
                    <CheckIcon
                      className="mt-1 size-4 shrink-0 text-ok"
                      aria-hidden="true"
                    />
                    <span>{t(`plans.pro.features.${key}`)}</span>
                  </li>
                ))}
              </ul>

              {trialDays > 0 ? (
                <p className="text-base text-tinta-2">
                  {t("plans.pro.trialEligibleNote", { days: trialDays })}
                </p>
              ) : null}
            </div>

            <Link
              href={ctaHref}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[var(--r-controle)] bg-acao px-6 text-base font-semibold text-acao-texto transition-colors duration-150 hover:bg-acao-forte"
            >
              <span>
                {isAuthenticated
                  ? t("plans.pro.ctaAuth")
                  : t("plans.pro.ctaGuest")}
              </span>
              <ArrowRightIcon className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
