"use client";

import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import {
  approveRoadmapAction,
  completeSessionAction,
  generateRoadmapAction,
  recordFinalProofAction,
} from "@/features/roadmap/server/roadmap.actions";

type ErrorKey =
  | "requestError"
  | "subscriptionError"
  | "approvalStaleWeek"
  | "approvalCapacityExceeded"
  | "approvalInvalidRoadmap"
  | "approvalNotReady"
  | "approvalNotFound"
  | "approvalUnauthorized"
  | "approvalError";
type Result = { ok: true } | { ok: false; errorCode: string };
function approvalError(code: string): ErrorKey {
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
  const [error, setError] = useState<ErrorKey | null>(null);
  function run<T extends Result>(
    task: () => Promise<T>,
    fallback: ErrorKey,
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
  return { isSubmitting, error, setError, run };
}

type UseRoadmapActionsParams = {
  goalId: string;
  locale: AppLocale;
  selected: RoadmapProposalDTO | null;
  onApproved: () => void;
};

export function useRoadmapActions({
  goalId,
  locale,
  selected,
  onApproved,
}: UseRoadmapActionsParams) {
  const { isSubmitting, error, setError, run } = useRoadmapMutation();
  const generate = () => {
    run(() => generateRoadmapAction({ goalId, locale }), "requestError");
  };
  const approve = () =>
    selected &&
    run(
      () => approveRoadmapAction({ goalId, proposalId: selected.id }),
      "approvalError",
      onApproved,
      true,
    );
  const completeSession = (
    challengeId: string,
    note?: string,
    onSuccess?: (proposal: RoadmapProposalDTO) => void,
  ) =>
    run(
      () => completeSessionAction({ goalId, challengeId, note }),
      "requestError",
      (res) => {
        if (res.ok) onSuccess?.(res.proposal);
      },
    );
  const recordFinalProof = (
    score: number,
    onSuccess?: (proposal: RoadmapProposalDTO) => void,
  ) =>
    run(
      () => recordFinalProofAction({ goalId, score }),
      "requestError",
      (res) => {
        if (res.ok) onSuccess?.(res.proposal);
      },
    );
  return {
    isSubmitting,
    error,
    setError,
    generate,
    approve,
    completeSession,
    recordFinalProof,
  };
}
