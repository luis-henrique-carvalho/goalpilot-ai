"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Typography } from "@/components/ui/typography";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";
import { cn } from "@/lib/utils";

type Challenge = RoadmapProposalDTO["challenges"][number];

export function ChallengeVerifyTabContent({
  challenge,
}: {
  challenge: Challenge;
}) {
  const t = useTranslations("Goals.roadmap");
  const [checkedRubric, setCheckedRubric] = useState<Record<string, boolean>>(
    {},
  );
  const rubricItems = challenge.selfCheckRubric ?? [];
  const rubricDoneCount = rubricItems.filter(
    (item) => checkedRubric[item.criterion],
  ).length;

  return (
    <div className="space-y-4">
      <Card size="sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-1.5 text-xs tracking-wide text-primary uppercase">
            <CheckCircle2 className="size-3.5" />
            {challenge.deliverable
              ? t("deliverableTitle")
              : t("criterionLabel")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 text-sm">
          {challenge.deliverable ? (
            <>
              <Typography
                variant="unstyled"
                as="p"
                className="text-sm text-foreground break-words"
              >
                {challenge.deliverable.artifact}
              </Typography>
              {challenge.deliverable.constraints.length > 0 ? (
                <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                  {challenge.deliverable.constraints.map((constraint) => (
                    <li key={constraint} className="break-words">
                      {constraint}
                    </li>
                  ))}
                </ul>
              ) : null}
              <Typography
                variant="unstyled"
                as="p"
                className="border-t border-border/60 pt-2 text-xs text-muted-foreground break-words"
              >
                <strong className="text-foreground">
                  {t("criterionLabel")}
                </strong>{" "}
                {challenge.completionCriterion}
              </Typography>
            </>
          ) : (
            <Typography
              variant="unstyled"
              as="p"
              className="text-sm leading-relaxed text-foreground break-words"
            >
              {challenge.completionCriterion}
            </Typography>
          )}
        </CardContent>
      </Card>

      {rubricItems.length > 0 ? (
        <div className="space-y-2">
          <Typography
            variant="unstyled"
            as="h3"
            className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
          >
            <CheckCircle2 className="size-3.5" />
            {t("rubricTitle", {
              done: rubricDoneCount,
              total: rubricItems.length,
            })}
          </Typography>
          <div className="space-y-2">
            {rubricItems.map((item) => {
              const checked = Boolean(checkedRubric[item.criterion]);
              return (
                <label
                  key={item.criterion}
                  className={cn(
                    "flex cursor-pointer items-start gap-2.5 rounded-lg border border-border p-3 text-xs transition-colors hover:bg-muted/30",
                    checked && "border-primary/50 bg-primary/5",
                  )}
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(val) =>
                      setCheckedRubric((prev) => ({
                        ...prev,
                        [item.criterion]: Boolean(val),
                      }))
                    }
                    className="mt-0.5"
                  />
                  <div className="min-w-0 space-y-1">
                    <Typography
                      variant="unstyled"
                      as="p"
                      className="text-xs font-semibold text-foreground break-words"
                    >
                      {item.criterion}
                    </Typography>
                    <Typography
                      variant="unstyled"
                      as="p"
                      className="text-xs text-foreground break-words"
                    >
                      <strong>{t("rubricGoodSignal")}</strong> {item.doneWell}
                    </Typography>
                    <Typography
                      variant="unstyled"
                      as="p"
                      className="text-xs text-destructive break-words"
                    >
                      <strong>{t("rubricShallowWarning")}</strong>{" "}
                      {item.doneShallow}
                    </Typography>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
