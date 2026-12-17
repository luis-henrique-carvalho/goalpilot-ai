import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  learningAnalyticsEvent,
  learningGoal,
  learningRoadmapChallenge,
  learningRoadmapMilestone,
  learningRoadmapProposal,
  studySchedule,
  user,
} from "@/db/schema";
import { createTestDb } from "@/test-utils/postgres-db";
import type { ChallengeDesignOutput } from "../roadmap-ai.schemas";
import { ensureChallengeDetailForUser } from "./roadmap-jit.server";

function makeGeneratedChallenge(
  overrides: Partial<ChallengeDesignOutput> = {},
): ChallengeDesignOutput {
  return {
    title: "Atomic Transactions Drill",
    date: "2027-01-18",
    durationMinutes: 45,
    milestoneTempId: "m1",
    isReferenceChallenge: false,
    instructions: "Implement a row-locked balance transfer with unit tests.",
    completionCriterion:
      "Transfer rejects overdrafts under concurrent updates.",
    whyItMatters: "Prevents race conditions in stateful backend mutations.",
    conceptBriefing: {
      title: "Pessimistic row locking",
      explanation:
        "Use SELECT ... FOR UPDATE inside a transaction to serialize mutations on the same row.",
      mentalModelSummary: "Begin TX -> Lock Row -> Verify -> Mutate -> Commit.",
    },
    commonPitfalls: [
      {
        mistake: "Holding DB locks across external HTTP calls",
        howToAvoid: "Run network calls before opening the transaction.",
      },
    ],
    steps: [
      {
        title: "Write failing concurrency test",
        instruction: "Simulate two simultaneous debits on one row.",
        minutes: 10,
        starterPromptOrCode: "await Promise.all([debit(60), debit(60)]);",
        checkpoint: "Test fails without FOR UPDATE.",
      },
      {
        title: "Add FOR UPDATE guard",
        instruction: "Wrap read-verify-update inside database.transaction.",
        minutes: 20, // Sums to 30 instead of 45 -> verifier normalizes to 45
        starterPromptOrCode: null,
        checkpoint: "Concurrent debit test passes deterministically.",
      },
    ],
    deliverable: {
      artifact: "transfer.server.ts with concurrency test",
      constraints: ["Zero SQL injection", "Handles rollback cleanly"],
    },
    hint: "Acquire locks in a consistent table order to avoid deadlocks.",
    workedExample: {
      title: "Idempotent status transition",
      codeOrSample:
        "const [row] = await tx.select().from(t).where(...).for('update');",
      walkthrough: [
        "Acquires exclusive row lock before checking status.",
        "Re-checks invariant inside lock before updating.",
      ],
    },
    selfCheckRubric: [
      {
        criterion: "Lock scope",
        goodSignal: "Lock is held only for fast local DB read/write.",
        shallowWarning: "Holds transaction open while waiting on external API.",
      },
    ],
    resources: [
      {
        title: "Drizzle Transactions",
        url: "https://orm.drizzle.team/docs/transactions",
        sourceType: "documentation",
        focusSection: "Transactions",
        whyReadThis: "Shows Drizzle transaction callback API.",
        searchQuery: "drizzle orm transactions for update",
      },
      {
        title: "Invented Guide",
        url: "https://hallucinated.example.com/fake-tx",
        sourceType: "article",
        focusSection: "Locking",
        whyReadThis: "Extra context.",
        searchQuery: "postgres select for update concurrency",
      },
    ],
    ...overrides,
  };
}

