"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useScrollProgress } from "../hooks/use-scroll-progress";
import { ShowcaseMetricsPanel } from "./showcase-metrics-panel";
import {
  ShowcaseRoutePanel,
  type DecisionState,
  type LoadMode,
  type PresetKey,
} from "./showcase-route-panel";

const PRESETS: readonly PresetKey[] = ["english", "ai", "photo"];

/**
 * Interactive open two-page logbook spread that unfolds smoothly on scroll and traces its route ink.
 */
export function LandingShowcase() {
  const t = useTranslations("Landing.showcase");
  const spreadRef = useRef<HTMLDivElement>(null);
  const [preset, setPreset] = useState<PresetKey>("english");
  const [customGoal, setCustomGoal] = useState("");
  const [loadMode, setLoadMode] = useState<LoadMode>("normal");
  const [decision, setDecision] = useState<DecisionState>("pending");

  useScrollProgress(spreadRef, {
    startAt: 0.96,
    endAt: 0.54,
    cssVar: "--book-p",
    reducedValue: 1,
  });

  const activeTitle = customGoal.trim() || t(`presets.${preset}.goalTitle`);

  function handleSelectPreset(nextPreset: PresetKey) {
    setPreset(nextPreset);
    setDecision("pending");
  }

  function handleSwitchLoad(nextLoad: LoadMode) {
    setLoadMode(nextLoad);
    setDecision("pending");
  }

  return (
    <section
      id="vitrine"
      className="papel-pauta border-b border-linha py-16 md:py-24"
    >
      <div className="mx-auto flex w-full max-w-[72rem] flex-col gap-10 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 lg:max-w-2xl">
          <p className="font-mono text-[13px] font-semibold tracking-[0.06em] text-acao uppercase">
            {t("eyebrow")}
          </p>
          <h2 className="font-display text-[31px] font-bold tracking-tight text-tinta md:text-[39px]">
            {t("heading")}
            <span className="text-acao">.</span>
          </h2>
          <p className="max-w-[66ch] text-base text-tinta-2">{t("subtitle")}</p>
        </div>

        <div ref={spreadRef} className="caderno-palco flex flex-col">
          {/* Marcadores de fichário colados no topo do caderno */}
          <div
            role="tablist"
            aria-label={t("eyebrow")}
            className="flex flex-wrap items-end gap-1 pl-0 sm:pl-4"
          >
            {PRESETS.map((key) => {
              const selected = preset === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => handleSelectPreset(key)}
                  className={
                    selected
                      ? "relative z-20 -mb-px inline-flex min-h-11 items-center border border-b-0 border-linha-forte border-t-2 border-t-acao bg-superficie px-5 font-mono text-[13px] font-semibold text-acao transition-colors duration-150"
                      : "inline-flex min-h-11 items-center border border-linha bg-fundo px-4 font-mono text-[13px] font-medium text-tinta-2 transition-colors duration-150 hover:bg-superficie hover:text-tinta"
                  }
                >
                  {t(`presets.${key}.tab`)}
                </button>
              );
            })}
          </div>

          {/* Caderno aberto que se desdobra com o scroll ao redor da lombada */}
          <div className="caderno-miolo caderno-pautado papel-grao relative overflow-hidden border border-linha-forte shadow-[var(--sombra-alta)]">
            <div
              aria-hidden="true"
              className="caderno-lombada pointer-events-none absolute inset-y-0 left-[58.3333%] z-10 hidden w-8 -translate-x-1/2 lg:block"
            />
            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12">
              <div className="caderno-pagina-esq lg:col-span-7">
                <ShowcaseRoutePanel
                  preset={preset}
                  customGoal={customGoal}
                  activeTitle={activeTitle}
                  loadMode={loadMode}
                  decision={decision}
                  onCustomGoalChange={setCustomGoal}
                  onLoadChange={handleSwitchLoad}
                  onDecisionChange={setDecision}
                />
              </div>
              <div className="caderno-pagina-dir lg:col-span-5">
                <ShowcaseMetricsPanel preset={preset} loadMode={loadMode} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
