"use client";

import { useCallback, useState, useTransition } from "react";
import type {
  RoadmapContent,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import {
  approveRoadmapAction,
  completeSessionAction,
  ensureSessionDetailAction,
  generateRoadmapAction,
  recordFinalProofAction,
} from "@/features/roadmap/server/roadmap.actions";
import { useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

export type RoadmapActionErrorKey =
  | "requestError"
  | "subscriptionError"
  | "jitError"
  | "approvalStaleWeek"
  | "approvalCapacityExceeded"
  | "approvalInvalidRoadmap"
  | "approvalNotReady"
  | "approvalNotFound"
  | "approvalUnauthorized"
  | "approvalError";

type Result = { ok: true } | { ok: false; errorCode: string };

function approvalError(code: string): RoadmapActionErrorKey {
  switch (code) {
    case "STALE_WEEK":
      return "approvalStaleWeek";
    case "CAPACITY_EXCEEDED":
      return "approvalCapacityExceeded";
    case "INVALID_ROADMAP":
    case "INVALID_INPUT":
      return "approvalInvalidRoadmap";
    case "NOT_READY":
      return "approvalNotReady";
    case "NOT_FOUND":
      return "approvalNotFound";
    case "UNAUTHORIZED":
      return "approvalUnauthorized";
    case "FORBIDDEN":
      return "subscriptionError";
    default:
      return "approvalError";
  }
}

function useRoadmapMutation() {
  const router = useRouter();
  const [isSubmitting, startTransition] = useTransition();
  const [error, setError] = useState<RoadmapActionErrorKey | null>(null);

  function run<T extends Result>(
    task: () => Promise<T>,
    fallback: RoadmapActionErrorKey,
    onSuccess?: (result: T) => void,
    approval = false,
  ) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await task();
        if (!result.ok && result.errorCode !== "IN_PROGRESS") {
          setError(
            approval
              ? approvalError(result.errorCode)
              : result.errorCode === "FORBIDDEN"
                ? "subscriptionError"
                : fallback,
          );
          return;
        }
        if (result.ok) onSuccess?.(result);
        router.refresh();
      } catch {
        setError(fallback);
      }
    });
  }

  return { router, isSubmitting, error, setError, run };
}

function useJitDetailLoader(
  goalId: string,
  router: ReturnType<typeof useRouter>,
) {
  const [enrichingSessionId, setEnrichingSessionId] = useState<string | null>(
    null,
  );
  const [jitError, setJitError] = useState<RoadmapActionErrorKey | null>(null);

  const ensureSessionDetail = useCallback(
    async (
      challengeId: string,
      onSuccess?: (challenge: RoadmapContent["challenges"][number]) => void,
    ) => {
      setJitError(null);
      setEnrichingSessionId(challengeId);
      try {
        const res = await ensureSessionDetailAction({ goalId, challengeId });
        if (!res.ok) {
          setJitError(
            res.errorCode === "FORBIDDEN" ? "subscriptionError" : "jitError",
          );
          return false;
        }
        onSuccess?.(res.challenge);
        router.refresh();
        return true;
      } catch {
        setJitError("jitError");
        return false;
      } finally {
        setEnrichingSessionId((current) =>
          current === challengeId ? null : current,
        );
      }
    },
    [goalId, router],
  );

  return { enrichingSessionId, jitError, setJitError, ensureSessionDetail };
}

type UseRoadmapActionsParams = {
  goalId: string;
  locale: AppLocale;
  selected: RoadmapProposalDTO | null;
  onApproved: () => void;
};

/** Encapsulates roadmap generation, preview approval, JIT enrichment, session completion, and final proof mutations. */
export function useRoadmapActions({
  goalId,
  locale,
  selected,
  onApproved,
}: UseRoadmapActionsParams) {
  const { router, isSubmitting, error, setError, run } = useRoadmapMutation();
  const jit = useJitDetailLoader(goalId, router);

  const generate = useCallback(() => {
    run(() => generateRoadmapAction({ goalId, locale }), "requestError");
  }, [goalId, locale, run]);

  const approve = useCallback(() => {
    if (!selected) return;
    run(
      () => approveRoadmapAction({ goalId, proposalId: selected.id }),
      "approvalError",
      onApproved,
      true,
    );
  }, [goalId, onApproved, run, selected]);

  const completeSession = useCallback(
    (
      challengeId: string,
      note?: string,
      onSuccess?: (proposal: RoadmapProposalDTO) => void,
    ) => {
      run(
        () => completeSessionAction({ goalId, challengeId, note }),
        "requestError",
        (res) => {
          if (res.ok) onSuccess?.(res.proposal);
        },
      );
    },
    [goalId, run],
  );

  const recordFinalProof = useCallback(
    (score: number, onSuccess?: (proposal: RoadmapProposalDTO) => void) => {
      run(
        () => recordFinalProofAction({ goalId, score }),
        "requestError",
        (res) => {
          if (res.ok) onSuccess?.(res.proposal);
        },
      );
    },
    [goalId, run],
  );

  return {
    isSubmitting,
    error,
    setError,
    ...jit,
    generate,
    approve,
    completeSession,
    recordFinalProof,
  };
}
