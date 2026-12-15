import "server-only";

import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db as defaultDb } from "@/db";
import {
  learningGoal,
  learningRoadmapProposal,
  studySchedule,
} from "@/db/schema";
import { getLocalIsoDate } from "@/features/goals/goals.schemas";
import { getWeekStart } from "@/features/roadmap/roadmap.schemas";
import {
  hydrateProposalDTO,
  replaceProposalContent,
  RoadmapError,
} from "./roadmap-persistence.server";

/** Make an independently editable proposal without changing the active roadmap. */
export async function copyActiveRoadmapForUser(params: {
  userId: string;
  goalId: string;
  now?: Date;
  db?: typeof defaultDb;
}): Promise<{ proposalId: string; removedPastChallenges: boolean }> {
  const database = params.db ?? defaultDb;
  return database.transaction(async (tx) => {
    // Match the approval path's lock order so the copied source remains active.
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
    if (!goal) throw new RoadmapError("NOT_FOUND", "Goal not found");
    const [schedule] = await tx
      .select()
      .from(studySchedule)
      .where(eq(studySchedule.userId, params.userId))
      .for("update")
      .limit(1);
    if (!schedule)
      throw new RoadmapError("NOT_FOUND", "Study schedule not found");
    const [active] = await tx
      .select()
      .from(learningRoadmapProposal)
      .where(
        and(
          eq(learningRoadmapProposal.userId, params.userId),
          eq(learningRoadmapProposal.goalId, params.goalId),
          eq(learningRoadmapProposal.status, "active"),
        ),
      )
      .for("update")
      .limit(1);
    if (!active)
      throw new RoadmapError("NOT_FOUND", "Active roadmap not found");

    const content = await hydrateProposalDTO(tx, active);
    if (content.milestones.length === 0)
      throw new RoadmapError("INVALID_ROADMAP", "Invalid active roadmap");

    const weekStart = getWeekStart(
      getLocalIsoDate(schedule.timezone, params.now),
    );
    const challenges = active.weekStart === weekStart ? content.challenges : [];
    const proposalId = randomUUID();
    await tx.insert(learningRoadmapProposal).values({
      id: proposalId,
      userId: params.userId,
      goalId: params.goalId,
      parentProposalId: active.id,
      status: "completed",
      locale: active.locale,
      weekStart,
      timezone: schedule.timezone,
      pedagogicalSummary: active.pedagogicalSummary,
    });
    await replaceProposalContent(tx, {
      proposalId,
      content: {
        ...(content.pedagogicalSummary !== undefined
          ? { pedagogicalSummary: content.pedagogicalSummary }
          : {}),
        milestones: content.milestones,
        challenges,
      },
      regenerateIds: true,
    });
    return {
      proposalId,
      removedPastChallenges: challenges.length < content.challenges.length,
    };
  });
}
