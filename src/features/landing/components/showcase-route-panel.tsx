"use client";

import { CheckIcon, RotateCcwIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { ShowcaseRouteSvg } from "./showcase-route-svg";

export type PresetKey = "english" | "ai" | "photo";
export type LoadMode = "normal" | "tight";
export type DecisionState = "pending" | "approved" | "kept";

const SESSIONS = ["s1", "s2", "s3"] as const;

interface ShowcaseRoutePanelProps {
  preset: PresetKey;
  customGoal: string;
  activeTitle: string;
  loadMode: LoadMode;
  decision: DecisionState;
  onCustomGoalChange: (value: string) => void;
  onLoadChange: (next: LoadMode) => void;
  onDecisionChange: (next: DecisionState) => void;
}

/**
 * Left open notebook page: handwritten-style goal input on ruled paper, SVG route, and weekly tasks.
 */
export function ShowcaseRoutePanel({
  preset,
  customGoal,
  activeTitle,
  loadMode,
  decision,
  onCustomGoalChange,
  onLoadChange,
  onDecisionChange,
}: ShowcaseRoutePanelProps) {
  const t = useTranslations("Landing.showcase");

  return (
    <div className="flex h-full flex-col justify-between gap-8 p-6 sm:p-8 lg:pr-10">
      <div className="flex flex-col gap-6">
        {/* Linha da meta escrita direto na pauta */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              id="showcase-custom-goal-label"
              className="font-mono text-[13px] font-semibold tracking-[0.06em] text-acao uppercase"
            >
              {t("customGoalLabel")} · {t(`presets.${preset}.deadline`)}
            </span>
            {customGoal.trim() ? (
              <button
                type="button"
                onClick={() => onCustomGoalChange("")}
                className="inline-flex min-h-11 items-center gap-1.5 px-2 font-mono text-[13px] font-medium text-acao hover:underline"
              >
                <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                <span>{t("resetGoal")}</span>
              </button>
            ) : (
              <span className="font-mono text-[13px] text-tinta-3 num">
                {loadMode === "normal" ? "150 min / sem" : "90 min / sem"}
              </span>
            )}
          </div>

          <input
            id="showcase-custom-goal"
            aria-labelledby="showcase-custom-goal-label"
            type="text"
            value={customGoal}
            onChange={(event) => onCustomGoalChange(event.target.value)}
            placeholder={t("customGoalPlaceholder")}
            maxLength={72}
            className="min-h-11 w-full border-b-2 border-dashed border-linha-forte bg-transparent py-1 font-display text-[25px] leading-[1.2] font-bold text-tinta placeholder:text-tinta-3/70 focus-visible:border-acao focus-visible:outline-none"
          />

          <p className="text-base text-tinta-2">
            <span className="font-semibold text-tinta">{activeTitle}</span>
            {" — "}
            {t(`presets.${preset}.finalProof`)}
          </p>
        </div>

        {/* Alternador de carga semanal */}
        <div className="flex flex-col gap-2 border-y border-linha py-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="font-mono text-[13px] font-semibold text-tinta-3 uppercase">
            {t("loadLabel")}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={loadMode === "normal"}
              onClick={() => onLoadChange("normal")}
              className={
                loadMode === "normal"
                  ? "inline-flex min-h-11 items-center border-b-2 border-acao px-3 font-mono text-[13px] font-semibold text-acao"
                  : "inline-flex min-h-11 items-center border-b-2 border-transparent px-3 font-mono text-[13px] font-medium text-tinta-2 hover:text-tinta"
              }
            >
              {t("loadNormal")}
            </button>
            <button
              type="button"
              aria-pressed={loadMode === "tight"}
              onClick={() => onLoadChange("tight")}
              className={
                loadMode === "tight"
                  ? "inline-flex min-h-11 items-center border-b-2 border-fita px-3 font-mono text-[13px] font-semibold text-fita"
                  : "inline-flex min-h-11 items-center border-b-2 border-transparent px-3 font-mono text-[13px] font-medium text-tinta-2 hover:text-tinta"
              }
            >
              {t("loadTight")}
            </button>
          </div>
        </div>

        <ShowcaseRouteSvg preset={preset} loadMode={loadMode} />

        {/* Lista pautada da semana */}
        <div className="flex flex-col">
          <p className="rotulo pb-2">{t("weekTasksLabel")}</p>
          <ul className="divide-y divide-linha border-t border-linha">
            {SESSIONS.map((sKey) => {
              const isDeferred = loadMode === "tight" && sKey === "s1";
              return (
                <li
                  key={sKey}
                  className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-baseline sm:gap-4"
                >
                  <span className="shrink-0 font-mono text-[13px] font-semibold text-tinta-2 uppercase sm:w-36 num">
                    {t(`presets.${preset}.sessions.${sKey}.day`)} ·{" "}
                    {t(`presets.${preset}.sessions.${sKey}.duration`)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={
                        isDeferred
                          ? "text-base font-medium text-tinta-3 line-through decoration-fita decoration-2"
                          : "text-base font-semibold text-tinta"
                      }
                    >
                      {t(`presets.${preset}.sessions.${sKey}.title`)}
                    </p>
                    <p className="text-base text-tinta-2">
                      {isDeferred
                        ? `${t("movedTag")} — ${t(`presets.${preset}.sessions.${sKey}.reason`)}`
                        : t(`presets.${preset}.sessions.${sKey}.reason`)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Nota de revisão do coach quando a semana aperta */}
      {loadMode === "tight" ? (
        <div className="border-t-2 border-fita bg-fundo/85 p-4 sm:p-5">
          <p className="font-mono text-[13px] font-semibold text-fita uppercase">
            {t("adaptationBadge")}
          </p>
          <p className="mt-1 text-base text-tinta">
            {t(`presets.${preset}.adaptationSummary`)}
          </p>
          {decision === "pending" ? (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onDecisionChange("approved")}
                className="inline-flex min-h-11 items-center gap-2 rounded-[var(--r-controle)] bg-acao px-4 text-base font-semibold text-acao-texto transition-colors duration-150 hover:bg-acao-forte"
              >
                <CheckIcon className="size-4" aria-hidden="true" />
                <span>{t("approveButton")}</span>
              </button>
              <button
                type="button"
                onClick={() => onDecisionChange("kept")}
                className="inline-flex min-h-11 items-center rounded-[var(--r-controle)] border border-linha-forte bg-superficie px-4 text-base font-medium text-tinta transition-colors duration-150 hover:bg-rebaixo"
              >
                {t("keepButton")}
              </button>
            </div>
          ) : (
            <p className="mt-3 font-mono text-[13px] font-semibold text-ok">
              {decision === "approved" ? t("approvedStatus") : t("keptStatus")}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
