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
import { getRoadmapProposalsForUser } from "./roadmap-editing.server";
import { copyActiveRoadmapForUser } from "./roadmap-copy.server";
import { approveRoadmapForUser } from "./roadmap-approval.server";
import { replaceProposalContent } from "./roadmap-persistence.server";

const content = {
  milestones: [
    {
      id: "m1",
      title: "Speaking",
      description: "Present",
      targetDate: "2031-12-31",
      topics: ["Introductions"],
    },
    {
      id: "m2",
      title: "Q&A",
      description: "Follow-up",
      targetDate: "2031-12-31",
      topics: ["Clarifications"],
      prerequisiteMilestoneIds: ["m1"],
    },
  ],
  challenges: [
    {
      id: "c1",
      milestoneId: "m1",
      title: "Introduce",
      date: "2030-01-07",
      durationMinutes: 20,
      instructions: "Speak",
      completionCriterion: "Finish",
    },
  ],
};
describe("copy active learning roadmap (postgres-test)", () => {
  const ctx = createTestDb();
  const ids: string[] = [];
  afterEach(async () => {
    for (const id of ids.splice(0))
      await ctx.db.delete(user).where(eq(user.id, id));
  });
  afterAll(async () => ctx.cleanup());
  async function seed(weekStart = "2030-01-07") {
    const userId = randomUUID(),
      goalId = randomUUID(),
      activeId = randomUUID(),
      existingId = randomUUID();
    ids.push(userId);
    await ctx.db.insert(user).values({
      id: userId,
      name: "Learner",
      email: `${userId}@example.test`,
      emailVerified: true,
    });
    await ctx.db.insert(studySchedule).values({
      id: randomUUID(),
      userId,
      timezone: "America/Sao_Paulo",
      mondayMinutes: 60,
    });
    await ctx.db.insert(learningGoal).values({
      id: goalId,
      userId,
      outcome: "Speak",
      targetDate: "2032-01-01",
      successCriterion: "Present",
      firstChallenge: "Introduce",
    });
    await ctx.db.insert(learningRoadmapProposal).values([
      {
        id: activeId,
        userId,
        goalId,
        status: "active",
        locale: "pt-BR",
        weekStart,
        timezone: "America/Sao_Paulo",
      },
      {
        id: existingId,
        userId,
        goalId,
        status: "completed",
        locale: "pt-BR",
        weekStart,
        timezone: "America/Sao_Paulo",
      },
    ]);
    await replaceProposalContent(ctx.db, {
      proposalId: activeId,
      content,
      regenerateIds: true,
    });
    await replaceProposalContent(ctx.db, {
      proposalId: existingId,
      content,
      regenerateIds: true,
    });
    return { userId, goalId, activeId, existingId, db: ctx.db };
  }
  it("copies current-week challenges and preserves the active roadmap and existing drafts", async () => {
    const owner = await seed();
    const result = await copyActiveRoadmapForUser({
      ...owner,
      now: new Date("2030-01-07T15:00:00Z"),
    });
    expect(result.removedPastChallenges).toBe(false);
    const drafts = await getRoadmapProposalsForUser(owner);
    const copied = drafts.find((item) => item.id === result.proposalId);
    expect(drafts.some((item) => item.id === owner.existingId)).toBe(true);
    expect(copied).toMatchObject({
      id: result.proposalId,
      parentProposalId: owner.activeId,
      weekStart: "2030-01-07",
      milestones: [
        expect.objectContaining({
          title: "Speaking",
          topics: ["Introductions"],
        }),
        expect.objectContaining({ title: "Q&A", topics: ["Clarifications"] }),
      ],
      challenges: [
        expect.objectContaining({ title: "Introduce", durationMinutes: 20 }),
      ],
    });
    expect(copied?.milestones[1]?.prerequisiteMilestoneIds).toEqual([
      copied?.milestones[0]?.id,
    ]);
    expect(copied?.challenges[0]?.milestoneId).toBe(copied?.milestones[0]?.id);
    const [active] = await ctx.db
      .select()
      .from(learningRoadmapProposal)
      .where(eq(learningRoadmapProposal.id, owner.activeId));
    expect(active.status).toBe("active");
  });
  it("copies milestones without previous-week challenges, using the current schedule timezone", async () => {
    const owner = await seed();
    const result = await copyActiveRoadmapForUser({
      ...owner,
      now: new Date("2030-01-14T15:00:00Z"),
    });
    expect(result.removedPastChallenges).toBe(true);
    const drafts = await getRoadmapProposalsForUser(owner);
    expect(drafts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: result.proposalId,
          parentProposalId: owner.activeId,
          weekStart: "2030-01-14",
          milestones: [
            expect.objectContaining({ title: "Speaking" }),
            expect.objectContaining({ title: "Q&A" }),
          ],
          challenges: [],
        }),
      ]),
    );
  });
  it("uses the learner local week at a UTC date boundary", async () => {
    const owner = await seed();
    const result = await copyActiveRoadmapForUser({
      ...owner,
      now: new Date("2030-01-14T01:00:00Z"),
    });
    expect(result.removedPastChallenges).toBe(false);
    const drafts = await getRoadmapProposalsForUser(owner);
    expect(drafts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: result.proposalId,
          weekStart: "2030-01-07",
          challenges: [
            expect.objectContaining({
              title: "Introduce",
              durationMinutes: 20,
            }),
          ],
        }),
      ]),
    );
  });
  it("revalidates available time before an empty copied week can be approved", async () => {
    const owner = await seed();
    const now = new Date("2030-01-14T15:00:00Z");
    const result = await copyActiveRoadmapForUser({ ...owner, now });
    await expect(
      approveRoadmapForUser({ ...owner, proposalId: result.proposalId, now }),
    ).rejects.toMatchObject({ code: "INVALID_ROADMAP" });
    await ctx.db
      .update(studySchedule)
      .set({ mondayMinutes: 0 })
      .where(eq(studySchedule.userId, owner.userId));
    await approveRoadmapForUser({
      ...owner,
      proposalId: result.proposalId,
      now,
    });
    const [active] = await ctx.db
      .select()
      .from(learningRoadmapProposal)
      .where(eq(learningRoadmapProposal.id, result.proposalId));
    expect(active.status).toBe("active");
  });
  it("rejects another user and a goal without an active roadmap", async () => {
    const owner = await seed();
    const other = await seed();
    await expect(
      copyActiveRoadmapForUser({
        userId: other.userId,
        goalId: owner.goalId,
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await ctx.db
      .update(learningRoadmapProposal)
      .set({ status: "archived" })
      .where(eq(learningRoadmapProposal.id, owner.activeId));
    await expect(copyActiveRoadmapForUser(owner)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});
