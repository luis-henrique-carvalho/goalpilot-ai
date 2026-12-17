"use client";

import { CalendarClockIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { formatCalendarDate } from "@/features/goals/goal-date-utils";
import type { LearningGoalDTO } from "@/features/goals/goals.schemas";
import type { AppLocale } from "@/i18n/routing";

interface UnifiedGoalsHeaderProps {
  selectedGoal: LearningGoalDTO | null;
  overlineKey:
    "overlineEmpty" | "overlinePreview" | "overlineActive" | "overlineDraft";
  isPro: boolean;
  hasGoals: boolean;
  locale: AppLocale;
  onOpenSchedule: () => void;
  onOpenWizard: () => void;
}

/**
 * Top framing header for the unified `/goals` workspace following DESIGN.md section 6.1.
 */
export function UnifiedGoalsHeader({
  selectedGoal,
  overlineKey,
  isPro,
  hasGoals,
  locale,
  onOpenSchedule,
  onOpenWizard,
}: UnifiedGoalsHeaderProps) {
  const t = useTranslations("Goals.unified");

  return (
    <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <p className="rotulo text-primary">— {t(overlineKey)}</p>
        <h1 className="mt-2 font-display text-[var(--t-4)] leading-[1.1] font-bold tracking-[-0.032em] text-foreground">
          {selectedGoal ? selectedGoal.outcome : t("pageTitle")}
          <span className="text-primary">.</span>
        </h1>
        <p className="mt-1 text-base text-muted-foreground">
          {selectedGoal
            ? t("goalSubtitle", {
                criterion: selectedGoal.successCriterion,
                date: formatCalendarDate(selectedGoal.targetDate, locale),
              })
            : t("pageSubtitle")}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={onOpenSchedule}
          className="min-h-11 px-4 text-[15px]"
        >
          <CalendarClockIcon
            data-icon="inline-start"
            className="text-primary"
            aria-hidden="true"
          />
          <span>{t("scheduleButton")}</span>
        </Button>
        {isPro ? (
          <Button
            type="button"
            variant={hasGoals ? "outline" : "default"}
            onClick={onOpenWizard}
            className="min-h-11 px-4 text-[15px] font-semibold"
          >
            <PlusIcon
              data-icon="inline-start"
              className={hasGoals ? "text-primary" : undefined}
              aria-hidden="true"
            />
            <span>{t("newGoalButton")}</span>
          </Button>
        ) : null}
      </div>
    </header>
  );
}
