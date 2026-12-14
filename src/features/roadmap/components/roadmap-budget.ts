import { isValidIsoCalendarDate } from "@/features/goals/goals.schemas";
import type { StudyScheduleDTO } from "@/features/goals/goals.schemas";
import {
  getRemainingAvailability,
  getWeekStart,
  type RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";

export type OtherGoalChallenge = {
  id: string;
  date: string;
  durationMinutes: number;
  title: string;
  goalId: string;
  goalOutcome: string;
};

export interface DayBudget {
  date: string;
  shortDay: string;
  shortDate: string;
  totalCapacity: number;
  otherGoalsMinutes: number;
  proposalMinutes: number;
  freeBeforeProposal: number;
  remainingMinutes: number;
}

export interface OtherGoalGroup {
  goalId: string;
  goalOutcome: string;
  totalMinutes: number;
  items: OtherGoalChallenge[];
}

export interface WeeklyBudgetSummary {
  days: DayBudget[];
  totalCapacity: number;
  otherGoalsTotal: number;
  freeBeforeProposal: number;
  proposalTotal: number;
  netRemaining: number;
  overCapacityMinutes: number;
  isCurrentWeek: boolean;
  hasConflict: boolean;
  otherGoalsGrouped: OtherGoalGroup[];
}

function formatDayMeta(isoDate: string, locale: string) {
  if (!isValidIsoCalendarDate(isoDate)) {
    return { shortDay: isoDate, shortDate: "" };
  }
  const [y, m, d] = isoDate.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  return {
    shortDay: new Intl.DateTimeFormat(locale, {
      weekday: "short",
      timeZone: "UTC",
    })
      .format(utc)
      .replace(/\.$/, ""),
    shortDate: new Intl.DateTimeFormat(locale, {
      day: "2-digit",
      month: "2-digit",
      timeZone: "UTC",
    }).format(utc),
  };
}

function groupOtherGoals(
  otherGoalChallenges: OtherGoalChallenge[],
): OtherGoalGroup[] {
  const grouped = new Map<string, OtherGoalGroup>();
  for (const item of otherGoalChallenges) {
    const existing = grouped.get(item.goalId) ?? {
      goalId: item.goalId,
      goalOutcome: item.goalOutcome,
      totalMinutes: 0,
      items: [],
    };
    existing.totalMinutes += item.durationMinutes;
    existing.items.push(item);
    grouped.set(item.goalId, existing);
  }
  return Array.from(grouped.values());
}

export function buildWeeklyBudgetSummary({
  proposal,
  schedule,
  localToday,
  goalTargetDate,
  otherGoalChallenges,
  locale,
}: {
  proposal: RoadmapProposalDTO | null;
  schedule: StudyScheduleDTO | null;
  localToday: string | null;
  goalTargetDate: string;
  otherGoalChallenges: OtherGoalChallenge[];
  locale: string;
}): WeeklyBudgetSummary {
  const isCurrentWeek =
    !proposal ||
    (localToday !== null && proposal.weekStart === getWeekStart(localToday));
  const remainingDays =
    schedule && localToday
      ? getRemainingAvailability(localToday, schedule).filter(
          (day) => day.date <= goalTargetDate,
        )
      : [];
  const activeChallenges =
    proposal?.status === "completed" && isCurrentWeek
      ? proposal.challenges
      : [];
  const days = remainingDays.map((day) => {
    const otherMinutes = otherGoalChallenges
      .filter((item) => item.date === day.date)
      .reduce((sum, item) => sum + item.durationMinutes, 0);
    const propMinutes = activeChallenges
      .filter((item) => item.date === day.date)
      .reduce((sum, item) => sum + item.durationMinutes, 0);
    const meta = formatDayMeta(day.date, locale);
    return {
      date: day.date,
      shortDay: meta.shortDay,
      shortDate: meta.shortDate,
      totalCapacity: day.minutes,
      otherGoalsMinutes: otherMinutes,
      proposalMinutes: propMinutes,
      freeBeforeProposal: Math.max(0, day.minutes - otherMinutes),
      remainingMinutes: day.minutes - otherMinutes - propMinutes,
    };
  });
  const totalCapacity = days.reduce((sum, day) => sum + day.totalCapacity, 0);
  const otherGoalsTotal = days.reduce(
    (sum, day) => sum + day.otherGoalsMinutes,
    0,
  );
  const freeBeforeProposal = days.reduce(
    (sum, day) => sum + day.freeBeforeProposal,
    0,
  );
  const proposalTotal = days.reduce((sum, day) => sum + day.proposalMinutes, 0);
  const overCapacityMinutes = days.reduce(
    (sum, day) => sum + Math.max(0, -day.remainingMinutes),
    0,
  );
  return {
    days,
    totalCapacity,
    otherGoalsTotal,
    freeBeforeProposal,
    proposalTotal,
    netRemaining: freeBeforeProposal - proposalTotal,
    overCapacityMinutes,
    isCurrentWeek,
    hasConflict: days.some((day) => day.remainingMinutes < 0),
    otherGoalsGrouped: groupOtherGoals(otherGoalChallenges),
  };
}
