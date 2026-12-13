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

import {
  learningAnalyticsEvent,
  learningGoal,
  studySchedule,
  user,
} from "@/db/schema";
import { AiConfigurationError } from "@/lib/ai/ai-models.server";
import { logger } from "@/lib/observability/logger.server";
import { createTestDb } from "@/test-utils/postgres-db";
import {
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
      readyToConfirm: false,
      feasibilityReasonCode: "DEADLINE_TOO_SHORT",
    });

    expect(infoSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        userId,
        locale: "pt-BR",
        provider: "openai",
        model: "gpt-4o-mini",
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
});
