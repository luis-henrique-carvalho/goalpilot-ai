"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useScrollProgress } from "../hooks/use-scroll-progress";

const WORKFLOW_STEPS = ["step1", "step2", "step3", "step4"] as const;

const WAYPOINT_COORDS = [
  { cx: 36, cy: 146 },
  { cx: 148, cy: 76 },
  { cx: 244, cy: 124 },
  { cx: 324, cy: 42 },
] as const;

/**
 * Scroll-driven cartographic workflow trail linking a sticky live route map to four sequential stations.
 */
export function LandingWorkflowTrail() {
  const tLanding = useTranslations("Landing");
  const sectionRef = useRef<HTMLElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const handleProgress = useCallback((progress: number) => {
    const nextIndex = Math.min(3, Math.floor(progress * 3.999));
    setActiveIndex((prev) => (prev === nextIndex ? prev : nextIndex));
  }, []);

  useScrollProgress(sectionRef, {
    startAt: 0.65,
    endAt: -0.12,
    cssVar: "--trail-p",
    reducedValue: 1,
    onProgress: handleProgress,
  });

  const activeStepKey = WORKFLOW_STEPS[activeIndex];

  return (
    <section
      ref={sectionRef}
      id="workflow"
      className="border-b border-linha bg-fundo py-16 md:py-24"
    >
      <div className="mx-auto grid w-full max-w-[72rem] grid-cols-1 items-start gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Coluna esquerda fixa: título + instrumento cartográfico animado pelo scroll */}
        <div className="flex flex-col gap-6 lg:sticky lg:top-24 lg:col-span-5">
          <div className="flex flex-col gap-3">
            <p className="font-mono text-[13px] font-semibold tracking-[0.06em] text-acao uppercase">
              {tLanding("steps.eyebrow")}
            </p>
            <h2 className="font-display text-[31px] font-bold tracking-tight text-tinta md:text-[39px]">
              {tLanding("steps.heading")}
              <span className="text-acao">.</span>
            </h2>
            <p className="max-w-[52ch] text-base text-tinta-2">
              {tLanding("steps.subtitle")}
            </p>
          </div>

          <div className="papel-grao overflow-hidden border border-linha-forte bg-superficie p-5">
            <div className="flex items-center justify-between gap-2 border-b border-linha pb-3">
              <span className="font-mono text-[13px] font-semibold text-acao uppercase">
                {tLanding("steps.activeStationLabel")} ·{" "}
                {tLanding(`steps.items.${activeStepKey}.number`)} / 04
              </span>
              <span className="font-mono text-[13px] font-semibold text-tinta">
                {tLanding(`steps.items.${activeStepKey}.title`)}
              </span>
            </div>

            <svg
              viewBox="0 0 360 184"
              className="mt-4 h-auto w-full"
              role="img"
              aria-label={tLanding("steps.heading")}
            >
              {/* Grade cartográfica de fundo */}
              <path
                d="M 0 46 H 360 M 0 92 H 360 M 0 138 H 360 M 90 0 V 184 M 180 0 V 184 M 270 0 V 184"
                stroke="var(--linha)"
                strokeWidth="1"
              />
              {/* Trilha pontilhada completa */}
              <path
                d="M 36 146 C 96 146, 98 76, 148 76 C 198 76, 198 124, 244 124 C 288 124, 294 42, 324 42"
                stroke="var(--linha-forte)"
                strokeWidth="2"
                strokeDasharray="5 5"
                fill="none"
              />
              {/* Trilha viva desenhada conforme o scroll */}
              <path
                d="M 36 146 C 96 146, 98 76, 148 76 C 198 76, 198 124, 244 124 C 288 124, 294 42, 324 42"
                stroke="var(--acao)"
                strokeWidth="3"
                strokeLinecap="round"
                pathLength="100"
                strokeDasharray="100"
                strokeDashoffset="calc((1 - var(--trail-p, 1)) * 100)"
                fill="none"
              />

              {WAYPOINT_COORDS.map((point, index) => {
                const isActive = index === activeIndex;
                const isReached = index <= activeIndex;
                return (
                  <g key={WORKFLOW_STEPS[index]}>
                    {isActive ? (
                      <circle
                        cx={point.cx}
                        cy={point.cy}
                        r="13"
                        fill="var(--acao-suave)"
                        stroke="var(--fita)"
                        strokeWidth="1.5"
                      />
                    ) : null}
                    <circle
                      cx={point.cx}
                      cy={point.cy}
                      r={isActive ? "6" : "5"}
                      fill={
                        isActive
                          ? "var(--fita)"
                          : isReached
                            ? "var(--acao)"
                            : "var(--superficie)"
                      }
                      stroke={isReached ? "var(--acao)" : "var(--linha-forte)"}
                      strokeWidth="2"
                    />
                    <text
                      x={point.cx}
                      y={point.cy + (index === 0 || index === 2 ? 22 : -14)}
                      textAnchor="middle"
                      fill={isActive ? "var(--tinta)" : "var(--tinta-3)"}
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="var(--font-mono)"
                    >
                      0{index + 1}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Coluna direita: 4 estações ancoradas diretamente sobre o trilho vertical */}
        <ol className="relative flex flex-col gap-6 pl-8 sm:pl-10 lg:col-span-7">
          <div
            aria-hidden="true"
            className="absolute top-6 bottom-6 left-[11px] w-[2px] bg-linha"
          />
          <div
            aria-hidden="true"
            style={{
              transform: "scaleY(var(--trail-p, 1))",
              transformOrigin: "top",
            }}
            className="absolute top-6 bottom-6 left-[11px] w-[2px] bg-acao"
          />

          {WORKFLOW_STEPS.map((stepKey, index) => {
            const isActive = index === activeIndex;
            const isReached = index <= activeIndex;

            return (
              <li key={stepKey} className="relative">
                <span
                  aria-hidden="true"
                  className={
                    isActive
                      ? "absolute top-7 -left-[32px] flex size-6 items-center justify-center rounded-full border-2 border-fita bg-superficie font-mono text-[11px] font-bold text-fita sm:-left-[40px]"
                      : isReached
                        ? "absolute top-7 -left-[32px] flex size-6 items-center justify-center rounded-full border border-acao bg-acao font-mono text-[11px] font-bold text-acao-texto sm:-left-[40px]"
                        : "absolute top-7 -left-[32px] flex size-6 items-center justify-center rounded-full border border-linha-forte bg-superficie font-mono text-[11px] font-semibold text-tinta-3 sm:-left-[40px]"
                  }
                >
                  {index + 1}
                </span>

                <div
                  className={
                    isActive
                      ? "border border-linha-forte bg-superficie p-6 transition-colors duration-200 sm:p-7"
                      : "border border-linha bg-fundo p-6 transition-colors duration-200 sm:p-7"
                  }
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-[25px] font-semibold text-tinta">
                      {tLanding(`steps.items.${stepKey}.title`)}
                    </h3>
                    <span
                      className={
                        isActive
                          ? "font-mono text-[13px] font-semibold text-acao num"
                          : "font-mono text-[13px] text-tinta-3 num"
                      }
                    >
                      {tLanding(`steps.items.${stepKey}.number`)}
                    </span>
                  </div>
                  <p className="mt-2 max-w-[58ch] text-base text-tinta-2">
                    {tLanding(`steps.items.${stepKey}.description`)}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
