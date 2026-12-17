import "server-only";

import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, lt, sql } from "drizzle-orm";
import { db as defaultDb } from "@/db";
import {
  learningGoal,
  learningRoadmapChallenge,
  learningRoadmapProposal,
  studySchedule,
} from "@/db/schema";
import {
  getLocalIsoDate,
  parseDiagnosticContextJson,
  type DiagnosticBrief,
} from "@/features/goals/goals.schemas";
import {
  getWeekStart,
  roadmapContentSchema,
  type RoadmapContent,
  type RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import {
  hydrateProposalDTO,
  replaceProposalContent,
  RoadmapError,
} from "./roadmap-persistence.server";

export { RoadmapError };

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
      .for("update")
      .limit(1);
    const [schedule] = await tx
      .select()
      .from(studySchedule)
      .where(eq(studySchedule.userId, params.userId))
      .limit(1);
    if (!goal || !schedule)
      throw new RoadmapError("NOT_FOUND", "Goal or schedule not found");
    const [activeProposal] = await tx
      .select({ id: learningRoadmapProposal.id })
      .from(learningRoadmapProposal)
      .where(
        and(
          eq(learningRoadmapProposal.goalId, params.goalId),
          eq(learningRoadmapProposal.userId, params.userId),
          eq(learningRoadmapProposal.status, "active"),
        ),
      )
      .limit(1);
    if (activeProposal)
      throw new RoadmapError("NOT_READY", "Active roadmap is already locked");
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
  return hydrateProposalDTO(database, row.proposal);
}

export async function loadRoadmapGenerationContext(
  params: { userId: string; proposalId: string } & Deps,
): Promise<{
  proposal: typeof learningRoadmapProposal.$inferSelect;
  goal: typeof learningGoal.$inferSelect;
  schedule: typeof studySchedule.$inferSelect;
  diagnosticContext: DiagnosticBrief | null;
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
  return {
    ...row,
    diagnosticContext: parseDiagnosticContextJson(
      row.goal.diagnosticContextJson,
    ),
    masteredTopics: [],
  };
}

