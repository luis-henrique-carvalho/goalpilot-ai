import "server-only";

import { randomUUID } from "node:crypto";
import { and, desc, eq, lt } from "drizzle-orm";
import { db as defaultDb } from "@/db";
import {
  learningGoal,
  learningRoadmapProposal,
  learningRoadmapMasteredTopic,
  studySchedule,
} from "@/db/schema";
import { getLocalIsoDate } from "@/features/goals/goals.schemas";
import {
  getWeekStart,
  roadmapContentSchema,
  type RoadmapContent,
  type RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";

export class RoadmapError extends Error {
  constructor(
    public readonly code:
      | "NOT_FOUND"
      | "IN_PROGRESS"
      | "NOT_READY"
      | "STALE_WEEK"
      | "INVALID_ROADMAP"
      | "CAPACITY_EXCEEDED",
    message: string,
  ) {
    super(message);
  }
}

type Database = typeof defaultDb;
type Deps = { db?: Database };

/** Every operation scopes goal and proposal to the authenticated owner. */
export async function createRoadmapProposalForUser(
  params: { userId: string; goalId: string; locale: "en" | "pt-BR" } & Deps,
): Promise<string> {
  const database = params.db ?? defaultDb;
  return database.transaction(async (tx) => {
    const [goal] = await tx
      .select({ id: learningGoal.id })
      .from(learningGoal)
      .where(
        and(
          eq(learningGoal.id, params.goalId),
          eq(learningGoal.userId, params.userId),
        ),
      )
      .limit(1);
    const [schedule] = await tx
      .select()
      .from(studySchedule)
      .where(eq(studySchedule.userId, params.userId))
      .limit(1);
    if (!goal || !schedule)
      throw new RoadmapError("NOT_FOUND", "Goal or schedule not found");
    const id = randomUUID();
    const [created] = await tx
      .insert(learningRoadmapProposal)
      .values({
        id,
        userId: params.userId,
        goalId: params.goalId,
        status: "pending",
        locale: params.locale,
        weekStart: getWeekStart(getLocalIsoDate(schedule.timezone)),
        timezone: schedule.timezone,
      })
      .onConflictDoNothing()
      .returning({ id: learningRoadmapProposal.id });
    if (!created)
      throw new RoadmapError(
        "IN_PROGRESS",
        "Roadmap generation already running",
      );
    return created.id;
  });
}

export async function getLatestRoadmapForUser(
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
      ),
    )
    .orderBy(
      desc(learningRoadmapProposal.createdAt),
      desc(learningRoadmapProposal.id),
    )
    .limit(1);
  if (!row) return null;
  const proposal = row.proposal;
  const content = proposal.contentJson
    ? roadmapContentSchema.parse(JSON.parse(proposal.contentJson))
    : { milestones: [], challenges: [] };
  return {
    id: proposal.id,
    goalId: proposal.goalId,
    status:
      proposal.status === "active" || proposal.status === "archived"
        ? "completed"
        : (proposal.status as RoadmapProposalDTO["status"]),
    isActive: proposal.status === "active",
    weekStart: proposal.weekStart,
    timezone: proposal.timezone,
    ...content,
  };
}

export async function loadRoadmapGenerationContext(
  params: { userId: string; proposalId: string } & Deps,
): Promise<{
  proposal: typeof learningRoadmapProposal.$inferSelect;
  goal: typeof learningGoal.$inferSelect;
  schedule: typeof studySchedule.$inferSelect;
  masteredTopics: string[];
} | null> {
  const database = params.db ?? defaultDb;
  const [row] = await database
    .select({
      proposal: learningRoadmapProposal,
      goal: learningGoal,
      schedule: studySchedule,
    })
    .from(learningRoadmapProposal)
    .innerJoin(
      learningGoal,
      and(
        eq(learningGoal.id, learningRoadmapProposal.goalId),
        eq(learningGoal.userId, params.userId),
      ),
    )
    .innerJoin(studySchedule, eq(studySchedule.userId, params.userId))
    .where(
      and(
        eq(learningRoadmapProposal.id, params.proposalId),
        eq(learningRoadmapProposal.userId, params.userId),
        eq(learningRoadmapProposal.status, "pending"),
      ),
    )
    .limit(1);
  if (!row) return null;
  const topics = await database
    .select({ topic: learningRoadmapMasteredTopic.topic })
    .from(learningRoadmapMasteredTopic)
    .where(
      and(
        eq(learningRoadmapMasteredTopic.userId, params.userId),
        eq(learningRoadmapMasteredTopic.goalId, row.goal.id),
      ),
    );
  return { ...row, masteredTopics: topics.map((item) => item.topic) };
}

export async function completeRoadmapProposal(
  params: {
    userId: string;
    proposalId: string;
    weekStart: string;
    timezone: string;
    content: RoadmapContent;
  } & Deps,
): Promise<void> {
  const database = params.db ?? defaultDb;
  await database
    .update(learningRoadmapProposal)
    .set({
      status: "completed",
      weekStart: params.weekStart,
      timezone: params.timezone,
      contentJson: JSON.stringify(params.content),
    })
    .where(
      and(
        eq(learningRoadmapProposal.id, params.proposalId),
        eq(learningRoadmapProposal.userId, params.userId),
        eq(learningRoadmapProposal.status, "pending"),
      ),
    );
}

export async function failRoadmapProposal(
  params: { userId: string; proposalId: string } & Deps,
): Promise<void> {
  const database = params.db ?? defaultDb;
  await database
    .update(learningRoadmapProposal)
    .set({ status: "failed" })
    .where(
      and(
        eq(learningRoadmapProposal.id, params.proposalId),
        eq(learningRoadmapProposal.userId, params.userId),
        eq(learningRoadmapProposal.status, "pending"),
      ),
    );
}

/** Pending proposals also form a recoverable publication queue. */
export async function getStalePendingRoadmaps(
  params: { olderThan: Date } & Deps,
): Promise<{ id: string; userId: string }[]> {
  return (params.db ?? defaultDb)
    .select({
      id: learningRoadmapProposal.id,
      userId: learningRoadmapProposal.userId,
    })
    .from(learningRoadmapProposal)
    .where(
      and(
        eq(learningRoadmapProposal.status, "pending"),
        lt(learningRoadmapProposal.createdAt, params.olderThan),
      ),
    );
}
