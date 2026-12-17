"use client";

import { useRef, type ReactNode } from "react";
import { useScrollProgress } from "../hooks/use-scroll-progress";

interface HeroScrollLayerProps {
  children: ReactNode;
}

/**
 * Single-layer scroll depth wrapper for the hero desk illustration.
 */
export function HeroScrollLayer({ children }: HeroScrollLayerProps) {
  const ref = useRef<HTMLDivElement>(null);

  useScrollProgress(ref, {
    startAt: 0,
    endAt: -0.6,
    cssVar: "--hero-p",
    reducedValue: 0,
  });

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
    >
      {children}
    </div>
  );
}
