"use client";

import { ArrowRight, Check, Lock, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import {
  normalizeModalityKey,
  type MilestoneStatus,
  type RoadmapMilestoneDTO,
  type RoadmapSessionDTO,
} from "@/features/roadmap/roadmap-metrics";

/**
 * Right-side Sheet drawer (`<= 440px`) showing milestone competency, progress,
 * exit proof, planned topics, and session launch buttons.
 */
export function MilestoneDrawer({
  milestone,
  milestoneOrder,
  sessions,
  status,
  todaySessionId,
  locale,
  isPreview,
  onClose,
  onOpenSession,
}: {
  milestone: RoadmapMilestoneDTO | null;
  milestoneOrder: number;
  sessions: RoadmapSessionDTO[];
  status: MilestoneStatus;
  todaySessionId: string | null;
  locale: string;
  isPreview: boolean;
  onClose: () => void;
  onOpenSession: (sessionId: string) => void;
}) {
  const t = useTranslations("Goals.roadmap");
  const doneCount = sessions.filter((s) => Boolean(s.completed)).length;
  const pct = sessions.length
    ? Math.round((doneCount / sessions.length) * 100)
    : 0;

  return (
    <Sheet
      open={Boolean(milestone)}
      onOpenChange={(open) => !open && onClose()}
    >
      <SheetContent
        side="right"
        className="w-full gap-0 p-0 shadow-[var(--sombra-gaveta)] sm:max-w-[440px]"
      >
        {milestone ? (
          <>
            <SheetHeader className="border-b border-border p-5 pr-14 sm:p-6 sm:pr-14">
              <p className="rotulo text-primary">
                {t("milestoneNumber", {
                  number: String(milestoneOrder).padStart(2, "0"),
                })}{" "}
                · {formatCalendarDate(milestone.targetDate, locale)}
              </p>
              <SheetTitle className="font-display text-[var(--t-2)] leading-tight font-bold">
                {milestone.title}
              </SheetTitle>
              <SheetDescription className="text-[15px]">
                {milestone.competencyGoal || milestone.description}
              </SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2 text-[var(--t-rotulo)]">
                  <span className="text-muted-foreground">
                    {t("drawerProgressSummary", {
                      done: doneCount,
                      total: sessions.length,
                    })}
                  </span>
                  <span className="num font-mono font-semibold text-primary">
                    {pct}%
                  </span>
                </div>
                <Progress value={pct} aria-label={t("drawerProgressLabel")} />
              </div>

              {milestone.exitProof ? (
                <div className="rounded-lg border border-border bg-muted p-4">
                  <p className="rotulo">{t("drawerExitProofTitle")}</p>
                  <p className="mt-1 text-[15px] text-foreground">
                    {milestone.exitProof}
                  </p>
                </div>
              ) : null}

              {milestone.topics.length > 0 ? (
                <div className="space-y-2">
                  <p className="rotulo">
                    {t("drawerTopicsTitle", { count: milestone.topics.length })}
                  </p>
                  <ul className="space-y-1.5 text-[15px] text-muted-foreground">
                    {milestone.topics.map((topic) => (
                      <li key={topic} className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className="mt-2 size-1.5 shrink-0 rounded-full bg-primary"
                        />
                        <span>{topic}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="space-y-3">
                <p className="rotulo">{t("drawerSessionsTitle")}</p>
                <ol className="divide-y divide-border rounded-lg border border-border bg-card">
                  {sessions.map((session) => {
                    const isToday = session.id === todaySessionId;
                    const canOpen = !isPreview && status !== "locked";
                    const modalityKey = normalizeModalityKey(session.modality);
                    const modalityLabel = modalityKey
                      ? t(`modalities.${modalityKey}`)
                      : session.modality;

                    return (
                      <li key={session.id} className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-start gap-3">
                            <span className="mt-0.5 shrink-0">
                              {session.completed ? (
                                <Check
                                  className="size-4 text-ok"
                                  aria-hidden="true"
                                />
                              ) : status === "locked" && !isPreview ? (
                                <Lock
                                  className="size-4 text-muted-foreground"
                                  aria-hidden="true"
                                />
                              ) : isToday ? (
                                <ArrowRight
                                  className="size-4 text-primary"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </span>
                            <div className="min-w-0">
                              <p className="text-[15px] font-medium text-foreground">
                                {session.title}
                              </p>
                              <p className="num mt-1 flex flex-wrap items-center gap-2 font-mono text-[var(--t-rotulo)] text-muted-foreground">
                                <span>
                                  {session.scheduledDateLabel ||
                                    formatCalendarDate(session.date, locale)}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {t("minutes", {
                                    minutes: session.durationMinutes,
                                  })}
                                </span>
                                {modalityLabel ? (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{modalityLabel}</span>
                                  </>
                                ) : null}
                              </p>
                              {session.jitGenerated === false ? (
                                <p className="mt-1 inline-flex items-center gap-1 text-[var(--t-rotulo)] text-muted-foreground">
                                  <Sparkles
                                    className="size-3 shrink-0 text-primary"
                                    aria-hidden="true"
                                  />
                                  <span>{t("drawerJitHint")}</span>
                                </p>
                              ) : null}
                            </div>
                          </div>
                          {canOpen ? (
                            <Button
                              type="button"
                              variant={isToday ? "default" : "outline"}
                              onClick={() => onOpenSession(session.id)}
                              className="min-h-11 shrink-0 px-3.5 text-[var(--t-rotulo)] font-semibold"
                            >
                              {session.completed
                                ? t("reviewSession")
                                : isToday
                                  ? t("startSession")
                                  : t("openSession")}
                            </Button>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
