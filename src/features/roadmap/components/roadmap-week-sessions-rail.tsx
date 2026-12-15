"use client";

import { Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Typography } from "@/components/ui/typography";
import type { RoadmapContent } from "@/features/roadmap/roadmap.schemas";
import { cn } from "@/lib/utils";
import type { NodeSelection } from "./roadmap-draft-panel";

export function RoadmapWeekSessionsRail({
  challenges,
  selection,
  highlightedNodeIds = [],
  onSelectChallenge,
}: {
  challenges: RoadmapContent["challenges"];
  selection: NodeSelection;
  highlightedNodeIds?: readonly string[];
  onSelectChallenge: (id: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const highlightedSet = new Set(highlightedNodeIds);
  const totalWeekMinutes = challenges.reduce(
    (sum, c) => sum + c.durationMinutes,
    0,
  );

  return (
    <Card size="sm" className="min-w-0">
      <CardHeader>
        <CardTitle className="text-xs font-semibold">
          {t("weekSessionsTitle", { minutes: totalWeekMinutes })}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1.5">
        {challenges.length === 0 ? (
          <Typography
            variant="unstyled"
            as="p"
            className="text-xs text-muted-foreground"
          >
            {t("noChallenges")}
          </Typography>
        ) : (
          challenges.map((c) => {
            const active =
              selection.type === "challenge" && selection.id === c.id;
            const highlighted = highlightedSet.has(c.id);
            return (
              <Button
                key={c.id}
                type="button"
                variant={active ? "secondary" : "outline"}
                data-highlighted={highlighted ? "true" : undefined}
                onClick={() => onSelectChallenge(c.id)}
                className={cn(
                  "h-auto w-full justify-between gap-2 px-2.5 py-2 text-left text-xs font-normal whitespace-normal",
                  active && "border-primary font-semibold",
                  highlighted && "border-amber-500 bg-amber-500/10",
                )}
              >
                <span className="line-clamp-2 min-w-0 flex-1 break-words">
                  {c.title}
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  {c.isReferenceChallenge ? (
                    <Sparkles className="size-3 text-primary" />
                  ) : null}
                  <Badge
                    variant="outline"
                    className="px-1.5 py-0 text-[10px] tabular-nums"
                  >
                    {t("minutes", { minutes: c.durationMinutes })}
                  </Badge>
                </span>
              </Button>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
