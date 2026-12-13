"use client";

import { AlertCircleIcon, ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

interface GoalServerErrorAlertProps {
  error: {
    message: string;
    isForbidden: boolean;
  } | null;
}

/**
 * Displays server-side goal creation errors, with a Billing upgrade CTA on `403` responses.
 */
export function GoalServerErrorAlert({ error }: GoalServerErrorAlertProps) {
  const tGate = useTranslations("Goals.subscriptionGate");

  if (!error) {
    return null;
  }

  return (
    <Alert variant="destructive">
      <AlertCircleIcon aria-hidden="true" />
      <AlertTitle>{error.message}</AlertTitle>
      {error.isForbidden ? (
        <AlertDescription className="pt-1">
          <Button
            size="sm"
            variant="outline"
            render={<Link href="/billing" />}
            nativeButton={false}
          >
            <span>{tGate("upgradeCta")}</span>
            <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
          </Button>
        </AlertDescription>
      ) : null}
    </Alert>
  );
}
