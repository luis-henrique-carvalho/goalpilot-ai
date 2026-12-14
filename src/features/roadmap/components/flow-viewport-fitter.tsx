"use client";

import { useEffect } from "react";
import { useReactFlow } from "@xyflow/react";

export function FlowViewportFitter({ triggerKey }: { triggerKey: string }) {
  const { fitView } = useReactFlow();
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const duration = window.matchMedia?.("(prefers-reduced-motion: reduce)")
        .matches
        ? 0
        : 240;
      fitView({ padding: 0.24, duration, maxZoom: 1.05 });
    });
    return () => window.cancelAnimationFrame(id);
  }, [fitView, triggerKey]);
  return null;
}
