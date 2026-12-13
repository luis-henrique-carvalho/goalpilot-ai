import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  account,
  learningAnalyticsEvent,
  learningGoal,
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
});
