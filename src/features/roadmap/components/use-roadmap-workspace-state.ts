"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { StudyScheduleDTO } from "@/features/goals/goals.schemas";
import { useRoadmapActions } from "@/features/roadmap/hooks/use-roadmap-actions";
import { useRoadmapCoach } from "@/features/roadmap/hooks/use-roadmap-coach";
import { deriveRoadmapMetrics } from "@/features/roadmap/roadmap-metrics";
import type {
  RoadmapContent,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import type { AppLocale } from "@/i18n/routing";
import { useRoadmapRefresh } from "./use-roadmap-refresh";

function resolveRoadmapLayers(
  proposal: RoadmapProposalDTO | null,
  activeRoadmap: RoadmapProposalDTO | null,
  localOverride: RoadmapProposalDTO | null,
) {
  const serverActive = activeRoadmap ?? (proposal?.isActive ? proposal : null);
  const serverPreview =
    !serverActive && proposal?.status === "completed" && !proposal.isActive
      ? proposal
      : null;
  const serverGeneration =
    !serverActive &&
    (proposal?.status === "pending" || proposal?.status === "failed")
      ? proposal
      : null;
  const baseDisplayed = serverActive ?? serverPreview;
  const displayedRoadmap =
    baseDisplayed && localOverride?.id === baseDisplayed.id
      ? localOverride
      : baseDisplayed;

  return {
    serverActive,
    serverPreview,
    serverGeneration,
    displayedRoadmap,
    isPreview: Boolean(!serverActive && serverPreview),
    isPending: serverGeneration?.status === "pending",
  };
}

function useInitialSessionSync(params: {
  initialSessionId: string | null;
  displayedRoadmap: RoadmapProposalDTO | null;
  isPreview: boolean;
  isPro: boolean;
  ensureSessionDetail: ReturnType<
    typeof useRoadmapActions
  >["ensureSessionDetail"];
  mergeEnrichedChallenge: (c: RoadmapContent["challenges"][number]) => void;
  setOpenSessionId: (id: string | null) => void;
}) {
  const hydratedInitialRef = useRef<string | null>(null);
  const {
    initialSessionId,
    displayedRoadmap,
    isPreview,
    isPro,
    ensureSessionDetail,
    mergeEnrichedChallenge,
    setOpenSessionId,
  } = params;

  useEffect(() => {
    if (!initialSessionId || hydratedInitialRef.current === initialSessionId) {
      return;
    }
    hydratedInitialRef.current = initialSessionId;
    setOpenSessionId(initialSessionId);
    if (!displayedRoadmap || isPreview || !isPro) return;
    const target = displayedRoadmap.challenges.find(
      (c) => c.id === initialSessionId,
    );
    if (target && target.jitGenerated === false) {
      void ensureSessionDetail(initialSessionId, mergeEnrichedChallenge);
    }
  }, [
    displayedRoadmap,
    ensureSessionDetail,
    initialSessionId,
    isPreview,
    isPro,
    mergeEnrichedChallenge,
    setOpenSessionId,
  ]);
}

function useSessionRunner(params: {
  initialSessionId: string | null;
  displayedRoadmap: RoadmapProposalDTO | null;
  isPreview: boolean;
  isPro: boolean;
  actions: ReturnType<typeof useRoadmapActions>;
  setDrawerMilestoneId: (id: string | null) => void;
  setLocalOverride: React.Dispatch<
    React.SetStateAction<RoadmapProposalDTO | null>
  >;
}) {
  const [openSessionId, setOpenSessionId] = useState<string | null>(
    params.initialSessionId,
  );
  const {
    initialSessionId,
    displayedRoadmap,
    isPreview,
    isPro,
    actions,
    setDrawerMilestoneId,
    setLocalOverride,
  } = params;

  const mergeEnrichedChallenge = useCallback(
    (enriched: RoadmapContent["challenges"][number]) => {
      setLocalOverride((prev) => {
        const base = prev ?? displayedRoadmap;
        if (!base) return prev;
        return {
          ...base,
          challenges: base.challenges.map((c) =>
            c.id === enriched.id ? enriched : c,
          ),
        };
      });
    },
    [displayedRoadmap, setLocalOverride],
  );

  const openSession = useCallback(
    (sessionId: string) => {
      if (!displayedRoadmap || isPreview) return;
      const target = displayedRoadmap.challenges.find(
        (c) => c.id === sessionId,
      );
      if (!target) return;
      setDrawerMilestoneId(null);
      actions.setJitError(null);
      actions.setError(null);
      setOpenSessionId(sessionId);
      if (target.jitGenerated === false && isPro) {
        void actions.ensureSessionDetail(sessionId, mergeEnrichedChallenge);
      }
    },
    [
      actions,
      displayedRoadmap,
      isPreview,
      isPro,
      mergeEnrichedChallenge,
      setDrawerMilestoneId,
    ],
  );

  useInitialSessionSync({
    initialSessionId,
    displayedRoadmap,
    isPreview,
    isPro,
    ensureSessionDetail: actions.ensureSessionDetail,
    mergeEnrichedChallenge,
    setOpenSessionId,
  });

  return {
    openSessionId,
    setOpenSessionId,
    mergeEnrichedChallenge,
    openSession,
  };
}

/** Coordinates RoadmapWorkspace client state, JIT session hydration, and mutations. */
export function useRoadmapWorkspaceState(params: {
  goalId: string;
  locale: AppLocale;
  proposal: RoadmapProposalDTO | null;
  activeRoadmap: RoadmapProposalDTO | null;
  schedule: StudyScheduleDTO | null;
  localToday: string | null;
  isPro: boolean;
  initialSessionId: string | null;
}) {
  const [drawerMilestoneId, setDrawerMilestoneId] = useState<string | null>(
    null,
  );
  const [finalProofOpen, setFinalProofOpen] = useState(false);
  const [localOverride, setLocalOverride] = useState<RoadmapProposalDTO | null>(
    null,
  );
  const [highlightedIds, setHighlightedIds] = useState<string[]>([]);

  const layers = resolveRoadmapLayers(
    params.proposal,
    params.activeRoadmap,
    localOverride,
  );
  useRoadmapRefresh(layers.isPending, params.schedule, params.localToday);

  const coach = useRoadmapCoach({
    goalId: params.goalId,
    locale: params.locale,
  });
  const actions = useRoadmapActions({
    goalId: params.goalId,
    locale: params.locale,
    selected: layers.serverPreview,
    onApproved: () => {
      setLocalOverride(null);
      setHighlightedIds([]);
      coach.resetCoach();
    },
  });

  const metrics = useMemo(
    () =>
      layers.displayedRoadmap
        ? deriveRoadmapMetrics(layers.displayedRoadmap)
        : deriveRoadmapMetrics({
            milestones: [],
            challenges: [],
            progressDayIndex: 0,
          }),
    [layers.displayedRoadmap],
  );

  const sessionRunner = useSessionRunner({
    initialSessionId: params.initialSessionId,
    displayedRoadmap: layers.displayedRoadmap,
    isPreview: layers.isPreview,
    isPro: params.isPro,
    actions,
    setDrawerMilestoneId,
    setLocalOverride,
  });

  return {
    ...layers,
    ...sessionRunner,
    metrics,
    coach,
    actions,
    drawerMilestoneId,
    setDrawerMilestoneId,
    finalProofOpen,
    setFinalProofOpen,
    setLocalOverride,
    highlightedIds,
    setHighlightedIds,
  };
}
