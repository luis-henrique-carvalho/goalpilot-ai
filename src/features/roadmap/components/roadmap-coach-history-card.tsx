"use client";

import { MessageSquare } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Typography } from "@/components/ui/typography";
import type { RoadmapCoachSessionMessage } from "@/features/roadmap/hooks/use-roadmap-coach";
import { cn } from "@/lib/utils";

export function RoadmapCoachHistoryCard({
  messages,
}: {
  messages: RoadmapCoachSessionMessage[];
}) {
  const t = useTranslations("Goals.roadmap");

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5 text-xs font-semibold">
          <MessageSquare className="size-3.5 text-muted-foreground" />
          {t("coachHistoryTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {messages.length === 0 ? (
          <Typography
            variant="unstyled"
            as="p"
            className="text-xs text-muted-foreground"
          >
            {t("coachHistoryEmpty")}
          </Typography>
        ) : (
          // shadcn-ignore: scroll
          <div className="flex max-h-44 flex-col gap-1.5 overflow-y-auto pr-1">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex flex-col gap-1 rounded-md px-2.5 py-1.5 text-xs",
                  message.role === "user"
                    ? "bg-primary/10 text-foreground"
                    : "bg-muted/60 text-muted-foreground",
                )}
              >
                <Badge
                  variant="outline"
                  className="w-fit px-1.5 py-0 text-[10px]"
                >
                  {message.role === "user"
                    ? t("coachHistoryYou")
                    : t("coachHistoryCoach")}
                </Badge>
                <Typography
                  variant="unstyled"
                  as="p"
                  className="text-xs leading-relaxed break-words"
                >
                  {message.text}
                </Typography>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
