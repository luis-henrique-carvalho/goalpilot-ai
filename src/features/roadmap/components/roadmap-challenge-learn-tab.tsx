"use client";

import { AlertTriangle, ArrowRight, GraduationCap } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Typography } from "@/components/ui/typography";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { ChallengeResourcesList } from "./roadmap-challenge-resources-list";

type Challenge = RoadmapProposalDTO["challenges"][number];

export function ChallengeLearnTabContent({
  challenge,
  onGoToPractice,
}: {
  challenge: Challenge;
  onGoToPractice: () => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const hasLearnDepth = Boolean(
    challenge.conceptBriefing ||
    (challenge.commonPitfalls && challenge.commonPitfalls.length > 0) ||
    (challenge.resources && challenge.resources.length > 0),
  );

  return (
    <div className="space-y-4">
      {challenge.conceptBriefing ? (
        <Card size="sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5 text-xs tracking-wide text-primary uppercase">
              <GraduationCap className="size-3.5" />
              {t("conceptBriefingTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Typography
              variant="unstyled"
              as="p"
              className="text-sm leading-relaxed text-foreground break-words"
            >
              {challenge.conceptBriefing.summary}
            </Typography>
            <div className="space-y-1">
              <Typography
                variant="unstyled"
                as="div"
                className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
              >
                {t("mentalModelLabel")}
              </Typography>
              <pre className="overflow-x-auto rounded-lg border border-border bg-muted/40 px-3 py-2 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground break-words">
                {challenge.conceptBriefing.mentalModel}
              </pre>
            </div>
            {challenge.conceptBriefing.keyTakeaways &&
            challenge.conceptBriefing.keyTakeaways.length > 0 ? (
              <div className="space-y-1">
                <Typography
                  variant="unstyled"
                  as="div"
                  className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
                >
                  {t("keyTakeawaysLabel")}
                </Typography>
                <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                  {challenge.conceptBriefing.keyTakeaways.map((item) => (
                    <li key={item} className="break-words">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {!hasLearnDepth ? (
        <Card size="sm">
          <CardContent className="space-y-3">
            <div className="space-y-1">
              <Typography
                variant="unstyled"
                as="div"
                className="text-xs font-medium text-muted-foreground"
              >
                {t("fieldInstructions")}
              </Typography>
              <Typography
                variant="unstyled"
                as="p"
                className="text-sm leading-relaxed text-foreground break-words"
              >
                {challenge.instructions}
              </Typography>
            </div>
            <div className="space-y-1 border-t border-border/60 pt-2">
              <Typography
                variant="unstyled"
                as="div"
                className="text-xs font-medium text-muted-foreground"
              >
                {t("criterionLabel")}
              </Typography>
              <Typography
                variant="unstyled"
                as="p"
                className="text-xs leading-relaxed text-foreground break-words"
              >
                {challenge.completionCriterion}
              </Typography>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {challenge.commonPitfalls && challenge.commonPitfalls.length > 0 ? (
        <div className="space-y-2">
          <Typography
            variant="unstyled"
            as="h3"
            className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
          >
            <AlertTriangle className="size-3.5" />
            {t("commonPitfallsTitle")}
          </Typography>
          <div className="space-y-2">
            {challenge.commonPitfalls.map((item) => (
              <Alert key={item.pitfall} variant="destructive">
                <AlertTriangle />
                <AlertTitle className="text-xs font-semibold break-words">
                  {item.pitfall}
                </AlertTitle>
                <AlertDescription className="text-xs text-foreground break-words">
                  <strong>{t("howToAvoidLabel")}</strong> {item.howToAvoid}
                </AlertDescription>
              </Alert>
            ))}
          </div>
        </div>
      ) : null}

      {challenge.resources && challenge.resources.length > 0 ? (
        <ChallengeResourcesList resources={challenge.resources} />
      ) : null}

      <div className="flex justify-end pt-1">
        <Button type="button" size="sm" onClick={onGoToPractice}>
          {t("goToPracticeCta")}
          <ArrowRight data-icon="inline-end" />
        </Button>
      </div>
    </div>
  );
}
