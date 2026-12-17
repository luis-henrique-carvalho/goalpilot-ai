"use client";

import { AlertTriangle, ArrowLeft, Clock, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import type { RoadmapActionErrorKey } from "@/features/roadmap/hooks/use-roadmap-actions";
import {
  normalizeModalityKey,
  type RoadmapMilestoneDTO,
  type RoadmapSessionDTO,
} from "@/features/roadmap/roadmap-metrics";
import { SessionResourcesCard } from "./session-resources-card";
import { SessionRubricPanel } from "./session-rubric-panel";
import { SessionStepsCard } from "./session-steps-card";

/**
 * Focused `8/4` study view with `.caderno-pautado` concept briefing, timed steps,
 * worked example, verified resources, and interactive self-check rubric.
 */
export function SessionStudyView({
  goalTitle,
  milestone,
  session,
  locale,
  isPro,
  isGeneratingJit,
  jitError,
  isCompleting,
  completeError,
  onBack,
  onRetryJit,
  onComplete,
}: {
  goalTitle: string;
  milestone: RoadmapMilestoneDTO | undefined;
  session: RoadmapSessionDTO;
  locale: string;
  isPro: boolean;
  isGeneratingJit: boolean;
  jitError: RoadmapActionErrorKey | null;
  isCompleting: boolean;
  completeError: RoadmapActionErrorKey | null;
  onBack: () => void;
  onRetryJit: () => void;
  onComplete: (note: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const modalityKey = normalizeModalityKey(session.modality);
  const modalityLabel = modalityKey
    ? t(`modalities.${modalityKey}`)
    : session.modality;
  const dateLabel =
    session.scheduledDateLabel || formatCalendarDate(session.date, locale);

  return (
    <article aria-label={session.title} className="space-y-6">
      <header className="space-y-2">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          className="min-h-11 px-3.5 text-[var(--t-rotulo)] font-medium"
        >
          <ArrowLeft data-icon="inline-start" aria-hidden="true" />
          <span>{t("backToRoadmap")}</span>
        </Button>
        <p className="rotulo pt-1 text-primary">
          — {goalTitle} · {milestone?.title ?? ""}
        </p>
        <h1 className="font-display text-[var(--t-3)] leading-tight font-bold tracking-[-0.024em] text-foreground">
          {session.title}
          <span className="text-primary">.</span>
        </h1>
        <div className="num flex flex-wrap items-center gap-3 font-mono text-[var(--t-rotulo)] text-muted-foreground">
          <span>{dateLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5 text-primary" aria-hidden="true" />
            {t("minutes", { minutes: session.durationMinutes })}
          </span>
          {modalityLabel ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{modalityLabel}</span>
            </>
          ) : null}
          {session.isReferenceChallenge ? (
            <Badge
              variant="secondary"
              className="bg-accent font-medium text-primary"
            >
              {t("referenceChallengeFullBadge")}
            </Badge>
          ) : null}
        </div>
      </header>

      {isGeneratingJit ? (
        <Card className="py-6">
          <CardContent className="flex items-center gap-3 px-6">
            <Loader2
              className="size-5 shrink-0 animate-spin text-primary motion-reduce:animate-none"
              aria-hidden="true"
            />
            <div>
              <p className="text-[15px] font-semibold text-foreground">
                {t("jitLoadingTitle")}
              </p>
              <p className="text-[var(--t-rotulo)] text-muted-foreground">
                {t("jitLoadingDescription")}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : jitError ? (
        <Alert variant="destructive">
          <AlertTriangle aria-hidden="true" />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{t(jitError)}</span>
            <Button
              type="button"
              variant="outline"
              onClick={onRetryJit}
              className="min-h-11 bg-card"
            >
              {t("jitRetryButton")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <div className="space-y-5 lg:col-span-8">
            <Card className="caderno-pautado py-6">
              <CardContent className="space-y-3 px-6">
                <p className="rotulo text-primary">{t("studyStepLearn")}</p>
                <p className="max-w-[66ch] text-base leading-relaxed text-foreground">
                  {session.conceptBriefing?.summary ??
                    session.whyItMatters ??
                    session.focusSummary ??
                    session.instructions}
                </p>
                {session.conceptBriefing?.mentalModel ? (
                  <p className="max-w-[66ch] text-[15px] leading-relaxed text-muted-foreground">
                    <strong className="font-semibold text-foreground">
                      {t("mentalModelLabel")}:
                    </strong>{" "}
                    {session.conceptBriefing.mentalModel}
                  </p>
                ) : null}
                {session.commonPitfalls && session.commonPitfalls.length > 0 ? (
                  <ul className="space-y-1.5 border-t border-border pt-3 text-[15px] text-muted-foreground">
                    {session.commonPitfalls.map((item) => (
                      <li key={item.pitfall}>
                        <strong className="font-medium text-foreground">
                          {item.pitfall}:
                        </strong>{" "}
                        {item.howToAvoid}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </CardContent>
            </Card>

            <SessionStepsCard session={session} />

            {session.workedExample ? (
              <Card className="bg-muted py-5">
                <CardContent className="space-y-2 px-5">
                  <p className="rotulo">{session.workedExample.title}</p>
                  <p className="text-[15px] text-muted-foreground">
                    {session.workedExample.scenario}
                  </p>
                  <pre className="overflow-x-auto font-mono text-[var(--t-rotulo)] leading-relaxed whitespace-pre-wrap text-foreground">
                    {session.workedExample.annotatedExample}
                  </pre>
                </CardContent>
              </Card>
            ) : null}

            {session.resources && session.resources.length > 0 ? (
              <SessionResourcesCard resources={session.resources} />
            ) : null}
          </div>

          <SessionRubricPanel
            key={session.id}
            session={session}
            initialNote={session.completedNote ?? ""}
            isPro={isPro}
            isSubmitting={isCompleting}
            error={completeError}
            onComplete={onComplete}
          />
        </div>
      )}
    </article>
  );
}
