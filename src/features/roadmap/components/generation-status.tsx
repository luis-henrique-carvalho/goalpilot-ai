import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

export function GenerationStatus({
  proposal,
  isPro,
  isSubmitting,
  onRetry,
}: {
  proposal: RoadmapProposalDTO | null;
  isPro: boolean;
  isSubmitting: boolean;
  onRetry: () => void;
}) {
  const t = useTranslations("Goals.roadmap");
  return (
    <>
      {proposal?.status === "pending" ? (
        <Card>
          <CardHeader>
            <CardTitle role="heading" aria-level={2}>
              {t("pendingTitle")}
            </CardTitle>
            <CardDescription role="status" aria-live="polite">
              {t("pendingDescription")}
            </CardDescription>
          </CardHeader>
        </Card>
      ) : null}
      {proposal?.status === "failed" ? (
        <Card>
          <CardHeader>
            <CardTitle role="heading" aria-level={2}>
              {t("failedTitle")}
            </CardTitle>
            <CardDescription role="status">
              {t("failedDescription")}
            </CardDescription>
          </CardHeader>
          {isPro ? (
            <CardContent>
              <Button onClick={onRetry} disabled={isSubmitting}>
                {isSubmitting ? t("starting") : t("retry")}
              </Button>
            </CardContent>
          ) : null}
        </Card>
      ) : null}
    </>
  );
}
