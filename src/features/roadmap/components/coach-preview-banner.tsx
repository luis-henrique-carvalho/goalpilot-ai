"use client";

import { useState } from "react";
import { Check, MessageSquare, RefreshCw, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  coachErrorTranslationKey,
  type RoadmapCoachTurnSummary,
} from "@/features/roadmap/hooks/use-roadmap-coach";
import type { RoadmapCoachClientErrorCode } from "@/features/roadmap/roadmap-coach-client";
import { ROADMAP_COACH_MAX_PROMPT_LENGTH } from "@/features/roadmap/roadmap-coach.schemas";
import { Link } from "@/i18n/navigation";

/**
 * Pre-confirmation banner allowing Pro learners to refine a Roadmap Preview with
 * the Coach, regenerate another preview, or confirm and lock into execution.
 */
export function CoachPreviewBanner({
  isPro,
  isCoachSubmitting,
  isMutating,
  lastTurn,
  coachError,
  onClearCoachError,
  onAskCoach,
  onConfirm,
  onRegenerate,
}: {
  isPro: boolean;
  isCoachSubmitting: boolean;
  isMutating: boolean;
  lastTurn: RoadmapCoachTurnSummary | null;
  coachError: RoadmapCoachClientErrorCode | null;
  onClearCoachError: () => void;
  onAskCoach: (prompt: string) => Promise<boolean>;
  onConfirm: () => void;
  onRegenerate: () => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const [input, setInput] = useState("");
  const busy = isCoachSubmitting || isMutating;
  const presets = [t("coachPresetShorter"), t("coachPresetPractice")];

  const handleSubmit = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || !isPro || busy) return;
    const ok = await onAskCoach(trimmed);
    if (ok) setInput("");
  };

  return (
    <Card
      role="region"
      aria-label={t("previewBadge")}
      className="min-w-0 border-linha-forte bg-card py-5 sm:py-6"
    >
      <CardContent className="flex flex-col gap-5 px-5 sm:px-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="secondary"
              className="min-h-7 gap-1.5 bg-alerta-suave px-3 text-[var(--t-rotulo)] font-medium text-alerta"
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              {t("previewBadge")}
            </Badge>
            <span className="text-[var(--t-rotulo)] text-muted-foreground">
              {t("previewLockHint")}
            </span>
          </div>

          {lastTurn ? (
            <div className="flex items-start gap-2.5 text-[15px] leading-relaxed text-foreground">
              <MessageSquare
                className="mt-1 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-1">
                <p>{lastTurn.reply}</p>
                {lastTurn.changeSummary ? (
                  <p className="font-mono text-[var(--t-rotulo)] text-ok">
                    {t("coachAppliedSummary", {
                      summary: lastTurn.changeSummary,
                    })}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {coachError ? (
            <Alert variant="destructive">
              <AlertDescription>
                {t(coachErrorTranslationKey(coachError))}
              </AlertDescription>
            </Alert>
          ) : null}

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleSubmit(input);
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <label htmlFor="coach-preview-input" className="sr-only">
              {t("coachInputLabel")}
            </label>
            <Input
              id="coach-preview-input"
              type="text"
              value={input}
              maxLength={ROADMAP_COACH_MAX_PROMPT_LENGTH}
              disabled={!isPro || busy}
              onChange={(event) => {
                if (coachError) onClearCoachError();
                setInput(event.target.value);
              }}
              placeholder={t("coachInputPlaceholder")}
              className="min-h-11 flex-1 bg-muted px-3.5 text-[15px]"
            />
            <Button
              type="submit"
              variant="outline"
              disabled={!isPro || busy || !input.trim()}
              className="min-h-11 shrink-0 px-4 text-[15px]"
            >
              {isCoachSubmitting ? (
                <>
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                  <span>{t("coachAdjustingButton")}</span>
                </>
              ) : (
                <span>{t("coachAdjustButton")}</span>
              )}
            </Button>
          </form>

          {isPro ? (
            <div className="flex flex-wrap gap-2">
              {presets.map((preset) => (
                <Button
                  key={preset}
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void handleSubmit(preset)}
                  className="min-h-11 px-3 text-[var(--t-rotulo)]"
                >
                  {preset}
                </Button>
              ))}
            </div>
          ) : (
            <p className="text-[var(--t-rotulo)] text-muted-foreground">
              {t("coachReadOnlyHint")}{" "}
              <Link
                href="/billing"
                className="font-medium text-primary underline"
              >
                {t("manageSubscription")}
              </Link>
            </p>
          )}
        </div>

        {isPro ? (
          <div className="flex shrink-0 flex-col gap-2 lg:pt-1">
            <Button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className="min-h-12 w-full px-6 text-[15px] font-semibold lg:w-auto"
            >
              <Check data-icon="inline-start" aria-hidden="true" />
              <span>
                {isMutating ? t("confirmingAndStarting") : t("confirmAndStart")}
              </span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={onRegenerate}
              className="min-h-11 w-full px-4 text-[var(--t-rotulo)] text-muted-foreground lg:w-auto"
            >
              <RefreshCw data-icon="inline-start" aria-hidden="true" />
              <span>{t("generateAnotherPreview")}</span>
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
