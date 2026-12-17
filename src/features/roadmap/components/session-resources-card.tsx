"use client";

import { ExternalLink, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { Card, CardContent } from "@/components/ui/card";
import { buildResourceSearchUrl } from "@/features/roadmap/roadmap-metrics";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

type StudyResource = NonNullable<
  RoadmapProposalDTO["challenges"][number]["resources"]
>[number];

/**
 * Renders verified study resources (or safe HTTPS search query fallbacks) as a clean
 * divided list without nested cards.
 */
export function SessionResourcesCard({
  resources,
}: {
  resources: StudyResource[];
}) {
  const t = useTranslations("Goals.roadmap");
  if (resources.length === 0) return null;

  return (
    <Card className="py-5">
      <CardContent className="px-5">
        <p className="rotulo text-primary">{t("resourcesTitle")}</p>
        <ul className="mt-4 divide-y divide-border">
          {resources.map((resource) => {
            const targetHref =
              resource.url || buildResourceSearchUrl(resource.searchQuery);
            const isVerifiedUrl = Boolean(resource.url);

            return (
              <li
                key={`${resource.title}-${resource.searchQuery}`}
                className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-[15px] font-semibold text-foreground break-words">
                    {resource.title}
                  </p>
                  <p className="text-[var(--t-rotulo)] text-muted-foreground break-words">
                    <strong className="font-medium text-foreground">
                      {t("focusSectionLabel")}
                    </strong>{" "}
                    {resource.focusSection}
                  </p>
                  <p className="text-[var(--t-rotulo)] text-muted-foreground break-words">
                    <strong className="font-medium text-foreground">
                      {t("whyReadThisLabel")}
                    </strong>{" "}
                    {resource.whyReadThis}
                  </p>
                </div>
                <a
                  href={targetHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-[10px] border border-input bg-background px-3.5 text-[var(--t-rotulo)] font-medium text-primary transition-colors hover:bg-muted"
                >
                  {isVerifiedUrl ? (
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  ) : (
                    <Search className="size-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {isVerifiedUrl ? t("openResource") : t("searchResourceCta")}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
