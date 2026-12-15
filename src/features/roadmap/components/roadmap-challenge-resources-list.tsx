"use client";

import { ExternalLink, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Typography } from "@/components/ui/typography";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

type StudyResource = NonNullable<
  RoadmapProposalDTO["challenges"][number]["resources"]
>[number];

export function ChallengeResourcesList({
  resources,
}: {
  resources: StudyResource[];
}) {
  const t = useTranslations("Goals.roadmap");
  if (resources.length === 0) return null;

  return (
    <div className="space-y-2">
      <Typography
        variant="unstyled"
        as="h3"
        className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
      >
        <Search className="size-3.5" />
        {t("resourcesTitle")}
      </Typography>
      <div className="space-y-2">
        {resources.map((res) => (
          <Card key={`${res.title}-${res.searchQuery}`} size="sm">
            <CardContent className="space-y-1.5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <Typography
                  variant="unstyled"
                  as="span"
                  className="font-medium text-foreground break-words"
                >
                  {res.title}
                </Typography>
                {res.url ? (
                  <a
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline"
                  >
                    {t("openResource")}
                    <ExternalLink className="size-3" />
                  </a>
                ) : (
                  <Badge variant="outline">{t("searchResourceBadge")}</Badge>
                )}
              </div>
              <Typography
                variant="unstyled"
                as="p"
                className="text-xs text-muted-foreground break-words"
              >
                <strong className="text-foreground">
                  {t("focusSectionLabel")}
                </strong>{" "}
                {res.focusSection}
              </Typography>
              <Typography
                variant="unstyled"
                as="p"
                className="text-xs text-muted-foreground break-words"
              >
                <strong className="text-foreground">
                  {t("whyReadThisLabel")}
                </strong>{" "}
                {res.whyReadThis}
              </Typography>
              {!res.url ? (
                <Badge variant="secondary" className="text-[10px]">
                  {res.searchQuery}
                </Badge>
              ) : null}
              {res.verifiedByWebSearch ? (
                <Badge variant="outline" className="text-[10px]">
                  {t("verifiedSourceNote")}
                </Badge>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
