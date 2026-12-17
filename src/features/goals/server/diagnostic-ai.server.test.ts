import { trace, type Span, type Tracer } from "@opentelemetry/api";
import { Output } from "ai";
import type * as AiModule from "ai";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

vi.mock("server-only", () => ({}));

const mockGenerateText = vi.hoisted(() => vi.fn());
vi.mock("ai", async () => {
  const actual = await vi.importActual<typeof AiModule>("ai");
  return {
    ...actual,
    generateText: (...args: unknown[]) => mockGenerateText(...args),
  };
});

import {
  learningAnalyticsEvent,
  learningGoal,
  studySchedule,
  user,
} from "@/db/schema";
import {
  diagnosticCoachRawModelOutputSchema,
  diagnosticTurnResponseSchema,
} from "@/features/goals/goals.schemas";
import { AiConfigurationError } from "@/lib/ai/ai-models.server";
import { logger } from "@/lib/observability/logger.server";
import { createTestDb } from "@/test-utils/postgres-db";
import {
  DIAGNOSTIC_INFERENCE_TIMEOUT_MS,
  estimateDiagnosticCostUsd,
  runDiagnosticCoachTurn,
  type DiagnosticInferenceInput,
  type DiagnosticInferenceRunner,
} from "./diagnostic-ai.server";

