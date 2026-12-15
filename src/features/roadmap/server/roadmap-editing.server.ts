import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db as defaultDb } from "@/db";
import {
  learningGoal,
  learningRoadmapMasteredTopic,
  learningRoadmapProposal,
} from "@/db/schema";
import {
  roadmapContentSchema,
  type RoadmapContent,
  type RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import {
  hydrateProposalDTOs,
  replaceProposalContent,
  RoadmapError,
} from "./roadmap-persistence.server";

type Database = typeof defaultDb;
type Owner = { userId: string; goalId: string; db?: Database };

/** Includes pending and failed generations without hiding the earlier editable drafts. */
export async function getRoadmapProposalsForUser(
  params: Owner,
): Promise<RoadmapProposalDTO[]> {
  const database = params.db ?? defaultDb;
  const rows = await database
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
        eq(learningRoadmapProposal.userId, params.userId),
        eq(learningRoadmapProposal.goalId, params.goalId),
        inArray(learningRoadmapProposal.status, [
          "completed",
          "pending",
          "failed",
        ]),
      ),
    )
    .orderBy(
      desc(learningRoadmapProposal.createdAt),
      desc(learningRoadmapProposal.id),
    );
  return hydrateProposalDTOs(
    database,
    rows.map(({ proposal }) => proposal),
  );
}

export async function saveRoadmapProposalForUser(
  params: Owner & { proposalId: string; content: RoadmapContent },
): Promise<void> {
  const database = params.db ?? defaultDb;
  const content = roadmapContentSchema.parse(params.content);
  await database.transaction(async (tx) => {
    const [updated] = await tx
      .update(learningRoadmapProposal)
      .set({
        pedagogicalSummary: content.pedagogicalSummary ?? null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(learningRoadmapProposal.id, params.proposalId),
          eq(learningRoadmapProposal.userId, params.userId),
          eq(learningRoadmapProposal.goalId, params.goalId),
          eq(learningRoadmapProposal.status, "completed"),
        ),
      )
      .returning({ id: learningRoadmapProposal.id });
    if (!updated) {
      const [owned] = await tx
        .select({ id: learningRoadmapProposal.id })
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
            eq(learningRoadmapProposal.id, params.proposalId),
            eq(learningRoadmapProposal.userId, params.userId),
            eq(learningRoadmapProposal.goalId, params.goalId),
          ),
        )
        .limit(1);
      throw new RoadmapError(
        owned ? "NOT_READY" : "NOT_FOUND",
        owned ? "Only drafts can be edited" : "Proposal not found",
      );
    }
    await replaceProposalContent(tx, {
      proposalId: params.proposalId,
      content,
      regenerateIds: false,
    });
  });
}

export async function getMasteredTopicsForUser(
  params: Owner,
): Promise<string[]> {
  const database = params.db ?? defaultDb;
  const rows = await database
    .select({ topic: learningRoadmapMasteredTopic.topic })
    .from(learningRoadmapMasteredTopic)
    .innerJoin(
      learningGoal,
      and(
        eq(learningGoal.id, learningRoadmapMasteredTopic.goalId),
        eq(learningGoal.userId, params.userId),
      ),
    )
    .where(
      and(
        eq(learningRoadmapMasteredTopic.userId, params.userId),
        eq(learningRoadmapMasteredTopic.goalId, params.goalId),
      ),
    )
    .orderBy(asc(learningRoadmapMasteredTopic.topic));
  return rows.map((row) => row.topic);
}

export async function setMasteredTopicForUser(
  params: Owner & { topic: string; mastered: boolean },
): Promise<void> {
  const database = params.db ?? defaultDb;
  const topic = params.topic.trim();
  if (!topic || topic.length > 2000)
    throw new RoadmapError("INVALID_ROADMAP", "Invalid topic");
  await database.transaction(async (tx) => {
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
    if (!goal) throw new RoadmapError("NOT_FOUND", "Goal not found");
    if (params.mastered) {
      await tx
        .insert(learningRoadmapMasteredTopic)
        .values({
          id: randomUUID(),
          userId: params.userId,
          goalId: params.goalId,
          topic,
        })
        .onConflictDoNothing();
    } else {
      await tx
        .delete(learningRoadmapMasteredTopic)
        .where(
          and(
            eq(learningRoadmapMasteredTopic.userId, params.userId),
            eq(learningRoadmapMasteredTopic.goalId, params.goalId),
            eq(learningRoadmapMasteredTopic.topic, topic),
          ),
        );
    }
  });
}
