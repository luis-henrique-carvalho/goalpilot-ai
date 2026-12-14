import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import {
  learningGoal,
  learningRoadmapProposal,
  studySchedule,
  user,
} from "@/db/schema";
import { createTestDb } from "@/test-utils/postgres-db";
import {
  completeRoadmapProposal,
  createRoadmapProposalForUser,
  failRoadmapProposal,
  getLatestRoadmapForUser,
  getStalePendingRoadmaps,
  loadRoadmapGenerationContext,
} from "./roadmap.server";

describe("roadmap generation and retrieval (postgres-test)", () => {
  const ctx = createTestDb();
  const ids: string[] = [];
  afterEach(async () => {
    for (const id of ids.splice(0))
      await ctx.db.delete(user).where(eq(user.id, id));
  });
  afterAll(async () => ctx.cleanup());
  async function seed() {
    const userId = randomUUID();
    const goalId = randomUUID();
    ids.push(userId);
    await ctx.db.insert(user).values({
      id: userId,
      name: "Learner",
      email: `${userId}@example.test`,
      emailVerified: true,
    });
    await ctx.db
      .insert(studySchedule)
      .values({ id: randomUUID(), userId, timezone: "UTC", sundayMinutes: 45 });
    await ctx.db.insert(learningGoal).values({
      id: goalId,
      userId,
      outcome: "Speak English",
      targetDate: "2099-12-31",
      successCriterion: "Talk 10 minutes",
      firstChallenge: "Introduce yourself",
    });
    return { userId, goalId };
  }
  it("persists a proposal, restricts access to its owner, and saves its generated content", async () => {
    const owner = await seed();
    const other = await seed();
    const id = await createRoadmapProposalForUser({
      ...owner,
      locale: "en",
      db: ctx.db,
    });
    expect(
      await getLatestRoadmapForUser({ ...owner, db: ctx.db }),
    ).toMatchObject({ id, status: "pending" });
    expect(
      await getLatestRoadmapForUser({
        userId: other.userId,
        goalId: owner.goalId,
        db: ctx.db,
      }),
    ).toBeNull();
    expect(
      await loadRoadmapGenerationContext({
        userId: other.userId,
        proposalId: id,
        db: ctx.db,
      }),
    ).toBeNull();
    await completeRoadmapProposal({
      userId: owner.userId,
      proposalId: id,
      weekStart: "2026-12-07",
      timezone: "UTC",
      db: ctx.db,
      content: {
        milestones: [
          {
            id: "m1",
            title: "Speak clearly",
            description: "Present a project",
            targetDate: "2027-06-01",
            topics: [],
          },
        ],
        challenges: [],
      },
    });
    expect(
      await getLatestRoadmapForUser({ ...owner, db: ctx.db }),
    ).toMatchObject({
      id,
      status: "completed",
      milestones: [{ title: "Speak clearly" }],
    });
  });
  it("prevents duplicate pending generations and allows retry after a failure", async () => {
    const owner = await seed();
    const id = await createRoadmapProposalForUser({
      ...owner,
      locale: "pt-BR",
      db: ctx.db,
    });
    await expect(
      createRoadmapProposalForUser({ ...owner, locale: "pt-BR", db: ctx.db }),
    ).rejects.toMatchObject({ code: "IN_PROGRESS" });
    await failRoadmapProposal({
      userId: owner.userId,
      proposalId: id,
      db: ctx.db,
    });
    expect(
      await getLatestRoadmapForUser({ ...owner, db: ctx.db }),
    ).toMatchObject({ status: "failed" });
    await expect(
      createRoadmapProposalForUser({ ...owner, locale: "pt-BR", db: ctx.db }),
    ).resolves.toEqual(expect.any(String));
  });
  it("rejects generation for a different user's goal", async () => {
    const owner = await seed();
    const other = await seed();
    await expect(
      createRoadmapProposalForUser({
        userId: other.userId,
        goalId: owner.goalId,
        locale: "en",
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("finds only stale pending proposals for recovery after interrupted publication", async () => {
    const stale = await seed();
    const fresh = await seed();
    const finished = await seed();
    const staleId = await createRoadmapProposalForUser({
      ...stale,
      locale: "en",
      db: ctx.db,
    });
    const freshId = await createRoadmapProposalForUser({
      ...fresh,
      locale: "en",
      db: ctx.db,
    });
    const finishedId = await createRoadmapProposalForUser({
      ...finished,
      locale: "en",
      db: ctx.db,
    });
    const old = new Date("2020-01-01T00:00:00Z");
    await ctx.db
      .update(learningRoadmapProposal)
      .set({ createdAt: old })
      .where(eq(learningRoadmapProposal.id, staleId));
    await ctx.db
      .update(learningRoadmapProposal)
      .set({ createdAt: old, status: "failed" })
      .where(eq(learningRoadmapProposal.id, finishedId));
    const pending = await getStalePendingRoadmaps({
      olderThan: new Date("2021-01-01T00:00:00Z"),
      db: ctx.db,
    });
    expect(pending).toContainEqual({ id: staleId, userId: stale.userId });
    expect(
      pending.some((item) => item.id === freshId || item.id === finishedId),
    ).toBe(false);
  });
});
