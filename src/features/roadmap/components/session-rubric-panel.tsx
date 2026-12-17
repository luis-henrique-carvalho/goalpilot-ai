"use client";

import { useState } from "react";
import { Check, CheckCircle2, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { RoadmapActionErrorKey } from "@/features/roadmap/hooks/use-roadmap-actions";
import type { RoadmapSessionDTO } from "@/features/roadmap/roadmap-metrics";
import { Link } from "@/i18n/navigation";

/**
 * Right-hand `4/12` self-check rubric and session completion panel.
 */
export function SessionRubricPanel({
  session,
  initialNote,
  isPro,
  isSubmitting,
  error,
  onComplete,
}: {
  session: RoadmapSessionDTO;
  initialNote: string;
  isPro: boolean;
  isSubmitting: boolean;
  error: RoadmapActionErrorKey | null;
  onComplete: (note: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const [checkedKeys, setCheckedKeys] = useState<string[]>([]);
  const [note, setNote] = useState(initialNote);

  const rubricItems =
    session.selfCheckRubric && session.selfCheckRubric.length > 0
      ? session.selfCheckRubric
      : [
          {
            criterion: t("criterionLabel"),
            doneWell: session.completionCriterion,
            doneShallow: "",
          },
        ];

  const deliverableText =
    session.deliverable?.artifact ?? session.completionCriterion;

  const toggleItem = (key: string) => {
    setCheckedKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  };

  return (
    <aside className="lg:col-span-4">
      <Card className="py-5">
        <CardContent className="space-y-4 px-5">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" aria-hidden="true" />
            <p className="rotulo text-primary">{t("studyStepVerify")}</p>
          </div>
          <p className="text-[15px] text-muted-foreground">{deliverableText}</p>

          {session.deliverable?.constraints &&
          session.deliverable.constraints.length > 0 ? (
            <ul className="list-disc space-y-1 pl-4 text-[var(--t-rotulo)] text-muted-foreground">
              {session.deliverable.constraints.map((constraint) => (
                <li key={constraint}>{constraint}</li>
              ))}
            </ul>
          ) : null}

          <ul className="space-y-2.5">
            {rubricItems.map((item) => {
              const checked = checkedKeys.includes(item.criterion);
              return (
                <li key={item.criterion}>
                  <Button
                    type="button"
                    variant="outline"
                    aria-pressed={checked}
                    onClick={() => toggleItem(item.criterion)}
                    className={`h-auto min-h-11 w-full items-start justify-start gap-3 p-3 text-left whitespace-normal ${
                      checked
                        ? "border-ok bg-ok-suave text-foreground"
                        : "border-border bg-background text-muted-foreground"
                    }`}
                  >
                    <span className="mt-0.5 shrink-0">
                      {checked ? (
                        <CheckCircle2
                          className="size-4 text-ok"
                          aria-hidden="true"
                        />
                      ) : (
                        <span className="block size-4 rounded-full border border-input" />
                      )}
                    </span>
                    <span className="text-[var(--t-rotulo)] leading-snug font-normal">
                      <strong className="block text-[15px] font-medium text-foreground">
                        {item.criterion}
                      </strong>
                      {item.doneWell}
                    </span>
                  </Button>
                </li>
              );
            })}
          </ul>

          <div>
            <label
              htmlFor="session-note"
              className="block text-[var(--t-rotulo)] font-medium text-muted-foreground"
            >
              {t("sessionNoteLabel")}
            </label>
            <Textarea
              id="session-note"
              rows={2}
              value={note}
              disabled={!isPro || isSubmitting}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t("sessionNotePlaceholder")}
              className="mt-1.5 bg-muted p-3 text-[15px]"
            />
          </div>

          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{t(error)}</AlertDescription>
            </Alert>
          ) : null}

          {isPro ? (
            <Button
              type="button"
              disabled={isSubmitting}
              onClick={() => onComplete(note)}
              className="min-h-12 w-full px-5 text-[15px] font-semibold"
            >
              <Check data-icon="inline-start" aria-hidden="true" />
              <span>
                {isSubmitting
                  ? t("completingSession")
                  : session.completed
                    ? t("saveReview")
                    : t("completeAndAdvance")}
              </span>
            </Button>
          ) : (
            <Button
              variant="outline"
              render={<Link href="/billing" />}
              nativeButton={false}
              className="min-h-11 w-full"
            >
              {t("manageSubscription")}
            </Button>
          )}
        </CardContent>
      </Card>
    </aside>
  );
}
