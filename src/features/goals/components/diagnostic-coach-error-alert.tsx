"use client";

import { AlertCircleIcon, ArrowRightIcon, RefreshCwIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { DiagnosticCoachErrorCode } from "@/features/goals/diagnostic-coach-client";
import { Link } from "@/i18n/navigation";

interface DiagnosticCoachErrorAlertProps {
  errorCode: DiagnosticCoachErrorCode | null;
  isRetrying: boolean;
  onRetry: () => void;
}

function getErrorDescriptionKey(
  errorCode: DiagnosticCoachErrorCode,
):
  "errorForbidden" | "errorInvalidInput" | "errorNetwork" | "errorUnavailable" {
  switch (errorCode) {
    case "FORBIDDEN":
      return "errorForbidden";
    case "INVALID_INPUT":
      return "errorInvalidInput";
    case "NETWORK":
      return "errorNetwork";
    default:
      return "errorUnavailable";
  }
}

/**
 * Accessible alert for failed Diagnostic Coach turns, offering Retry or a Billing upgrade CTA while preserving manual summary editing.
 */
export function DiagnosticCoachErrorAlert({
  errorCode,
  isRetrying,
  onRetry,
}: DiagnosticCoachErrorAlertProps) {
  const t = useTranslations("Goals.coach");
  const tGate = useTranslations("Goals.subscriptionGate");

  if (!errorCode) {
    return null;
  }

  const descriptionKey = getErrorDescriptionKey(errorCode);

  return (
    <Alert variant="destructive">
      <AlertCircleIcon aria-hidden="true" />
      <AlertTitle>{t("errorTitle")}</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <span>{t(descriptionKey)}</span>
        {errorCode === "FORBIDDEN" ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              render={<Link href="/billing" />}
              nativeButton={false}
            >
              <span>{tGate("upgradeCta")}</span>
              <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
          </div>
        ) : errorCode !== "INVALID_INPUT" ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isRetrying}
              onClick={onRetry}
            >
              <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
              <span>{t("retryButton")}</span>
            </Button>
          </div>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}
