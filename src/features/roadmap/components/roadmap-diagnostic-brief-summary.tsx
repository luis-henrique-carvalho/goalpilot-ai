"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, FileText, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Typography } from "@/components/ui/typography";
import {
  DIAGNOSTIC_BRIEF_LIST_KEYS,
  normalizeDiagnosticBrief,
  type DiagnosticBrief,
} from "@/features/goals/goals.schemas";

export function RoadmapDiagnosticBriefSummary({
  brief,
  pedagogicalSummary,
}: {
  brief: DiagnosticBrief | null | undefined;
  pedagogicalSummary?: string;
}) {
  const t = useTranslations("Goals.roadmap");
  const tBrief = useTranslations("Goals.brief");
  const [expanded, setExpanded] = useState(false);

  const normalized = normalizeDiagnosticBrief(brief);
  const summaryText = pedagogicalSummary?.trim() || null;

  if (!normalized && !summaryText) {
    return null;
  }

  const hasExtraDetails = Boolean(
    normalized &&
    (normalized.blockers.length > 0 ||
      normalized.studyPreferences.length > 0 ||
      normalized.constraints.length > 0 ||
      normalized.notes),
  );

  return (
    <Card size="sm">
      <CardContent className="space-y-3">
        {summaryText ? (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              <Sparkles className="size-3.5 shrink-0 text-primary" />
              <Typography
                variant="unstyled"
                as="h3"
                className="text-xs font-semibold text-foreground"
              >
                {t("pedagogicalSummaryTitle")}
              </Typography>
            </div>
            <Typography
              variant="unstyled"
              as="p"
              className="text-xs leading-relaxed text-muted-foreground break-words"
            >
              {summaryText}
            </Typography>
          </div>
        ) : null}

        {summaryText && normalized ? <Separator /> : null}

        {normalized ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                <Typography
                  variant="unstyled"
                  as="h3"
                  className="text-xs font-semibold text-foreground"
                >
                  {t("diagnosticBriefTitle")}
                </Typography>
              </div>
              {hasExtraDetails ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setExpanded((v) => !v)}
                  className="h-6 px-2 text-[11px]"
                >
                  {expanded ? t("hideContext") : t("showMoreContext")}
                  {expanded ? (
                    <ChevronUp data-icon="inline-end" />
                  ) : (
                    <ChevronDown data-icon="inline-end" />
                  )}
                </Button>
              ) : null}
            </div>

            {normalized.toolsOrStack.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {normalized.toolsOrStack.map((tool) => (
                  <Badge
                    key={tool}
                    variant="secondary"
                    className="h-auto whitespace-normal text-[11px]"
                  >
                    {tool}
                  </Badge>
                ))}
              </div>
            ) : null}

            {!expanded && normalized.blockers[0] ? (
              <Typography
                variant="unstyled"
                as="p"
                className="line-clamp-2 text-xs text-muted-foreground break-words"
              >
                <strong className="text-foreground">
                  {tBrief("categories.blockers")}:
                </strong>{" "}
                {normalized.blockers[0]}
              </Typography>
            ) : null}

            {expanded ? (
              <div className="space-y-1.5 border-t border-border/60 pt-2 text-xs">
                {DIAGNOSTIC_BRIEF_LIST_KEYS.filter(
                  (key) => key !== "toolsOrStack",
                ).map((key) =>
                  normalized[key].length > 0 ? (
                    <Typography
                      key={key}
                      variant="unstyled"
                      as="p"
                      className="text-xs text-muted-foreground break-words"
                    >
                      <strong className="text-foreground">
                        {tBrief(`categories.${key}`)}:
                      </strong>{" "}
                      {normalized[key].join(" · ")}
                    </Typography>
                  ) : null,
                )}
                {normalized.notes ? (
                  <Typography
                    variant="unstyled"
                    as="p"
                    className="text-xs text-muted-foreground break-words"
                  >
                    {normalized.notes}
                  </Typography>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
