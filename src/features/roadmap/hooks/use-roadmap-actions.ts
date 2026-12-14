"use client";

import {
  useState,
  useTransition,
  type Dispatch,
  type SetStateAction,
} from "react";
import { useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type {
  RoadmapContent,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import {
  approveRoadmapAction,
  copyActiveRoadmapAction,
  generateRoadmapAction,
  saveRoadmapProposalAction,
  setMasteredTopicAction,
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
  | "approvalError"
  | "saveError"
  | "masteryError"
  | "copyError";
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
    onError?: () => void,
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
          onError?.();
          return;
        }
        if (result.ok) onSuccess?.(result);
        router.refresh();
      } catch {
        setError(fallback);
        onError?.();
      }
    });
  }
  return { isSubmitting, error, setError, run };
}

type UseRoadmapActionsParams = {
  goalId: string;
  locale: AppLocale;
  selected: RoadmapProposalDTO | null;
  setSelectedId: Dispatch<SetStateAction<string | null>>;
  setEditing: Dispatch<SetStateAction<boolean>>;
  onApproved: () => void;
  onCopied: (proposalId: string, removedPastChallenges: boolean) => void;
};

export function useRoadmapActions({
  goalId,
  locale,
  selected,
  setSelectedId,
  setEditing,
  onApproved,
  onCopied,
}: UseRoadmapActionsParams) {
  const { isSubmitting, error, setError, run } = useRoadmapMutation();
  const generate = () => {
    if (selected) setSelectedId(selected.id);
    run(() => generateRoadmapAction({ goalId, locale }), "requestError");
  };
  const copyActive = () =>
    run(
      () => copyActiveRoadmapAction({ goalId }),
      "copyError",
      (r) => r.ok && onCopied(r.proposalId, r.removedPastChallenges),
    );
  const approve = () =>
    selected &&
    run(
      () => approveRoadmapAction({ goalId, proposalId: selected.id }),
      "approvalError",
      onApproved,
      true,
    );
  const save = (
    content: RoadmapContent,
    afterSave?: () => void,
    onError?: () => void,
  ) => {
    if (!selected) return onError?.();
    run(
      () =>
        saveRoadmapProposalAction({ goalId, proposalId: selected.id, content }),
      "saveError",
      () => {
        setEditing(false);
        afterSave?.();
      },
      false,
      onError,
    );
  };
  const toggleMastery = (topic: string, mastered: boolean) =>
    run(
      () => setMasteredTopicAction({ goalId, topic, mastered }),
      "masteryError",
    );
  return {
    isSubmitting,
    error,
    setError,
    generate,
    copyActive,
    approve,
    save,
    toggleMastery,
  };
}
