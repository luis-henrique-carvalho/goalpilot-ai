"use client";

import { useCallback, useState } from "react";
import type {
  RoadmapContent,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import {
  requestRoadmapCoachTurn,
  RoadmapCoachRequestError,
  type RoadmapCoachClientErrorCode,
} from "@/features/roadmap/roadmap-coach-client";
import {
  ROADMAP_COACH_MAX_HISTORY_ITEMS,
  ROADMAP_COACH_MAX_HISTORY_TEXT_LENGTH,
  ROADMAP_COACH_MAX_PROMPT_LENGTH,
  type RoadmapCoachHistoryItem,
  type RoadmapCoachScope,
} from "@/features/roadmap/roadmap-coach.schemas";
import type { AppLocale } from "@/i18n/routing";

export interface RoadmapCoachSessionMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
}

export interface PendingCoachPreview {
  proposalId: string;
  reply: string;
  changeSummary: string;
  changedNodeIds: string[];
  proposedContent: RoadmapContent;
}

export function coachErrorTranslationKey(
  code: RoadmapCoachClientErrorCode,
): string {
  switch (code) {
    case "FORBIDDEN":
      return "coachErrorForbidden";
    case "UNAUTHORIZED":
      return "coachErrorUnauthorized";
    case "CAPACITY_EXCEEDED":
      return "coachErrorCapacityExceeded";
    case "INVALID_ROADMAP":
    case "INVALID_SCOPE":
    case "INVALID_INPUT":
      return "coachErrorInvalidAdjustment";
    case "NOT_READY":
      return "coachErrorNotReady";
    case "NOT_FOUND":
      return "coachErrorNotFound";
    case "NETWORK":
      return "coachErrorNetwork";
    case "AI_UNAVAILABLE":
    default:
      return "coachErrorUnavailable";
  }
}

function buildBoundedHistory(
  messages: RoadmapCoachSessionMessage[],
): RoadmapCoachHistoryItem[] {
  return messages.slice(-ROADMAP_COACH_MAX_HISTORY_ITEMS).map((item) => ({
    role: item.role,
    text: item.text.slice(0, ROADMAP_COACH_MAX_HISTORY_TEXT_LENGTH),
  }));
}

export function useRoadmapCoach({
  goalId,
  locale,
}: {
  goalId: string;
  locale: AppLocale;
}) {
  const [messages, setMessages] = useState<RoadmapCoachSessionMessage[]>([]);
  const [pendingPreview, setPendingPreview] =
    useState<PendingCoachPreview | null>(null);
  const [error, setError] = useState<RoadmapCoachClientErrorCode | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const clearError = useCallback(() => setError(null), []);
  const discardPreview = useCallback(() => setPendingPreview(null), []);

  const submit = useCallback(
    async ({
      proposalId,
      prompt,
      scope,
      currentContent,
      onClonedDraft,
    }: {
      proposalId: string;
      prompt: string;
      scope: RoadmapCoachScope;
      currentContent: RoadmapContent;
      onClonedDraft: (draft: RoadmapProposalDTO) => void;
    }): Promise<boolean> => {
      const trimmed = prompt.trim().slice(0, ROADMAP_COACH_MAX_PROMPT_LENGTH);
      if (!trimmed || isSubmitting) return false;

      setError(null);
      setIsSubmitting(true);
      try {
        const result = await requestRoadmapCoachTurn(goalId, {
          proposalId,
          prompt: trimmed,
          scope,
          currentContent,
          history: buildBoundedHistory(messages),
          locale,
        });
        if (result.draftProposal) onClonedDraft(result.draftProposal);
        setMessages((prev) => [
          ...prev,
          { id: crypto.randomUUID(), role: "user", text: trimmed },
          { id: crypto.randomUUID(), role: "assistant", text: result.reply },
        ]);
        setPendingPreview({
          proposalId: result.draftProposal?.id ?? proposalId,
          reply: result.reply,
          changeSummary: result.changeSummary,
          changedNodeIds: result.changedNodeIds,
          proposedContent: result.proposedContent,
        });
        return true;
      } catch (err) {
        setError(
          err instanceof RoadmapCoachRequestError
            ? err.errorCode
            : "AI_UNAVAILABLE",
        );
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [goalId, isSubmitting, locale, messages],
  );

  return {
    messages,
    pendingPreview,
    setPendingPreview,
    error,
    clearError,
    isSubmitting,
    submit,
    discardPreview,
  };
}
