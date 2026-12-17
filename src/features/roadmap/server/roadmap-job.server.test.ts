import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/inngest/client", () => ({
  inngest: {
    createFunction: (_options: unknown, _trigger: unknown, handler: unknown) =>
      handler,
  },
}));
vi.mock("@/features/billing/server/billing.server", () => ({
  getEntitlementForUser: vi.fn(),
}));
vi.mock("@/features/goals/server/goals.server", () => ({
  recordLearningAnalyticsEvent: vi.fn(),
}));
vi.mock("@/features/roadmap/server/roadmap.server", () => ({
  loadRoadmapGenerationContext: vi.fn(),
  completeRoadmapProposal: vi.fn(),
  failRoadmapProposal: vi.fn(),
}));
vi.mock("@/features/roadmap/server/roadmap-approval.server", () => ({
  getOtherGoalChallengesForUser: vi.fn(),
}));
vi.mock("@/lib/observability/logger.server", () => ({
  logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

import { getEntitlementForUser } from "@/features/billing/server/billing.server";
import { recordLearningAnalyticsEvent } from "@/features/goals/server/goals.server";
import {
  completeRoadmapProposal,
  failRoadmapProposal,
  loadRoadmapGenerationContext,
} from "@/features/roadmap/server/roadmap.server";
import { getOtherGoalChallengesForUser } from "@/features/roadmap/server/roadmap-approval.server";
import type {
  ChallengeDesignOutput,
  FullJourneyOutlineOutput,
  MilestoneArchitectOutput,
  RoadmapCriticOutput,
  RoadmapRepairOutput,
} from "../roadmap-ai.schemas";
import {
  executeRoadmapGeneration,
  type RoadmapJobDeps,
} from "./roadmap-job.server";

function createMockStep() {
  const stepCalls: string[] = [];
  const step = {
    run: vi.fn(async <T>(id: string, fn: () => Promise<T> | T): Promise<T> => {
      stepCalls.push(`run:${id}`);
      return fn();
    }),
    ai: {
      wrap: vi.fn(
        async <TArgs extends unknown[], TReturn>(
          id: string,
          fn: (...args: TArgs) => Promise<TReturn>,
          ...args: TArgs
        ): Promise<TReturn> => {
          stepCalls.push(`ai.wrap:${id}`);
          return fn(...args);
        },
      ),
    },
  };
  return { step, stepCalls };
}

function makeRichChallenge(
  overrides: Partial<ChallengeDesignOutput> = {},
): ChallengeDesignOutput {
  return {
    title: "Diagnóstico de fala inicial",
    date: "2026-12-13",
    durationMinutes: 30,
    milestoneTempId: "m1",
    isReferenceChallenge: true,
    instructions: "Grave uma apresentação de 2 minutos sobre um projeto real.",
    completionCriterion: "Áudio de 2 minutos enviado com 3 pontos claros.",
    whyItMatters: "Define seu ponto de partida comparável.",
    conceptBriefing: {
      title: "Estrutura em 3 atos",
      explanation: "Contextualize problema, decisão técnica e resultado.",
      mentalModelSummary: "Situação -> Ação -> Impacto.",
    },
    commonPitfalls: [
      {
        mistake: "Ler roteiro palavra por palavra",
        howToAvoid: "Use apenas 3 tópicos curtos de apoio.",
      },
    ],
    steps: [
      {
        title: "Estruturar tópicos",
        instruction: "Escreva 3 balas curtas para guiar a fala.",
        minutes: 10,
        starterPromptOrCode:
          "1) Contexto: ...\n2) Ação: ...\n3) Resultado: ...",
        checkpoint: "Cada bala tem menos de 10 palavras.",
      },
      {
        title: "Gravar tomada diagnóstica",
        instruction: "Grave 2 minutos sem pausar para editar.",
        minutes: 20,
        starterPromptOrCode: null,
        checkpoint: "Gravação completa salva.",
      },
    ],
    deliverable: {
      artifact: "Áudio de 2 minutos com resumo em 3 tópicos",
      constraints: ["Sem leitura literal", "Mencionar 1 métrica real"],
    },
    hint: "Respire 1 segundo entre os blocos para manter ritmo.",
    workedExample: {
      title: "Exemplo de pitch de migração",
      codeOrSample: "Contexto: latência de 800ms... Ação: índice composto...",
      walkthrough: [
        "Abre com o gargalo mensurado.",
        "Explica a escolha técnica em 2 frases.",
      ],
    },
    selfCheckRubric: [
      {
        criterion: "Clareza estrutural",
        goodSignal: "Os 3 blocos ficam evidentes para quem ouve.",
        shallowWarning: "Fala solta sem transição entre contexto e resultado.",
      },
    ],
    resources: [
      {
        title: "Verified Speech Guide",
        url: "https://developer.mozilla.org/en-US/docs/Web",
        sourceType: "documentation",
        focusSection: "Section 1",
        whyReadThis: "Official reference.",
        searchQuery: "technical presentation structure 3 beats",
      },
      {
        title: "Invented Reference",
        url: "https://invented.example.com/fake-page",
        sourceType: "article",
        focusSection: "Intro",
        whyReadThis: "Overview.",
        searchQuery: "concise project pitch checklist",
      },
    ],
    ...overrides,
  };
}

function makeBaseContext(overrides: Record<string, unknown> = {}) {
  return {
    goal: {
      id: "goal-1",
      outcome: "Speak English in technical reviews",
      targetDate: "2027-06-01",
      currentLevel: "B1",
      successCriterion: "Present 10 minutes with Q&A",
      targetValue: "10 min",
      baselineStatus: "pending",
      baselineValue: null,
      firstChallenge: "Record 2-minute baseline intro",
      diagnosticContextJson: JSON.stringify({
        toolsOrStack: ["TypeScript", "Anki"],
        blockers: ["Freezing during live Q&A"],
        studyPreferences: ["Short recording drills"],
        constraints: ["No video on weekdays"],
        notes: "Focus on backend architecture terms",
      }),
    },
    diagnosticContext: {
      toolsOrStack: ["TypeScript", "Anki"],
      blockers: ["Freezing during live Q&A"],
      studyPreferences: ["Short recording drills"],
      constraints: ["No video on weekdays"],
      notes: "Focus on backend architecture terms",
    },
    schedule: {
      timezone: "UTC",
      mondayMinutes: 60,
      tuesdayMinutes: 45,
      wednesdayMinutes: 60,
      thursdayMinutes: 45,
      fridayMinutes: 30,
      saturdayMinutes: 90,
      sundayMinutes: 60,
    },
    proposal: { id: "proposal-1", locale: "pt-BR", weekStart: "2026-12-07" },
    masteredTopics: ["Apresentação básica"],
    ...overrides,
  };
}

const event = { data: { userId: "learner-1", proposalId: "proposal-1" } };

describe("roadmap 3-stage durable background generation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getOtherGoalChallengesForUser).mockResolvedValue([]);
    vi.mocked(getEntitlementForUser).mockResolvedValue({
      isPro: true,
    } as never);
  });

  const defaultResolveTarget: NonNullable<
    RoadmapJobDeps["resolveStageTarget"]
  > = (stage) => ({
    provider: "openai",
    model:
      stage === "roadmap_critic"
        ? "gpt-4o-mini"
        : stage === "roadmap_planner"
          ? "gpt-4o"
          : "gpt-4o",
    apiKey: "sk-test-key",
  });

  it("does not generate for a user without an active subscription", async () => {
    vi.mocked(getEntitlementForUser).mockResolvedValue({
      isPro: false,
    } as never);
    const { step } = createMockStep();
    const runStructuredAi = vi.fn();

    const result = await executeRoadmapGeneration(
      {
        event,
        step: step as unknown as Parameters<
          typeof executeRoadmapGeneration
        >[0]["step"],
      },
      { runStructuredAi, resolveStageTarget: defaultResolveTarget },
    );

    expect(result).toEqual({ status: "failed" });
    expect(runStructuredAi).not.toHaveBeenCalled();
    expect(failRoadmapProposal).toHaveBeenCalledWith({
      userId: "learner-1",
      proposalId: "proposal-1",
      db: undefined,
    });
  });

  it("rejects a proposal not owned by the event user before AI calls", async () => {
    vi.mocked(loadRoadmapGenerationContext).mockResolvedValue(null);
    const { step } = createMockStep();
    const runStructuredAi = vi.fn();

    const result = await executeRoadmapGeneration(
      {
        event,
        step: step as unknown as Parameters<
          typeof executeRoadmapGeneration
        >[0]["step"],
      },
      { runStructuredAi, resolveStageTarget: defaultResolveTarget },
    );

    expect(result).toEqual({ status: "unavailable" });
    expect(runStructuredAi).not.toHaveBeenCalled();
    expect(completeRoadmapProposal).not.toHaveBeenCalled();
  });

  it("stores failure and records categorical telemetry when Stage 1 fails", async () => {
    vi.mocked(loadRoadmapGenerationContext).mockResolvedValue(
      makeBaseContext({
        goal: {
          ...makeBaseContext().goal,
          outcome: "Private outcome text",
          successCriterion: "Private criterion",
        },
      }) as never,
    );
    const { step } = createMockStep();
    const runStructuredAi = vi.fn().mockRejectedValue(new Error("AI timeout"));

    const result = await executeRoadmapGeneration(
      {
        event,
        step: step as unknown as Parameters<
          typeof executeRoadmapGeneration
        >[0]["step"],
      },
      { runStructuredAi, resolveStageTarget: defaultResolveTarget },
    );

    expect(result).toEqual({ status: "failed" });
    expect(failRoadmapProposal).toHaveBeenCalled();
    expect(
      JSON.stringify(vi.mocked(recordLearningAnalyticsEvent).mock.calls),
    ).not.toContain("Private");
  });

  it("runs 3-stage step.ai.wrap workflow, grounds search URLs, strips hallucinated URLs, enforces pending baseline, and aggregates telemetry without free text", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T12:00:00Z"));
    try {
      vi.mocked(loadRoadmapGenerationContext).mockResolvedValue(
        makeBaseContext() as never,
      );
      const { step, stepCalls } = createMockStep();
      const capturedPrompts: Array<{ stage: string; prompt: string }> = [];

      const architectOutput: MilestoneArchitectOutput = {
        pedagogicalSummary: "Build baseline fluency before live Q&A drills.",
        milestones: [
          {
            tempId: "m1",
            title: "Structured Architecture Walkthroughs",
            targetDate: "2027-02-01",
            durationWeeks: 6,
            estimatedHours: 24,
            whyThisPhaseNow: "Addresses Q&A freezing via repeatable framing.",
            description: "Explain backend tradeoffs clearly in 3 minutes.",
            competencyGoal: "Deliver structured 3-minute reviews.",
            exitProof: "Record a 3-minute architecture walkthrough.",
            exitCriteria: ["Clear 3-beat framing", "Zero >3s pauses"],
            prerequisiteTempIds: [],
            subSkills: [
              {
                topic: "Architecture signposting",
                whatYouWillMaster: "Transition cleanly between tradeoff points",
                commonMistake:
                  "Diving into code details before stating context",
              },
            ],
          },
        ],
      };

      const outlineOutput: FullJourneyOutlineOutput = {
        slots: [
          {
            tempId: "s1",
            milestoneTempId: "m1",
            weekNumber: 1,
            dayNumber: 1,
            date: "2026-12-13",
            scheduledDateLabel: "Sun · Dec 13",
            title: "Baseline diagnostic pitch",
            modality: "speaking",
            durationMinutes: 40,
            focusSummary: "Initial unscripted benchmark",
            targetSubSkill: "Architecture signposting",
            isReferenceChallenge: false, // Test that pipeline enforces true when baselineStatus=pending
          },
          {
            tempId: "s2",
            milestoneTempId: "m1",
            weekNumber: 2,
            dayNumber: 2,
            date: "2026-12-15",
            scheduledDateLabel: "Tue · Dec 15",
            title: "Tradeoff framing drill",
            modality: "practice",
            durationMinutes: 45,
            focusSummary: "Practice latency vs consistency tradeoffs",
            targetSubSkill: "Architecture signposting",
            isReferenceChallenge: false,
          },
          {
            tempId: "s3",
            milestoneTempId: "m1",
            weekNumber: 3,
            dayNumber: 3,
            date: "2026-12-22",
            scheduledDateLabel: "Tue · Dec 22",
            title: "Simulated Q&A review",
            modality: "simulation",
            durationMinutes: 45,
            focusSummary: "Handle follow-up objections under timer",
            targetSubSkill: "Architecture signposting",
            isReferenceChallenge: false,
          },
        ],
      };

      const challengeOutput = makeRichChallenge({
        durationMinutes: 40,
        isReferenceChallenge: true,
        steps: [
          {
            title: "Step 1",
            instruction: "Draft bullets",
            minutes: 10,
            starterPromptOrCode: "1) Problem",
            checkpoint: "3 bullets ready",
          },
          {
            title: "Step 2",
            instruction: "Record",
            minutes: 10, // Sums to 20 instead of 40 -> verifier normalizes to 40
            starterPromptOrCode: null,
            checkpoint: "Audio saved",
          },
        ],
      });

      const criticOutput: RoadmapCriticOutput = {
        passes: true,
        summary: "Aligned with diagnostic brief and pending baseline.",
        defects: [],
      };

      const runStructuredAi = vi.fn(async (params) => {
        capturedPrompts.push({ stage: params.stage, prompt: params.prompt });
        if (params.stage === "roadmap_planner") {
          return {
            output: architectOutput,
            usage: { inputTokens: 200, outputTokens: 100, totalTokens: 300 },
          };
        }
        if (params.stage === "roadmap_critic") {
          return {
            output: criticOutput,
            usage: { inputTokens: 80, outputTokens: 40, totalTokens: 120 },
          };
        }
        if (params.prompt.includes("FULL_JOURNEY_OUTLINE")) {
          return {
            output: outlineOutput,
            usage: { inputTokens: 120, outputTokens: 60, totalTokens: 180 },
          };
        }
        return {
          output: challengeOutput,
          usage: { inputTokens: 300, outputTokens: 250, totalTokens: 550 },
        };
      });

      const runWebSearch = vi.fn(async () => ({
        sources: [
          {
            url: "https://developer.mozilla.org/en-US/docs/Web",
            title: "MDN Web Docs",
            sourceType: "url",
          },
          {
            url: "https://127.0.0.1/private-admin",
            title: "Blocked SSRF",
            sourceType: "url",
          },
        ],
        usage: { inputTokens: 50, outputTokens: 30, totalTokens: 80 },
      }));

      const checkUrlReachable = vi.fn(async () => true);

      const result = await executeRoadmapGeneration(
        {
          event,
          step: step as unknown as Parameters<
            typeof executeRoadmapGeneration
          >[0]["step"],
        },
        {
          runStructuredAi: runStructuredAi as never,
          runWebSearch,
          checkUrlReachable,
          resolveStageTarget: defaultResolveTarget,
        },
      );

      expect(result).toEqual({ status: "completed" });
      expect(stepCalls).toEqual(
        expect.arrayContaining([
          "run:load-owned-goal",
          "run:load-available-capacity",
          "ai.wrap:architect-milestones",
          "ai.wrap:curate-study-resources",
          "ai.wrap:outline-full-journey",
          "ai.wrap:design-opening-challenge-0",
          "ai.wrap:verify-and-critique",
          "run:save-proposal",
          "run:record-success",
        ]),
      );
      expect(stepCalls).not.toContain("ai.wrap:design-opening-challenge-1");
      expect(stepCalls).not.toContain("ai.wrap:design-opening-challenge-2");

      // Stage 1 receives full recurring schedule & diagnosticContext & baselineStatus
      const stage1Prompt = JSON.parse(capturedPrompts[0]!.prompt);
      expect(stage1Prompt.schedule).toMatchObject({
        mondayMinutes: 60,
        tuesdayMinutes: 45,
        saturdayMinutes: 90,
        timezone: "UTC",
      });
      expect(stage1Prompt.goal.baselineStatus).toBe("pending");
      expect(stage1Prompt.goal.diagnosticContext).toMatchObject({
        toolsOrStack: ["TypeScript", "Anki"],
        blockers: ["Freezing during live Q&A"],
      });
      expect(stage1Prompt.masteredTopics).toEqual(["Apresentação básica"]);

      // Persisted content has hydrated opening session + lightweight future JIT skeleton rows
      expect(completeRoadmapProposal).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: "learner-1",
          proposalId: "proposal-1",
          weekStart: "2026-12-07",
          content: expect.objectContaining({
            pedagogicalSummary:
              "Build baseline fluency before live Q&A drills.",
            challenges: [
              expect.objectContaining({
                jitGenerated: true,
                weekNumber: 1,
                dayNumber: 1,
                modality: "speaking",
                focusSummary: "Initial unscripted benchmark",
                isReferenceChallenge: true,
                durationMinutes: 40,
                steps: [
                  expect.objectContaining({ minutes: 20 }),
                  expect.objectContaining({ minutes: 20 }),
                ],
                resources: [
                  expect.objectContaining({
                    url: "https://developer.mozilla.org/en-US/docs/Web",
                    verifiedByWebSearch: true,
                  }),
                  expect.objectContaining({
                    url: null,
                    verifiedByWebSearch: false,
                    searchQuery: "concise project pitch checklist",
                  }),
                ],
              }),
              expect.objectContaining({
                jitGenerated: false,
                weekNumber: 2,
                dayNumber: 2,
                modality: "practice",
                instructions: "Practice latency vs consistency tradeoffs",
                focusSummary: "Practice latency vs consistency tradeoffs",
              }),
              expect.objectContaining({
                jitGenerated: false,
                weekNumber: 3,
                dayNumber: 3,
                modality: "simulation",
                instructions: "Handle follow-up objections under timer",
                focusSummary: "Handle follow-up objections under timer",
              }),
            ],
          }),
        }),
      );
      const persistedContent = vi.mocked(completeRoadmapProposal).mock
        .calls[0]?.[0]?.content;
      expect(persistedContent?.challenges[1]?.steps).toBeUndefined();
      expect(persistedContent?.challenges[1]?.conceptBriefing).toBeUndefined();
      expect(persistedContent?.challenges[2]?.steps).toBeUndefined();

      // Telemetry aggregates all stages (300 + 80 + 180 + 550 + 120 = 1230 totalTokens) without free text
      expect(recordLearningAnalyticsEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: "ai_roadmap_generated",
          metadata: expect.objectContaining({
            inputTokens: 750,
            outputTokens: 480,
            totalTokens: 1230,
            verifiedResourceCount: 1,
            criticPassed: true,
            repairAttempted: false,
            webSearchFallback: false,
          }),
        }),
      );
      const serializedTelemetry = JSON.stringify(
        vi.mocked(recordLearningAnalyticsEvent).mock.calls,
      );
      expect(serializedTelemetry).not.toContain(
        "Speak English in technical reviews",
      );
      expect(serializedTelemetry).not.toContain("Freezing during live Q&A");
    } finally {
      vi.useRealTimers();
    }
  });

  it("falls back cleanly to searchQuery cues when web search throws or is offline", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T12:00:00Z"));
    try {
      vi.mocked(loadRoadmapGenerationContext).mockResolvedValue(
        makeBaseContext() as never,
      );
      const { step } = createMockStep();

      const runStructuredAi = vi.fn(async (params) => {
        if (params.stage === "roadmap_planner") {
          return {
            output: {
              pedagogicalSummary: "Summary",
              milestones: [
                {
                  tempId: "m1",
                  title: "M1",
                  targetDate: "2027-02-01",
                  durationWeeks: 4,
                  estimatedHours: 10,
                  whyThisPhaseNow: "First",
                  description: "Desc",
                  competencyGoal: "Goal",
                  exitProof: "Proof",
                  exitCriteria: ["Crit 1"],
                  prerequisiteTempIds: [],
                  subSkills: [
                    {
                      topic: "Topic 1",
                      whatYouWillMaster: "Master",
                      commonMistake: "Mistake",
                    },
                  ],
                },
              ],
            } satisfies MilestoneArchitectOutput,
            usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
          };
        }
        if (params.stage === "roadmap_critic") {
          return {
            output: {
              passes: true,
              summary: "Good",
              defects: [],
            } satisfies RoadmapCriticOutput,
            usage: { inputTokens: 5, outputTokens: 5, totalTokens: 10 },
          };
        }
        if (params.prompt.includes("FULL_JOURNEY_OUTLINE")) {
          return {
            output: {
              slots: [
                {
                  tempId: "s1",
                  milestoneTempId: "m1",
                  weekNumber: 1,
                  dayNumber: 1,
                  date: "2026-12-13",
                  scheduledDateLabel: "Sun · Dec 13",
                  title: "Baseline",
                  modality: "practice",
                  durationMinutes: 30,
                  focusSummary: "Check",
                  targetSubSkill: "Topic 1",
                  isReferenceChallenge: true,
                },
              ],
            } satisfies FullJourneyOutlineOutput,
            usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
          };
        }
        return {
          output: makeRichChallenge(),
          usage: { inputTokens: 20, outputTokens: 20, totalTokens: 40 },
        };
      });

      const runWebSearch = vi
        .fn()
        .mockRejectedValue(new Error("Offline / search unavailable"));

      const result = await executeRoadmapGeneration(
        {
          event,
          step: step as unknown as Parameters<
            typeof executeRoadmapGeneration
          >[0]["step"],
        },
        {
          runStructuredAi: runStructuredAi as never,
          runWebSearch,
          resolveStageTarget: defaultResolveTarget,
        },
      );

      expect(result).toEqual({ status: "completed" });
      expect(completeRoadmapProposal).toHaveBeenCalledWith(
        expect.objectContaining({
          content: expect.objectContaining({
            challenges: [
              expect.objectContaining({
                resources: expect.arrayContaining([
                  expect.objectContaining({
                    url: null,
                    verifiedByWebSearch: false,
                    searchQuery: "technical presentation structure 3 beats",
                  }),
                ]),
              }),
            ],
          }),
        }),
      );
      expect(recordLearningAnalyticsEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          metadata: expect.objectContaining({
            webSearchFallback: true,
            verifiedResourceCount: 0,
          }),
        }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("triggers at most 1 bounded directed repair pass when Critic rejects and then succeeds", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T12:00:00Z"));
    try {
      vi.mocked(loadRoadmapGenerationContext).mockResolvedValue(
        makeBaseContext({
          goal: {
            ...makeBaseContext().goal,
            baselineStatus: "recorded",
          },
        }) as never,
      );
      const { step, stepCalls } = createMockStep();

      let repairCalls = 0;
      const runStructuredAi = vi.fn(async (params) => {
        if (params.stage === "roadmap_planner") {
          return {
            output: {
              pedagogicalSummary: "Summary",
              milestones: [
                {
                  tempId: "m1",
                  title: "M1",
                  targetDate: "2027-02-01",
                  durationWeeks: 4,
                  estimatedHours: 10,
                  whyThisPhaseNow: "First",
                  description: "Desc",
                  competencyGoal: "Goal",
                  exitProof: "Proof",
                  exitCriteria: ["Crit 1"],
                  prerequisiteTempIds: [],
                  subSkills: [
                    {
                      topic: "Topic 1",
                      whatYouWillMaster: "Master",
                      commonMistake: "Mistake",
                    },
                  ],
                },
              ],
            } satisfies MilestoneArchitectOutput,
            usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
          };
        }
        if (params.stage === "roadmap_critic") {
          return {
            output: {
              passes: false,
              summary: "Deliverable lacks measurable constraint.",
              defects: [
                {
                  challengeIndex: 0,
                  field: "deliverable",
                  issue: "Constraint is too vague",
                  repairInstruction: "Specify exact 2-minute metric.",
                },
              ],
            } satisfies RoadmapCriticOutput,
            usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
          };
        }
        if (params.prompt.includes("FULL_JOURNEY_OUTLINE")) {
          return {
            output: {
              slots: [
                {
                  tempId: "s1",
                  milestoneTempId: "m1",
                  weekNumber: 1,
                  dayNumber: 1,
                  date: "2026-12-13",
                  scheduledDateLabel: "Sun · Dec 13",
                  title: "Drill 1",
                  modality: "practice",
                  durationMinutes: 30,
                  focusSummary: "Focus",
                  targetSubSkill: "Topic 1",
                  isReferenceChallenge: false,
                },
              ],
            } satisfies FullJourneyOutlineOutput,
            usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
          };
        }
        if (params.prompt.includes("REPAIR_CHALLENGES")) {
          repairCalls += 1;
          expect(params.prompt).toContain("Specify exact 2-minute metric.");
          return {
            output: {
              repairedChallenges: [
                {
                  challengeIndex: 0,
                  challenge: makeRichChallenge({
                    isReferenceChallenge: false,
                    deliverable: {
                      artifact: "Repaired 2-minute architecture recording",
                      constraints: ["Exactly 2 minutes", "Include 2 tradeoffs"],
                    },
                  }),
                },
              ],
            } satisfies RoadmapRepairOutput,
            usage: { inputTokens: 15, outputTokens: 25, totalTokens: 40 },
          };
        }
        return {
          output: makeRichChallenge({ isReferenceChallenge: false }),
          usage: { inputTokens: 20, outputTokens: 20, totalTokens: 40 },
        };
      });

      const runWebSearch = vi.fn(async () => ({
        sources: [],
        usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
      }));

      const result = await executeRoadmapGeneration(
        {
          event,
          step: step as unknown as Parameters<
            typeof executeRoadmapGeneration
          >[0]["step"],
        },
        {
          runStructuredAi: runStructuredAi as never,
          runWebSearch,
          resolveStageTarget: defaultResolveTarget,
        },
      );

      expect(result).toEqual({ status: "completed" });
      expect(repairCalls).toBe(1);
      expect(stepCalls).toContain("ai.wrap:repair-week-challenges");
      expect(completeRoadmapProposal).toHaveBeenCalledWith(
        expect.objectContaining({
          content: expect.objectContaining({
            challenges: [
              expect.objectContaining({
                deliverable: {
                  artifact: "Repaired 2-minute architecture recording",
                  constraints: ["Exactly 2 minutes", "Include 2 tradeoffs"],
                },
              }),
            ],
          }),
        }),
      );
      expect(recordLearningAnalyticsEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          metadata: expect.objectContaining({
            criticPassed: false,
            repairAttempted: true,
          }),
        }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("fails after at most 1 repair pass if deterministic invariants still fail", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T12:00:00Z"));
    try {
      vi.mocked(loadRoadmapGenerationContext).mockResolvedValue(
        makeBaseContext({
          goal: {
            ...makeBaseContext().goal,
            baselineStatus: "recorded",
          },
        }) as never,
      );
      const { step } = createMockStep();

      let repairCalls = 0;
      const runStructuredAi = vi.fn(async (params) => {
        if (params.stage === "roadmap_planner") {
          return {
            output: {
              pedagogicalSummary: "Summary",
              milestones: [
                {
                  tempId: "m1",
                  title: "M1",
                  targetDate: "2027-02-01",
                  durationWeeks: 4,
                  estimatedHours: 10,
                  whyThisPhaseNow: "First",
                  description: "Desc",
                  competencyGoal: "Goal",
                  exitProof: "Proof",
                  exitCriteria: ["Crit 1"],
                  prerequisiteTempIds: [],
                  subSkills: [
                    {
                      topic: "Topic 1",
                      whatYouWillMaster: "Master",
                      commonMistake: "Mistake",
                    },
                  ],
                },
              ],
            } satisfies MilestoneArchitectOutput,
            usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
          };
        }
        if (params.stage === "roadmap_critic") {
          return {
            output: { passes: true, summary: "OK", defects: [] },
            usage: { inputTokens: 5, outputTokens: 5, totalTokens: 10 },
          };
        }
        if (params.prompt.includes("FULL_JOURNEY_OUTLINE")) {
          return {
            output: {
              slots: [
                {
                  tempId: "s1",
                  milestoneTempId: "m1",
                  weekNumber: 1,
                  dayNumber: 1,
                  date: "2026-12-13",
                  scheduledDateLabel: "Sun · Dec 13",
                  title: "Drill",
                  modality: "practice",
                  durationMinutes: 30,
                  focusSummary: "Focus",
                  targetSubSkill: "Topic 1",
                  isReferenceChallenge: false,
                },
              ],
            } satisfies FullJourneyOutlineOutput,
            usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
          };
        }
        if (params.prompt.includes("REPAIR_CHALLENGES")) {
          repairCalls += 1;
          return {
            output: {
              repairedChallenges: [
                {
                  challengeIndex: 0,
                  // Still violates daily capacity (90m > 60m)
                  challenge: makeRichChallenge({
                    durationMinutes: 90,
                    isReferenceChallenge: false,
                  }),
                },
              ],
            } satisfies RoadmapRepairOutput,
            usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
          };
        }
        return {
          output: makeRichChallenge({
            durationMinutes: 90,
            isReferenceChallenge: false,
          }),
          usage: { inputTokens: 20, outputTokens: 20, totalTokens: 40 },
        };
      });

      const result = await executeRoadmapGeneration(
        {
          event,
          step: step as unknown as Parameters<
            typeof executeRoadmapGeneration
          >[0]["step"],
        },
        {
          runStructuredAi: runStructuredAi as never,
          runWebSearch: async () => ({
            sources: [],
            usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
          }),
          resolveStageTarget: defaultResolveTarget,
        },
      );

      expect(result).toEqual({ status: "failed" });
      expect(repairCalls).toBe(1);
      expect(completeRoadmapProposal).not.toHaveBeenCalled();
      expect(failRoadmapProposal).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("rejects output when another goal consumes remaining capacity during generation", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T12:00:00Z"));
    try {
      vi.mocked(loadRoadmapGenerationContext).mockResolvedValue(
        makeBaseContext({
          goal: {
            ...makeBaseContext().goal,
            baselineStatus: "recorded",
          },
        }) as never,
      );
      vi.mocked(getOtherGoalChallengesForUser)
        .mockResolvedValueOnce([])
        .mockResolvedValue([
          {
            id: "other",
            date: "2026-12-13",
            durationMinutes: 45,
            title: "Other Practice",
            goalId: "other-goal",
            goalOutcome: "Other",
          },
        ]);

      const { step } = createMockStep();
      const runStructuredAi = vi.fn(async (params) => {
        if (params.stage === "roadmap_planner") {
          return {
            output: {
              pedagogicalSummary: "Summary",
              milestones: [
                {
                  tempId: "m1",
                  title: "M1",
                  targetDate: "2027-02-01",
                  durationWeeks: 4,
                  estimatedHours: 10,
                  whyThisPhaseNow: "First",
                  description: "Desc",
                  competencyGoal: "Goal",
                  exitProof: "Proof",
                  exitCriteria: ["Crit 1"],
                  prerequisiteTempIds: [],
                  subSkills: [
                    {
                      topic: "Topic 1",
                      whatYouWillMaster: "Master",
                      commonMistake: "Mistake",
                    },
                  ],
                },
              ],
            } satisfies MilestoneArchitectOutput,
            usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
          };
        }
        if (params.stage === "roadmap_critic") {
          return {
            output: { passes: true, summary: "OK", defects: [] },
            usage: { inputTokens: 5, outputTokens: 5, totalTokens: 10 },
          };
        }
        if (params.prompt.includes("FULL_JOURNEY_OUTLINE")) {
          return {
            output: {
              slots: [
                {
                  tempId: "s1",
                  milestoneTempId: "m1",
                  weekNumber: 1,
                  dayNumber: 1,
                  date: "2026-12-13",
                  scheduledDateLabel: "Sun · Dec 13",
                  title: "Drill",
                  modality: "practice",
                  durationMinutes: 30,
                  focusSummary: "Focus",
                  targetSubSkill: "Topic 1",
                  isReferenceChallenge: false,
                },
              ],
            } satisfies FullJourneyOutlineOutput,
            usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
          };
        }
        return {
          output: makeRichChallenge({
            durationMinutes: 30,
            isReferenceChallenge: false,
          }),
          usage: { inputTokens: 20, outputTokens: 20, totalTokens: 40 },
        };
      });

      const result = await executeRoadmapGeneration(
        {
          event,
          step: step as unknown as Parameters<
            typeof executeRoadmapGeneration
          >[0]["step"],
        },
        {
          runStructuredAi: runStructuredAi as never,
          runWebSearch: async () => ({
            sources: [],
            usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
          }),
          resolveStageTarget: defaultResolveTarget,
        },
      );

      expect(result).toEqual({ status: "failed" });
      expect(getOtherGoalChallengesForUser).toHaveBeenCalledTimes(2);
      expect(completeRoadmapProposal).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("fails fast without calling repair LLM when full-journey outline verification fails", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T12:00:00Z"));
    try {
      vi.mocked(loadRoadmapGenerationContext).mockResolvedValue(
        makeBaseContext({
          goal: {
            ...makeBaseContext().goal,
            baselineStatus: "recorded",
          },
          schedule: {
            timezone: "UTC",
            mondayMinutes: 0,
            tuesdayMinutes: 0,
            wednesdayMinutes: 0,
            thursdayMinutes: 0,
            fridayMinutes: 0,
            saturdayMinutes: 0,
            sundayMinutes: 60,
          },
        }) as never,
      );

      let repairCalls = 0;
      const { step } = createMockStep();
      const runStructuredAi = vi.fn(async (params) => {
        if (params.stage === "roadmap_planner") {
          return {
            output: {
              pedagogicalSummary: "Summary",
              milestones: [
                {
                  tempId: "m1",
                  title: "M1",
                  targetDate: "2027-02-01",
                  durationWeeks: 4,
                  estimatedHours: 10,
                  whyThisPhaseNow: "First",
                  description: "Desc",
                  competencyGoal: "Goal",
                  exitProof: "Proof",
                  exitCriteria: ["Crit 1"],
                  prerequisiteTempIds: [],
                  subSkills: [
                    {
                      topic: "Topic 1",
                      whatYouWillMaster: "Master",
                      commonMistake: "Mistake",
                    },
                  ],
                },
              ],
            } satisfies MilestoneArchitectOutput,
            usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
          };
        }
        if (params.stage === "roadmap_critic") {
          return {
            output: { passes: true, summary: "OK", defects: [] },
            usage: { inputTokens: 5, outputTokens: 5, totalTokens: 10 },
          };
        }
        if (params.prompt.includes("FULL_JOURNEY_OUTLINE")) {
          return {
            output: {
              slots: [
                {
                  tempId: "s1",
                  milestoneTempId: "m1",
                  weekNumber: 1,
                  dayNumber: 1,
                  date: "2026-12-13",
                  scheduledDateLabel: "Sun · Dec 13",
                  title: "Opening Sunday drill",
                  modality: "practice",
                  durationMinutes: 30,
                  focusSummary: "Focus",
                  targetSubSkill: "Topic 1",
                  isReferenceChallenge: false,
                },
                {
                  tempId: "s2",
                  milestoneTempId: "m1",
                  weekNumber: 1,
                  dayNumber: 2,
                  // Scheduled on Monday rest day (mondayMinutes = 0) -> outlineVerification fails!
                  date: "2026-12-14",
                  scheduledDateLabel: "Mon · Dec 14",
                  title: "Invalid rest-day outline slot",
                  modality: "practice",
                  durationMinutes: 30,
                  focusSummary: "Rest day violation",
                  targetSubSkill: "Topic 1",
                  isReferenceChallenge: false,
                },
              ],
            } satisfies FullJourneyOutlineOutput,
            usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
          };
        }
        if (params.prompt.includes("REPAIR_CHALLENGES")) {
          repairCalls += 1;
          return {
            output: { repairedChallenges: [] } satisfies RoadmapRepairOutput,
            usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
          };
        }
        return {
          output: makeRichChallenge({
            durationMinutes: 30,
            isReferenceChallenge: false,
          }),
          usage: { inputTokens: 20, outputTokens: 20, totalTokens: 40 },
        };
      });

      const result = await executeRoadmapGeneration(
        {
          event,
          step: step as unknown as Parameters<
            typeof executeRoadmapGeneration
          >[0]["step"],
        },
        {
          runStructuredAi: runStructuredAi as never,
          runWebSearch: async () => ({
            sources: [],
            usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
          }),
          resolveStageTarget: defaultResolveTarget,
        },
      );

      expect(result).toEqual({ status: "failed" });
      expect(repairCalls).toBe(0);
      expect(completeRoadmapProposal).not.toHaveBeenCalled();
      expect(failRoadmapProposal).toHaveBeenCalled();
      expect(recordLearningAnalyticsEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: "ai_roadmap_error",
        }),
      );
    } finally {
      vi.useRealTimers();
    }
  });
});
