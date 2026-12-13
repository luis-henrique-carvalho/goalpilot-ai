"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Typography } from "@/components/ui/typography";
import { useRouter } from "@/i18n/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { CompletedRoadmap } from "@/features/roadmap/components/completed-roadmap";
import { GenerationStatus } from "@/features/roadmap/components/generation-status";
import {
  RoadmapAvailability,
  type OtherGoalChallenge,
} from "@/features/roadmap/components/roadmap-availability";
import {
  getLocalIsoDate,
  type StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import { type RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import {
  approveRoadmapAction,
  generateRoadmapAction,
} from "@/features/roadmap/server/roadmap.actions";

interface RoadmapWorkspaceProps {
  goalId: string;
  goalTargetDate: string;
  locale: AppLocale;
  proposal: RoadmapProposalDTO | null;
  activeRoadmap?: RoadmapProposalDTO | null;
  otherGoalChallenges?: OtherGoalChallenge[];
  schedule: StudyScheduleDTO | null;
  localToday: string | null;
  isPro: boolean;
}

function getApprovalError(code: string) {
  switch (code) {
    case "STALE_WEEK":
      return "approvalStaleWeek";
    case "CAPACITY_EXCEEDED":
      return "approvalCapacityExceeded";
    case "INVALID_ROADMAP":
    case "INVALID_INPUT":
      return "approvalInvalidRoadmap";
    case "NOT_READY":
      return "approvalNotReady";
    case "NOT_FOUND":
      return "approvalNotFound";
    case "UNAUTHORIZED":
      return "approvalUnauthorized";
    case "FORBIDDEN":
      return "subscriptionError";
    default:
      return "approvalError";
  }
}

/** Displays a saved proposal and tracks a durable generation while the page is open. */
export function RoadmapWorkspace({
  goalId,
  goalTargetDate,
  locale,
  proposal,
  activeRoadmap = null,
  otherGoalChallenges = [],
  schedule,
  localToday,
  isPro,
}: RoadmapWorkspaceProps) {
  const t = useTranslations("Goals.roadmap");
  const router = useRouter();
  const [isSubmitting, startTransition] = useTransition();
  const [error, setError] = useState<
    | "requestError"
    | "subscriptionError"
    | "approvalStaleWeek"
    | "approvalCapacityExceeded"
    | "approvalInvalidRoadmap"
    | "approvalNotReady"
    | "approvalNotFound"
    | "approvalUnauthorized"
    | "approvalError"
    | null
  >(null);
  const isPending = proposal?.status === "pending";

  useEffect(() => {
    const refreshIfNeeded = () => {
      if (document.visibilityState !== "visible") return;
      if (
        isPending ||
        (schedule && getLocalIsoDate(schedule.timezone) !== localToday)
      ) {
        router.refresh();
      }
    };
    const timer = window.setInterval(refreshIfNeeded, isPending ? 3000 : 60000);
    document.addEventListener("visibilitychange", refreshIfNeeded);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfNeeded);
    };
  }, [isPending, localToday, router, schedule]);

  function generate() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await generateRoadmapAction({ goalId, locale });
        if (!result.ok) {
          if (result.errorCode === "IN_PROGRESS") {
            router.refresh();
            return;
          }
          setError(
            result.errorCode === "FORBIDDEN"
              ? "subscriptionError"
              : "requestError",
          );
          return;
        }
        router.refresh();
      } catch {
        setError("requestError");
      }
    });
  }

  function approve() {
    if (!proposal) return;
    setError(null);
    startTransition(async () => {
      try {
        const result = await approveRoadmapAction({
          goalId,
          proposalId: proposal.id,
        });
        if (!result.ok) {
          setError(getApprovalError(result.errorCode));
          return;
        }
        router.refresh();
      } catch {
        setError("approvalError");
      }
    });
  }

  const active = activeRoadmap ?? (proposal?.isActive ? proposal : null);
  const showProposal =
    proposal?.status === "completed" && proposal.id !== active?.id;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(15rem,1fr)]">
      <section className="min-w-0 space-y-6" aria-label={t("title")}>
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
        {active ? (
          <div className="space-y-4">
            <Typography
              variant="unstyled"
              as="h2"
              className="text-lg font-semibold"
            >
              {t("activeRoadmap")}
            </Typography>
            <CompletedRoadmap proposal={active} locale={locale} />
          </div>
        ) : null}
        {!proposal && !active ? (
          <Card>
            <CardHeader>
              <CardTitle role="heading" aria-level={2}>
                {t("emptyTitle")}
              </CardTitle>
              <CardDescription>{t("emptyDescription")}</CardDescription>
            </CardHeader>
            {isPro ? (
              <CardContent>
                <Button onClick={generate} disabled={isSubmitting}>
                  {isSubmitting ? t("starting") : t("generate")}
                </Button>
              </CardContent>
            ) : null}
          </Card>
        ) : null}
        <GenerationStatus
          proposal={proposal}
          isPro={isPro}
          isSubmitting={isSubmitting}
          onRetry={generate}
        />
        {error ? (
          <Typography
            variant="unstyled"
            role="alert"
            className="text-sm text-destructive"
          >
            {t(error)}
          </Typography>
        ) : null}
        {showProposal && proposal ? (
          <div className="space-y-4">
            <Typography
              variant="unstyled"
              as="h2"
              className="text-lg font-semibold"
            >
              {t("proposedRoadmap")}
            </Typography>
            <CompletedRoadmap proposal={proposal} locale={locale} />
            {isPro ? (
              <Button onClick={approve} disabled={isSubmitting}>
                {isSubmitting ? t("approving") : t("approve")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </section>
      <RoadmapAvailability
        goalTargetDate={goalTargetDate}
        proposal={proposal}
        schedule={schedule}
        localToday={localToday}
        otherGoalChallenges={otherGoalChallenges}
        locale={locale}
      />
    </div>
  );
}
