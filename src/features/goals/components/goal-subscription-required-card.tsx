"use client";

import { ArrowLeftIcon, ArrowRightIcon, LockIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Link } from "@/i18n/navigation";

/**
 * Subscription gate card rendered on `/goals/new` when the authenticated User lacks an active Pro Subscription.
 */
export function GoalSubscriptionRequiredCard() {
  const t = useTranslations("Goals.subscriptionGate");

  return (
    <Card className="mx-auto w-full max-w-2xl border-primary/30">
      <CardHeader className="has-data-[slot=card-action]:grid-cols-1 sm:has-data-[slot=card-action]:grid-cols-[1fr_auto]">
        <div className="flex min-w-0 items-center gap-2">
          <LockIcon
            className="size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <CardTitle className="min-w-0 break-words">{t("title")}</CardTitle>
        </div>
        <CardAction className="order-last col-start-1 row-auto justify-self-start pt-1 sm:order-none sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:justify-self-end sm:pt-0">
          <Badge variant="secondary">{t("badge")}</Badge>
        </CardAction>
        <CardDescription className="min-w-0 break-words">
          {t("description")}
        </CardDescription>
      </CardHeader>
      <CardFooter className="flex flex-wrap gap-3">
        <Button render={<Link href="/billing" />} nativeButton={false}>
          <span>{t("upgradeCta")}</span>
          <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
        </Button>
        <Button
          variant="outline"
          render={<Link href="/goals" />}
          nativeButton={false}
        >
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          <span>{t("backToGoals")}</span>
        </Button>
      </CardFooter>
    </Card>
  );
}