describe("diagnostic-ai.server (postgres-test)", () => {
  const ctx = createTestDb();
  const createdUserIds: string[] = [];
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.AI_DEFAULT_PROVIDER = "openai";
    process.env.AI_DEFAULT_MODEL = "gpt-4o-mini";
    process.env.OPENAI_API_KEY = "sk-test-openai-key";
  });

  afterEach(async () => {
    vi.useRealTimers();
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
    for (const userId of createdUserIds.splice(0)) {
      await ctx.db.delete(user).where(eq(user.id, userId));
    }
  });

  afterAll(async () => {
    await ctx.cleanup();
  });

  async function seedUser(label = "DiagnosticUser") {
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

  it("instructs Coach in active pt-BR locale, returns structured draftUpdates, computes feasibility, and records free-text-free telemetry", async () => {
    const userId = await seedUser();
    const infoSpy = vi.spyOn(logger, "info").mockImplementation(() => {});
    let capturedInput: DiagnosticInferenceInput | undefined;

    const fakeInference: DiagnosticInferenceRunner = async (input) => {
      capturedInput = input;
      return {
        output: {
          reply:
            "Excelente objetivo! Que tal começar fotografando um retrato na luz natural?",
          draftUpdates: {
            outcome: "Montar portfólio com 10 retratos em luz natural",
            targetDate: "2026-06-15",
            successCriterion: "10 retratos avaliados com exposição equilibrada",
            baselineStatus: "pending",
            firstChallenge: "Tirar 1 retrato próximo a uma janela",
          },
          feasibilityNote:
            "Com 120 min/semana até 2026-06-15 você terá apenas 4h; considere estender o prazo.",
          readyToConfirm: false,
        },
        usage: {
          inputTokens: 210,
          outputTokens: 95,
          totalTokens: 305,
        },
      };
    };

    const userProse = "Quero aprender fotografia de retratos SECRET_PROSE";
    const result = await runDiagnosticCoachTurn(
      {
        userId,
        locale: "pt-BR",
        messages: [{ role: "user", content: userProse }],
        draft: {
          weeklyMinutes: 120,
          timezone: "America/Sao_Paulo",
        },
      },
      {
        db: ctx.db,
        today: "2026-06-01",
        runInference: fakeInference,
      },
    );

    expect(capturedInput?.provider).toBe("openai");
    expect(capturedInput?.model).toBe("gpt-4o-mini");
    expect(capturedInput?.instructions).toContain("pt-BR");
    expect(capturedInput?.instructions).toContain("pending");
    expect(capturedInput?.instructions).toContain("2026-06-01");

    expect(result).toMatchObject({
      ok: true,
      reply:
        "Excelente objetivo! Que tal começar fotografando um retrato na luz natural?",
      draftUpdates: {
        outcome: "Montar portfólio com 10 retratos em luz natural",
        targetDate: "2026-06-15",
        baselineStatus: "pending",
        firstChallenge: "Tirar 1 retrato próximo a uma janela",
      },
      readyToConfirm: false,
      feasibility: {
        isFeasible: false,
        weeksRemaining: 2,
        weeklyMinutes: 120,
        totalAvailableHours: 4,
        minimumRecommendedHours: 10,
        reasonCode: "DEADLINE_TOO_SHORT",
      },
      meta: {
        provider: "openai",
        model: "gpt-4o-mini",
      },
    });
    expect(result.meta.durationMs).toBeGreaterThanOrEqual(0);

    // Incomplete diagnostic turns must never persist learning goals or study schedules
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

    // Analytics row must exist and contain zero user free text
    const events = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, userId));
    expect(events).toHaveLength(1);
    expect(events[0]?.eventType).toBe("ai_diagnostic_turn");
    expect(events[0]?.goalId).toBeNull();
    expect(events[0]?.metadataJson).not.toContain("SECRET_PROSE");
    expect(events[0]?.metadataJson).not.toContain("fotografia");
    expect(events[0]?.metadataJson).not.toContain("portfólio");

    const parsedMeta = JSON.parse(events[0]?.metadataJson ?? "{}") as Record<
      string,
      unknown
    >;
    expect(parsedMeta).toMatchObject({
      locale: "pt-BR",
      provider: "openai",
      model: "gpt-4o-mini",
      inputTokens: 210,
      outputTokens: 95,
      totalTokens: 305,
      estimatedCostUsd: null,
      readyToConfirm: false,
      feasibilityReasonCode: "DEADLINE_TOO_SHORT",
    });

    expect(infoSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        userId,
        locale: "pt-BR",
        provider: "openai",
        model: "gpt-4o-mini",
        estimatedCostUsd: null,
      }),
      expect.any(String),
    );
    const loggedPayload = JSON.stringify(infoSpy.mock.calls[0]?.[0] ?? {});
    expect(loggedPayload).not.toContain("SECRET_PROSE");
    expect(loggedPayload).not.toContain("fotografia");
  });

  it("uses draft targetDate for feasibility when draftUpdates omits targetDate", async () => {
    const userId = await seedUser();
    let capturedInstructions = "";

    const result = await runDiagnosticCoachTurn(
      {
        userId,
        locale: "en",
        messages: [{ role: "user", content: "I want to learn TypeScript" }],
        draft: {
          targetDate: "2026-07-06",
          weeklyMinutes: 180,
          timezone: "UTC",
        },
      },
      {
        db: ctx.db,
        today: "2026-06-01",
        runInference: async (input) => {
          capturedInstructions = input.instructions;
          return {
            output: {
              reply:
                "Your schedule gives you 15 hours by July 6. Ready to confirm?",
              draftUpdates: {
                outcome: "Build a typed CLI in TypeScript",
                firstChallenge: "Write a strict Zod config parser",
              },
              readyToConfirm: true,
            },
          };
        },
      },
    );

    expect(capturedInstructions).toContain("en");
    expect(result.feasibility).toEqual({
      isFeasible: true,
      weeksRemaining: 5,
      weeklyMinutes: 180,
      totalAvailableHours: 15,
      minimumRecommendedHours: 10,
      reasonCode: "OK",
    });
  });

  it("includes studySchedule in instructions and recalculates feasibility in the same turn when Coach emits draftUpdates.studySchedule", async () => {
    const userId = await seedUser("SameTurnSchedule");
    let capturedInstructions = "";

    const result = await runDiagnosticCoachTurn(
      {
        userId,
        locale: "en",
        messages: [
          {
            role: "user",
            content: "I can study 60 min on Tuesday, Thursday, and Saturday.",
          },
        ],
        draft: {
          outcome: "Build a typed CLI in TypeScript",
          targetDate: "2026-07-06",
          successCriterion: "CLI passes all integration tests",
          firstChallenge: "Write a strict Zod config parser",
          weeklyMinutes: 0,
          timezone: "UTC",
          studySchedule: {
            mondayMinutes: 0,
            timezone: "UTC",
          },
        },
      },
      {
        db: ctx.db,
        today: "2026-06-01",
        runInference: async (input) => {
          capturedInstructions = input.instructions;
          return {
            output: {
              reply:
                "Great, 180 minutes a week gives you 15 hours by July 6. Your plan looks solid—confirm when ready.",
              draftUpdates: {
                studySchedule: {
                  tuesdayMinutes: 60,
                  thursdayMinutes: 60,
                  saturdayMinutes: 60,
                },
              },
              readyToConfirm: true,
            },
          };
        },
      },
    );

    expect(capturedInstructions).toContain("studySchedule");
    expect(capturedInstructions).toContain("draftUpdates.studySchedule");
    expect(capturedInstructions).toMatch(/2.?4 short sentences/i);
    expect(result.draftUpdates.studySchedule).toEqual({
      tuesdayMinutes: 60,
      thursdayMinutes: 60,
      saturdayMinutes: 60,
    });
    expect(result.feasibility).toEqual({
      isFeasible: true,
      weeksRemaining: 5,
      weeklyMinutes: 180,
      totalAvailableHours: 15,
      minimumRecommendedHours: 10,
      reasonCode: "OK",
    });
    expect(result.readyToConfirm).toBe(true);
  });

  it("forces readyToConfirm to false when effectiveWeeklyMinutes <= 0 or required summary fields are missing", async () => {
    const userIdZeroMinutes = await seedUser("ZeroMinutesGate");
    const zeroMinutesResult = await runDiagnosticCoachTurn(
      {
        userId: userIdZeroMinutes,
        locale: "en",
        messages: [{ role: "user", content: "Ready to start!" }],
        draft: {
          outcome: "Learn TypeScript",
          targetDate: "2026-07-06",
          successCriterion: "Ship a CLI tool",
          firstChallenge: "Write a typed parser",
          weeklyMinutes: 0,
        },
      },
      {
        db: ctx.db,
        today: "2026-06-01",
        runInference: async () => ({
          output: {
            reply: "Everything is set! Confirm your goal.",
            draftUpdates: {},
            readyToConfirm: true,
          },
        }),
      },
    );

    expect(zeroMinutesResult.readyToConfirm).toBe(false);
    expect(zeroMinutesResult.feasibility?.reasonCode).toBe(
      "ZERO_WEEKLY_MINUTES",
    );

    const zeroMinutesEvents = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, userIdZeroMinutes));
    expect(
      JSON.parse(zeroMinutesEvents[0]?.metadataJson ?? "{}"),
    ).toMatchObject({
      readyToConfirm: false,
      feasibilityReasonCode: "ZERO_WEEKLY_MINUTES",
    });

    const userIdMissingField = await seedUser("MissingFieldGate");
    const missingFieldResult = await runDiagnosticCoachTurn(
      {
        userId: userIdMissingField,
        locale: "en",
        messages: [{ role: "user", content: "I have 3 hours a week." }],
        draft: {
          outcome: "Learn TypeScript",
          targetDate: "2026-07-06",
          firstChallenge: "Write a typed parser",
          weeklyMinutes: 180,
        },
      },
      {
        db: ctx.db,
        today: "2026-06-01",
        runInference: async () => ({
          output: {
            reply: "Let's confirm!",
            draftUpdates: {},
            readyToConfirm: true,
          },
        }),
      },
    );

    expect(missingFieldResult.readyToConfirm).toBe(false);
  });

  it("records ai_diagnostic_error and logs warning without prose when AI inference fails", async () => {
    const userId = await seedUser();
    const warnSpy = vi.spyOn(logger, "warn").mockImplementation(() => {});

    await expect(
      runDiagnosticCoachTurn(
        {
          userId,
          locale: "en",
          messages: [{ role: "user", content: "PRIVATE_LEARNER_TEXT" }],
          draft: {},
        },
        {
          db: ctx.db,
          runInference: async () => {
            throw new Error("Upstream provider timeout: PRIVATE_LEARNER_TEXT");
          },
        },
      ),
    ).rejects.toThrow("Upstream provider timeout");

    const events = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, userId));
    expect(events).toHaveLength(1);
    expect(events[0]?.eventType).toBe("ai_diagnostic_error");
    expect(events[0]?.metadataJson).not.toContain("PRIVATE_LEARNER_TEXT");

    const parsedMeta = JSON.parse(events[0]?.metadataJson ?? "{}") as Record<
      string,
      unknown
    >;
    expect(parsedMeta).toMatchObject({
      locale: "en",
      provider: "openai",
      model: "gpt-4o-mini",
      errorType: "inference",
    });

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warnSpy.mock.calls[0]?.[0] ?? {})).not.toContain(
      "PRIVATE_LEARNER_TEXT",
    );
  });

  it("throws AiConfigurationError and records ai_diagnostic_error when provider API key is missing", async () => {
    const userId = await seedUser();
    delete process.env.OPENAI_API_KEY;
    const runInferenceSpy = vi.fn();

    await expect(
      runDiagnosticCoachTurn(
        {
          userId,
          locale: "en",
          messages: [{ role: "user", content: "Learn piano" }],
          draft: {},
        },
        {
          db: ctx.db,
          runInference: runInferenceSpy,
        },
      ),
    ).rejects.toBeInstanceOf(AiConfigurationError);

    expect(runInferenceSpy).not.toHaveBeenCalled();

    const events = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, userId));
    expect(events).toHaveLength(1);
    expect(events[0]?.eventType).toBe("ai_diagnostic_error");
    const parsedMeta = JSON.parse(events[0]?.metadataJson ?? "{}") as Record<
      string,
      unknown
    >;
    expect(parsedMeta.errorType).toBe("configuration");
  });

  it("does not break the coach response when analytics persistence fails", async () => {
    const warnSpy = vi.spyOn(logger, "warn").mockImplementation(() => {});
    const brokenDb = {
      insert: () => {
        throw new Error("Analytics table temporarily locked");
      },
    } as unknown as typeof ctx.db;

    const result = await runDiagnosticCoachTurn(
      {
        userId: "usr_non_persisted",
        locale: "en",
        messages: [{ role: "user", content: "Learn watercolor" }],
        draft: {},
      },
      {
        db: brokenDb,
        runInference: async () => ({
          output: {
            reply: "Let's define your first watercolor challenge.",
            draftUpdates: {
              outcome: "Paint 5 botanical watercolors",
              firstChallenge: "Paint a single leaf wash study",
            },
            readyToConfirm: false,
          },
        }),
      },
    );

    expect(result.ok).toBe(true);
    expect(result.reply).toBe("Let's define your first watercolor challenge.");
    expect(warnSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "usr_non_persisted",
        eventType: "ai_diagnostic_turn",
      }),
      "Failed to persist diagnostic analytics event",
    );
  });

  it("aborts stalled default inference via abortSignal timeout and records ai_diagnostic_error", async () => {
    expect(DIAGNOSTIC_INFERENCE_TIMEOUT_MS).toBe(25_000);
    const userId = await seedUser("TimeoutUser");
    const warnSpy = vi.spyOn(logger, "warn").mockImplementation(() => {});

    mockGenerateText.mockImplementationOnce(
      async (options: { abortSignal?: AbortSignal }) => {
        expect(options.abortSignal).toBeInstanceOf(AbortSignal);
        const signal = options.abortSignal!;
        return new Promise((_resolve, reject) => {
          if (signal.aborted) {
            reject(signal.reason);
            return;
          }
          signal.addEventListener(
            "abort",
            () => {
              reject(signal.reason);
            },
            { once: true },
          );
        });
      },
    );

    await expect(
      runDiagnosticCoachTurn(
        {
          userId,
          locale: "en",
          messages: [{ role: "user", content: "SECRET_TIMEOUT_PROSE" }],
          draft: {},
        },
        {
          db: ctx.db,
          timeoutMs: 15,
        },
      ),
    ).rejects.toThrow();

    const events = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, userId));
    expect(events).toHaveLength(1);
    expect(events[0]?.eventType).toBe("ai_diagnostic_error");
    expect(events[0]?.metadataJson).not.toContain("SECRET_TIMEOUT_PROSE");

    const parsedMeta = JSON.parse(events[0]?.metadataJson ?? "{}") as Record<
      string,
      unknown
    >;
    expect(parsedMeta).toMatchObject({
      locale: "en",
      provider: "openai",
      model: "gpt-4o-mini",
      errorType: "inference",
      errorName: "TimeoutError",
    });

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warnSpy.mock.calls[0]?.[0] ?? {})).not.toContain(
      "SECRET_TIMEOUT_PROSE",
    );
  });

  it("attaches ai.usage.* span attributes and records estimatedCostUsd when pricing is configured or unmapped", async () => {
    expect(
      estimateDiagnosticCostUsd("gpt-4o-mini", {
        inputTokens: 1000,
        outputTokens: 500,
        totalTokens: 1500,
      }),
    ).toBeNull();

    const setAttribute = vi.fn();
    const fakeSpan = {
      setAttribute,
      setAttributes: vi.fn(),
      addEvent: vi.fn(),
      setStatus: vi.fn(),
      updateName: vi.fn(),
      end: vi.fn(),
      isRecording: vi.fn(() => true),
      recordException: vi.fn(),
      spanContext: vi.fn(() => ({
        traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
        spanId: "00f067aa0ba902b7",
        traceFlags: 1,
      })),
      addLink: vi.fn(),
      addLinks: vi.fn(),
    } as unknown as Span;

    const tracerSpy = vi.spyOn(trace, "getTracer").mockReturnValue({
      startActiveSpan: vi.fn(
        async (
          _name: string,
          _opts: unknown,
          cb: (span: Span) => Promise<unknown>,
        ) => cb(fakeSpan),
      ),
    } as unknown as Tracer);

    const userId = await seedUser("CostUser");
    const infoSpy = vi.spyOn(logger, "info").mockImplementation(() => {});

    await runDiagnosticCoachTurn(
      {
        userId,
        locale: "en",
        messages: [{ role: "user", content: "Learn Go" }],
        draft: {},
      },
      {
        db: ctx.db,
        modelPricing: {
          "gpt-4o-mini": {
            inputPerMillionUsd: 0.15,
            outputPerMillionUsd: 0.6,
          },
        },
        runInference: async () => ({
          output: {
            reply: "Great! Let's build a small HTTP CLI.",
            draftUpdates: { outcome: "Learn Go" },
            readyToConfirm: false,
          },
          usage: {
            inputTokens: 1_000,
            outputTokens: 500,
            totalTokens: 1_500,
          },
        }),
      },
    );

    tracerSpy.mockRestore();

    // (1000 / 1_000_000) * 0.15 + (500 / 1_000_000) * 0.6 = 0.00015 + 0.0003 = 0.00045
    expect(setAttribute).toHaveBeenCalledWith("ai.usage.input_tokens", 1000);
    expect(setAttribute).toHaveBeenCalledWith("ai.usage.output_tokens", 500);
    expect(setAttribute).toHaveBeenCalledWith("ai.usage.total_tokens", 1500);
    expect(setAttribute).toHaveBeenCalledWith(
      "ai.usage.estimated_cost_usd",
      0.00045,
    );

    const events = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, userId));
    expect(events).toHaveLength(1);
    const parsedMeta = JSON.parse(events[0]?.metadataJson ?? "{}") as Record<
      string,
      unknown
    >;
    expect(parsedMeta.estimatedCostUsd).toBe(0.00045);

    expect(infoSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        userId,
        estimatedCostUsd: 0.00045,
      }),
      expect.any(String),
    );
  });

  it("uses diagnosticCoachRawModelOutputSchema and normalizes raw LLM output in defaultRunDiagnosticInference", async () => {
    const userId = await seedUser("RawNormalizeUser");
    let capturedOutputSpec: { responseFormat?: Promise<unknown> } | undefined;

    mockGenerateText.mockImplementationOnce(
      async (options: { output?: { responseFormat?: Promise<unknown> } }) => {
        capturedOutputSpec = options.output;
        return {
          output: {
            reply: "Your schedule is ready!",
            feasibilityNote: null,
            readyToConfirm: true,
            draftUpdates: {
              outcome: "  Build a TypeScript CLI  ",
              targetDate: "2026-07-06",
              currentLevel: null,
              successCriterion: "Pass all Vitest suites",
              targetValue: null,
              baselineValue: null,
              baselineStatus: "pending",
              firstChallenge: "Write a strict Zod parser",
              diagnosticContext: null,
              studySchedule: {
                mondayMinutes: 44.6,
                tuesdayMinutes: 900,
                wednesdayMinutes: -10,
                thursdayMinutes: null,
                fridayMinutes: null,
                saturdayMinutes: null,
                sundayMinutes: null,
                timezone: "  America/Sao_Paulo  ",
              },
            },
          },
          usage: {
            inputTokens: 150,
            outputTokens: 60,
            totalTokens: 210,
          },
        };
      },
    );

    const result = await runDiagnosticCoachTurn(
      {
        userId,
        locale: "en",
        messages: [{ role: "user", content: "I can study Mon/Tue/Wed." }],
        draft: {},
      },
      {
        db: ctx.db,
        today: "2026-06-01",
      },
    );

    const expectedResponseFormat = await Output.object({
      schema: diagnosticCoachRawModelOutputSchema,
    }).responseFormat;
    const actualResponseFormat = await capturedOutputSpec?.responseFormat;
    expect(actualResponseFormat).toEqual(expectedResponseFormat);

    expect(result.draftUpdates).toEqual({
      outcome: "Build a TypeScript CLI",
      targetDate: "2026-07-06",
      successCriterion: "Pass all Vitest suites",
      baselineStatus: "pending",
      firstChallenge: "Write a strict Zod parser",
      studySchedule: {
        mondayMinutes: 45,
        tuesdayMinutes: 720,
        wednesdayMinutes: 0,
        timezone: "America/Sao_Paulo",
      },
    });
    expect("feasibilityNote" in result).toBe(false);
    expect(result.readyToConfirm).toBe(true);
    expect(diagnosticTurnResponseSchema.safeParse(result).success).toBe(true);
  });

  it("forces readyToConfirm to false when targetDate <= effectiveToday or when no valid IANA timezone exists", async () => {
    const userSameDay = await seedUser("SameDayGate");
    const sameDayResult = await runDiagnosticCoachTurn(
      {
        userId: userSameDay,
        locale: "en",
        messages: [{ role: "user", content: "Ready!" }],
        draft: {
          outcome: "Learn TypeScript",
          targetDate: "2026-06-01",
          successCriterion: "Ship a CLI tool",
          firstChallenge: "Write a typed parser",
          weeklyMinutes: 180,
          timezone: "UTC",
        },
      },
      {
        db: ctx.db,
        today: "2026-06-01",
        runInference: async () => ({
          output: {
            reply: "Confirmed!",
            draftUpdates: {},
            readyToConfirm: true,
          },
        }),
      },
    );
    expect(sameDayResult.readyToConfirm).toBe(false);

    const userPastDay = await seedUser("PastDayGate");
    const pastDayResult = await runDiagnosticCoachTurn(
      {
        userId: userPastDay,
        locale: "en",
        messages: [{ role: "user", content: "Ready!" }],
        draft: {
          outcome: "Learn TypeScript",
          targetDate: "2026-05-31",
          successCriterion: "Ship a CLI tool",
          firstChallenge: "Write a typed parser",
          weeklyMinutes: 180,
          timezone: "UTC",
        },
      },
      {
        db: ctx.db,
        today: "2026-06-01",
        runInference: async () => ({
          output: {
            reply: "Confirmed!",
            draftUpdates: {},
            readyToConfirm: true,
          },
        }),
      },
    );
    expect(pastDayResult.readyToConfirm).toBe(false);

    const userMissingTz = await seedUser("MissingTzGate");
    const missingTzResult = await runDiagnosticCoachTurn(
      {
        userId: userMissingTz,
        locale: "en",
        messages: [{ role: "user", content: "Ready!" }],
        draft: {
          outcome: "Learn TypeScript",
          targetDate: "2026-07-06",
          successCriterion: "Ship a CLI tool",
          firstChallenge: "Write a typed parser",
          weeklyMinutes: 180,
        },
      },
      {
        db: ctx.db,
        today: "2026-06-01",
        runInference: async () => ({
          output: {
            reply: "Confirmed!",
            draftUpdates: {},
            readyToConfirm: true,
          },
        }),
      },
    );
    expect(missingTzResult.readyToConfirm).toBe(false);

    const userInvalidTz = await seedUser("InvalidTzGate");
    const invalidTzResult = await runDiagnosticCoachTurn(
      {
        userId: userInvalidTz,
        locale: "en",
        messages: [{ role: "user", content: "Ready!" }],
        draft: {
          outcome: "Learn TypeScript",
          targetDate: "2026-07-06",
          successCriterion: "Ship a CLI tool",
          firstChallenge: "Write a typed parser",
          weeklyMinutes: 180,
          timezone: "Mars/Olympus",
        },
      },
      {
        db: ctx.db,
        today: "2026-06-01",
        runInference: async () => ({
          output: {
            reply: "Confirmed!",
            draftUpdates: {
              studySchedule: {
                timezone: "Invalid/Zone",
              },
            },
            readyToConfirm: true,
          },
        }),
      },
    );
    expect(invalidTzResult.readyToConfirm).toBe(false);
  });

  it("derives effectiveToday from studySchedule.timezone priority order when deps.today is omitted", async () => {
    // 2026-06-02T01:30:00Z -> UTC is 2026-06-02, America/Sao_Paulo (-03:00) is 2026-06-01
    vi.useFakeTimers({
      toFake: ["Date"],
      now: new Date("2026-06-02T01:30:00.000Z"),
    });

    const userSaoPaulo = await seedUser("SaoPauloTodayUser");
    const saoPauloResult = await runDiagnosticCoachTurn(
      {
        userId: userSaoPaulo,
        locale: "en",
        messages: [{ role: "user", content: "Let's aim for June 2." }],
        draft: {
          outcome: "Learn TypeScript",
          targetDate: "2026-06-02",
          successCriterion: "Ship a CLI tool",
          firstChallenge: "Write a typed parser",
          weeklyMinutes: 180,
          timezone: "UTC",
        },
      },
      {
        db: ctx.db,
        runInference: async () => ({
          output: {
            reply: "Confirmed for tomorrow in your timezone!",
            draftUpdates: {
              studySchedule: {
                timezone: "America/Sao_Paulo",
              },
            },
            readyToConfirm: true,
          },
        }),
      },
    );
    expect(saoPauloResult.readyToConfirm).toBe(true);

    // 2026-06-01T23:00:00Z -> UTC is 2026-06-01, Asia/Tokyo (+09:00) is 2026-06-02
    vi.setSystemTime(new Date("2026-06-01T23:00:00.000Z"));
    const userTokyo = await seedUser("TokyoTodayUser");
    const tokyoResult = await runDiagnosticCoachTurn(
      {
        userId: userTokyo,
        locale: "en",
        messages: [{ role: "user", content: "Let's aim for June 2." }],
        draft: {
          outcome: "Learn TypeScript",
          targetDate: "2026-06-02",
          successCriterion: "Ship a CLI tool",
          firstChallenge: "Write a typed parser",
          weeklyMinutes: 180,
          timezone: "UTC",
          studySchedule: {
            timezone: "Asia/Tokyo",
          },
        },
      },
      {
        db: ctx.db,
        runInference: async () => ({
          output: {
            reply: "Confirmed!",
            draftUpdates: {},
            readyToConfirm: true,
          },
        }),
      },
    );
    expect(tokyoResult.readyToConfirm).toBe(false);
  });

  it("reports effective weeklyMinutes in buildDiagnosticCoachInstructions summary when draft.studySchedule is populated", async () => {
    const userId = await seedUser("SummaryWeeklyMinutesUser");
    let capturedInstructions = "";

    await runDiagnosticCoachTurn(
      {
        userId,
        locale: "en",
        messages: [{ role: "user", content: "Is my plan feasible?" }],
        draft: {
          outcome: "Learn TypeScript",
          targetDate: "2026-07-06",
          weeklyMinutes: 0,
          timezone: "UTC",
          studySchedule: {
            mondayMinutes: 60,
            wednesdayMinutes: 60,
            fridayMinutes: 60,
            timezone: "UTC",
          },
        },
      },
      {
        db: ctx.db,
        today: "2026-06-01",
        runInference: async (input) => {
          capturedInstructions = input.instructions;
          return {
            output: {
              reply: "Yes, 180 minutes per week is feasible.",
              draftUpdates: {},
              readyToConfirm: false,
            },
          };
        },
      },
    );

    const summaryLine = capturedInstructions
      .split("\n")
      .find((line) => line.startsWith("Current summary card state: "));
    expect(summaryLine).toBeDefined();
    const summaryJson = JSON.parse(
      summaryLine!.replace("Current summary card state: ", ""),
    ) as Record<string, unknown>;
    expect(summaryJson.weeklyMinutes).toBe(180);
  });

  it("passes existing diagnosticContext in instructions, normalizes extracted diagnosticContext from raw output, and keeps telemetry free of diagnosticContext text", async () => {
    const userId = await seedUser("DiagnosticBriefUser");
    const infoSpy = vi.spyOn(logger, "info").mockImplementation(() => {});
    let capturedInstructions = "";

    mockGenerateText.mockImplementationOnce(
      async (options: { instructions?: string }) => {
        capturedInstructions = options.instructions ?? "";
        return {
          output: {
            reply:
              "Entendi! Vamos usar Python com pytest e focar em mocks em blocos curtos.",
            feasibilityNote: null,
            readyToConfirm: false,
            draftUpdates: {
              outcome: null,
              targetDate: null,
              currentLevel: null,
              successCriterion: null,
              targetValue: null,
              baselineValue: null,
              baselineStatus: null,
              firstChallenge: null,
              studySchedule: null,
              diagnosticContext: {
                toolsOrStack: ["  SECRET_TOOL_PYTHON  ", "pytest", "pytest"],
                blockers: ["SECRET_BLOCKER_MOCKING"],
                studyPreferences: ["SECRET_PREF_DRILLS"],
                constraints: ["SECRET_CONSTRAINT_NO_LAPTOP"],
                notes: "  SECRET_NOTES_MORNINGS  ",
              },
            },
          },
          usage: {
            inputTokens: 180,
            outputTokens: 70,
            totalTokens: 250,
          },
        };
      },
    );

    const existingBrief = {
      toolsOrStack: ["SECRET_EXISTING_TOOL"],
      blockers: [],
      studyPreferences: [],
      constraints: [],
      notes: null,
    };

    const result = await runDiagnosticCoachTurn(
      {
        userId,
        locale: "pt-BR",
        messages: [
          {
            role: "user",
            content:
              "Uso Python com pytest, travo em mocks, prefiro drills curtos e não tenho laptop no fim de semana.",
          },
        ],
        draft: {
          outcome: "Dominar testes automatizados",
          diagnosticContext: existingBrief,
        },
      },
      {
        db: ctx.db,
        today: "2026-06-01",
      },
    );

    expect(capturedInstructions).toContain("diagnosticContext");
    expect(capturedInstructions).toContain("toolsOrStack");
    expect(capturedInstructions).toContain("SECRET_EXISTING_TOOL");

    expect(result.draftUpdates.diagnosticContext).toEqual({
      toolsOrStack: ["SECRET_TOOL_PYTHON", "pytest"],
      blockers: ["SECRET_BLOCKER_MOCKING"],
      studyPreferences: ["SECRET_PREF_DRILLS"],
      constraints: ["SECRET_CONSTRAINT_NO_LAPTOP"],
      notes: "SECRET_NOTES_MORNINGS",
    });

    const events = await ctx.db
      .select()
      .from(learningAnalyticsEvent)
      .where(eq(learningAnalyticsEvent.userId, userId));
    expect(events).toHaveLength(1);
    const rawMeta = events[0]?.metadataJson ?? "";
    expect(rawMeta).not.toContain("SECRET_TOOL_PYTHON");
    expect(rawMeta).not.toContain("SECRET_BLOCKER_MOCKING");
    expect(rawMeta).not.toContain("SECRET_PREF_DRILLS");
    expect(rawMeta).not.toContain("SECRET_CONSTRAINT_NO_LAPTOP");
    expect(rawMeta).not.toContain("SECRET_NOTES_MORNINGS");
    expect(rawMeta).not.toContain("SECRET_EXISTING_TOOL");

    const loggedPayload = JSON.stringify(infoSpy.mock.calls[0]?.[0] ?? {});
    expect(loggedPayload).not.toContain("SECRET_TOOL_PYTHON");
    expect(loggedPayload).not.toContain("SECRET_BLOCKER_MOCKING");
    expect(loggedPayload).not.toContain("SECRET_NOTES_MORNINGS");
  });
});
