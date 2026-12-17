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
  completeSessionForUser,
  createRoadmapProposalForUser,
  failRoadmapProposal,
  failStalePendingRoadmaps,
  getLatestRoadmapForUser,
  getStalePendingRoadmaps,
  loadRoadmapGenerationContext,
  recordFinalProofForUser,
} from "./roadmap.server";
import { approveRoadmapForUser } from "./roadmap-approval.server";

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
      generationMetadata: { provider: "openai", model: "gpt-4o" },
      content: {
        pedagogicalSummary: "Focus on spoken clarity first.",
        milestones: [
          {
            id: "m1",
            title: "Speak clearly",
            description: "Present a project",
            whyThisPhaseNow: "Establishes baseline fluency.",
            targetDate: "2027-06-01",
            durationWeeks: 3,
            estimatedHours: 10,
            competencyGoal: "Present in 3 minutes",
            exitProof: "Recorded demo",
            exitCriteria: ["No long pauses"],
            subSkills: [
              {
                topic: "Pacing",
                whatYouWillMaster: "Steady cadence",
                commonMistake: "Rushing openings",
              },
            ],
            topics: ["Pacing"],
          },
          {
            id: "m2",
            title: "Handle Q&A",
            description: "Answer follow-up questions",
            targetDate: "2027-09-01",
            topics: ["Clarification"],
            prerequisiteMilestoneIds: ["m1"],
          },
        ],
        challenges: [
          {
            id: "c1",
            milestoneId: "m1",
            title: "Record baseline",
            date: "2026-12-13",
            durationMinutes: 20,
            instructions: "Record 2 minutes",
            completionCriterion: "Uploaded take",
            isReferenceChallenge: true,
          },
        ],
      },
    });
    const hydrated = await getLatestRoadmapForUser({ ...owner, db: ctx.db });
    expect(hydrated).toMatchObject({
      id,
      status: "completed",
      pedagogicalSummary: "Focus on spoken clarity first.",
      milestones: [
        {
          title: "Speak clearly",
          whyThisPhaseNow: "Establishes baseline fluency.",
          durationWeeks: 3,
          estimatedHours: 10,
        },
        {
          title: "Handle Q&A",
        },
      ],
      challenges: [
        {
          title: "Record baseline",
          isReferenceChallenge: true,
        },
      ],
    });
    expect(hydrated?.milestones[0]?.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(hydrated?.milestones[1]?.prerequisiteMilestoneIds).toEqual([
      hydrated?.milestones[0]?.id,
    ]);
    expect(hydrated?.challenges[0]?.milestoneId).toBe(
      hydrated?.milestones[0]?.id,
    );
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
  it("rejects queuing a new proposal when the goal already has a locked active roadmap", async () => {
    const owner = await seed();
    const proposalId = await createRoadmapProposalForUser({
      ...owner,
      locale: "en",
      db: ctx.db,
    });
    await completeRoadmapProposal({
      userId: owner.userId,
      proposalId,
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
            topics: ["Pacing"],
          },
        ],
        challenges: [
          {
            id: "c1",
            milestoneId: "m1",
            title: "Record baseline",
            date: "2026-12-13",
            durationMinutes: 20,
            instructions: "Record 2 minutes",
            completionCriterion: "Uploaded take",
          },
        ],
      },
    });
    await approveRoadmapForUser({
      userId: owner.userId,
      goalId: owner.goalId,
      proposalId,
      now: new Date("2026-12-13T12:00:00Z"),
      db: ctx.db,
    });

    await expect(
      createRoadmapProposalForUser({
        ...owner,
        locale: "en",
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: "NOT_READY" });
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

    const failed = await failStalePendingRoadmaps({
      olderThan: new Date("2021-01-01T00:00:00Z"),
      db: ctx.db,
    });
    expect(failed).toEqual([{ id: staleId, userId: stale.userId }]);
    const staleAfter = await getLatestRoadmapForUser({
      userId: stale.userId,
      goalId: stale.goalId,
      db: ctx.db,
    });
    expect(staleAfter?.status).toBe("failed");
    const freshAfter = await getLatestRoadmapForUser({
      userId: fresh.userId,
      goalId: fresh.goalId,
      db: ctx.db,
    });
    expect(freshAfter?.status).toBe("pending");
  });

  it("persists full skeleton with JIT flags, completes sessions advancing progressDayIndex, and gates final proof", async () => {
    const owner = await seed();
    const other = await seed();
    const proposalId = await createRoadmapProposalForUser({
      ...owner,
      locale: "en",
      db: ctx.db,
    });

    await completeRoadmapProposal({
      userId: owner.userId,
      proposalId,
      weekStart: "2026-12-07",
      timezone: "UTC",
      db: ctx.db,
      content: {
        pedagogicalSummary: "Full journey from Week 1 to Week 2.",
        milestones: [
          {
            id: "m1",
            title: "Week 1 Foundations",
            description: "Core speaking baseline",
            targetDate: "2027-03-01",
            topics: ["Baseline"],
          },
          {
            id: "m2",
            title: "Week 2 Fluency",
            description: "Extended Q&A",
            targetDate: "2027-06-01",
            topics: ["Q&A"],
            prerequisiteMilestoneIds: ["m1"],
          },
        ],
        challenges: [
          {
            id: "c1",
            milestoneId: "m1",
            title: "Opening session",
            date: "2026-12-13",
            durationMinutes: 30,
            instructions: "Speak for 2 minutes.",
            completionCriterion: "2-minute audio",
            weekNumber: 1,
            dayNumber: 1,
            scheduledDateLabel: "Sun · Dec 13",
            modality: "speaking",
            focusSummary: "Baseline intro",
            jitGenerated: true,
            isReferenceChallenge: true,
          },
          {
            id: "c2",
            milestoneId: "m2",
            title: "Future Q&A drill",
            date: "2026-12-20",
            durationMinutes: 45,
            instructions: "",
            completionCriterion: "",
            weekNumber: 2,
            dayNumber: 2,
            scheduledDateLabel: "Sun · Dec 20",
            modality: "practice",
            focusSummary: "Handle follow-ups cleanly",
            jitGenerated: false,
          },
        ],
      },
    });

    // Cannot complete session before approval (no active proposal)
    const preview = await getLatestRoadmapForUser({ ...owner, db: ctx.db });
    expect(preview?.progressDayIndex).toBe(0);
    expect(preview?.finalProofTaken).toBe(false);
    expect(preview?.finalProofScore).toBeNull();
    expect(preview?.challenges[0]?.jitGenerated).toBe(true);
    expect(preview?.challenges[1]).toMatchObject({
      weekNumber: 2,
      dayNumber: 2,
      scheduledDateLabel: "Sun · Dec 20",
      modality: "practice",
      focusSummary: "Handle follow-ups cleanly",
      jitGenerated: false,
      completed: false,
    });

    const c1Id = preview!.challenges[0]!.id;
    const c2Id = preview!.challenges[1]!.id;

    await expect(
      completeSessionForUser({
        userId: owner.userId,
        goalId: owner.goalId,
        challengeId: c1Id,
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    // Approve proposal -> locks as active with progressDayIndex = 0
    await approveRoadmapForUser({
      userId: owner.userId,
      goalId: owner.goalId,
      proposalId,
      now: new Date("2026-12-13T12:00:00Z"),
      db: ctx.db,
    });

    // Cross-user rejected
    await expect(
      completeSessionForUser({
        userId: other.userId,
        goalId: owner.goalId,
        challengeId: c1Id,
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    // Cannot record final proof while sessions remain incomplete
    await expect(
      recordFinalProofForUser({
        userId: owner.userId,
        goalId: owner.goalId,
        score: 90,
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: "NOT_READY" });

    // Complete session 2 first -> cursor advances to 2
    const afterSecond = await completeSessionForUser({
      userId: owner.userId,
      goalId: owner.goalId,
      challengeId: c2Id,
      note: "  Handled edge questions well  ",
      db: ctx.db,
    });
    expect(afterSecond.progressDayIndex).toBe(2);
    expect(afterSecond.challenges[1]?.completed).toBe(true);
    expect(afterSecond.challenges[1]?.completedNote).toBe(
      "Handled edge questions well",
    );

    // Still gated because session 1 is incomplete
    await expect(
      recordFinalProofForUser({
        userId: owner.userId,
        goalId: owner.goalId,
        score: 90,
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: "NOT_READY" });

    // Complete session 1 -> cursor does NOT regress from 2 to 1!
    const afterFirst = await completeSessionForUser({
      userId: owner.userId,
      goalId: owner.goalId,
      challengeId: c1Id,
      db: ctx.db,
    });
    expect(afterFirst.progressDayIndex).toBe(2);
    expect(afterFirst.challenges[0]?.completed).toBe(true);
    expect(afterFirst.challenges[0]?.completedNote).toBeUndefined();

    // Invalid score rejected
    await expect(
      recordFinalProofForUser({
        userId: owner.userId,
        goalId: owner.goalId,
        score: 105,
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: "INVALID_ROADMAP" });

    // Record final proof now that all sessions are completed
    const afterProof = await recordFinalProofForUser({
      userId: owner.userId,
      goalId: owner.goalId,
      score: 88,
      db: ctx.db,
    });
    expect(afterProof.finalProofTaken).toBe(true);
    expect(afterProof.finalProofScore).toBe(88);
  });
});
