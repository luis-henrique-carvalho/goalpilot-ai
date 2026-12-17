import { randomUUID } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  learningAnalyticsEvent,
  learningGoal,
  learningRoadmapChallenge,
  learningRoadmapProposal,
  studySchedule,
  user,
} from "@/db/schema";
import type { RoadmapContent } from "@/features/roadmap/roadmap.schemas";
import type { RoadmapCoachOutput } from "@/features/roadmap/roadmap-coach.schemas";
import { createTestDb } from "@/test-utils/postgres-db";
import { replaceProposalContent } from "./roadmap-persistence.server";
import { getLatestRoadmapForUser } from "./roadmap.server";
import {
  adjustRoadmapWithCoach,
  RoadmapCoachError,
  type RoadmapCoachInferenceRunner,
} from "./roadmap-coach.server";

function buildRichContent(): RoadmapContent {
  return {
    pedagogicalSummary: "Build TypeScript mastery step by step.",
    milestones: [
      {
        id: "m1",
        title: "Type System Foundations",
        description: "Master unions, narrowing, and generics.",
        whyThisPhaseNow: "Types prevent runtime bugs early.",
        targetDate: "2030-01-20",
        durationWeeks: 2,
        estimatedHours: 6,
        competencyGoal: "Write strictly typed utility functions.",
        exitProof: "Pass type-level assertions without any.",
        exitCriteria: ["Zero any usages", "All guards narrowed"],
        subSkills: [
          {
            topic: "Discriminated Unions",
            whatYouWillMaster: "Exhaustive switch narrowing",
            commonMistake: "Using optional flags instead of tagged unions",
          },
        ],
        topics: ["Discriminated Unions", "Generics"],
      },
      {
        id: "m2",
        title: "Async Boundaries",
        description: "Handle errors and timeouts cleanly.",
        targetDate: "2030-02-01",
        topics: ["AbortSignal", "Result types"],
        prerequisiteMilestoneIds: ["m1"],
      },
    ],
    challenges: [
      {
        id: "c1",
        milestoneId: "m1",
        title: "Narrow API Responses",
        date: "2030-01-07",
        durationMinutes: 60,
        instructions: "Build a discriminated union parser for API payloads.",
        completionCriterion: "All 3 response variants pass exhaustive check.",
        whyItMatters: "Prevents silent undefined crashes.",
        conceptBriefing: {
          summary: "Tag every branch with a literal kind.",
          mentalModel: "State machine transitions",
          keyTakeaways: ["Use never in default"],
        },
        commonPitfalls: [
          {
            pitfall: "Forgetting default exhaustiveness",
            howToAvoid: "Assign to never in default branch",
          },
        ],
        steps: [
          {
            title: "Define union",
            minutes: 20,
            instructions: "Write success and error variants.",
            starterPromptOrCode: "type ApiResult = ...",
            checkpoint: "Compiles cleanly",
          },
          {
            title: "Write exhaustive handler",
            minutes: 40,
            instructions: "Switch on status literal.",
            checkpoint: "Handles all cases",
          },
        ],
        deliverable: {
          artifact: "result.ts",
          constraints: ["No type assertions", "Strict mode enabled"],
        },
        hint: "Use `assertNever(x: never)`.",
        workedExample: {
          title: "Shape area",
          scenario: "Circle vs Square",
          annotatedExample: "switch (s.kind) { ... }",
          explanation: "TypeScript narrows each branch.",
        },
        selfCheckRubric: [
          {
            criterion: "Exhaustiveness",
            doneWell: "Compiler catches missing case",
            doneShallow: "Uses as any cast",
          },
        ],
        resources: [
          {
            title: "TypeScript Narrowing Docs",
            url: "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
            sourceType: "url",
            verifiedByWebSearch: true,
            searchQuery: "typescript handbook narrowing",
            focusSection: "Discriminated unions",
            whyReadThis: "Canonical reference for tagged unions.",
          },
        ],
        isReferenceChallenge: true,
      },
      {
        id: "c2",
        milestoneId: "m1",
        title: "Generic Collection Helper",
        date: "2030-01-09",
        durationMinutes: 45,
        instructions: "Implement groupBy with generic constraints.",
        completionCriterion: "Preserves key and value types.",
      },
    ],
  };
}

