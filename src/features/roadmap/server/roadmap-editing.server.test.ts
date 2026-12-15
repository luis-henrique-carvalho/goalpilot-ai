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
  loadRoadmapGenerationContext,
} from "./roadmap.server";
import {
  getRoadmapProposalsForUser,
  getMasteredTopicsForUser,
  saveRoadmapProposalForUser,
  setMasteredTopicForUser,
} from "./roadmap-editing.server";

const content = {
  milestones: [
    {
      id: "m1",
      title: "Speaking",
      description: "Present a project",
      targetDate: "2099-01-01",
      topics: ["Introductions"],
    },
  ],
  challenges: [
    {
      id: "c1",
      milestoneId: "m1",
      title: "Introduce yourself",
      date: "2098-12-29",
      durationMinutes: 20,
      instructions: "Speak",
      completionCriterion: "Finish",
    },
  ],
};
describe("roadmap drafts and mastered topics (postgres-test)", () => {
  const ctx = createTestDb();
  const ids: string[] = [];
  afterEach(async () => {
    for (const id of ids.splice(0))
      await ctx.db.delete(user).where(eq(user.id, id));
  });
  afterAll(async () => ctx.cleanup());
  async function seed() {
    const userId = randomUUID(),
      goalId = randomUUID();
    ids.push(userId);
    await ctx.db.insert(user).values({
      id: userId,
      name: "Learner",
      email: `${userId}@example.test`,
      emailVerified: true,
    });
    await ctx.db
      .insert(studySchedule)
      .values({ id: randomUUID(), userId, timezone: "UTC", mondayMinutes: 60 });
    await ctx.db.insert(learningGoal).values({
      id: goalId,
      userId,
      outcome: "Speak",
      targetDate: "2099-12-31",
      successCriterion: "Present",
      firstChallenge: "Introduce",
    });
    return { userId, goalId, db: ctx.db };
  }
  it("persists edits and keeps the previous draft available while a new generation runs or fails", async () => {
    const owner = await seed();
    const first = await createRoadmapProposalForUser({
      ...owner,
      locale: "en",
    });
    await completeRoadmapProposal({
      userId: owner.userId,
      proposalId: first,
      weekStart: "2098-12-29",
      timezone: "UTC",
      content,
      db: ctx.db,
    });
    const proposalsAfterFirst = await getRoadmapProposalsForUser(owner);
    const hydratedFirst = proposalsAfterFirst.find((item) => item.id === first);
    expect(hydratedFirst).toBeDefined();
    const stableMilestoneId = hydratedFirst!.milestones[0]!.id;
    const edited = {
      pedagogicalSummary: "Edited summary",
      milestones: [
        {
          ...hydratedFirst!.milestones[0]!,
          title: "My edited milestone",
        },
      ],
      challenges: hydratedFirst!.challenges,
    };
    await saveRoadmapProposalForUser({
      ...owner,
      proposalId: first,
      content: edited,
    });
    const proposalsAfterEdit = await getRoadmapProposalsForUser(owner);
    expect(
      proposalsAfterEdit.find((item) => item.id === first)?.milestones[0]?.id,
    ).toBe(stableMilestoneId);
    const second = await createRoadmapProposalForUser({
      ...owner,
      locale: "en",
    });
    expect(await getRoadmapProposalsForUser(owner)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: first,
          pedagogicalSummary: "Edited summary",
          milestones: [
            expect.objectContaining({
              id: stableMilestoneId,
              title: "My edited milestone",
            }),
          ],
        }),
        expect.objectContaining({ id: second, status: "pending" }),
      ]),
    );
    await completeRoadmapProposal({
      userId: owner.userId,
      proposalId: second,
      weekStart: "2098-12-29",
      timezone: "UTC",
      content,
      db: ctx.db,
    });
    expect(await getRoadmapProposalsForUser(owner)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: first,
          milestones: [
            expect.objectContaining({ title: "My edited milestone" }),
          ],
        }),
        expect.objectContaining({ id: second, status: "completed" }),
      ]),
    );
    await ctx.db
      .update(learningRoadmapProposal)
      .set({ status: "active" })
      .where(eq(learningRoadmapProposal.id, first));
    await expect(
      saveRoadmapProposalForUser({ ...owner, proposalId: first, content }),
    ).rejects.toMatchObject({ code: "NOT_READY" });
    const other = await seed();
    await expect(
      setMasteredTopicForUser({
        userId: other.userId,
        goalId: owner.goalId,
        topic: "Introductions",
        mastered: true,
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      saveRoadmapProposalForUser({
        userId: other.userId,
        goalId: owner.goalId,
        proposalId: first,
        content: edited,
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
  it("persists mastery for the goal and supplies it to a later generation", async () => {
    const owner = await seed();
    await setMasteredTopicForUser({
      ...owner,
      topic: "Introductions",
      mastered: true,
    });
    await setMasteredTopicForUser({
      ...owner,
      topic: "Introductions",
      mastered: true,
    });
    expect(await getMasteredTopicsForUser(owner)).toEqual(["Introductions"]);
    const proposalId = await createRoadmapProposalForUser({
      ...owner,
      locale: "en",
    });
    expect(
      (
        await loadRoadmapGenerationContext({
          userId: owner.userId,
          proposalId,
          db: ctx.db,
        })
      )?.masteredTopics,
    ).toEqual(["Introductions"]);
    await setMasteredTopicForUser({
      ...owner,
      topic: "Introductions",
      mastered: false,
    });
    expect(await getMasteredTopicsForUser(owner)).toEqual([]);
  });
});
