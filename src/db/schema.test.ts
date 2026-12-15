import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  account,
  learningAnalyticsEvent,
  learningGoal,
  learningRoadmapChallenge,
  learningRoadmapMilestone,
  learningRoadmapProposal,
  session,
  studySchedule,
  user,
  verification,
} from "@/db/schema";
import { createTestDb } from "@/test-utils/postgres-db";

describe("database schema (Better Auth Postgres)", () => {
  let ctx: ReturnType<typeof createTestDb> | undefined;
  const createdUserIds: string[] = [];
  const createdVerificationIds: string[] = [];

  beforeAll(() => {
    ctx = createTestDb();
  });

  afterAll(async () => {
    if (!ctx) return;
    for (const userId of createdUserIds) {
      await ctx.db.delete(user).where(eq(user.id, userId));
    }
    for (const verificationId of createdVerificationIds) {
      await ctx.db
        .delete(verification)
        .where(eq(verification.id, verificationId));
    }
    await ctx.cleanup();
  });

  it("persists user, session, account, and verification records with relations", async () => {
    if (!ctx) throw new Error("Test DB not initialized");

    const userId = `user_${randomUUID()}`;
    const email = `ada-${randomUUID()}@example.com`;
    createdUserIds.push(userId);

    const [insertedUser] = await ctx.db
      .insert(user)
      .values({
        id: userId,
        name: "Ada Lovelace",
        email,
        emailVerified: false,
      })
      .returning();

    expect(insertedUser?.email).toBe(email);
    expect(insertedUser?.emailVerified).toBe(false);

    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    const sessionToken = `tok_${randomUUID()}`;
    await ctx.db.insert(session).values({
      id: `sess_${randomUUID()}`,
      userId,
      token: sessionToken,
      expiresAt,
      ipAddress: "127.0.0.1",
      userAgent: "vitest",
    });

    await ctx.db.insert(account).values({
      id: `acc_${randomUUID()}`,
      userId,
      accountId: email,
      providerId: "credential",
      password: "hashed-password",
    });

    const verificationId = `ver_${randomUUID()}`;
    createdVerificationIds.push(verificationId);
    const [insertedVerification] = await ctx.db
      .insert(verification)
      .values({
        id: verificationId,
        identifier: email,
        value: `token_${randomUUID()}`,
        expiresAt,
      })
      .returning();

    expect(insertedVerification?.identifier).toBe(email);

    const userWithRelations = await ctx.db.query.user.findFirst({
      where: eq(user.id, userId),
      with: {
        sessions: true,
        accounts: true,
      },
    });

    expect(userWithRelations?.sessions).toHaveLength(1);
    expect(userWithRelations?.sessions[0]?.token).toBe(sessionToken);
    expect(userWithRelations?.accounts).toHaveLength(1);
    expect(userWithRelations?.accounts[0]?.providerId).toBe("credential");
  });

  it("enforces unique email and session token constraints", async () => {
    if (!ctx) throw new Error("Test DB not initialized");

    const userId1 = `user_${randomUUID()}`;
    const userId2 = `user_${randomUUID()}`;
    const email = `unique-${randomUUID()}@example.com`;
    createdUserIds.push(userId1, userId2);

    await ctx.db.insert(user).values({
      id: userId1,
      name: "First User",
      email,
    });

    await expect(
      ctx.db.insert(user).values({
        id: userId2,
        name: "Duplicate Email",
        email,
      }),
    ).rejects.toThrow();

    const sharedToken = `shared_${randomUUID()}`;
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await ctx.db.insert(session).values({
      id: `sess_${randomUUID()}`,
      userId: userId1,
      token: sharedToken,
      expiresAt,
    });

    await expect(
      ctx.db.insert(session).values({
        id: `sess_${randomUUID()}`,
        userId: userId1,
        token: sharedToken,
        expiresAt,
      }),
    ).rejects.toThrow();
  });

  it("cascades user deletion to dependent session and account rows", async () => {
    if (!ctx) throw new Error("Test DB not initialized");

    const userId = `user_${randomUUID()}`;
    const email = `cascade-${randomUUID()}@example.com`;

    await ctx.db.insert(user).values({
      id: userId,
      name: "Cascade User",
      email,
    });

    await ctx.db.insert(session).values({
      id: `sess_${randomUUID()}`,
      userId,
      token: `tok_${randomUUID()}`,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    await ctx.db.insert(account).values({
      id: `acc_${randomUUID()}`,
      userId,
      accountId: email,
      providerId: "credential",
    });

    await ctx.db.delete(user).where(eq(user.id, userId));

    const remainingSessions = await ctx.db
      .select()
      .from(session)
      .where(eq(session.userId, userId));
    const remainingAccounts = await ctx.db
      .select()
      .from(account)
      .where(eq(account.userId, userId));

    expect(remainingSessions).toHaveLength(0);
    expect(remainingAccounts).toHaveLength(0);
  });

  it("persists studySchedule, learningGoal, and learningAnalyticsEvent with cascade and set null rules", async () => {
    if (!ctx) throw new Error("Test DB not initialized");

    const userId = `user_${randomUUID()}`;
    createdUserIds.push(userId);

    await ctx.db.insert(user).values({
      id: userId,
      name: "Learner",
      email: `learner-${randomUUID()}@example.com`,
    });

    await ctx.db.insert(studySchedule).values({
      id: `sched_${randomUUID()}`,
      userId,
      timezone: "America/Sao_Paulo",
      mondayMinutes: 45,
      tuesdayMinutes: 45,
      wednesdayMinutes: 45,
      thursdayMinutes: 45,
      fridayMinutes: 45,
      saturdayMinutes: 60,
      sundayMinutes: 0,
    });

    await expect(
      ctx.db.insert(studySchedule).values({
        id: `sched_${randomUUID()}`,
        userId,
        timezone: "UTC",
      }),
    ).rejects.toThrow();

    const goalId = `goal_${randomUUID()}`;
    const [insertedGoal] = await ctx.db
      .insert(learningGoal)
      .values({
        id: goalId,
        userId,
        outcome: "Build a natural-light portrait portfolio",
        targetDate: "2027-06-01",
        successCriterion: "10 curated portraits reviewed",
        firstChallenge: "Take one portrait in natural window light",
      })
      .returning();

    expect(insertedGoal?.baselineStatus).toBe("pending");

    const eventId = `evt_${randomUUID()}`;
    await ctx.db.insert(learningAnalyticsEvent).values({
      id: eventId,
      userId,
      goalId,
      eventType: "diagnostic_completed",
      metadataJson: JSON.stringify({
        baselinePending: true,
        weeklyMinutes: 285,
      }),
    });

    await ctx.db.delete(learningGoal).where(eq(learningGoal.id, goalId));

    const [survivingEvent] = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.id, eventId));
    expect(survivingEvent?.goalId).toBeNull();

    await ctx.db.delete(user).where(eq(user.id, userId));

    const remainingSchedules = await ctx.db
      .select()
      .from(studySchedule)
      .where(eq(studySchedule.userId, userId));
    const remainingEvents = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, userId));

    expect(remainingSchedules).toHaveLength(0);
    expect(remainingEvents).toHaveLength(0);
  });

  it("persists normalized roadmap proposals, milestones, challenges, lineage set-null, and cascade rules", async () => {
    if (!ctx) throw new Error("Test DB not initialized");

    const userId = `user_${randomUUID()}`;
    createdUserIds.push(userId);
    await ctx.db.insert(user).values({
      id: userId,
      name: "Roadmap Learner",
      email: `roadmap-${randomUUID()}@example.com`,
    });

    const goalId = `goal_${randomUUID()}`;
    await ctx.db.insert(learningGoal).values({
      id: goalId,
      userId,
      outcome: "Master TypeScript testing",
      targetDate: "2027-06-01",
      successCriterion: "100% green integration suite",
      firstChallenge: "Write a Postgres test",
    });

    const parentProposalId = `prop_${randomUUID()}`;
    const childProposalId = `prop_${randomUUID()}`;
    await ctx.db.insert(learningRoadmapProposal).values({
      id: parentProposalId,
      userId,
      goalId,
      status: "archived",
      locale: "en",
      weekStart: "2026-12-14",
      timezone: "UTC",
      pedagogicalSummary: "Parent arc summary",
      generationMetadataJson: JSON.stringify({ model: "test-model" }),
    });
    await ctx.db.insert(learningRoadmapProposal).values({
      id: childProposalId,
      userId,
      goalId,
      parentProposalId,
      status: "completed",
      locale: "en",
      weekStart: "2026-12-14",
      timezone: "UTC",
      pedagogicalSummary: "Child arc summary",
    });

    const milestoneId = randomUUID();
    await ctx.db.insert(learningRoadmapMilestone).values({
      id: milestoneId,
      proposalId: childProposalId,
      orderIndex: 0,
      title: "Relational Foundation",
      description: "Normalized tables and FKs",
      whyThisPhaseNow: "Schema comes first",
      targetDate: "2027-01-15",
      durationWeeks: 2,
      estimatedHours: 8,
      competencyGoal: "Model normalized schemas",
      exitProof: "Green migration and schema test",
      exitCriteriaJson: JSON.stringify(["Migration runs cleanly"]),
      topicsJson: JSON.stringify(["PostgreSQL", "Drizzle"]),
    });

    const challengeId = randomUUID();
    await ctx.db.insert(learningRoadmapChallenge).values({
      id: challengeId,
      proposalId: childProposalId,
      milestoneId,
      orderIndex: 0,
      title: "Verify cascade and FK rules",
      date: "2026-12-14",
      durationMinutes: 30,
      instructions: "Insert milestone then challenge",
      completionCriterion: "FK rejects dangling milestoneId",
      isReferenceChallenge: true,
    });

    await expect(
      ctx.db.insert(learningRoadmapChallenge).values({
        id: randomUUID(),
        proposalId: childProposalId,
        milestoneId: randomUUID(),
        orderIndex: 1,
        title: "Orphan challenge",
        date: "2026-12-14",
        durationMinutes: 15,
        instructions: "Should fail FK",
        completionCriterion: "Never inserted",
      }),
    ).rejects.toThrow();

    const loaded = await ctx.db.query.learningRoadmapProposal.findFirst({
      where: eq(learningRoadmapProposal.id, childProposalId),
      with: {
        parentProposal: true,
        milestones: true,
        challenges: true,
      },
    });
    expect(loaded?.parentProposal?.id).toBe(parentProposalId);
    expect(loaded?.milestones).toHaveLength(1);
    expect(loaded?.challenges).toHaveLength(1);
    expect(loaded?.challenges[0]?.isReferenceChallenge).toBe(true);

    await ctx.db
      .delete(learningRoadmapProposal)
      .where(eq(learningRoadmapProposal.id, parentProposalId));

    const [afterParentDelete] = await ctx.db
      .select()
      .from(learningRoadmapProposal)
      .where(eq(learningRoadmapProposal.id, childProposalId));
    expect(afterParentDelete?.parentProposalId).toBeNull();

    await ctx.db
      .delete(learningRoadmapProposal)
      .where(eq(learningRoadmapProposal.id, childProposalId));

    const remainingMilestones = await ctx.db
      .select()
      .from(learningRoadmapMilestone)
      .where(eq(learningRoadmapMilestone.proposalId, childProposalId));
    const remainingChallenges = await ctx.db
      .select()
      .from(learningRoadmapChallenge)
      .where(eq(learningRoadmapChallenge.proposalId, childProposalId));
    expect(remainingMilestones).toHaveLength(0);
    expect(remainingChallenges).toHaveLength(0);
  });
});
