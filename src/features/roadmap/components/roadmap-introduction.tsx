"use client";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Link } from "@/i18n/navigation";

export function RoadmapIntroduction({
  isPro,
  empty,
  submitting,
  onGenerate,
}: {
  isPro: boolean;
  empty: boolean;
  submitting: boolean;
  onGenerate: () => void;
}) {
  const t = useTranslations("Goals.roadmap");
  return (
    <>
      {!isPro ? (
        <Card>
          <CardHeader>
            <CardTitle role="heading" aria-level={2}>
              {t("readOnlyTitle")}
            </CardTitle>
            <CardDescription>{t("readOnlyDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/billing"
              className={buttonVariants({ variant: "outline" })}
            >
              {t("manageSubscription")}
            </Link>
          </CardContent>
        </Card>
      ) : null}
      {empty ? (
        <Card>
          <CardHeader>
            <CardTitle role="heading" aria-level={2}>
              {t("emptyTitle")}
            </CardTitle>
            <CardDescription>{t("emptyDescription")}</CardDescription>
          </CardHeader>
          {isPro ? (
            <CardContent>
              <Button onClick={onGenerate} disabled={submitting}>
                {submitting ? t("starting") : t("generate")}
              </Button>
            </CardContent>
          ) : null}
        </Card>
      ) : null}
    </>
  );
}
