import "server-only";

import { and, eq, ne } from "drizzle-orm";
import { db as defaultDb } from "@/db";
import {
  learningGoal,
  learningRoadmapProposal,
  studySchedule,
} from "@/db/schema";
import { getLocalIsoDate } from "@/features/goals/goals.schemas";
import {
  getRemainingAvailability,
  getWeekStart,
  roadmapContentSchema,
  type RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import { RoadmapError } from "./roadmap.server";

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
  const rows = await database
    .select({
      content: learningRoadmapProposal.contentJson,
      goalId: learningGoal.id,
      outcome: learningGoal.outcome,
    })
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
        eq(learningRoadmapProposal.userId, params.userId),
        eq(learningRoadmapProposal.status, "active"),
        ne(learningRoadmapProposal.goalId, params.goalId),
      ),
    );
  return rows.flatMap((row) => {
    const content = parseStoredContent(row.content);
    return content.challenges
      .filter((challenge) => days.has(challenge.date))
      .map((challenge) => ({
        id: challenge.id,
        date: challenge.date,
        durationMinutes: challenge.durationMinutes,
        title: challenge.title,
        goalId: row.goalId,
        goalOutcome: row.outcome,
      }));
  });
}

function parseStoredContent(content: string | null) {
  try {
    return roadmapContentSchema.parse(JSON.parse(content ?? "null"));
  } catch {
    throw new RoadmapError("INVALID_ROADMAP", "Roadmap content is invalid");
  }
}

function validateApproval(
  proposal: typeof learningRoadmapProposal.$inferSelect,
  goal: typeof learningGoal.$inferSelect,
  schedule: typeof studySchedule.$inferSelect,
  others: { content: string | null }[],
  now?: Date,
): void {
  const content = parseStoredContent(proposal.contentJson);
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
        (i > 0 && item.targetDate < content.milestones[i - 1].targetDate),
    )
  )
    throw new RoadmapError("INVALID_ROADMAP", "Invalid milestones");
  const availability = getRemainingAvailability(today, schedule).filter(
    (day) => day.date <= goal.targetDate,
  );
  const capacity = new Map(availability.map((day) => [day.date, day.minutes]));
  for (const row of others)
    for (const challenge of parseStoredContent(row.content).challenges) {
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
      !capacity.has(challenge.date) ||
      challenge.date > goal.targetDate
    )
      throw new RoadmapError("INVALID_ROADMAP", "Invalid challenge");
    const remaining = capacity.get(challenge.date)!;
    if (challenge.durationMinutes > remaining)
      throw new RoadmapError(
        "CAPACITY_EXCEEDED",
        "Insufficient daily availability",
      );
    capacity.set(challenge.date, remaining - challenge.durationMinutes);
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
    const others = await tx
      .select({ content: learningRoadmapProposal.contentJson })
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
          eq(learningRoadmapProposal.userId, params.userId),
          eq(learningRoadmapProposal.status, "active"),
          ne(learningRoadmapProposal.goalId, params.goalId),
        ),
      );
    validateApproval(proposal, goal, schedule, others, params.now);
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
      .set({ status: "active" })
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
  return {
    id: row.proposal.id,
    goalId: row.proposal.goalId,
    status: "completed",
    isActive: true,
    weekStart: row.proposal.weekStart,
    timezone: row.proposal.timezone,
    ...parseStoredContent(row.proposal.contentJson),
  };
}
