"use client";

import { ArrowRight, Flag, Target } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Typography } from "@/components/ui/typography";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { ChallengeHintBlock } from "./roadmap-challenge-hint-block";
import { ChallengeWorkedExample } from "./roadmap-challenge-worked-example";

type Challenge = RoadmapProposalDTO["challenges"][number];

export function ChallengePracticeTabContent({
  challenge,
  onGoToVerify,
}: {
  challenge: Challenge;
  onGoToVerify: () => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const steps = challenge.steps ?? [];
  const stepTotalMinutes = steps.reduce((sum, s) => sum + s.minutes, 0);

  return (
    <div className="space-y-4">
      {steps.length > 0 ? (
        <div className="space-y-2.5">
          <Typography
            variant="unstyled"
            as="h3"
            className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
          >
            <Target className="size-3.5" />
            {t("stepsTitle", {
              done: stepTotalMinutes,
              total: challenge.durationMinutes,
            })}
          </Typography>
          <ol className="space-y-2.5">
            {steps.map((step, idx) => (
              <li key={`${step.title}-${step.minutes}-${step.checkpoint}`}>
                <Card size="sm">
                  <CardContent className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <Typography
                        variant="unstyled"
                        as="span"
                        className="text-sm font-semibold text-foreground break-words"
                      >
                        {idx + 1}. {step.title}
                      </Typography>
                      <Badge
                        variant="outline"
                        className="shrink-0 text-[11px] tabular-nums"
                      >
                        {t("minutes", { minutes: step.minutes })}
                      </Badge>
                    </div>
                    <Typography
                      variant="unstyled"
                      as="p"
                      className="text-xs leading-relaxed text-muted-foreground break-words"
                    >
                      {step.instructions}
                    </Typography>
                    {step.starterPromptOrCode ? (
                      <pre className="overflow-x-auto rounded-lg border border-border bg-muted/70 p-2.5 text-xs leading-relaxed whitespace-pre-wrap text-foreground break-words">
                        {step.starterPromptOrCode}
                      </pre>
                    ) : null}
                    <Alert>
                      <Flag />
                      <AlertDescription className="text-xs text-foreground break-words">
                        <strong>{t("checkpointLabel")}</strong>{" "}
                        {step.checkpoint}
                      </AlertDescription>
                    </Alert>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <Card size="sm">
          <CardContent className="space-y-1.5">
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
          </CardContent>
        </Card>
      )}

      {challenge.hint ? <ChallengeHintBlock hint={challenge.hint} /> : null}
      {challenge.workedExample ? (
        <ChallengeWorkedExample workedExample={challenge.workedExample} />
      ) : null}

      <div className="flex justify-end pt-1">
        <Button type="button" size="sm" onClick={onGoToVerify}>
          {t("goToVerifyCta")}
          <ArrowRight data-icon="inline-end" />
        </Button>
      </div>
    </div>
  );
}
