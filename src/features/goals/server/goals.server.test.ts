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
  deleteLearningGoalForUser,
  getStudyScheduleForUser,
  listLearningGoalsForUser,
  recordLearningAnalyticsEvent,
  updateLearningGoalForUser,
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
    ).rejects.toMatchObject({ code: "INVALID_TARGET_DATE" });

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

  it("updates a goal targetDate and shared study_schedule atomically", async () => {
    const userId = await seedUser("Updater");

    const created = await createLearningGoalForUser({
      userId,
      db: ctx.db,
      today: "2099-06-01",
      input: {
        outcome: "Build a portrait portfolio",
        targetDate: "2099-09-01",
        successCriterion: "10 curated portraits",
        firstChallenge: "Take 1 portrait in natural light",
        studySchedule: {
          timezone: "America/Sao_Paulo",
          mondayMinutes: 60,
          tuesdayMinutes: 0,
          wednesdayMinutes: 60,
          thursdayMinutes: 0,
          fridayMinutes: 60,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
      },
    });

    const updated = await updateLearningGoalForUser({
      userId,
      db: ctx.db,
      today: "2099-06-01",
      input: {
        goalId: created.id,
        targetDate: "2099-11-15",
        studySchedule: {
          timezone: "Europe/London",
          mondayMinutes: 90,
          tuesdayMinutes: 30,
          wednesdayMinutes: 90,
          thursdayMinutes: 0,
          fridayMinutes: 60,
          saturdayMinutes: 0,
          sundayMinutes: 30,
        },
      },
    });

    expect(updated.goal).toMatchObject({
      id: created.id,
      userId,
      outcome: "Build a portrait portfolio",
      targetDate: "2099-11-15",
      successCriterion: "10 curated portraits",
      firstChallenge: "Take 1 portrait in natural light",
    });
    expect(updated.studySchedule).toMatchObject({
      userId,
      timezone: "Europe/London",
      mondayMinutes: 90,
      tuesdayMinutes: 30,
      sundayMinutes: 30,
      weeklyMinutes: 300,
    });

    const persistedGoals = await listLearningGoalsForUser(userId, {
      db: ctx.db,
    });
    expect(persistedGoals).toHaveLength(1);
    expect(persistedGoals[0]?.targetDate).toBe("2099-11-15");

    const persistedSchedule = await getStudyScheduleForUser(userId, {
      db: ctx.db,
    });
    expect(persistedSchedule?.timezone).toBe("Europe/London");
    expect(persistedSchedule?.weeklyMinutes).toBe(300);
  });

  it("rejects updateLearningGoalForUser with INVALID_TARGET_DATE without mutating goal or schedule", async () => {
    const userId = await seedUser("DateCheck");

    const created = await createLearningGoalForUser({
      userId,
      db: ctx.db,
      today: "2099-06-01",
      input: {
        outcome: "Learn TypeScript",
        targetDate: "2099-09-01",
        successCriterion: "Build a CLI",
        firstChallenge: "Write parser",
        studySchedule: {
          timezone: "UTC",
          mondayMinutes: 60,
          tuesdayMinutes: 0,
          wednesdayMinutes: 60,
          thursdayMinutes: 0,
          fridayMinutes: 0,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
      },
    });

    await expect(
      updateLearningGoalForUser({
        userId,
        db: ctx.db,
        today: "2099-06-01",
        input: {
          goalId: created.id,
          targetDate: "2099-06-01",
          studySchedule: {
            timezone: "America/New_York",
            mondayMinutes: 120,
            tuesdayMinutes: 0,
            wednesdayMinutes: 0,
            thursdayMinutes: 0,
            fridayMinutes: 0,
            saturdayMinutes: 0,
            sundayMinutes: 0,
          },
        },
      }),
    ).rejects.toMatchObject({ code: "INVALID_TARGET_DATE" });

    const persistedGoals = await listLearningGoalsForUser(userId, {
      db: ctx.db,
    });
    expect(persistedGoals[0]?.targetDate).toBe("2099-09-01");
    const persistedSchedule = await getStudyScheduleForUser(userId, {
      db: ctx.db,
    });
    expect(persistedSchedule?.timezone).toBe("UTC");
  });

  it("deletes a goal, preserves shared study_schedule, and sets analytics goalId to null", async () => {
    const userId = await seedUser("Deleter");

    const goal = await createLearningGoalForUser({
      userId,
      db: ctx.db,
      today: "2099-06-01",
      input: {
        outcome: "Learn piano chords",
        targetDate: "2099-10-01",
        successCriterion: "Play 5 songs smoothly",
        firstChallenge: "Practice C-G-Am-F progression",
        studySchedule: {
          timezone: "America/Sao_Paulo",
          mondayMinutes: 45,
          tuesdayMinutes: 45,
          wednesdayMinutes: 0,
          thursdayMinutes: 45,
          fridayMinutes: 0,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
      },
    });

    const deleted = await deleteLearningGoalForUser({
      userId,
      goalId: goal.id,
      db: ctx.db,
    });

    expect(deleted).toEqual({ deletedGoalId: goal.id });

    const remainingGoals = await listLearningGoalsForUser(userId, {
      db: ctx.db,
    });
    expect(remainingGoals).toEqual([]);

    const preservedSchedule = await getStudyScheduleForUser(userId, {
      db: ctx.db,
    });
    expect(preservedSchedule).not.toBeNull();
    expect(preservedSchedule?.weeklyMinutes).toBe(135);

    const events = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, userId));
    expect(events).toHaveLength(1);
    expect(events[0]?.eventType).toBe("diagnostic_completed");
    expect(events[0]?.goalId).toBeNull();
  });

  it("rejects cross-user IDOR updates and deletes with NOT_FOUND", async () => {
    const ownerId = await seedUser("Owner");
    const attackerId = await seedUser("Attacker");

    const ownerGoal = await createLearningGoalForUser({
      userId: ownerId,
      db: ctx.db,
      today: "2099-06-01",
      input: {
        outcome: "Learn Go",
        targetDate: "2099-09-01",
        successCriterion: "Ship HTTP microservice",
        firstChallenge: "Write health handler",
        studySchedule: {
          timezone: "UTC",
          mondayMinutes: 60,
          tuesdayMinutes: 0,
          wednesdayMinutes: 60,
          thursdayMinutes: 0,
          fridayMinutes: 0,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
      },
    });

    await expect(
      updateLearningGoalForUser({
        userId: attackerId,
        db: ctx.db,
        today: "2099-06-01",
        input: {
          goalId: ownerGoal.id,
          targetDate: "2099-12-01",
          studySchedule: {
            timezone: "America/Los_Angeles",
            mondayMinutes: 120,
            tuesdayMinutes: 0,
            wednesdayMinutes: 0,
            thursdayMinutes: 0,
            fridayMinutes: 0,
            saturdayMinutes: 0,
            sundayMinutes: 0,
          },
        },
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      deleteLearningGoalForUser({
        userId: attackerId,
        goalId: ownerGoal.id,
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    const ownerGoals = await listLearningGoalsForUser(ownerId, { db: ctx.db });
    expect(ownerGoals).toHaveLength(1);
    expect(ownerGoals[0]?.targetDate).toBe("2099-09-01");

    const ownerSchedule = await getStudyScheduleForUser(ownerId, {
      db: ctx.db,
    });
    expect(ownerSchedule?.timezone).toBe("UTC");
    expect(
      await getStudyScheduleForUser(attackerId, { db: ctx.db }),
    ).toBeNull();
  });

  it("respects injected today for historical dates in createLearningGoalForUser and updateLearningGoalForUser", async () => {
    const userId = await seedUser("InjectedToday");

    const created = await createLearningGoalForUser({
      userId,
      db: ctx.db,
      today: "2020-01-01",
      input: {
        outcome: "Learn Go",
        targetDate: "2020-06-01",
        successCriterion: "Build a CLI",
        firstChallenge: "Write a flag parser",
        studySchedule: {
          timezone: "UTC",
          mondayMinutes: 60,
          tuesdayMinutes: 60,
          wednesdayMinutes: 0,
          thursdayMinutes: 0,
          fridayMinutes: 0,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
      },
    });
    expect(created.targetDate).toBe("2020-06-01");

    const updated = await updateLearningGoalForUser({
      userId,
      db: ctx.db,
      today: "2020-01-01",
      input: {
        goalId: created.id,
        targetDate: "2020-08-01",
        studySchedule: {
          timezone: "UTC",
          mondayMinutes: 90,
          tuesdayMinutes: 60,
          wednesdayMinutes: 0,
          thursdayMinutes: 0,
          fridayMinutes: 0,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
      },
    });
    expect(updated.goal.targetDate).toBe("2020-08-01");
  });

  it("rejects zero weekly minutes with ZERO_WEEKLY_MINUTES in createLearningGoalForUser and updateLearningGoalForUser", async () => {
    const userId = await seedUser("ZeroMinutes");
    const zeroSchedule = {
      timezone: "UTC",
      mondayMinutes: 0,
      tuesdayMinutes: 0,
      wednesdayMinutes: 0,
      thursdayMinutes: 0,
      fridayMinutes: 0,
      saturdayMinutes: 0,
      sundayMinutes: 0,
    };

    await expect(
      createLearningGoalForUser({
        userId,
        db: ctx.db,
        today: "2099-06-01",
        input: {
          outcome: "Learn Rust",
          targetDate: "2099-09-01",
          successCriterion: "Build a CLI",
          firstChallenge: "Write hello world",
          studySchedule: zeroSchedule,
        },
      }),
    ).rejects.toMatchObject({ code: "ZERO_WEEKLY_MINUTES" });

    const created = await createLearningGoalForUser({
      userId,
      db: ctx.db,
      today: "2099-06-01",
      input: {
        outcome: "Learn Rust",
        targetDate: "2099-09-01",
        successCriterion: "Build a CLI",
        firstChallenge: "Write hello world",
        studySchedule: {
          ...zeroSchedule,
          mondayMinutes: 60,
        },
      },
    });

    await expect(
      updateLearningGoalForUser({
        userId,
        db: ctx.db,
        today: "2099-06-01",
        input: {
          goalId: created.id,
          targetDate: "2099-10-01",
          studySchedule: zeroSchedule,
        },
      }),
    ).rejects.toMatchObject({ code: "ZERO_WEEKLY_MINUTES" });
  });

  it("persists and deserializes diagnosticContextJson, keeps telemetry free of brief text, and handles null/malformed rows", async () => {
    const userId = await seedUser("BriefPersistence");

    const created = await createLearningGoalForUser({
      userId,
      db: ctx.db,
      today: "2099-06-01",
      input: {
        outcome: "Ship a full-stack Drizzle app",
        targetDate: "2099-09-01",
        successCriterion: "All Postgres tests pass",
        firstChallenge: "Write schema migration",
        studySchedule: {
          timezone: "UTC",
          mondayMinutes: 60,
          tuesdayMinutes: 0,
          wednesdayMinutes: 60,
          thursdayMinutes: 0,
          fridayMinutes: 0,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
        diagnosticContext: {
          toolsOrStack: ["  Drizzle  ", "PostgreSQL", "Drizzle"],
          blockers: ["SECRET_BRIEF_BLOCKER"],
          studyPreferences: ["TDD loops"],
          constraints: ["Weeknights only"],
          notes: "  SECRET_BRIEF_NOTE  ",
        },
      },
    });

    expect(created.diagnosticContext).toEqual({
      toolsOrStack: ["Drizzle", "PostgreSQL"],
      blockers: ["SECRET_BRIEF_BLOCKER"],
      studyPreferences: ["TDD loops"],
      constraints: ["Weeknights only"],
      notes: "SECRET_BRIEF_NOTE",
    });

    const listed = await listLearningGoalsForUser(userId, { db: ctx.db });
    expect(listed[0]?.diagnosticContext).toEqual(created.diagnosticContext);

    const events = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, userId));
    expect(events).toHaveLength(1);
    expect(events[0]?.metadataJson ?? "").not.toContain("SECRET_BRIEF_BLOCKER");
    expect(events[0]?.metadataJson ?? "").not.toContain("SECRET_BRIEF_NOTE");
    expect(events[0]?.metadataJson ?? "").not.toContain("Drizzle");

    // Updating without diagnosticContext preserves existing diagnosticContextJson
    const partialUpdate = await updateLearningGoalForUser({
      userId,
      db: ctx.db,
      today: "2099-06-01",
      input: {
        goalId: created.id,
        targetDate: "2099-10-01",
        studySchedule: {
          timezone: "UTC",
          mondayMinutes: 90,
          tuesdayMinutes: 0,
          wednesdayMinutes: 60,
          thursdayMinutes: 0,
          fridayMinutes: 0,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
      },
    });
    expect(partialUpdate.goal.diagnosticContext).toEqual(
      created.diagnosticContext,
    );

    // Updating with a new diagnosticContext updates persisted JSON
    const updatedBrief = await updateLearningGoalForUser({
      userId,
      db: ctx.db,
      today: "2099-06-01",
      input: {
        goalId: created.id,
        targetDate: "2099-10-15",
        studySchedule: {
          timezone: "UTC",
          mondayMinutes: 90,
          tuesdayMinutes: 0,
          wednesdayMinutes: 60,
          thursdayMinutes: 0,
          fridayMinutes: 0,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
        diagnosticContext: {
          toolsOrStack: ["Vitest"],
          blockers: [],
          studyPreferences: ["Integration tests"],
          constraints: [],
          notes: null,
        },
      },
    });
    expect(updatedBrief.goal.diagnosticContext).toEqual({
      toolsOrStack: ["Vitest"],
      blockers: [],
      studyPreferences: ["Integration tests"],
      constraints: [],
      notes: null,
    });

    // Updating with diagnosticContext: null clears persisted JSON
    const clearedBrief = await updateLearningGoalForUser({
      userId,
      db: ctx.db,
      today: "2099-06-01",
      input: {
        goalId: created.id,
        targetDate: "2099-10-15",
        studySchedule: {
          timezone: "UTC",
          mondayMinutes: 90,
          tuesdayMinutes: 0,
          wednesdayMinutes: 60,
          thursdayMinutes: 0,
          fridayMinutes: 0,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
        diagnosticContext: null,
      },
    });
    expect(clearedBrief.goal.diagnosticContext).toBeNull();

    // Corrupt / malformed diagnosticContextJson returns null safely on read
    await ctx.db
      .update(learningGoal)
      .set({ diagnosticContextJson: "{invalid-json" })
      .where(eq(learningGoal.id, created.id));
    const afterCorruptJson = await listLearningGoalsForUser(userId, {
      db: ctx.db,
    });
    expect(afterCorruptJson[0]?.diagnosticContext).toBeNull();

    await ctx.db
      .update(learningGoal)
      .set({ diagnosticContextJson: JSON.stringify({ toolsOrStack: 123 }) })
      .where(eq(learningGoal.id, created.id));
    const afterInvalidShape = await listLearningGoalsForUser(userId, {
      db: ctx.db,
    });
    expect(afterInvalidShape[0]?.diagnosticContext).toBeNull();
  });
});
