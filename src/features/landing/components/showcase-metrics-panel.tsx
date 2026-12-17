"use client";

import { TrendingUpIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { LoadMode, PresetKey } from "./showcase-route-panel";

interface ShowcaseMetricsPanelProps {
  preset: PresetKey;
  loadMode: LoadMode;
}

/**
 * Right open notebook page: practice frequency separated from comparable performance and margin check-in note.
 */
export function ShowcaseMetricsPanel({
  preset,
  loadMode,
}: ShowcaseMetricsPanelProps) {
  const t = useTranslations("Landing.showcase");

  return (
    <div className="flex h-full flex-col justify-between gap-8 border-t border-linha-forte p-6 sm:p-8 lg:border-t-0 lg:border-l lg:border-linha-forte lg:pl-10">
      <div className="flex flex-col gap-8">
        <div>
          <p className="rotulo">{t("frequencyHeading")}</p>
          <div className="mt-2 flex items-baseline justify-between gap-4">
            <span className="font-mono text-[39px] leading-none font-bold text-tinta num">
              {loadMode === "tight"
                ? "2 / 2 dias"
                : t(`presets.${preset}.frequencyValue`)}
            </span>
            <div className="flex items-center gap-2" aria-hidden="true">
              <span className="size-3 rounded-full bg-acao" />
              <span className="size-3 rounded-full bg-acao" />
              {loadMode === "normal" ? (
                <span
                  className={
                    preset === "ai"
                      ? "size-3 rounded-full border border-linha-forte bg-rebaixo"
                      : "size-3 rounded-full bg-acao"
                  }
                />
              ) : null}
            </div>
          </div>
          <p className="mt-1 text-base text-tinta-2">
            {t(`presets.${preset}.frequencyNote`)}
          </p>
        </div>

        <div className="border-y-2 border-linha-forte py-6">
          <p className="rotulo text-acao">{t("comparableHeading")}</p>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3">
            <span className="font-mono text-[49px] leading-none font-bold text-tinta num">
              {t(`presets.${preset}.comparableValue`)}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[13px] font-semibold text-ok num">
              <TrendingUpIcon className="size-4" aria-hidden="true" />
              <span>{t(`presets.${preset}.comparableDelta`)}</span>
            </span>
          </div>
          <p className="mt-2 text-base text-tinta-2">
            {t(`presets.${preset}.comparableLabel`)}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <p className="rotulo">{t("checkInHeading")}</p>
        <blockquote className="border-l-2 border-acao pl-4 text-base leading-[1.6] text-tinta italic">
          {t(`presets.${preset}.checkInQuote`)}
        </blockquote>
        <p className="pt-2 text-base font-medium text-tinta-2">
          {t(`presets.${preset}.checkInCoach`)}
        </p>
      </div>
    </div>
  );
}
