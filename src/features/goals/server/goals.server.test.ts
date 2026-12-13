import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  learningAnalyticsEvent,
  learningGoal,
  studySchedule,
  user,
} from "@/db/schema";
import { createTestDb } from "@/test-utils/postgres-db";
import {
  createLearningGoalForUser,
  getStudyScheduleForUser,
  GoalsError,
  listLearningGoalsForUser,
  recordLearningAnalyticsEvent,
} from "./goals.server";

describe("goals.server (postgres-test)", () => {
  const ctx = createTestDb();
  const createdUserIds: string[] = [];

  afterEach(async () => {
    vi.restoreAllMocks();
    for (const userId of createdUserIds.splice(0)) {
      await ctx.db.delete(user).where(eq(user.id, userId));
    }
  });

  afterAll(async () => {
    await ctx.cleanup();
  });

  async function seedUser(label = "Learner") {
    const id = `usr_${randomUUID()}`;
    createdUserIds.push(id);
    await ctx.db.insert(user).values({
      id,
      name: label,
      email: `${id}@example.com`,
      emailVerified: true,
    });
    return id;
  }

  it("atomically upserts study_schedule, inserts learning_goal with pending baseline, and records free-text-free diagnostic_completed event", async () => {
    const userId = await seedUser();

    const firstGoal = await createLearningGoalForUser({
      userId,
      db: ctx.db,
      today: "2099-06-01",
      input: {
        outcome: "Build a natural-light portrait portfolio",
        targetDate: "2099-09-01",
        currentLevel: "Beginner with mirrorless camera",
        successCriterion: "10 curated portraits approved by mentor",
        firstChallenge: "Shoot 1 natural window-light portrait",
        studySchedule: {
          timezone: "America/Sao_Paulo",
          mondayMinutes: 45,
          tuesdayMinutes: 0,
          wednesdayMinutes: 45,
          thursdayMinutes: 0,
          fridayMinutes: 45,
          saturdayMinutes: 90,
          sundayMinutes: 0,
        },
      },
    });

    expect(firstGoal).toMatchObject({
      userId,
      outcome: "Build a natural-light portrait portfolio",
      targetDate: "2099-09-01",
      currentLevel: "Beginner with mirrorless camera",
      successCriterion: "10 curated portraits approved by mentor",
      targetValue: null,
      baselineValue: null,
      baselineStatus: "pending",
      firstChallenge: "Shoot 1 natural window-light portrait",
    });

    const schedulesAfterFirst = await ctx.db
      .select()
      .from(studySchedule)
      .where(eq(studySchedule.userId, userId));
    expect(schedulesAfterFirst).toHaveLength(1);
    expect(schedulesAfterFirst[0]?.timezone).toBe("America/Sao_Paulo");
    expect(schedulesAfterFirst[0]?.mondayMinutes).toBe(45);

    const events = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, userId));
    expect(events).toHaveLength(1);
    expect(events[0]?.eventType).toBe("diagnostic_completed");
    expect(events[0]?.goalId).toBe(firstGoal.id);

    const rawMeta = events[0]?.metadataJson ?? "";
    expect(rawMeta).not.toContain("portrait");
    expect(rawMeta).not.toContain("mirrorless");
    expect(rawMeta).not.toContain("mentor");

    const parsedMeta = JSON.parse(rawMeta) as Record<string, unknown>;
    expect(parsedMeta).toMatchObject({
      baselinePending: true,
      weeklyMinutes: 225,
      isFeasible: true,
    });

    // Creating a second goal updates the same shared study_schedule row (conflict target userId)
    const secondGoal = await createLearningGoalForUser({
      userId,
      db: ctx.db,
      today: "2099-06-01",
      input: {
        outcome: "Speak conversational Japanese",
        targetDate: "2099-12-01",
        successCriterion: "Hold a 15-minute conversation",
        targetValue: "JLPT N4",
        baselineValue: "Know hiragana and 50 words",
        firstChallenge: "Learn 10 katakana characters and 5 greetings",
        studySchedule: {
          timezone: "UTC",
          mondayMinutes: 60,
          tuesdayMinutes: 60,
          wednesdayMinutes: 60,
          thursdayMinutes: 60,
          fridayMinutes: 60,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
      },
    });

    expect(secondGoal.baselineStatus).toBe("recorded");
    expect(secondGoal.baselineValue).toBe("Know hiragana and 50 words");

    const schedulesAfterSecond = await ctx.db
      .select()
      .from(studySchedule)
      .where(eq(studySchedule.userId, userId));
    expect(schedulesAfterSecond).toHaveLength(1);
    expect(schedulesAfterSecond[0]?.timezone).toBe("UTC");
    expect(schedulesAfterSecond[0]?.mondayMinutes).toBe(60);
    expect(schedulesAfterSecond[0]?.saturdayMinutes).toBe(0);
  });

  it("rejects past target dates without persisting schedule, goal, or analytics event", async () => {
    const userId = await seedUser();

    await expect(
      createLearningGoalForUser({
        userId,
        db: ctx.db,
        today: "2026-06-01",
        input: {
          outcome: "Learn Rust",
          targetDate: "2026-06-01",
          successCriterion: "Build an HTTP server",
          firstChallenge: "Complete ownership exercises",
          studySchedule: {
            timezone: "UTC",
            mondayMinutes: 60,
            tuesdayMinutes: 0,
            wednesdayMinutes: 0,
            thursdayMinutes: 0,
            fridayMinutes: 0,
            saturdayMinutes: 0,
            sundayMinutes: 0,
          },
        },
      }),
    ).rejects.toThrowError(GoalsError);

    expect(
      await ctx.db
        .select()
        .from(learningGoal)
        .where(eq(learningGoal.userId, userId)),
    ).toHaveLength(0);
    expect(
      await ctx.db
        .select()
        .from(studySchedule)
        .where(eq(studySchedule.userId, userId)),
    ).toHaveLength(0);
    expect(
      await ctx.db
        .select()
        .from(learningAnalyticsEvent)
        .where(eq(learningAnalyticsEvent.userId, userId)),
    ).toHaveLength(0);
  });

  it("isolates study schedules and learning goals strictly by userId", async () => {
    const ownerId = await seedUser("Owner");
    const otherUserId = await seedUser("Other");

    await createLearningGoalForUser({
      userId: ownerId,
      db: ctx.db,
      today: "2099-06-01",
      input: {
        outcome: "Master SQL indexing",
        targetDate: "2099-09-01",
        successCriterion: "Optimize 5 slow production queries",
        firstChallenge: "Inspect EXPLAIN ANALYZE on one query",
        studySchedule: {
          timezone: "UTC",
          mondayMinutes: 90,
          tuesdayMinutes: 90,
          wednesdayMinutes: 0,
          thursdayMinutes: 0,
          fridayMinutes: 0,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
      },
    });

    const ownerSchedule = await getStudyScheduleForUser(ownerId, {
      db: ctx.db,
    });
    const ownerGoals = await listLearningGoalsForUser(ownerId, { db: ctx.db });

    const otherSchedule = await getStudyScheduleForUser(otherUserId, {
      db: ctx.db,
    });
    const otherGoals = await listLearningGoalsForUser(otherUserId, {
      db: ctx.db,
    });

    expect(ownerSchedule?.weeklyMinutes).toBe(180);
    expect(ownerGoals).toHaveLength(1);
    expect(otherSchedule).toBeNull();
    expect(otherGoals).toEqual([]);
  });

  it("persists numeric/categorical learning_analytics_event rows via recordLearningAnalyticsEvent", async () => {
    const userId = await seedUser("Telemetry");

    await recordLearningAnalyticsEvent({
      userId,
      goalId: null,
      eventType: "ai_diagnostic_turn",
      metadata: {
        provider: "openai",
        model: "gpt-4o-mini",
        durationMs: 312,
        inputTokens: 120,
        outputTokens: 45,
        totalTokens: 165,
        readyToConfirm: false,
        ignoredUndefined: undefined,
      },
      db: ctx.db,
    });

    const rows = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, userId));

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      userId,
      goalId: null,
      eventType: "ai_diagnostic_turn",
    });

    const meta = JSON.parse(rows[0]?.metadataJson ?? "{}") as Record<
      string,
      unknown
    >;
    expect(meta).toEqual({
      provider: "openai",
      model: "gpt-4o-mini",
      durationMs: 312,
      inputTokens: 120,
      outputTokens: 45,
      totalTokens: 165,
      readyToConfirm: false,
    });
    expect("ignoredUndefined" in meta).toBe(false);
  });
});
