"use client";

import { ArrowLeftIcon, ArrowRightIcon, LockIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Typography } from "@/components/ui/typography";
import { Link } from "@/i18n/navigation";

/**
 * Subscription gate card rendered on `/goals/new` when the authenticated User lacks an active Pro Subscription.
 */
export function GoalSubscriptionRequiredCard() {
  const t = useTranslations("Goals.subscriptionGate");

  return (
    <Card className="mx-auto w-full max-w-2xl border-primary/30">
      <CardHeader>
        <div className="flex items-center gap-2">
          <LockIcon className="size-4 text-primary" aria-hidden="true" />
          <CardTitle>{t("title")}</CardTitle>
        </div>
        <CardAction>
          <Badge variant="secondary">{t("badge")}</Badge>
        </CardAction>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <Typography variant="muted" className="text-sm">
          {t("description")}
        </Typography>
      </CardContent>
      <CardFooter className="flex flex-wrap gap-3">
        <Button render={<Link href="/billing" />} nativeButton={false}>
          <span>{t("upgradeCta")}</span>
          <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
        </Button>
        <Button
          variant="outline"
          render={<Link href="/dashboard" />}
          nativeButton={false}
        >
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          <span>{t("backToDashboard")}</span>
        </Button>
      </CardFooter>
    </Card>
  );
}
