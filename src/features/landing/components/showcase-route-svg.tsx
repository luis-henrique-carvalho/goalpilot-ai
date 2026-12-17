"use client";

import { useTranslations } from "next-intl";
import type { LoadMode, PresetKey } from "./showcase-route-panel";

const MILESTONES = ["m1", "m2", "m3", "m4"] as const;

interface ShowcaseRouteSvgProps {
  preset: PresetKey;
  loadMode: LoadMode;
}

/**
 * Hand-inked SVG milestone trajectory drawn directly on the ruled logbook page.
 */
export function ShowcaseRouteSvg({ preset, loadMode }: ShowcaseRouteSvgProps) {
  const t = useTranslations("Landing.showcase");

  return (
    <div>
      <p className="rotulo mb-2">{t("routeLabel")}</p>
      <svg
        viewBox="0 0 560 72"
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label={t("routeLabel")}
      >
        <path
          d="M 28 48 C 110 48, 128 34, 200 34"
          stroke="var(--acao)"
          strokeWidth="2.5"
          strokeDasharray="185"
          strokeDashoffset="calc((1 - var(--book-p, 1)) * 185)"
          fill="none"
        />
        <path
          d={
            loadMode === "tight"
              ? "M 200 34 C 280 34, 305 26, 380 24 C 445 22, 480 16, 532 14"
              : "M 200 34 C 275 34, 300 22, 376 20 C 440 18, 480 14, 532 12"
          }
          stroke={loadMode === "tight" ? "var(--fita)" : "var(--acao)"}
          strokeWidth="2"
          strokeDasharray="5 5"
          fill="none"
        />
        <circle cx="28" cy="48" r="5" fill="var(--acao)" />
        <circle cx="200" cy="34" r="6" fill="var(--fita)" />
        <circle
          cx="376"
          cy={loadMode === "tight" ? 24 : 20}
          r="5"
          fill="var(--superficie)"
          stroke="var(--acao)"
          strokeWidth="2"
        />
        <circle
          cx="532"
          cy={loadMode === "tight" ? 14 : 12}
          r="5"
          fill="var(--superficie)"
          stroke="var(--acao)"
          strokeWidth="2"
        />
      </svg>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {MILESTONES.map((mKey, index) => (
          <span
            key={mKey}
            className={
              index === 1
                ? "block font-mono text-[13px] font-semibold text-acao num"
                : "block font-mono text-[13px] text-tinta-3 num"
            }
          >
            {t(`presets.${preset}.milestones.${mKey}`)}
          </span>
        ))}
      </div>
    </div>
  );
}
