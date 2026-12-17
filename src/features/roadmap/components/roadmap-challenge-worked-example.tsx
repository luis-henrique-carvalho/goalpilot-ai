"use client";

import { useState } from "react";
import { BookOpen } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Typography } from "@/components/ui/typography";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

type WorkedExample = NonNullable<
  RoadmapProposalDTO["challenges"][number]["workedExample"]
>;

export function ChallengeWorkedExample({
  workedExample,
}: {
  workedExample: WorkedExample;
}) {
  const t = useTranslations("Goals.roadmap");
  const [open, setOpen] = useState(false);

  return (
    <Card size="sm">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-1.5 text-xs tracking-wide text-muted-foreground uppercase">
          <BookOpen className="size-3.5" />
          {t("workedExampleTitle")}
        </CardTitle>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? t("hideExample") : t("showExample")}
        </Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {open ? (
          <>
            <Typography
              variant="unstyled"
              as="p"
              className="text-xs font-semibold text-foreground break-words"
            >
              {workedExample.title}
            </Typography>
            <Typography
              variant="unstyled"
              as="p"
              className="text-xs leading-relaxed text-muted-foreground break-words"
            >
              {workedExample.scenario}
            </Typography>
            <pre className="overflow-x-auto rounded-lg border border-border bg-muted p-3 text-xs leading-relaxed whitespace-pre-wrap text-foreground break-words">
              {workedExample.annotatedExample}
            </pre>
            {workedExample.explanation ? (
              <Typography
                variant="unstyled"
                as="p"
                className="text-xs leading-relaxed text-muted-foreground break-words"
              >
                {workedExample.explanation}
              </Typography>
            ) : null}
          </>
        ) : (
          <Typography
            variant="unstyled"
            as="p"
            className="text-xs text-muted-foreground"
          >
            {t("tryFirstHint")}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}
