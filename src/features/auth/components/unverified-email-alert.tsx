"use client";

import { MailWarningIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Typography } from "@/components/ui/typography";

interface UnverifiedEmailAlertProps {
  isResending: boolean;
  resendDone: boolean;
  onResend: () => void;
}

/**
 * Alert banner displayed when sign-in fails with `EMAIL_NOT_VERIFIED`, offering a one-click resend action.
 */
export function UnverifiedEmailAlert({
  isResending,
  resendDone,
  onResend,
}: UnverifiedEmailAlertProps) {
  const t = useTranslations("Auth.signIn");

  return (
    <Alert>
      <MailWarningIcon aria-hidden="true" />
      <AlertTitle>{t("unverifiedTitle")}</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <Typography variant="muted">{t("unverifiedDescription")}</Typography>
        {resendDone ? (
          <Typography variant="small" className="text-foreground">
            {t("resendSuccess")}
          </Typography>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          disabled={isResending}
          onClick={onResend}
        >
          {isResending ? <Spinner data-icon="inline-start" /> : null}
          <span>{isResending ? t("resendingButton") : t("resendButton")}</span>
        </Button>
      </AlertDescription>
    </Alert>
  );
}
