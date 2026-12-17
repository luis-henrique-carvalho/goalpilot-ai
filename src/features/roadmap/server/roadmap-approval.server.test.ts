import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import {
  learningGoal,
  learningRoadmapChallenge,
  learningRoadmapMilestone,
  learningRoadmapProposal,
  studySchedule,
  user,
} from "@/db/schema";
import { createTestDb } from "@/test-utils/postgres-db";
import {
  approveRoadmapForUser,
  getActiveRoadmapForUser,
  getOtherGoalChallengesForUser,
} from "./roadmap-approval.server";
import { replaceProposalContent } from "./roadmap-persistence.server";

const monday = new Date("2026-12-14T12:00:00Z");
const weekStart = "2026-12-14";
const content = (minutes: number) => ({
  milestones: [
    {
      id: "milestone",
      title: "Practice",
      description: "Practice regularly",
      targetDate: "2026-12-31",
      topics: [],
    },
  ],
  challenges: minutes
    ? [
        {
          id: "challenge",
          milestoneId: "milestone",
          title: "Practice",
          date: weekStart,
          durationMinutes: minutes,
          instructions: "Practice",
          completionCriterion: "Complete",
        },
      ]
    : [],
});

describe("roadmap approval (postgres-test)", () => {
  const ctx = createTestDb();
  const ids: string[] = [];
  afterEach(async () => {
    for (const id of ids.splice(0))
      await ctx.db.delete(user).where(eq(user.id, id));
  });
  afterAll(async () => ctx.cleanup());
  async function seed() {
    const userId = randomUUID();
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
    return userId;
  }
  async function proposal(
    userId: string,
    minutes: number,
    goalId = randomUUID(),
  ) {
    await ctx.db
      .insert(learningGoal)
      .values({
        id: goalId,
        userId,
        outcome: "Learn",
        targetDate: "2026-12-31",
        successCriterion: "Demonstrate",
        firstChallenge: "Practice",
      })
      .onConflictDoNothing();
    const proposalId = randomUUID();
    await ctx.db.insert(learningRoadmapProposal).values({
      id: proposalId,
      userId,
      goalId,
      status: "completed",
      locale: "en",
      weekStart,
      timezone: "UTC",
    });
    await replaceProposalContent(ctx.db, {
      proposalId,
      content: content(minutes),
      regenerateIds: true,
    });
    return { userId, goalId, proposalId, now: monday, db: ctx.db };
  }
  it("approves once and rejects another user's access", async () => {
    const owner = await seed();
    const other = await seed();
    const p = await proposal(owner, 45);
    await expect(
      approveRoadmapForUser({ ...p, userId: other }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(approveRoadmapForUser(p)).resolves.toBeUndefined();
    await expect(approveRoadmapForUser(p)).resolves.toBeUndefined();
    expect(
      await getActiveRoadmapForUser({
        userId: owner,
        goalId: p.goalId,
        db: ctx.db,
      }),
    ).toMatchObject({ id: p.proposalId, isActive: true });
  });
  it("concurrent approvals across goals cannot exceed the shared daily capacity", async () => {
    const owner = await seed();
    const a = await proposal(owner, 45);
    const b = await proposal(owner, 45);
    const result = await Promise.allSettled([
      approveRoadmapForUser(a),
      approveRoadmapForUser(b),
    ]);
    expect(result.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(result.filter((x) => x.status === "rejected")).toHaveLength(1);
    expect(
      (result.find((x) => x.status === "rejected") as PromiseRejectedResult)
        .reason,
    ).toMatchObject({ code: "CAPACITY_EXCEEDED" });
  });
  it("preserves history when replacing an active version", async () => {
    const owner = await seed();
    const first = await proposal(owner, 45);
    await approveRoadmapForUser(first);
    const next = await proposal(owner, 30, first.goalId);
    await approveRoadmapForUser(next);
    expect(
      await getActiveRoadmapForUser({
        userId: owner,
        goalId: first.goalId,
        db: ctx.db,
      }),
    ).toMatchObject({ id: next.proposalId });
    const rows = await ctx.db
      .select()
      .from(learningRoadmapProposal)
      .where(
        and(
          eq(learningRoadmapProposal.goalId, first.goalId),
          eq(learningRoadmapProposal.userId, owner),
        ),
      );
    expect(rows).toHaveLength(2);
    expect(rows.find((row) => row.id === first.proposalId)?.status).toBe(
      "archived",
    );
    await approveRoadmapForUser(first);
    expect(
      await getActiveRoadmapForUser({
        userId: owner,
        goalId: first.goalId,
        db: ctx.db,
      }),
    ).toMatchObject({ id: next.proposalId });
  });
  it("revalidates changed availability and rejects past-week drafts", async () => {
    const owner = await seed();
    const draft = await proposal(owner, 45);
    await ctx.db
      .update(studySchedule)
      .set({ mondayMinutes: 30 })
      .where(eq(studySchedule.userId, owner));
    await expect(approveRoadmapForUser(draft)).rejects.toMatchObject({
      code: "CAPACITY_EXCEEDED",
    });
    await expect(
      approveRoadmapForUser({
        ...draft,
        now: new Date("2026-12-21T12:00:00Z"),
      }),
    ).rejects.toMatchObject({ code: "STALE_WEEK" });
    expect(
      await getActiveRoadmapForUser({
        userId: owner,
        goalId: draft.goalId,
        db: ctx.db,
      }),
    ).toBeNull();
  });
  it("permits an empty week only if no capacity remains", async () => {
    const owner = await seed();
    const draft = await proposal(owner, 0);
    await expect(approveRoadmapForUser(draft)).rejects.toMatchObject({
      code: "INVALID_ROADMAP",
    });
    await ctx.db
      .update(studySchedule)
      .set({ mondayMinutes: 0 })
      .where(eq(studySchedule.userId, owner));
    await expect(approveRoadmapForUser(draft)).resolves.toBeUndefined();
  });
  it("rejects broken milestone references and retains the previously active roadmap", async () => {
    const owner = await seed();
    const first = await proposal(owner, 45);
    await approveRoadmapForUser(first);
    const draft = await proposal(owner, 30, first.goalId);
    const [foreignMilestone] = await ctx.db
      .select({ id: learningRoadmapMilestone.id })
      .from(learningRoadmapMilestone)
      .where(eq(learningRoadmapMilestone.proposalId, first.proposalId))
      .limit(1);
    await ctx.db
      .update(learningRoadmapChallenge)
      .set({ milestoneId: foreignMilestone.id })
      .where(eq(learningRoadmapChallenge.proposalId, draft.proposalId));
    await expect(approveRoadmapForUser(draft)).rejects.toMatchObject({
      code: "INVALID_ROADMAP",
    });
    expect(
      await getActiveRoadmapForUser({
        userId: owner,
        goalId: first.goalId,
        db: ctx.db,
      }),
    ).toMatchObject({ id: first.proposalId });
  });

  it("returns commitments for the owner's other goals only", async () => {
    const owner = await seed();
    const otherUser = await seed();
    const current = await proposal(owner, 15);
    const otherGoal = await proposal(owner, 30);
    const foreign = await proposal(otherUser, 45);
    await approveRoadmapForUser(current);
    await approveRoadmapForUser(otherGoal);
    await approveRoadmapForUser(foreign);
    const commitments = await getOtherGoalChallengesForUser({
      userId: owner,
      goalId: current.goalId,
      now: monday,
      db: ctx.db,
    });
    expect(commitments).toHaveLength(1);
    expect(commitments[0]).toMatchObject({
      goalId: otherGoal.goalId,
      date: weekStart,
      durationMinutes: 30,
    });
    expect(
      await getOtherGoalChallengesForUser({
        userId: otherUser,
        goalId: current.goalId,
        now: monday,
        db: ctx.db,
      }),
    ).toEqual([]);
  });

  it("loads Week 2+ cross-goal commitments within [today, targetDate] and excludes out-of-horizon dates", async () => {
    const owner = await seed();
    const current = await proposal(owner, 15);
    const otherGoalId = randomUUID();
    const otherProposalId = randomUUID();
    await ctx.db.insert(learningGoal).values({
      id: otherGoalId,
      userId: owner,
      outcome: "Second goal",
      targetDate: "2027-01-31",
      successCriterion: "Demonstrate",
      firstChallenge: "Practice",
    });
    await ctx.db.insert(learningRoadmapProposal).values({
      id: otherProposalId,
      userId: owner,
      goalId: otherGoalId,
      status: "active",
      locale: "en",
      weekStart,
      timezone: "UTC",
    });
    await replaceProposalContent(ctx.db, {
      proposalId: otherProposalId,
      regenerateIds: true,
      content: {
        milestones: [
          {
            id: "om1",
            title: "Other milestone",
            description: "Desc",
            targetDate: "2027-01-31",
            topics: [],
          },
        ],
        challenges: [
          {
            id: "past",
            milestoneId: "om1",
            title: "Past day",
            date: "2026-12-13",
            durationMinutes: 20,
            instructions: "Do",
            completionCriterion: "Done",
          },
          {
            id: "week2",
            milestoneId: "om1",
            title: "Week 2 Monday",
            date: "2026-12-21",
            durationMinutes: 25,
            instructions: "Do",
            completionCriterion: "Done",
          },
          {
            id: "beyond-target",
            milestoneId: "om1",
            title: "After current targetDate",
            date: "2027-01-04",
            durationMinutes: 30,
            instructions: "Do",
            completionCriterion: "Done",
          },
        ],
      },
    });

    const commitments = await getOtherGoalChallengesForUser({
      userId: owner,
      goalId: current.goalId,
      now: monday,
      db: ctx.db,
    });
    expect(commitments).toHaveLength(1);
    expect(commitments[0]).toMatchObject({
      goalId: otherGoalId,
      date: "2026-12-21",
      durationMinutes: 25,
    });
  });

  it("enforces Week 2+ schedule capacity, rest days, and cross-goal commitments on approval", async () => {
    const owner = await seed();
    const other = await proposal(owner, 0);
    // Activate an existing Week 2 Monday commitment of 40m (mondayMinutes = 60 -> 20m left)
    await replaceProposalContent(ctx.db, {
      proposalId: other.proposalId,
      regenerateIds: true,
      content: {
        milestones: [
          {
            id: "om1",
            title: "Other",
            description: "Desc",
            targetDate: "2026-12-31",
            topics: [],
          },
        ],
        challenges: [
          {
            id: "oc1",
            milestoneId: "om1",
            title: "Week 2 commitment",
            date: "2026-12-21",
            durationMinutes: 40,
            instructions: "Do",
            completionCriterion: "Done",
          },
        ],
      },
    });
    await approveRoadmapForUser(other);

    // 1. Week 2 rest day (Tuesday 2026-12-22 has 0m) must be rejected
    const restDayDraft = await proposal(owner, 0);
    await replaceProposalContent(ctx.db, {
      proposalId: restDayDraft.proposalId,
      regenerateIds: true,
      content: {
        milestones: [
          {
            id: "m1",
            title: "M1",
            description: "Desc",
            targetDate: "2026-12-31",
            topics: [],
          },
        ],
        challenges: [
          {
            id: "c1",
            milestoneId: "m1",
            title: "Rest day session",
            date: "2026-12-22",
            durationMinutes: 15,
            instructions: "Do",
            completionCriterion: "Done",
          },
        ],
      },
    });
    await expect(approveRoadmapForUser(restDayDraft)).rejects.toMatchObject({
      code: "CAPACITY_EXCEEDED",
    });

    // 2. Week 2 Monday exceeding remaining 20m (60m - 40m) must be rejected
    const week2OverDraft = await proposal(owner, 0);
    await replaceProposalContent(ctx.db, {
      proposalId: week2OverDraft.proposalId,
      regenerateIds: true,
      content: {
        milestones: [
          {
            id: "m1",
            title: "M1",
            description: "Desc",
            targetDate: "2026-12-31",
            topics: [],
          },
        ],
        challenges: [
          {
            id: "c1",
            milestoneId: "m1",
            title: "Too long on Week 2 Mon",
            date: "2026-12-21",
            durationMinutes: 30,
            instructions: "Do",
            completionCriterion: "Done",
          },
        ],
      },
    });
    await expect(approveRoadmapForUser(week2OverDraft)).rejects.toMatchObject({
      code: "CAPACITY_EXCEEDED",
    });

    // 3. Week 2 Monday fitting inside remaining 20m succeeds
    const validDraft = await proposal(owner, 0);
    await replaceProposalContent(ctx.db, {
      proposalId: validDraft.proposalId,
      regenerateIds: true,
      content: {
        milestones: [
          {
            id: "m1",
            title: "M1",
            description: "Desc",
            targetDate: "2026-12-31",
            topics: [],
          },
        ],
        challenges: [
          {
            id: "c1",
            milestoneId: "m1",
            title: "Fits on Week 2 Mon",
            date: "2026-12-21",
            durationMinutes: 20,
            instructions: "Do",
            completionCriterion: "Done",
          },
        ],
      },
    });
    await expect(approveRoadmapForUser(validDraft)).resolves.toBeUndefined();

    // 4. Reducing schedule below existing Week 2 commitment triggers overbooked check even for another day's draft
    await ctx.db
      .update(studySchedule)
      .set({ mondayMinutes: 30, wednesdayMinutes: 60 })
      .where(eq(studySchedule.userId, owner));
    const wednesdayDraft = await proposal(owner, 0);
    await replaceProposalContent(ctx.db, {
      proposalId: wednesdayDraft.proposalId,
      regenerateIds: true,
      content: {
        milestones: [
          {
            id: "m1",
            title: "M1",
            description: "Desc",
            targetDate: "2026-12-31",
            topics: [],
          },
        ],
        challenges: [
          {
            id: "c1",
            milestoneId: "m1",
            title: "Wednesday session",
            date: "2026-12-23",
            durationMinutes: 30,
            instructions: "Do",
            completionCriterion: "Done",
          },
        ],
      },
    });
    await expect(approveRoadmapForUser(wednesdayDraft)).rejects.toMatchObject({
      code: "CAPACITY_EXCEEDED",
      message: "Existing challenges exceed daily availability",
    });
  });
});
