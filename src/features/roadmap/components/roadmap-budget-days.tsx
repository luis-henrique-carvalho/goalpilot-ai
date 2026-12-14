"use client";
// shadcn-ignore: stacked progress bars for daily budget

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { DayBudget } from "./roadmap-budget";

export function RoadmapBudgetDays({ days }: { days: DayBudget[] }) {
  const t = useTranslations("Goals.roadmap");

  return (
    <div className="space-y-2.5">
      {days.map((day) => {
        const used = day.otherGoalsMinutes + day.proposalMinutes;
        const pctOther =
          day.totalCapacity > 0
            ? Math.min(100, (day.otherGoalsMinutes / day.totalCapacity) * 100)
            : 0;
        const pctProp =
          day.totalCapacity > 0
            ? Math.min(
                100 - pctOther,
                (day.proposalMinutes / day.totalCapacity) * 100,
              )
            : 0;
        return (
          <div key={day.date} className="space-y-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium capitalize">
                {day.shortDay} · {day.shortDate}
              </span>
              <div className="flex items-center gap-1.5 tabular-nums">
                <span className="font-medium text-foreground">
                  {t("dayUsage", { used, cap: day.totalCapacity })}
                </span>
                {day.remainingMinutes < 0 ? (
                  <strong className="font-semibold text-destructive">
                    ({t("dayOver", { over: Math.abs(day.remainingMinutes) })})
                  </strong>
                ) : day.remainingMinutes > 0 ? (
                  <span className="text-[11px] text-muted-foreground">
                    ({t("dayLeftShort", { left: day.remainingMinutes })})
                  </span>
                ) : null}
              </div>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
              {pctOther > 0 ? (
                <div
                  className="bg-amber-500/80"
                  style={{ width: `${pctOther}%` }}
                />
              ) : null}
              {pctProp > 0 ? (
                <div
                  className={cn(
                    day.remainingMinutes < 0 ? "bg-destructive" : "bg-primary",
                  )}
                  style={{ width: `${pctProp}%` }}
                />
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
