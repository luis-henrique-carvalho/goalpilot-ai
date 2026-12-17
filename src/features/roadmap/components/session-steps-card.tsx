"use client";

import { useState } from "react";
import { Lightbulb } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { RoadmapSessionDTO } from "@/features/roadmap/roadmap-metrics";

/**
 * Renders the timed step-by-step practice guide and optional hint toggle inside SessionStudyView.
 */
export function SessionStepsCard({ session }: { session: RoadmapSessionDTO }) {
  const t = useTranslations("Goals.roadmap");
  const [showHint, setShowHint] = useState(false);
  const steps = session.steps ?? [];

  return (
    <Card className="py-6">
      <CardContent className="space-y-4 px-6">
        <p className="rotulo text-primary">{t("studyStepPractice")}</p>
        {steps.length > 0 ? (
          <ol className="divide-y divide-border">
            {steps.map((step, index) => (
              <li
                key={`${step.title}-${step.minutes}`}
                className="py-4 first:pt-0 last:pb-0"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="text-base font-semibold text-foreground">
                    {index + 1}. {step.title}
                  </h2>
                  <span className="num shrink-0 font-mono text-[var(--t-rotulo)] text-muted-foreground">
                    {t("minutes", { minutes: step.minutes })}
                  </span>
                </div>
                <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">
                  {step.instructions}
                </p>
                {step.starterPromptOrCode ? (
                  <pre className="mt-2.5 overflow-x-auto rounded-lg border border-border bg-muted p-3 font-mono text-[var(--t-rotulo)] leading-relaxed whitespace-pre-wrap text-foreground">
                    {step.starterPromptOrCode}
                  </pre>
                ) : null}
                <p className="mt-2 font-mono text-[var(--t-rotulo)] text-primary">
                  {t("checkpointLabel")} {step.checkpoint}
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            {session.instructions}
          </p>
        )}

        {session.hint ? (
          <div className="border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowHint((prev) => !prev)}
              className="min-h-11 px-3.5 text-[var(--t-rotulo)]"
            >
              <Lightbulb data-icon="inline-start" aria-hidden="true" />
              <span>{showHint ? t("hideHint") : t("showHint")}</span>
            </Button>
            {showHint ? (
              <p className="mt-2 text-[15px] text-muted-foreground">
                {session.hint}
              </p>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