describe("roadmap-jit.server (postgres-test)", () => {
  const ctx = createTestDb();
  const userIds: string[] = [];

  afterEach(async () => {
    for (const id of userIds.splice(0)) {
      await ctx.db.delete(user).where(eq(user.id, id));
    }
  });

  afterAll(async () => {
    await ctx.cleanup();
  });

  async function seedRoadmapWithChallenges(options?: {
    proposalStatus?: "active" | "completed" | "pending";
    secondJitGenerated?: boolean;
  }) {
    const userId = randomUUID();
    const goalId = randomUUID();
    const proposalId = randomUUID();
    const milestoneId = randomUUID();
    const completedChallengeId = randomUUID();
    const targetChallengeId = randomUUID();
    userIds.push(userId);

    await ctx.db.insert(user).values({
      id: userId,
      name: "Learner",
      email: `${userId}@example.test`,
      emailVerified: true,
    });
    await ctx.db.insert(studySchedule).values({
      id: randomUUID(),
      userId,
      timezone: "UTC",
      mondayMinutes: 45,
      tuesdayMinutes: 45,
      wednesdayMinutes: 45,
      thursdayMinutes: 45,
      fridayMinutes: 45,
      saturdayMinutes: 60,
      sundayMinutes: 60,
    });
    await ctx.db.insert(learningGoal).values({
      id: goalId,
      userId,
      outcome: "Build reliable TypeScript services",
      targetDate: "2027-06-01",
      currentLevel: "Intermediate",
      successCriterion: "Ship 3 tested services",
      baselineStatus: "recorded",
      firstChallenge: "Build a validated endpoint",
      diagnosticContextJson: JSON.stringify({
        toolsOrStack: ["Drizzle", "Postgres"],
        blockers: ["Race conditions"],
        studyPreferences: ["TDD drills"],
        constraints: [],
        notes: null,
      }),
    });
    await ctx.db.insert(learningRoadmapProposal).values({
      id: proposalId,
      userId,
      goalId,
      status: options?.proposalStatus ?? "active",
      locale: "en",
      weekStart: "2027-01-11",
      timezone: "UTC",
      progressDayIndex: 1,
    });
    await ctx.db.insert(learningRoadmapMilestone).values({
      id: milestoneId,
      proposalId,
      orderIndex: 0,
      title: "Transactional Persistence",
      description: "Master safe database mutations.",
      targetDate: "2027-03-01",
      competencyGoal: "Write atomic Drizzle transactions.",
      exitProof: "Tested concurrent transfer handler",
      topicsJson: JSON.stringify(["Transactions", "Row locks"]),
    });
    await ctx.db.insert(learningRoadmapChallenge).values([
      {
        id: completedChallengeId,
        proposalId,
        milestoneId,
        orderIndex: 0,
        weekNumber: 1,
        dayNumber: 1,
        scheduledDateLabel: "Mon · Jan 11",
        modality: "practice",
        focusSummary: "Schema constraints and foreign keys",
        jitGenerated: true,
        completed: true,
        completedNote: "Done cleanly, ready for locks.",
        title: "Foreign Key Constraints",
        date: "2027-01-11",
        durationMinutes: 45,
        instructions: "Add cascading foreign keys.",
        completionCriterion: "Migration tests pass.",
      },
      {
        id: targetChallengeId,
        proposalId,
        milestoneId,
        orderIndex: 1,
        weekNumber: 2,
        dayNumber: 2,
        scheduledDateLabel: "Mon · Jan 18",
        modality: "simulation",
        focusSummary: "Row-locked Drizzle transactions",
        jitGenerated: options?.secondJitGenerated ?? false,
        completed: false,
        title: "Atomic Transactions Drill",
        date: "2027-01-18",
        durationMinutes: 45,
        instructions: "Row-locked Drizzle transactions",
        completionCriterion: "Complete Atomic Transactions Drill (45 min)",
        ...(options?.secondJitGenerated
          ? {
              whyItMatters: "Already hydrated.",
              hint: "Existing hint.",
              stepsJson: JSON.stringify([
                {
                  title: "Existing step",
                  minutes: 45,
                  instructions: "Do it.",
                  checkpoint: "Done.",
                },
              ]),
            }
          : {}),
      },
    ]);

    return {
      userId,
      goalId,
      proposalId,
      milestoneId,
      completedChallengeId,
      targetChallengeId,
    };
  }

  it("enforces ownership, valid goal/challenge membership, and active-or-completed proposal status", async () => {
    const seeded = await seedRoadmapWithChallenges({
      proposalStatus: "pending",
    });

    await expect(
      ensureChallengeDetailForUser({
        userId: randomUUID(),
        goalId: seeded.goalId,
        challengeId: seeded.targetChallengeId,
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      ensureChallengeDetailForUser({
        userId: seeded.userId,
        goalId: seeded.goalId,
        challengeId: seeded.targetChallengeId,
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: "NOT_READY" });
  });

  it("returns immediately with zero LLM calls when jitGenerated is already true (idempotent)", async () => {
    const seeded = await seedRoadmapWithChallenges({
      proposalStatus: "active",
      secondJitGenerated: true,
    });
    const runStructuredAi = vi.fn();
    const runWebSearch = vi.fn();

    const result = await ensureChallengeDetailForUser({
      userId: seeded.userId,
      goalId: seeded.goalId,
      challengeId: seeded.targetChallengeId,
      db: ctx.db,
      deps: {
        runStructuredAi,
        runWebSearch,
      },
    });

    expect(runStructuredAi).not.toHaveBeenCalled();
    expect(runWebSearch).not.toHaveBeenCalled();
    expect(result.id).toBe(seeded.targetChallengeId);
    expect(result.jitGenerated).toBe(true);
    expect(result.hint).toBe("Existing hint.");
  });

  it("generates and persists deep JIT session details with anti-repetition context, normalized steps, and verified URLs", async () => {
    const seeded = await seedRoadmapWithChallenges({
      proposalStatus: "active",
      secondJitGenerated: false,
    });

    let capturedPrompt = "";
    const runStructuredAi = vi.fn(async (params: { prompt: string }) => {
      capturedPrompt = params.prompt;
      return {
        output: makeGeneratedChallenge(),
        usage: { inputTokens: 150, outputTokens: 200, totalTokens: 350 },
      };
    });
    const runWebSearch = vi.fn(async () => ({
      sources: [
        {
          url: "https://orm.drizzle.team/docs/transactions",
          title: "Drizzle Transactions",
          sourceType: "url",
        },
        {
          url: "https://127.0.0.1/internal",
          title: "Blocked SSRF",
          sourceType: "url",
        },
      ],
      usage: { inputTokens: 20, outputTokens: 10, totalTokens: 30 },
    }));
    const checkUrlReachable = vi.fn(async () => true);

    const first = await ensureChallengeDetailForUser({
      userId: seeded.userId,
      goalId: seeded.goalId,
      challengeId: seeded.targetChallengeId,
      db: ctx.db,
      deps: {
        runStructuredAi: runStructuredAi as never,
        runWebSearch,
        checkUrlReachable,
        resolveStageTarget: () => ({
          provider: "openai",
          model: "gpt-4o",
          apiKey: "sk-test",
        }),
      },
    });

    expect(runStructuredAi).toHaveBeenCalledTimes(1);
    expect(runWebSearch).toHaveBeenCalledTimes(1);
    expect(capturedPrompt).toContain("Foreign Key Constraints");
    expect(capturedPrompt).toContain("Race conditions");

    expect(first.jitGenerated).toBe(true);
    expect(first.date).toBe("2027-01-18");
    expect(first.durationMinutes).toBe(45);
    expect(first.steps?.reduce((sum, s) => sum + s.minutes, 0)).toBe(45);
    expect(first.conceptBriefing?.summary).toContain("SELECT ... FOR UPDATE");
    expect(first.commonPitfalls).toHaveLength(1);
    expect(first.deliverable?.artifact).toContain("transfer.server.ts");
    expect(first.workedExample?.title).toBe("Idempotent status transition");
    expect(first.selfCheckRubric).toHaveLength(1);
    expect(first.resources).toEqual([
      expect.objectContaining({
        url: "https://orm.drizzle.team/docs/transactions",
        verifiedByWebSearch: true,
      }),
      expect.objectContaining({
        url: null,
        verifiedByWebSearch: false,
        searchQuery: "postgres select for update concurrency",
      }),
    ]);

    const [persisted] = await ctx.db
      .select()
      .from(learningRoadmapChallenge)
      .where(eq(learningRoadmapChallenge.id, seeded.targetChallengeId));
    expect(persisted?.jitGenerated).toBe(true);
    expect(persisted?.stepsJson).toBeTruthy();

    const events = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, seeded.userId));
    expect(events).toHaveLength(1);
    expect(events[0]?.eventType).toBe("ai_roadmap_generated");
    expect(JSON.parse(events[0]!.metadataJson!)).toMatchObject({
      jitSession: true,
    });

    // Second call must be strictly idempotent (0 LLM calls)
    const second = await ensureChallengeDetailForUser({
      userId: seeded.userId,
      goalId: seeded.goalId,
      challengeId: seeded.targetChallengeId,
      db: ctx.db,
      deps: {
        runStructuredAi: runStructuredAi as never,
        runWebSearch,
      },
    });
    expect(runStructuredAi).toHaveBeenCalledTimes(1);
    expect(runWebSearch).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
  });

  it("supports completed preview proposals and preserves concurrent FOR UPDATE winner without overwriting", async () => {
    const seeded = await seedRoadmapWithChallenges({
      proposalStatus: "completed",
      secondJitGenerated: false,
    });

    const runStructuredAi = vi.fn(async () => {
      // Simulate a concurrent request committing JIT details while this LLM call was in flight
      await ctx.db
        .update(learningRoadmapChallenge)
        .set({
          jitGenerated: true,
          hint: "Concurrent winner hint.",
          instructions: "Concurrent winner instructions.",
          completionCriterion: "Concurrent winner criterion.",
        })
        .where(eq(learningRoadmapChallenge.id, seeded.targetChallengeId));

      return {
        output: makeGeneratedChallenge({
          hint: "Loser hint should not overwrite.",
        }),
        usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
      };
    });

    const result = await ensureChallengeDetailForUser({
      userId: seeded.userId,
      goalId: seeded.goalId,
      challengeId: seeded.targetChallengeId,
      db: ctx.db,
      deps: {
        runStructuredAi: runStructuredAi as never,
        runWebSearch: async () => ({
          sources: [],
          usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
        }),
        resolveStageTarget: () => ({
          provider: "openai",
          model: "gpt-4o",
          apiKey: "sk-test",
        }),
      },
    });

    expect(result.jitGenerated).toBe(true);
    expect(result.hint).toBe("Concurrent winner hint.");
  });
});
