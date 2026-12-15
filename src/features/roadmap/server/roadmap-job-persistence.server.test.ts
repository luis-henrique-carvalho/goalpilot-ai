import type * as BillingServer from "@/features/billing/server/billing.server";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/features/billing/server/billing.server", async (importOriginal) => {
  const actual = await importOriginal<typeof BillingServer>();
  return {
    ...actual,
    getEntitlementForUser: vi.fn(async () => ({ isPro: true })),
  };
});

import {
  learningAnalyticsEvent,
  learningGoal,
  learningRoadmapMasteredTopic,
  learningRoadmapProposal,
  studySchedule,
  user,
} from "@/db/schema";
import { createTestDb } from "@/test-utils/postgres-db";
import type {
  ChallengeDesignOutput,
  MilestoneArchitectOutput,
  WeekPlanOutlineOutput,
} from "../roadmap-ai.schemas";
import { executeRoadmapGeneration } from "./roadmap-job.server";
import {
  createRoadmapProposalForUser,
  getLatestRoadmapForUser,
} from "./roadmap.server";

describe("roadmap-job Postgres persistence (postgres-test)", () => {
  const ctx = createTestDb();
  const userIds: string[] = [];

  afterEach(async () => {
    vi.useRealTimers();
    for (const id of userIds.splice(0)) {
      await ctx.db.delete(user).where(eq(user.id, id));
    }
  });

  afterAll(async () => {
    await ctx.cleanup();
  });

  it("persists normalized milestones, rich v2 challenges, pedagogicalSummary, generationMetadataJson, and telemetry", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-13T12:00:00Z"));

    const userId = randomUUID();
    const goalId = randomUUID();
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
      outcome: "Build backend TypeScript APIs",
      targetDate: "2027-06-01",
      successCriterion: "Ship 3 tested services",
      baselineStatus: "pending",
      firstChallenge: "Build a validated endpoint",
      diagnosticContextJson: JSON.stringify({
        toolsOrStack: ["Drizzle", "Vitest"],
        blockers: ["Schema validation"],
        studyPreferences: ["TDD drills"],
        constraints: [],
        notes: null,
      }),
    });
    await ctx.db.insert(learningRoadmapMasteredTopic).values({
      id: randomUUID(),
      userId,
      goalId,
      topic: "Basic HTTP verbs",
    });

    const proposalId = await createRoadmapProposalForUser({
      userId,
      goalId,
      locale: "en",
      db: ctx.db,
    });

    const step = {
      run: async <T>(_id: string, fn: () => Promise<T> | T) => fn(),
      ai: {
        wrap: async <TArgs extends unknown[], TReturn>(
          _id: string,
          fn: (...args: TArgs) => Promise<TReturn>,
          ...args: TArgs
        ) => fn(...args),
      },
    };

    const result = await executeRoadmapGeneration(
      {
        event: { data: { userId, proposalId } },
        step: step as unknown as Parameters<
          typeof executeRoadmapGeneration
        >[0]["step"],
      },
      {
        db: ctx.db,
        resolveStageTarget: () => ({
          provider: "openai",
          model: "gpt-4o",
          apiKey: "sk-test",
        }),
        runWebSearch: async () => ({
          sources: [
            {
              url: "https://orm.drizzle.team/docs/overview",
              title: "Drizzle Docs",
              sourceType: "url",
            },
          ],
          usage: { inputTokens: 40, outputTokens: 20, totalTokens: 60 },
        }),
        checkUrlReachable: async () => true,
        runStructuredAi: (async (params: { stage: string; prompt: string }) => {
          if (params.stage === "roadmap_planner") {
            return {
              output: {
                pedagogicalSummary: "Start from Zod boundary validation.",
                milestones: [
                  {
                    tempId: "m1",
                    title: "Typed Boundaries",
                    targetDate: "2027-03-01",
                    durationWeeks: 4,
                    estimatedHours: 16,
                    whyThisPhaseNow: "Eliminates malformed input early.",
                    description: "Validate inputs at every handler.",
                    competencyGoal: "Write zero-any boundary schemas.",
                    exitProof: "Tested REST handler",
                    exitCriteria: ["All edge cases tested"],
                    prerequisiteTempIds: [],
                    subSkills: [
                      {
                        topic: "Zod parsing",
                        whatYouWillMaster: "Safe parsing & error mapping",
                        commonMistake: "Ignoring unknown keys",
                      },
                    ],
                  },
                ],
              } satisfies MilestoneArchitectOutput,
              usage: { inputTokens: 100, outputTokens: 50, totalTokens: 150 },
            };
          }
          if (params.stage === "roadmap_critic") {
            return {
              output: { passes: true, summary: "Strong", defects: [] },
              usage: { inputTokens: 30, outputTokens: 20, totalTokens: 50 },
            };
          }
          if (params.prompt.includes("WEEK_OUTLINE")) {
            return {
              output: {
                slots: [
                  {
                    tempId: "s1",
                    date: "2026-12-13",
                    durationMinutes: 45,
                    milestoneTempId: "m1",
                    isReferenceChallenge: true,
                    title: "Diagnostic endpoint schema",
                    sessionFocus: "Establish baseline",
                    targetSubSkill: "Zod parsing",
                  },
                ],
              } satisfies WeekPlanOutlineOutput,
              usage: { inputTokens: 50, outputTokens: 30, totalTokens: 80 },
            };
          }
          return {
            output: {
              title: "Diagnostic endpoint schema",
              date: "2026-12-13",
              durationMinutes: 45,
              milestoneTempId: "m1",
              isReferenceChallenge: true,
              instructions: "Validate a POST payload with Zod.",
              completionCriterion: "3 tests pass",
              whyItMatters: "Measures current schema fluency.",
              conceptBriefing: {
                title: "Boundary parsing",
                explanation: "Parse untrusted payloads once at the edge.",
                mentalModelSummary: "Validate -> Narrow -> Process.",
              },
              commonPitfalls: [
                {
                  mistake: "Using `as` casts",
                  howToAvoid: "Use safeParse",
                },
              ],
              steps: [
                {
                  title: "Define schema",
                  instruction: "Write z.object",
                  minutes: 20,
                  starterPromptOrCode: "const Schema = z.object({});",
                  checkpoint: "Compiles cleanly",
                },
                {
                  title: "Add unit tests",
                  instruction: "Test valid and invalid cases",
                  minutes: 25,
                  starterPromptOrCode: null,
                  checkpoint: "Tests pass",
                },
              ],
              deliverable: {
                artifact: "schema.test.ts",
                constraints: ["Zero any"],
              },
              hint: "Use .strict() to reject unknown fields.",
              workedExample: {
                title: "Signup schema",
                codeOrSample: "z.object({ email: z.string().email() })",
                walkthrough: ["Checks email format before DB call."],
              },
              selfCheckRubric: [
                {
                  criterion: "Error handling",
                  goodSignal: "Returns 400 on invalid fields.",
                  shallowWarning: "Throws unhandled 500.",
                },
              ],
              resources: [
                {
                  title: "Drizzle Docs",
                  url: "https://orm.drizzle.team/docs/overview",
                  sourceType: "documentation",
                  focusSection: "Schema",
                  whyReadThis: "Official reference.",
                  searchQuery: "drizzle orm schema overview",
                },
              ],
            } satisfies ChallengeDesignOutput,
            usage: { inputTokens: 120, outputTokens: 80, totalTokens: 200 },
          };
        }) as never,
      },
    );

    expect(result).toEqual({ status: "completed" });

    const hydrated = await getLatestRoadmapForUser({
      userId,
      goalId,
      db: ctx.db,
    });
    expect(hydrated).toMatchObject({
      id: proposalId,
      status: "completed",
      pedagogicalSummary: "Start from Zod boundary validation.",
      milestones: [
        expect.objectContaining({
          title: "Typed Boundaries",
          whyThisPhaseNow: "Eliminates malformed input early.",
          estimatedHours: 16,
        }),
      ],
      challenges: [
        expect.objectContaining({
          title: "Diagnostic endpoint schema",
          isReferenceChallenge: true,
          durationMinutes: 45,
          resources: [
            expect.objectContaining({
              url: "https://orm.drizzle.team/docs/overview",
              verifiedByWebSearch: true,
            }),
          ],
        }),
      ],
    });

    const [proposalRow] = await ctx.db
      .select()
      .from(learningRoadmapProposal)
      .where(eq(learningRoadmapProposal.id, proposalId));
    expect(proposalRow?.generationMetadataJson).toBeTruthy();
    const metadata = JSON.parse(proposalRow!.generationMetadataJson!);
    expect(metadata.usage).toEqual({
      inputTokens: 340,
      outputTokens: 200,
      totalTokens: 540,
    });

    const [analyticsRow] = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, userId));
    expect(analyticsRow?.eventType).toBe("ai_roadmap_generated");
    expect(analyticsRow?.metadataJson).not.toContain(
      "Build backend TypeScript APIs",
    );
  });
});
