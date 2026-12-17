"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { RoadmapActionErrorKey } from "@/features/roadmap/hooks/use-roadmap-actions";

/**
 * Dialog for recording the Final Goal Proof score (0–100) once all sessions are complete.
 */
export function FinalProofDialog({
  open,
  goalSuccessCriterion,
  goalBaselineValue,
  isSubmitting,
  serverError,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  goalSuccessCriterion: string;
  goalBaselineValue: string | null;
  isSubmitting: boolean;
  serverError: RoadmapActionErrorKey | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (score: number) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const [scoreText, setScoreText] = useState("85");
  const [validationError, setValidationError] = useState<string | null>(null);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = Number(scoreText.trim());
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100) {
      setValidationError(t("finalProofScoreError"));
      return;
    }
    setValidationError(null);
    onConfirm(parsed);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-[var(--t-2)] font-bold">
            {t("finalProofDialogTitle")}
          </DialogTitle>
          <DialogDescription className="text-[15px]">
            {t("finalProofDialogDescription")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-lg border border-border bg-muted p-3.5 text-[15px]">
            <p className="font-medium text-foreground">
              {goalSuccessCriterion}
            </p>
            {goalBaselineValue ? (
              <p className="mt-1 font-mono text-[var(--t-rotulo)] text-muted-foreground">
                {t("finalProofBaselineComparison", {
                  baseline: goalBaselineValue,
                })}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="final-proof-score"
              className="block text-[var(--t-rotulo)] font-medium text-foreground"
            >
              {t("finalProofScoreLabel")}
            </label>
            <Input
              id="final-proof-score"
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              value={scoreText}
              disabled={isSubmitting}
              onChange={(event) => {
                setScoreText(event.target.value);
                if (validationError) setValidationError(null);
              }}
              className="min-h-11 bg-muted font-mono text-base"
            />
          </div>

          {validationError || serverError ? (
            <Alert variant="destructive">
              <AlertDescription>
                {validationError ?? (serverError ? t(serverError) : "")}
              </AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
              className="min-h-11"
            >
              {t("finalProofCancelCta")}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="min-h-12 px-5 font-semibold"
            >
              {t("finalProofConfirmCta")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
