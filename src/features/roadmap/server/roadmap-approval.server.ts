import "server-only";

import { and, asc, eq, ne } from "drizzle-orm";
import { db as defaultDb } from "@/db";
import {
  learningGoal,
  learningRoadmapChallenge,
  learningRoadmapProposal,
  studySchedule,
} from "@/db/schema";
import { getLocalIsoDate } from "@/features/goals/goals.schemas";
import {
  getRemainingAvailability,
  getWeekStart,
  type RoadmapContent,
  type RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import {
  hydrateProposalDTO,
  RoadmapError,
  type RoadmapDbExecutor,
} from "./roadmap-persistence.server";

type Database = typeof defaultDb;
type Deps = { db?: Database };
type ApprovalParams = {
  userId: string;
  goalId: string;
  proposalId: string;
  now?: Date;
} & Deps;

type OtherChallenge = {
  id: string;
  date: string;
  durationMinutes: number;
  title: string;
  goalId: string;
  goalOutcome: string;
};

async function loadActiveChallengesForOtherGoals(
  executor: RoadmapDbExecutor,
  userId: string,
  excludedGoalId: string,
): Promise<OtherChallenge[]> {
  return executor
    .select({
      id: learningRoadmapChallenge.id,
      date: learningRoadmapChallenge.date,
      durationMinutes: learningRoadmapChallenge.durationMinutes,
      title: learningRoadmapChallenge.title,
      goalId: learningGoal.id,
      goalOutcome: learningGoal.outcome,
    })
    .from(learningRoadmapChallenge)
    .innerJoin(
      learningRoadmapProposal,
      eq(learningRoadmapProposal.id, learningRoadmapChallenge.proposalId),
    )
    .innerJoin(
      learningGoal,
      and(
        eq(learningGoal.id, learningRoadmapProposal.goalId),
        eq(learningGoal.userId, userId),
      ),
    )
    .where(
      and(
        eq(learningRoadmapProposal.userId, userId),
        eq(learningRoadmapProposal.status, "active"),
        ne(learningRoadmapProposal.goalId, excludedGoalId),
      ),
    )
    .orderBy(
      asc(learningRoadmapChallenge.orderIndex),
      asc(learningRoadmapChallenge.id),
    );
}

/** Read commitments only for the current user's other active goals. */
export async function getOtherGoalChallengesForUser(
  params: { userId: string; goalId: string; now?: Date } & Deps,
): Promise<OtherChallenge[]> {
  const database = params.db ?? defaultDb;
  const [goal] = await database
    .select({ id: learningGoal.id })
    .from(learningGoal)
    .where(
      and(
        eq(learningGoal.id, params.goalId),
        eq(learningGoal.userId, params.userId),
      ),
    )
    .limit(1);
  if (!goal) return [];
  const [schedule] = await database
    .select()
    .from(studySchedule)
    .where(eq(studySchedule.userId, params.userId))
    .limit(1);
  if (!schedule) return [];
  const today = getLocalIsoDate(schedule.timezone, params.now);
  const days = new Set(
    getRemainingAvailability(today, schedule).map((day) => day.date),
  );
  const rows = await loadActiveChallengesForOtherGoals(
    database,
    params.userId,
    params.goalId,
  );
  return rows.filter((row) => days.has(row.date));
}

function validateApproval(
  proposal: typeof learningRoadmapProposal.$inferSelect,
  content: RoadmapContent,
  goal: typeof learningGoal.$inferSelect,
  schedule: typeof studySchedule.$inferSelect,
  otherChallenges: { date: string; durationMinutes: number }[],
  now?: Date,
): void {
  if (content.milestones.length === 0)
    throw new RoadmapError("INVALID_ROADMAP", "Roadmap content is invalid");
  const today = getLocalIsoDate(schedule.timezone, now);
  const weekStart = getWeekStart(today);
  if (content.challenges.length && proposal.weekStart !== weekStart)
    throw new RoadmapError("STALE_WEEK", "Proposal belongs to another week");
  const milestoneIds = new Set(content.milestones.map((item) => item.id));
  const challengeIds = new Set(content.challenges.map((item) => item.id));
  if (
    milestoneIds.size !== content.milestones.length ||
    challengeIds.size !== content.challenges.length ||
    content.milestones.some(
      (item, i) =>
        item.targetDate < today ||
        item.targetDate > goal.targetDate ||
        (i > 0 && item.targetDate < content.milestones[i - 1].targetDate) ||
        item.prerequisiteMilestoneIds?.some(
          (prereqId) => prereqId === item.id || !milestoneIds.has(prereqId),
        ),
    )
  )
    throw new RoadmapError("INVALID_ROADMAP", "Invalid milestones");
  const availability = getRemainingAvailability(today, schedule).filter(
    (day) => day.date <= goal.targetDate,
  );
  const capacity = new Map(availability.map((day) => [day.date, day.minutes]));
  for (const challenge of otherChallenges) {
    const remaining = capacity.get(challenge.date);
    if (remaining !== undefined)
      capacity.set(challenge.date, remaining - challenge.durationMinutes);
  }
  if ([...capacity.values()].some((minutes) => minutes < 0))
    throw new RoadmapError(
      "CAPACITY_EXCEEDED",
      "Existing challenges exceed daily availability",
    );
  if (
    !content.challenges.length &&
    [...capacity.values()].some((minutes) => minutes > 0)
  )
    throw new RoadmapError(
      "INVALID_ROADMAP",
      "Challenge required when time remains",
    );
  for (const challenge of content.challenges) {
    if (
      !milestoneIds.has(challenge.milestoneId) ||
      challenge.date < today ||
      challenge.date > goal.targetDate
    )
      throw new RoadmapError("INVALID_ROADMAP", "Invalid challenge");
    const remaining = capacity.get(challenge.date);
    if (remaining !== undefined) {
      if (challenge.durationMinutes > remaining)
        throw new RoadmapError(
          "CAPACITY_EXCEEDED",
          "Insufficient daily availability",
        );
      capacity.set(challenge.date, remaining - challenge.durationMinutes);
    }
  }
}

/** The shared schedule row serializes approvals of every goal belonging to the user. */
export async function approveRoadmapForUser(
  params: ApprovalParams,
): Promise<void> {
  const database = params.db ?? defaultDb;
  await database.transaction(async (tx) => {
    // Goals updates acquire the goal row before the schedule row: keep the same order.
    const [goal] = await tx
      .select()
      .from(learningGoal)
      .where(
        and(
          eq(learningGoal.id, params.goalId),
          eq(learningGoal.userId, params.userId),
        ),
      )
      .for("update")
      .limit(1);
    if (!goal) throw new RoadmapError("NOT_FOUND", "Goal not found");
    const [schedule] = await tx
      .select()
      .from(studySchedule)
      .where(eq(studySchedule.userId, params.userId))
      .for("update")
      .limit(1);
    if (!schedule) throw new RoadmapError("NOT_FOUND", "Schedule not found");
    const [proposal] = await tx
      .select()
      .from(learningRoadmapProposal)
      .where(
        and(
          eq(learningRoadmapProposal.id, params.proposalId),
          eq(learningRoadmapProposal.goalId, params.goalId),
          eq(learningRoadmapProposal.userId, params.userId),
        ),
      )
      .for("update")
      .limit(1);
    if (!proposal) throw new RoadmapError("NOT_FOUND", "Proposal not found");
    if (proposal.status === "active" || proposal.status === "archived") return;
    if (proposal.status !== "completed")
      throw new RoadmapError("NOT_READY", "Proposal is not ready");
    const [content, otherChallenges] = await Promise.all([
      hydrateProposalDTO(tx, proposal),
      loadActiveChallengesForOtherGoals(tx, params.userId, params.goalId),
    ]);
    validateApproval(
      proposal,
      content,
      goal,
      schedule,
      otherChallenges,
      params.now,
    );
    await tx
      .update(learningRoadmapProposal)
      .set({ status: "archived" })
      .where(
        and(
          eq(learningRoadmapProposal.userId, params.userId),
          eq(learningRoadmapProposal.goalId, params.goalId),
          eq(learningRoadmapProposal.status, "active"),
        ),
      );
    await tx
      .update(learningRoadmapProposal)
      .set({
        status: "active",
        progressDayIndex: 0,
        finalProofTaken: false,
        finalProofScore: null,
      })
      .where(
        and(
          eq(learningRoadmapProposal.id, params.proposalId),
          eq(learningRoadmapProposal.userId, params.userId),
        ),
      );
  });
}

export async function getActiveRoadmapForUser(
  params: { userId: string; goalId: string } & Deps,
): Promise<RoadmapProposalDTO | null> {
  const database = params.db ?? defaultDb;
  const [row] = await database
    .select({ proposal: learningRoadmapProposal })
    .from(learningRoadmapProposal)
    .innerJoin(
      learningGoal,
      and(
        eq(learningGoal.id, learningRoadmapProposal.goalId),
        eq(learningGoal.userId, params.userId),
      ),
    )
    .where(
      and(
        eq(learningRoadmapProposal.goalId, params.goalId),
        eq(learningRoadmapProposal.userId, params.userId),
        eq(learningRoadmapProposal.status, "active"),
      ),
    )
    .limit(1);
  if (!row) return null;
  return hydrateProposalDTO(database, row.proposal);
}