export async function completeRoadmapProposal(
  params: {
    userId: string;
    proposalId: string;
    weekStart: string;
    timezone: string;
    content: RoadmapContent;
    generationMetadata?: Record<string, unknown>;
  } & Deps,
): Promise<void> {
  const database = params.db ?? defaultDb;
  const parsed = roadmapContentSchema.parse(params.content);
  await database.transaction(async (tx) => {
    const [updated] = await tx
      .update(learningRoadmapProposal)
      .set({
        status: "completed",
        weekStart: params.weekStart,
        timezone: params.timezone,
        pedagogicalSummary: parsed.pedagogicalSummary ?? null,
        generationMetadataJson: params.generationMetadata
          ? JSON.stringify(params.generationMetadata)
          : null,
      })
      .where(
        and(
          eq(learningRoadmapProposal.id, params.proposalId),
          eq(learningRoadmapProposal.userId, params.userId),
          eq(learningRoadmapProposal.status, "pending"),
        ),
      )
      .returning({ id: learningRoadmapProposal.id });
    if (!updated) return;
    await replaceProposalContent(tx, {
      proposalId: params.proposalId,
      content: parsed,
      regenerateIds: true,
    });
  });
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

/**
 * Mark abandoned pending proposals older than `olderThan` as `failed` so an
 * interrupted job or unreachable `onFailure` hook cannot leave a goal stuck
 * polling in `pending` forever.
 */
export async function failStalePendingRoadmaps(
  params: { olderThan: Date } & Deps,
): Promise<{ id: string; userId: string }[]> {
  return (params.db ?? defaultDb)
    .update(learningRoadmapProposal)
    .set({ status: "failed" })
    .where(
      and(
        eq(learningRoadmapProposal.status, "pending"),
        lt(learningRoadmapProposal.createdAt, params.olderThan),
      ),
    )
    .returning({
      id: learningRoadmapProposal.id,
      userId: learningRoadmapProposal.userId,
    });
}

/**
 * Mark an active roadmap session completed, persist an optional reflection note,
 * and advance `progress_day_index` monotonically under a row lock.
 */
export async function completeSessionForUser(
  params: {
    userId: string;
    goalId: string;
    challengeId: string;
    note?: string;
  } & Deps,
): Promise<RoadmapProposalDTO> {
  const database = params.db ?? defaultDb;
  return database.transaction(async (tx) => {
    const [proposal] = await tx
      .select()
      .from(learningRoadmapProposal)
      .where(
        and(
          eq(learningRoadmapProposal.goalId, params.goalId),
          eq(learningRoadmapProposal.userId, params.userId),
          eq(learningRoadmapProposal.status, "active"),
        ),
      )
      .for("update")
      .limit(1);

    if (!proposal) {
      throw new RoadmapError("NOT_FOUND", "Active roadmap not found");
    }

    const challenges = await tx
      .select({ id: learningRoadmapChallenge.id })
      .from(learningRoadmapChallenge)
      .where(eq(learningRoadmapChallenge.proposalId, proposal.id))
      .orderBy(
        asc(learningRoadmapChallenge.orderIndex),
        asc(learningRoadmapChallenge.id),
      );

    const challengeIndex = challenges.findIndex(
      (item) => item.id === params.challengeId,
    );
    if (challengeIndex === -1) {
      throw new RoadmapError("NOT_FOUND", "Challenge not found");
    }

    await tx
      .update(learningRoadmapChallenge)
      .set({
        completed: true,
        ...(params.note !== undefined
          ? { completedNote: params.note.trim() || null }
          : {}),
      })
      .where(
        and(
          eq(learningRoadmapChallenge.id, params.challengeId),
          eq(learningRoadmapChallenge.proposalId, proposal.id),
        ),
      );

    const nextCursor = challengeIndex + 1;
    const [updatedProposal] = await tx
      .update(learningRoadmapProposal)
      .set({
        progressDayIndex: sql`GREATEST(${learningRoadmapProposal.progressDayIndex}, ${nextCursor})`,
      })
      .where(eq(learningRoadmapProposal.id, proposal.id))
      .returning();

    return hydrateProposalDTO(tx, updatedProposal ?? proposal);
  });
}

/**
 * Record the final proof outcome on an active roadmap once every scheduled
 * session has been completed.
 */
export async function recordFinalProofForUser(
  params: { userId: string; goalId: string; score: number } & Deps,
): Promise<RoadmapProposalDTO> {
  if (
    !Number.isInteger(params.score) ||
    params.score < 0 ||
    params.score > 100
  ) {
    throw new RoadmapError(
      "INVALID_ROADMAP",
      "Final proof score must be an integer between 0 and 100",
    );
  }

  const database = params.db ?? defaultDb;
  return database.transaction(async (tx) => {
    const [proposal] = await tx
      .select()
      .from(learningRoadmapProposal)
      .where(
        and(
          eq(learningRoadmapProposal.goalId, params.goalId),
          eq(learningRoadmapProposal.userId, params.userId),
          eq(learningRoadmapProposal.status, "active"),
        ),
      )
      .for("update")
      .limit(1);

    if (!proposal) {
      throw new RoadmapError("NOT_FOUND", "Active roadmap not found");
    }

    const challenges = await tx
      .select({ completed: learningRoadmapChallenge.completed })
      .from(learningRoadmapChallenge)
      .where(eq(learningRoadmapChallenge.proposalId, proposal.id));

    if (
      challenges.length === 0 ||
      challenges.some((challenge) => !challenge.completed)
    ) {
      throw new RoadmapError(
        "NOT_READY",
        "All sessions must be completed before recording final proof",
      );
    }

    const [updatedProposal] = await tx
      .update(learningRoadmapProposal)
      .set({
        finalProofTaken: true,
        finalProofScore: params.score,
      })
      .where(eq(learningRoadmapProposal.id, proposal.id))
      .returning();

    return hydrateProposalDTO(tx, updatedProposal ?? proposal);
  });
}
