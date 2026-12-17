import "server-only";
import { desc, eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import {
  learningRoadmapProposal,
  type LearningRoadmapProposal,
} from "@/db/schema";
import type { GoalRoadmapSummaryEntry } from "@/features/roadmap/roadmap.schemas";
import { getCurrentSession } from "@/lib/auth/session.server";
import {
  getActiveRoadmapForUser,
  getOtherGoalChallengesForUser,
} from "./roadmap-approval.server";
import { hydrateProposalDTOs } from "./roadmap-persistence.server";
import { getLatestRoadmapForUser } from "./roadmap.server";

export type { GoalRoadmapSummaryEntry };

export const getRoadmapProposalForGoal = cache(async (goalId: string) => {
  const session = await getCurrentSession();
  if (!session) return null;
  return getLatestRoadmapForUser({ userId: session.user.id, goalId });
});

export const getActiveRoadmapForGoal = cache(async (goalId: string) => {
  const session = await getCurrentSession();
  if (!session) return null;
  return getActiveRoadmapForUser({ userId: session.user.id, goalId });
});

export const getOtherGoalChallengesForGoal = cache(async (goalId: string) => {
  const session = await getCurrentSession();
  if (!session) return [];
  return getOtherGoalChallengesForUser({ userId: session.user.id, goalId });
});

/** Loads active and latest roadmaps per goalId for the authenticated user. */
export const getUserRoadmapsByGoal = cache(
  async (): Promise<Record<string, GoalRoadmapSummaryEntry>> => {
    const session = await getCurrentSession();
    if (!session) return {};

    const rows = await db
      .select()
      .from(learningRoadmapProposal)
      .where(eq(learningRoadmapProposal.userId, session.user.id))
      .orderBy(
        desc(learningRoadmapProposal.createdAt),
        desc(learningRoadmapProposal.id),
      );

    if (rows.length === 0) return {};

    const pickedByGoal = new Map<
      string,
      {
        active: LearningRoadmapProposal | null;
        latest: LearningRoadmapProposal | null;
      }
    >();
    const toHydrate = new Map<string, LearningRoadmapProposal>();

    for (const row of rows) {
      const entry = pickedByGoal.get(row.goalId) ?? {
        active: null,
        latest: null,
      };
      if (!entry.latest) {
        entry.latest = row;
        toHydrate.set(row.id, row);
      }
      if (row.status === "active" && !entry.active) {
        entry.active = row;
        toHydrate.set(row.id, row);
      }
      pickedByGoal.set(row.goalId, entry);
    }

    const hydrated = await hydrateProposalDTOs(db, [...toHydrate.values()]);
    const dtoById = new Map(hydrated.map((item) => [item.id, item]));
    const result: Record<string, GoalRoadmapSummaryEntry> = {};

    for (const [goalId, entry] of pickedByGoal.entries()) {
      result[goalId] = {
        activeRoadmap: entry.active
          ? (dtoById.get(entry.active.id) ?? null)
          : null,
        latestProposal: entry.latest
          ? (dtoById.get(entry.latest.id) ?? null)
          : null,
      };
    }

    return result;
  },
);
