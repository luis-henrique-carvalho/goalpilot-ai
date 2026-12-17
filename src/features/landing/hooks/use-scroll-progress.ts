"use client";

import { useEffect, type RefObject } from "react";

interface ScrollProgressOptions {
  /** Viewport fraction where progress starts (0 = top, 1 = bottom). */
  startAt?: number;
  /** Viewport fraction where progress reaches 1. */
  endAt?: number;
  /** CSS custom property updated directly on the target element. */
  cssVar: string;
  /** Default value when reduced motion is preferred. */
  reducedValue?: number;
  /** Optional callback fired when progress updates. */
  onProgress?: (progress: number) => void;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * Tracks an element's scroll progress through the viewport at 60fps via CSS custom properties,
 * disabling motion immediately when `prefers-reduced-motion: reduce` is active.
 */
export function useScrollProgress(
  ref: RefObject<HTMLElement | null>,
  {
    startAt = 0.92,
    endAt = 0.45,
    cssVar,
    reducedValue = 1,
    onProgress,
  }: ScrollProgressOptions,
) {
  useEffect(() => {
    const node = ref.current;
    if (!node) {
      return;
    }

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mediaQuery.matches) {
      node.style.setProperty(cssVar, String(reducedValue));
      onProgress?.(reducedValue);
      return;
    }

    let frameId = 0;

    function measure() {
      frameId = 0;
      const el = ref.current;
      if (!el) {
        return;
      }
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const startPx = vh * startAt;
      const endPx = vh * endAt;
      const span = startPx - endPx;
      const raw = span === 0 ? 1 : (startPx - rect.top) / span;
      const progress = clamp01(raw);
      el.style.setProperty(cssVar, progress.toFixed(4));
      onProgress?.(progress);
    }

    function schedule() {
      if (!frameId) {
        frameId = window.requestAnimationFrame(measure);
      }
    }

    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frameId) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [ref, startAt, endAt, cssVar, reducedValue, onProgress]);
}
