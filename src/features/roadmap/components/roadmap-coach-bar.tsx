"use client";

import { useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Typography } from "@/components/ui/typography";
import { coachErrorTranslationKey } from "@/features/roadmap/hooks/use-roadmap-coach";
import type { RoadmapCoachClientErrorCode } from "@/features/roadmap/roadmap-coach-client";
import {
  ROADMAP_COACH_MAX_PROMPT_LENGTH,
  type RoadmapCoachScope,
} from "@/features/roadmap/roadmap-coach.schemas";

export function RoadmapCoachBar({
  scope,
  isPro,
  isPendingGeneration,
  isBusy,
  isSubmitting,
  error,
  onClearError,
  onSubmit,
}: {
  scope: RoadmapCoachScope;
  isPro: boolean;
  isPendingGeneration: boolean;
  isBusy: boolean;
  isSubmitting: boolean;
  error: RoadmapCoachClientErrorCode | null;
  onClearError: () => void;
  onSubmit: (prompt: string) => Promise<boolean>;
}) {
  const t = useTranslations("Goals.roadmap");
  const [prompt, setPrompt] = useState("");

  const guardReason = !isPro
    ? t("coachReadOnlyHint")
    : isPendingGeneration
      ? t("coachPendingGenerationHint")
      : null;
  const inputDisabled = !isPro || isPendingGeneration || isBusy || isSubmitting;

  const title =
    scope.kind === "challenge"
      ? t("coachBarChallengeTitle")
      : scope.kind === "milestone"
        ? t("coachBarMilestoneTitle")
        : t("coachBarWeekTitle");

  const placeholder =
    scope.kind === "week"
      ? t("coachBarWeekPlaceholder")
      : t("coachBarFocusedPlaceholder");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inputDisabled || !prompt.trim()) return;
    const ok = await onSubmit(prompt);
    if (ok) {
      setPrompt("");
    }
  };

  return (
    <Card size="sm" className="border-border bg-muted/25">
      <CardContent className="flex flex-col gap-2">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-2 sm:flex-row sm:items-center"
        >
          <div className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-primary">
            <Sparkles className="size-4 shrink-0" />
            <Typography
              variant="unstyled"
              as="span"
              className="text-xs font-semibold"
            >
              {title}
            </Typography>
          </div>
          <Input
            aria-label={title}
            placeholder={placeholder}
            value={prompt}
            maxLength={ROADMAP_COACH_MAX_PROMPT_LENGTH}
            disabled={inputDisabled}
            onChange={(event) => {
              if (error) onClearError();
              setPrompt(event.target.value);
            }}
            className="min-w-0 flex-1 bg-background text-xs"
          />
          <Button
            type="submit"
            size="sm"
            disabled={inputDisabled || !prompt.trim()}
            className="shrink-0"
          >
            {isSubmitting ? (
              <>
                <Spinner data-icon="inline-start" />
                {t("coachBarSubmitting")}
              </>
            ) : (
              <>
                <Send data-icon="inline-start" />
                {t("coachBarSubmit")}
              </>
            )}
          </Button>
        </form>

        {guardReason ? (
          <Typography
            variant="unstyled"
            as="p"
            className="text-xs text-muted-foreground"
          >
            {guardReason}
          </Typography>
        ) : null}

        {error ? (
          <Alert variant="destructive">
            <AlertDescription>
              {t(coachErrorTranslationKey(error))}
            </AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
}