describe("adjustRoadmapWithCoach (postgres-test)", () => {
  const ctx = createTestDb();
  const userIds: string[] = [];

  afterEach(async () => {
    for (const id of userIds.splice(0)) {
      await ctx.db.delete(user).where(eq(user.id, id));
    }
  });

  afterAll(async () => ctx.cleanup());

  async function seedUserWithRoadmap(options?: {
    proposalStatus?: "active" | "completed" | "pending";
    otherGoalChallengeDate?: string;
    otherGoalChallengeMinutes?: number;
  }) {
    const userId = randomUUID();
    const goalId = randomUUID();
    const proposalId = randomUUID();
    userIds.push(userId);

    await ctx.db.insert(user).values({
      id: userId,
      name: "Ada",
      email: `${userId}@example.test`,
      emailVerified: true,
    });

    await ctx.db.insert(studySchedule).values({
      id: randomUUID(),
      userId,
      timezone: "UTC",
      mondayMinutes: 60,
      tuesdayMinutes: 0,
      wednesdayMinutes: 60,
      thursdayMinutes: 0,
      fridayMinutes: 60,
      saturdayMinutes: 0,
      sundayMinutes: 0,
    });

    await ctx.db.insert(learningGoal).values({
      id: goalId,
      userId,
      outcome: "Master TypeScript",
      targetDate: "2030-02-15",
      successCriterion: "Build a strictly typed library",
      baselineStatus: "pending",
      firstChallenge: "Narrow API Responses",
      diagnosticContextJson: JSON.stringify({
        toolsOrStack: ["TypeScript 5", "Vitest"],
        blockers: ["Confused by conditional types"],
        studyPreferences: ["Short hands-on drills"],
        constraints: ["No study on Tuesdays"],
        notes: null,
      }),
    });

    const status = options?.proposalStatus ?? "active";
    await ctx.db.insert(learningRoadmapProposal).values({
      id: proposalId,
      userId,
      goalId,
      status,
      locale: "en",
      weekStart: "2030-01-07",
      timezone: "UTC",
      pedagogicalSummary: "Build TypeScript mastery step by step.",
    });

    const seedContent = buildRichContent();
    await replaceProposalContent(ctx.db, {
      proposalId,
      content: seedContent,
      regenerateIds: true,
    });

    const hydratedRows = await ctx.db
      .select()
      .from(learningRoadmapProposal)
      .where(eq(learningRoadmapProposal.id, proposalId));
    expect(hydratedRows).toHaveLength(1);

    if (options?.otherGoalChallengeDate && options?.otherGoalChallengeMinutes) {
      const otherGoalId = randomUUID();
      const otherProposalId = randomUUID();
      await ctx.db.insert(learningGoal).values({
        id: otherGoalId,
        userId,
        outcome: "Spanish B1",
        targetDate: "2030-06-01",
        successCriterion: "10-minute conversation",
        firstChallenge: "Intro dialogue",
      });
      await ctx.db.insert(learningRoadmapProposal).values({
        id: otherProposalId,
        userId,
        goalId: otherGoalId,
        status: "active",
        locale: "en",
        weekStart: "2030-01-07",
        timezone: "UTC",
      });
      await replaceProposalContent(ctx.db, {
        proposalId: otherProposalId,
        content: {
          milestones: [
            {
              id: "om1",
              title: "Speaking",
              description: "Basic speaking",
              targetDate: "2030-03-01",
              topics: ["Basics"],
            },
          ],
          challenges: [
            {
              id: "oc1",
              milestoneId: "om1",
              title: "Spanish drill",
              date: options.otherGoalChallengeDate,
              durationMinutes: options.otherGoalChallengeMinutes,
              instructions: "Speak",
              completionCriterion: "Done",
            },
          ],
        },
        regenerateIds: true,
      });
    }

    // Load actual persisted UUIDs for milestones and challenges
    const { hydrateProposalDTO } = await import("./roadmap-persistence.server");
    const hydrated = await hydrateProposalDTO(ctx.db, hydratedRows[0]!);

    return {
      userId,
      goalId,
      proposalId,
      hydrated,
    };
  }

  it("rejects Coach adjustments on active roadmaps with NOT_READY without auto-cloning", async () => {
    const owner = await seedUserWithRoadmap({ proposalStatus: "active" });
    const noopRunner: RoadmapCoachInferenceRunner = async () => {
      throw new Error("Should not invoke AI for active roadmap");
    };

    await expect(
      adjustRoadmapWithCoach(
        {
          userId: owner.userId,
          goalId: owner.goalId,
          proposalId: owner.proposalId,
          prompt: "Make Monday's challenge 30 minutes instead of 60.",
          scope: { kind: "challenge", id: owner.hydrated.challenges[0]!.id },
          currentContent: owner.hydrated,
          history: [],
        },
        {
          db: ctx.db,
          now: new Date("2030-01-07T10:00:00Z"),
          runInference: noopRunner,
        },
      ),
    ).rejects.toMatchObject({ code: "NOT_READY" });

    await expect(
      adjustRoadmapWithCoach(
        {
          userId: owner.userId,
          goalId: owner.goalId,
          prompt: "Make Monday's challenge 30 minutes instead of 60.",
          scope: { kind: "week" },
          currentContent: owner.hydrated,
          history: [],
        },
        {
          db: ctx.db,
          now: new Date("2030-01-07T10:00:00Z"),
          runInference: noopRunner,
        },
      ),
    ).rejects.toMatchObject({ code: "NOT_READY" });

    const proposals = await ctx.db
      .select()
      .from(learningRoadmapProposal)
      .where(eq(learningRoadmapProposal.goalId, owner.goalId));
    expect(proposals).toHaveLength(1);
    expect(proposals[0]?.status).toBe("active");

    const events = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, owner.userId))
      .orderBy(desc(learningAnalyticsEvent.createdAt));
    expect(events[0]?.eventType).toBe("ai_roadmap_coach_error");
    expect(JSON.parse(events[0]!.metadataJson!)).toMatchObject({
      errorCode: "NOT_READY",
    });
  });

  it("coaches a completed preview with challenge scope, normalizes steps, strips fabricated URLs, and records telemetry", async () => {
    const owner = await seedUserWithRoadmap({ proposalStatus: "completed" });
    const challenge1 = owner.hydrated.challenges[0]!;
    const challenge2 = owner.hydrated.challenges[1]!;

    let capturedSystem = "";
    const fakeRunner: RoadmapCoachInferenceRunner = async (input) => {
      capturedSystem = input.system;
      const parsedContext = JSON.parse(
        input.system.split("COACH_CONTEXT_JSON:")[1]!.trim(),
      ) as {
        scope: { kind: string; id?: string };
        currentContent: RoadmapContent;
      };
      const targetChallenge = parsedContext.currentContent.challenges[0]!;

      const output: RoadmapCoachOutput = {
        reply: "Reduced Monday's session to 30 minutes and kept all steps.",
        changeSummary: "Shortened Narrow API Responses from 60m to 30m.",
        pedagogicalSummary: null,
        milestones: [],
        challenges: [
          {
            id: targetChallenge.id,
            milestoneId: targetChallenge.milestoneId,
            title: targetChallenge.title,
            date: targetChallenge.date,
            durationMinutes: 30,
            instructions: targetChallenge.instructions,
            completionCriterion: targetChallenge.completionCriterion,
            whyItMatters: null,
            conceptBriefing: null,
            commonPitfalls: null,
            steps: [
              {
                title: "Define union",
                minutes: 10,
                instructions: "Write success and error variants.",
                starterPromptOrCode: "type ApiResult = ...",
                checkpoint: "Compiles cleanly",
              },
              {
                title: "Write exhaustive handler",
                minutes: 50,
                instructions: "Switch on status literal.",
                starterPromptOrCode: null,
                checkpoint: "Handles all cases",
              },
            ],
            deliverable: null,
            hint: null,
            workedExample: null,
            selfCheckRubric: null,
            resources: [
              {
                title: "TypeScript Narrowing Docs",
                url: "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
                sourceType: "url",
                verifiedByWebSearch: true,
                searchQuery: "typescript handbook narrowing",
                focusSection: "Discriminated unions",
                whyReadThis: "Canonical reference for tagged unions.",
              },
              {
                title: "Fabricated Blog",
                url: "https://evil-fabricated.example.com/blog",
                sourceType: "url",
                verifiedByWebSearch: true,
                searchQuery: "typescript discriminated unions",
                focusSection: "Examples",
                whyReadThis: "Extra reading",
              },
            ],
            isReferenceChallenge: true,
          },
        ],
        removedMilestoneIds: [],
        removedChallengeIds: [],
      };

      return {
        output,
        usage: { inputTokens: 200, outputTokens: 120, totalTokens: 320 },
      };
    };

    const result = await adjustRoadmapWithCoach(
      {
        userId: owner.userId,
        goalId: owner.goalId,
        proposalId: owner.proposalId,
        prompt: "Make Monday's challenge 30 minutes instead of 60.",
        scope: { kind: "challenge", id: challenge1.id },
        currentContent: {
          pedagogicalSummary: owner.hydrated.pedagogicalSummary,
          milestones: owner.hydrated.milestones,
          challenges: owner.hydrated.challenges,
        },
        history: [],
      },
      {
        db: ctx.db,
        now: new Date("2030-01-07T10:00:00Z"),
        runInference: fakeRunner,
        resolveStageTarget: () => ({
          provider: "openai",
          model: "gpt-4o-mini",
          apiKey: "test-key",
        }),
      },
    );

    expect(result.draftProposal).toMatchObject({
      id: owner.proposalId,
      goalId: owner.goalId,
      status: "completed",
      isActive: false,
    });

    const persisted = await getLatestRoadmapForUser({
      userId: owner.userId,
      goalId: owner.goalId,
      db: ctx.db,
    });
    expect(persisted?.challenges[0]?.durationMinutes).toBe(30);
    const proposals = await ctx.db
      .select()
      .from(learningRoadmapProposal)
      .where(eq(learningRoadmapProposal.goalId, owner.goalId));
    expect(proposals).toHaveLength(1);

    const proposedC1 = result.proposedContent.challenges[0]!;
    expect(proposedC1.id).toBe(challenge1.id);
    expect(proposedC1.durationMinutes).toBe(30);
    expect(proposedC1.steps?.reduce((sum, step) => sum + step.minutes, 0)).toBe(
      30,
    );
    expect(proposedC1.conceptBriefing?.summary).toBe(
      "Tag every branch with a literal kind.",
    );
    expect(proposedC1.resources?.[0]?.url).toBe(
      "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
    );
    expect(proposedC1.resources?.[1]?.url).toBeNull();
    expect(proposedC1.resources?.[1]?.verifiedByWebSearch).toBe(false);

    expect(result.proposedContent.challenges[1]?.id).toBe(challenge2.id);
    expect(result.proposedContent.challenges[1]?.title).toBe(challenge2.title);
    expect(result.changedNodeIds).toEqual([challenge1.id]);

    expect(capturedSystem).toContain("TypeScript 5");

    const events = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, owner.userId))
      .orderBy(desc(learningAnalyticsEvent.createdAt));
    expect(events).toHaveLength(1);
    expect(events[0]?.eventType).toBe("ai_roadmap_coach_turn");
    expect(events[0]?.metadataJson).not.toContain("Make Monday's challenge");
    expect(events[0]?.metadataJson).not.toContain("Reduced Monday's session");
    expect(JSON.parse(events[0]!.metadataJson!)).toMatchObject({
      provider: "openai",
      model: "gpt-4o-mini",
      inputTokens: 200,
      outputTokens: 120,
      totalTokens: 320,
      scopeKind: "challenge",
      autoCloned: false,
    });
  });

  it("coaches an existing draft without cloning, preserves unsaved client edits, and enforces cross-goal capacity", async () => {
    // Other active goal takes 40 minutes on Wednesday (2030-01-09), leaving only 20m net on Wednesday
    const owner = await seedUserWithRoadmap({
      proposalStatus: "completed",
      otherGoalChallengeDate: "2030-01-09",
      otherGoalChallengeMinutes: 40,
    });

    const unsavedContent: RoadmapContent = {
      pedagogicalSummary: owner.hydrated.pedagogicalSummary,
      milestones: owner.hydrated.milestones.map((m, idx) =>
        idx === 0 ? { ...m, title: "Unsaved Edited Milestone" } : m,
      ),
      challenges: owner.hydrated.challenges,
    };

    const exceedingRunner: RoadmapCoachInferenceRunner = async () => ({
      output: {
        reply: "Increased Wednesday to 45 minutes.",
        changeSummary: "45m on Wednesday",
        pedagogicalSummary: null,
        milestones: [],
        challenges: [
          {
            id: owner.hydrated.challenges[1]!.id,
            milestoneId: owner.hydrated.challenges[1]!.milestoneId,
            title: "Generic Collection Helper",
            date: "2030-01-09",
            durationMinutes: 45, // Exceeds net 20m remaining on Wednesday!
            instructions: "Implement groupBy",
            completionCriterion: "Passes tests",
            whyItMatters: null,
            conceptBriefing: null,
            commonPitfalls: null,
            steps: null,
            deliverable: null,
            hint: null,
            workedExample: null,
            selfCheckRubric: null,
            resources: null,
            isReferenceChallenge: null,
          },
        ],
        removedMilestoneIds: [],
        removedChallengeIds: [],
      },
    });

    await expect(
      adjustRoadmapWithCoach(
        {
          userId: owner.userId,
          goalId: owner.goalId,
          proposalId: owner.proposalId,
          prompt: "Make Wednesday 45 minutes",
          scope: {
            kind: "challenge",
            id: owner.hydrated.challenges[1]!.id,
          },
          currentContent: unsavedContent,
          history: [],
        },
        {
          db: ctx.db,
          now: new Date("2030-01-07T10:00:00Z"),
          runInference: exceedingRunner,
          resolveStageTarget: () => ({
            provider: "openai",
            model: "gpt-4o-mini",
            apiKey: "test-key",
          }),
        },
      ),
    ).rejects.toMatchObject({ code: "CAPACITY_EXCEEDED" });

    // Now return a valid 20m Wednesday adjustment and verify unsaved milestone edit is preserved & draftProposal is null
    const validRunner: RoadmapCoachInferenceRunner = async () => ({
      output: {
        reply: "Fit Wednesday into your remaining 20 minutes.",
        changeSummary: "Adjusted Wednesday to 20m",
        pedagogicalSummary: null,
        milestones: [],
        challenges: [
          {
            id: owner.hydrated.challenges[1]!.id,
            milestoneId: owner.hydrated.challenges[1]!.milestoneId,
            title: "Focused Generic Helper",
            date: "2030-01-09",
            durationMinutes: 20,
            instructions: "Implement groupBy for arrays.",
            completionCriterion: "Type-checks cleanly",
            whyItMatters: null,
            conceptBriefing: null,
            commonPitfalls: null,
            steps: null,
            deliverable: null,
            hint: null,
            workedExample: null,
            selfCheckRubric: null,
            resources: null,
            isReferenceChallenge: null,
          },
        ],
        removedMilestoneIds: [],
        removedChallengeIds: [],
      },
    });

    const okResult = await adjustRoadmapWithCoach(
      {
        userId: owner.userId,
        goalId: owner.goalId,
        proposalId: owner.proposalId,
        prompt: "Fit Wednesday into my available time",
        scope: { kind: "week" },
        currentContent: unsavedContent,
        history: [{ role: "user", text: "Previous turn" }],
      },
      {
        db: ctx.db,
        now: new Date("2030-01-07T10:00:00Z"),
        runInference: validRunner,
        resolveStageTarget: () => ({
          provider: "openai",
          model: "gpt-4o-mini",
          apiKey: "test-key",
        }),
      },
    );

    expect(okResult.draftProposal).toMatchObject({
      id: owner.proposalId,
      status: "completed",
      isActive: false,
    });
    expect(okResult.proposedContent.milestones[0]?.title).toBe(
      "Unsaved Edited Milestone",
    );
    expect(okResult.proposedContent.challenges[1]?.durationMinutes).toBe(20);
    expect(okResult.changedNodeIds).toEqual([owner.hydrated.challenges[1]!.id]);
    const persisted = await getLatestRoadmapForUser({
      userId: owner.userId,
      goalId: owner.goalId,
      db: ctx.db,
    });
    expect(persisted?.milestones[0]?.title).toBe("Unsaved Edited Milestone");
    expect(persisted?.challenges[1]?.durationMinutes).toBe(20);
  });

  it("rejects cross-user access, invalid scope, non-ready pending proposals, and step-count overflow", async () => {
    const owner = await seedUserWithRoadmap({ proposalStatus: "completed" });
    const other = await seedUserWithRoadmap({ proposalStatus: "completed" });

    const noopRunner: RoadmapCoachInferenceRunner = async () => {
      throw new Error("Should not be called");
    };

    // Cross-user rejected with NOT_FOUND
    await expect(
      adjustRoadmapWithCoach(
        {
          userId: other.userId,
          goalId: owner.goalId,
          prompt: "Adjust week",
          scope: { kind: "week" },
          currentContent: owner.hydrated,
          history: [],
        },
        {
          db: ctx.db,
          now: new Date("2030-01-07T10:00:00Z"),
          runInference: noopRunner,
        },
      ),
    ).rejects.toBeInstanceOf(RoadmapCoachError);

    // Invalid scope rejected with INVALID_SCOPE
    await expect(
      adjustRoadmapWithCoach(
        {
          userId: owner.userId,
          goalId: owner.goalId,
          proposalId: owner.proposalId,
          prompt: "Adjust missing node",
          scope: { kind: "challenge", id: "non-existent" },
          currentContent: owner.hydrated,
          history: [],
        },
        {
          db: ctx.db,
          now: new Date("2030-01-07T10:00:00Z"),
          runInference: noopRunner,
        },
      ),
    ).rejects.toMatchObject({ code: "INVALID_SCOPE" });

    // Pending (currently generating) proposal rejected with NOT_READY
    const pendingOwner = await seedUserWithRoadmap({
      proposalStatus: "pending",
    });
    await expect(
      adjustRoadmapWithCoach(
        {
          userId: pendingOwner.userId,
          goalId: pendingOwner.goalId,
          proposalId: pendingOwner.proposalId,
          prompt: "Adjust week",
          scope: { kind: "week" },
          currentContent: pendingOwner.hydrated,
          history: [],
        },
        {
          db: ctx.db,
          now: new Date("2030-01-07T10:00:00Z"),
          runInference: noopRunner,
        },
      ),
    ).rejects.toMatchObject({ code: "NOT_READY" });

    // Duration smaller than steps count rejected with INVALID_ROADMAP
    const tooManyStepsRunner: RoadmapCoachInferenceRunner = async () => ({
      output: {
        reply: "Updated.",
        changeSummary: "Shortened to 1m",
        pedagogicalSummary: null,
        milestones: [],
        challenges: [
          {
            id: owner.hydrated.challenges[0]!.id,
            milestoneId: owner.hydrated.challenges[0]!.milestoneId,
            title: "Too short for 2 steps",
            date: "2030-01-07",
            durationMinutes: 1,
            instructions: "Do both",
            completionCriterion: "Done",
            whyItMatters: null,
            conceptBriefing: null,
            commonPitfalls: null,
            steps: [
              {
                title: "Step 1",
                minutes: 1,
                instructions: "A",
                starterPromptOrCode: null,
                checkpoint: "Done",
              },
              {
                title: "Step 2",
                minutes: 1,
                instructions: "B",
                starterPromptOrCode: null,
                checkpoint: "Done",
              },
            ],
            deliverable: null,
            hint: null,
            workedExample: null,
            selfCheckRubric: null,
            resources: null,
            isReferenceChallenge: null,
          },
        ],
        removedMilestoneIds: [],
        removedChallengeIds: [],
      },
    });

    await expect(
      adjustRoadmapWithCoach(
        {
          userId: owner.userId,
          goalId: owner.goalId,
          proposalId: owner.proposalId,
          prompt: "Make it 1 minute",
          scope: { kind: "challenge", id: owner.hydrated.challenges[0]!.id },
          currentContent: owner.hydrated,
          history: [],
        },
        {
          db: ctx.db,
          now: new Date("2030-01-07T10:00:00Z"),
          runInference: tooManyStepsRunner,
          resolveStageTarget: () => ({
            provider: "openai",
            model: "gpt-4o-mini",
            apiKey: "test-key",
          }),
        },
      ),
    ).rejects.toMatchObject({ code: "INVALID_ROADMAP" });
  });

  it("resolves completed preview when proposalId is omitted, passes history, supports milestone scope, and rejects prerequisite cycles", async () => {
    const owner = await seedUserWithRoadmap({ proposalStatus: "completed" });

    let capturedMessages: Array<{ role: string; content: string }> = [];

    const milestoneRunner: RoadmapCoachInferenceRunner = async (input) => {
      capturedMessages = input.messages;
      const parsedContext = JSON.parse(
        input.system.split("COACH_CONTEXT_JSON:")[1]!.trim(),
      ) as {
        currentContent: RoadmapContent;
      };
      const m1 = parsedContext.currentContent.milestones[0]!;
      return {
        output: {
          reply: "Refined milestone exit proof.",
          changeSummary: "Updated milestone 1 exitProof.",
          pedagogicalSummary: null,
          milestones: [
            {
              id: m1.id,
              title: m1.title,
              description: m1.description,
              whyThisPhaseNow: null,
              targetDate: m1.targetDate,
              durationWeeks: null,
              estimatedHours: null,
              competencyGoal: null,
              exitProof: "Ship typed parser with 100% test pass.",
              exitCriteria: null,
              subSkills: null,
              topics: m1.topics,
              prerequisiteMilestoneIds: null,
            },
          ],
          challenges: [],
          removedMilestoneIds: [],
          removedChallengeIds: [],
        },
      };
    };

    const m1 = owner.hydrated.milestones[0]!;
    const result = await adjustRoadmapWithCoach(
      {
        userId: owner.userId,
        goalId: owner.goalId,
        prompt: "Clarify exit proof for milestone 1",
        scope: { kind: "milestone", id: m1.id },
        currentContent: owner.hydrated,
        history: [
          { role: "user", text: "Can we make milestone 1 sharper?" },
          { role: "assistant", text: "Sure, what would you like to focus on?" },
        ],
      },
      {
        db: ctx.db,
        now: new Date("2030-01-07T10:00:00Z"),
        runInference: milestoneRunner,
        resolveStageTarget: () => ({
          provider: "openai",
          model: "gpt-4o-mini",
          apiKey: "test-key",
        }),
      },
    );

    expect(result.draftProposal).toMatchObject({
      id: owner.proposalId,
      goalId: owner.goalId,
      status: "completed",
      isActive: false,
    });

    const persisted = await getLatestRoadmapForUser({
      userId: owner.userId,
      goalId: owner.goalId,
      db: ctx.db,
    });
    expect(persisted?.milestones[0]?.exitProof).toBe(
      "Ship typed parser with 100% test pass.",
    );
    const proposals = await ctx.db
      .select()
      .from(learningRoadmapProposal)
      .where(eq(learningRoadmapProposal.goalId, owner.goalId));
    expect(proposals).toHaveLength(1);
    expect(result.changedNodeIds).toEqual([m1.id]);
    expect(result.proposedContent.milestones[0]?.exitProof).toBe(
      "Ship typed parser with 100% test pass.",
    );
    expect(result.proposedContent.milestones[0]?.subSkills).toHaveLength(1);
    expect(capturedMessages).toEqual([
      { role: "user", content: "Can we make milestone 1 sharper?" },
      { role: "assistant", content: "Sure, what would you like to focus on?" },
      { role: "user", content: "Clarify exit proof for milestone 1" },
    ]);

    // Cycle detection on preview
    const cycleRunner: RoadmapCoachInferenceRunner = async () => ({
      output: {
        reply: "Linked prerequisites.",
        changeSummary: "Added prerequisite.",
        pedagogicalSummary: null,
        milestones: [
          {
            id: m1.id,
            title: owner.hydrated.milestones[0]!.title,
            description: owner.hydrated.milestones[0]!.description,
            whyThisPhaseNow: null,
            targetDate: owner.hydrated.milestones[0]!.targetDate,
            durationWeeks: null,
            estimatedHours: null,
            competencyGoal: null,
            exitProof: null,
            exitCriteria: null,
            subSkills: null,
            topics: owner.hydrated.milestones[0]!.topics,
            prerequisiteMilestoneIds: [owner.hydrated.milestones[1]!.id],
          },
        ],
        challenges: [],
        removedMilestoneIds: [],
        removedChallengeIds: [],
      },
    });

    await expect(
      adjustRoadmapWithCoach(
        {
          userId: owner.userId,
          goalId: owner.goalId,
          proposalId: owner.proposalId,
          prompt: "Create circular dependency",
          scope: { kind: "week" },
          currentContent: owner.hydrated,
          history: [],
        },
        {
          db: ctx.db,
          now: new Date("2030-01-07T10:00:00Z"),
          runInference: cycleRunner,
          resolveStageTarget: () => ({
            provider: "openai",
            model: "gpt-4o-mini",
            apiKey: "test-key",
          }),
        },
      ),
    ).rejects.toMatchObject({ code: "INVALID_ROADMAP" });

    // Error telemetry recorded without free text
    const events = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, owner.userId))
      .orderBy(desc(learningAnalyticsEvent.createdAt));
    expect(events[0]?.eventType).toBe("ai_roadmap_coach_error");
    expect(events[0]?.metadataJson).not.toContain("Create circular dependency");
  });

  it("coaches future-week lightweight outline sessions on a completed preview while preserving jitGenerated=false", async () => {
    const owner = await seedUserWithRoadmap({ proposalStatus: "completed" });
    const futureChallengeId = randomUUID();
    const m2Id = owner.hydrated.milestones[1]!.id;

    await ctx.db.insert(learningRoadmapChallenge).values({
      id: futureChallengeId,
      proposalId: owner.proposalId,
      milestoneId: m2Id,
      orderIndex: 2,
      weekNumber: 3,
      dayNumber: 3,
      scheduledDateLabel: "Mon · Jan 21",
      modality: "simulation",
      focusSummary: "Build typed webhook parser",
      jitGenerated: false,
      completed: false,
      title: "Webhook Simulation",
      date: "2030-01-21",
      durationMinutes: 60,
      instructions: "Build typed webhook parser",
      completionCriterion: "Complete Webhook Simulation (60 min)",
    });

    const refreshed = await getLatestRoadmapForUser({
      userId: owner.userId,
      goalId: owner.goalId,
      db: ctx.db,
    });

    const futureRunner: RoadmapCoachInferenceRunner = async () => ({
      output: {
        reply: "Shortened Week 3 simulation to 40 minutes.",
        changeSummary: "Shortened Webhook Simulation from 60m to 40m.",
        pedagogicalSummary: null,
        milestones: [],
        challenges: [
          {
            id: futureChallengeId,
            milestoneId: m2Id,
            title: "Focused Webhook Simulation",
            date: "2030-01-21",
            durationMinutes: 40,
            instructions: "Build typed webhook parser",
            completionCriterion: "Complete Focused Webhook Simulation (40 min)",
            whyItMatters: null,
            conceptBriefing: null,
            commonPitfalls: null,
            steps: null,
            deliverable: null,
            hint: null,
            workedExample: null,
            selfCheckRubric: null,
            resources: null,
            isReferenceChallenge: null,
          },
        ],
        removedMilestoneIds: [],
        removedChallengeIds: [],
      },
    });

    const result = await adjustRoadmapWithCoach(
      {
        userId: owner.userId,
        goalId: owner.goalId,
        proposalId: owner.proposalId,
        prompt: "Make the Week 3 simulation 40 minutes",
        scope: { kind: "challenge", id: futureChallengeId },
        currentContent: refreshed!,
        history: [],
      },
      {
        db: ctx.db,
        now: new Date("2030-01-07T10:00:00Z"),
        runInference: futureRunner,
        resolveStageTarget: () => ({
          provider: "openai",
          model: "gpt-4o-mini",
          apiKey: "test-key",
        }),
      },
    );

    const updatedFuture = result.draftProposal?.challenges.find(
      (c) => c.id === futureChallengeId,
    );
    expect(updatedFuture).toMatchObject({
      title: "Focused Webhook Simulation",
      durationMinutes: 40,
      weekNumber: 3,
      dayNumber: 3,
      modality: "simulation",
      jitGenerated: false,
    });
    expect(result.changedNodeIds).toEqual([futureChallengeId]);
  });

  it("enforces Week 2+ cross-goal capacity and full-horizon overbookedDates in coach adjustments", async () => {
    // Other active goal takes 75m on Week 2 Wednesday (2030-01-16), exceeding 60m wednesdayMinutes
    const owner = await seedUserWithRoadmap({
      proposalStatus: "completed",
      otherGoalChallengeDate: "2030-01-16",
      otherGoalChallengeMinutes: 75,
    });

    const runnerSchedulingOverbookedWeek2Day: RoadmapCoachInferenceRunner =
      async () => ({
        output: {
          reply: "Moved session to Week 2 Wednesday.",
          changeSummary: "Moved to 2030-01-16",
          pedagogicalSummary: null,
          milestones: [],
          challenges: [
            {
              id: owner.hydrated.challenges[1]!.id,
              milestoneId: owner.hydrated.challenges[1]!.milestoneId,
              title: "Week 2 Wednesday Session",
              date: "2030-01-16",
              durationMinutes: 15,
              instructions: "Practice",
              completionCriterion: "Done",
              whyItMatters: null,
              conceptBriefing: null,
              commonPitfalls: null,
              steps: null,
              deliverable: null,
              hint: null,
              workedExample: null,
              selfCheckRubric: null,
              resources: null,
              isReferenceChallenge: null,
            },
          ],
          removedMilestoneIds: [],
          removedChallengeIds: [],
        },
      });

    await expect(
      adjustRoadmapWithCoach(
        {
          userId: owner.userId,
          goalId: owner.goalId,
          proposalId: owner.proposalId,
          prompt: "Move Wednesday session to next Wednesday",
          scope: {
            kind: "challenge",
            id: owner.hydrated.challenges[1]!.id,
          },
          currentContent: owner.hydrated,
          history: [],
        },
        {
          db: ctx.db,
          now: new Date("2030-01-07T10:00:00Z"),
          runInference: runnerSchedulingOverbookedWeek2Day,
          resolveStageTarget: () => ({
            provider: "openai",
            model: "gpt-4o-mini",
            apiKey: "test-key",
          }),
        },
      ),
    ).rejects.toMatchObject({
      code: "CAPACITY_EXCEEDED",
      message: "Daily availability is already exceeded by other active goals",
    });
  });
});
