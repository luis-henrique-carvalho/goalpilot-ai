import { describe, expect, it } from "vitest";
import { assertStrictAiOutputSchema } from "@/test-utils/ai-schema-assertions";
import {
  createLearningGoalInputSchema,
  deleteLearningGoalInputSchema,
  deriveDefaultFirstChallenge,
  diagnosticBriefSchema,
  diagnosticCoachModelOutputSchema,
  diagnosticCoachRawModelOutputSchema,
  diagnosticTurnRequestSchema,
  diagnosticTurnResponseSchema,
  evaluateGoalFeasibility,
  getLocalIsoDate,
  MAX_DAILY_MINUTES,
  normalizeCoachModelOutput,
  normalizeDiagnosticBrief,
  resolveEffectiveDiagnosticWeeklyMinutes,
  studyScheduleInputSchema,
  suggestGoalCriterionInputSchema,
  updateLearningGoalInputSchema,
} from "./goals.schemas";

const validSchedule = {
  timezone: "America/Sao_Paulo",
  mondayMinutes: 60,
  tuesdayMinutes: 0,
  wednesdayMinutes: 60,
  thursdayMinutes: 0,
  fridayMinutes: 60,
  saturdayMinutes: 90,
  sundayMinutes: 0,
};

describe("goals.schemas", () => {
  describe("studyScheduleInputSchema", () => {
    it("accepts valid IANA timezone and daily minutes totaling > 0", () => {
      const parsed = studyScheduleInputSchema.safeParse(validSchedule);
      expect(parsed.success).toBe(true);
    });

    it("rejects invalid or empty IANA timezones", () => {
      expect(
        studyScheduleInputSchema.safeParse({
          ...validSchedule,
          timezone: "Mars/Olympus",
        }).success,
      ).toBe(false);

      expect(
        studyScheduleInputSchema.safeParse({
          ...validSchedule,
          timezone: "   ",
        }).success,
      ).toBe(false);
    });

    it("rejects out-of-range or non-integer daily minutes", () => {
      expect(
        studyScheduleInputSchema.safeParse({
          ...validSchedule,
          mondayMinutes: -1,
        }).success,
      ).toBe(false);

      expect(
        studyScheduleInputSchema.safeParse({
          ...validSchedule,
          saturdayMinutes: 721,
        }).success,
      ).toBe(false);

      expect(
        studyScheduleInputSchema.safeParse({
          ...validSchedule,
          fridayMinutes: 30.5,
        }).success,
      ).toBe(false);
    });

    it("rejects schedules whose weekly minutes sum to 0", () => {
      const parsed = studyScheduleInputSchema.safeParse({
        timezone: "UTC",
        mondayMinutes: 0,
        tuesdayMinutes: 0,
        wednesdayMinutes: 0,
        thursdayMinutes: 0,
        fridayMinutes: 0,
        saturdayMinutes: 0,
        sundayMinutes: 0,
      });
      expect(parsed.success).toBe(false);
    });
  });

  describe("createLearningGoalInputSchema", () => {
    it("derives pending baselineStatus when baselineValue is omitted or blank", () => {
      const parsed = createLearningGoalInputSchema.safeParse({
        outcome: "Build a portrait photography portfolio",
        targetDate: "2099-06-01",
        successCriterion: "10 curated natural-light portraits",
        firstChallenge: "Take one window-light portrait",
        studySchedule: validSchedule,
      });

      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.baselineStatus).toBe("pending");
        expect(parsed.data.baselineValue).toBeNull();
        expect(parsed.data.currentLevel).toBeNull();
        expect(parsed.data.targetValue).toBeNull();
      }
    });

    it("derives recorded baselineStatus when baselineValue is provided", () => {
      const parsed = createLearningGoalInputSchema.safeParse({
        outcome: "Reach conversational Spanish",
        targetDate: "2099-06-01",
        currentLevel: "A2",
        successCriterion: "30-minute unscripted conversation",
        targetValue: "B2",
        baselineValue: "Can order food and introduce myself",
        firstChallenge: "Record a 2-minute self-introduction",
        studySchedule: validSchedule,
      });

      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.baselineStatus).toBe("recorded");
        expect(parsed.data.baselineValue).toBe(
          "Can order food and introduce myself",
        );
      }
    });

    it("rejects recorded baselineStatus when baselineValue is missing", () => {
      const parsed = createLearningGoalInputSchema.safeParse({
        outcome: "Learn TypeScript",
        targetDate: "2099-06-01",
        successCriterion: "Ship a CLI tool",
        baselineStatus: "recorded",
        baselineValue: "  ",
        firstChallenge: "Write a typed parser",
        studySchedule: validSchedule,
      });

      expect(parsed.success).toBe(false);
    });

    it("rejects invalid calendar dates and non-future target dates", () => {
      expect(
        createLearningGoalInputSchema.safeParse({
          outcome: "Learn TypeScript",
          targetDate: "2099-02-30",
          successCriterion: "Ship a CLI tool",
          firstChallenge: "Write a typed parser",
          studySchedule: validSchedule,
        }).success,
      ).toBe(false);

      expect(
        createLearningGoalInputSchema.safeParse({
          outcome: "Learn TypeScript",
          targetDate: "2000-01-01",
          successCriterion: "Ship a CLI tool",
          firstChallenge: "Write a typed parser",
          studySchedule: validSchedule,
        }).success,
      ).toBe(false);
    });

    it("accepts optional diagnosticContext and normalizes empty briefs to null", () => {
      const withBrief = createLearningGoalInputSchema.safeParse({
        outcome: "Build a GraphQL API",
        targetDate: "2099-06-01",
        successCriterion: "Ship tested resolvers",
        firstChallenge: "Define schema types",
        studySchedule: validSchedule,
        diagnosticContext: {
          toolsOrStack: ["  TypeScript ", "PostgreSQL", "TypeScript"],
          blockers: ["N+1 queries"],
          studyPreferences: ["Hands-on labs"],
          constraints: ["Weeknights only"],
          notes: "  Prefers concise examples  ",
        },
      });

      expect(withBrief.success).toBe(true);
      if (withBrief.success) {
        expect(withBrief.data.diagnosticContext).toEqual({
          toolsOrStack: ["TypeScript", "PostgreSQL"],
          blockers: ["N+1 queries"],
          studyPreferences: ["Hands-on labs"],
          constraints: ["Weeknights only"],
          notes: "Prefers concise examples",
        });
      }

      const withEmptyBrief = createLearningGoalInputSchema.safeParse({
        outcome: "Build a GraphQL API",
        targetDate: "2099-06-01",
        successCriterion: "Ship tested resolvers",
        firstChallenge: "Define schema types",
        studySchedule: validSchedule,
        diagnosticContext: {
          toolsOrStack: [],
          blockers: [],
          studyPreferences: [],
          constraints: [],
          notes: "   ",
        },
      });

      expect(withEmptyBrief.success).toBe(true);
      if (withEmptyBrief.success) {
        expect(withEmptyBrief.data.diagnosticContext).toBeNull();
      }
    });

    it("derives firstChallenge cleanly when omitted or blank", () => {
      const parsed = createLearningGoalInputSchema.safeParse({
        outcome: "Lead technical interviews in English",
        targetDate: "2099-06-01",
        successCriterion: "Complete 20-minute mock interview unassisted",
        studySchedule: validSchedule,
      });

      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.firstChallenge).toBe(
          deriveDefaultFirstChallenge("Lead technical interviews in English"),
        );
      }
    });
  });

  describe("suggestGoalCriterionInputSchema", () => {
    it("validates outcome, optional currentLevel, and locale", () => {
      const parsed = suggestGoalCriterionInputSchema.safeParse({
        outcome: "  Lead interviews in English ",
        currentLevel: "Practicing",
        locale: "pt-BR",
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.outcome).toBe("Lead interviews in English");
        expect(parsed.data.locale).toBe("pt-BR");
      }

      expect(
        suggestGoalCriterionInputSchema.safeParse({
          outcome: "   ",
          locale: "en",
        }).success,
      ).toBe(false);
    });
  });

  describe("evaluateGoalFeasibility", () => {
    it("returns ZERO_WEEKLY_MINUTES when weeklyMinutes <= 0", () => {
      const result = evaluateGoalFeasibility({
        targetDate: "2026-08-01",
        weeklyMinutes: 0,
        today: "2026-06-01",
      });

      expect(result).toEqual({
        isFeasible: false,
        weeksRemaining: expect.any(Number),
        weeklyMinutes: 0,
        totalAvailableHours: 0,
        minimumRecommendedHours: 10,
        reasonCode: "ZERO_WEEKLY_MINUTES",
      });
    });

    it("returns DEADLINE_TOO_SHORT when total available hours fall below minimumRecommendedHours", () => {
      const result = evaluateGoalFeasibility({
        targetDate: "2026-06-15",
        weeklyMinutes: 120,
        today: "2026-06-01",
      });

      expect(result).toEqual({
        isFeasible: false,
        weeksRemaining: 2,
        weeklyMinutes: 120,
        totalAvailableHours: 4,
        minimumRecommendedHours: 10,
        reasonCode: "DEADLINE_TOO_SHORT",
      });
    });

    it("returns OK when total available hours meet or exceed minimumRecommendedHours", () => {
      const result = evaluateGoalFeasibility({
        targetDate: "2026-07-06",
        weeklyMinutes: 180,
        today: "2026-06-01",
      });

      expect(result).toEqual({
        isFeasible: true,
        weeksRemaining: 5,
        weeklyMinutes: 180,
        totalAvailableHours: 15,
        minimumRecommendedHours: 10,
        reasonCode: "OK",
      });
    });
  });

  describe("diagnosticTurnRequestSchema", () => {
    it("accepts valid messages, nullable draft fields, and supported locales", () => {
      const parsed = diagnosticTurnRequestSchema.safeParse({
        messages: [
          { role: "user", content: "  I want to learn portrait photography  " },
          { role: "assistant", content: "What kind of portraits?" },
        ],
        draft: {
          outcome: "Build a portrait portfolio",
          targetDate: null,
          currentLevel: "Beginner",
          successCriterion: null,
          targetValue: null,
          baselineValue: null,
          baselineStatus: "pending",
          firstChallenge: null,
          weeklyMinutes: 180,
          timezone: "America/Sao_Paulo",
        },
        locale: "pt-BR",
      });

      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.messages[0]?.content).toBe(
          "I want to learn portrait photography",
        );
        expect(parsed.data.locale).toBe("pt-BR");
        expect(parsed.data.draft.weeklyMinutes).toBe(180);
      }
    });

    it("defaults draft to empty object when omitted", () => {
      const parsed = diagnosticTurnRequestSchema.safeParse({
        messages: [{ role: "user", content: "Learn English" }],
        locale: "en",
      });

      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.draft).toEqual({});
      }
    });

    it("rejects empty messages, >40 messages, blank content, >4000 chars, and invalid locale", () => {
      expect(
        diagnosticTurnRequestSchema.safeParse({
          messages: [],
          locale: "en",
        }).success,
      ).toBe(false);

      const fortyOneMessages = Array.from({ length: 41 }, () => ({
        role: "user",
        content: "hi",
      }));
      expect(
        diagnosticTurnRequestSchema.safeParse({
          messages: fortyOneMessages,
          locale: "en",
        }).success,
      ).toBe(false);

      expect(
        diagnosticTurnRequestSchema.safeParse({
          messages: [{ role: "user", content: "   " }],
          locale: "en",
        }).success,
      ).toBe(false);

      expect(
        diagnosticTurnRequestSchema.safeParse({
          messages: [{ role: "user", content: "a".repeat(4001) }],
          locale: "en",
        }).success,
      ).toBe(false);

      expect(
        diagnosticTurnRequestSchema.safeParse({
          messages: [{ role: "user", content: "Hola" }],
          locale: "es",
        }).success,
      ).toBe(false);
    });

    it("accepts optional studySchedule in draft and rejects invalid daily minutes", () => {
      const validParsed = diagnosticTurnRequestSchema.safeParse({
        messages: [{ role: "user", content: "I can study Tue/Thu/Sat" }],
        draft: {
          studySchedule: {
            tuesdayMinutes: 60,
            thursdayMinutes: 60,
            saturdayMinutes: 60,
            timezone: "America/Sao_Paulo",
          },
        },
        locale: "en",
      });

      expect(validParsed.success).toBe(true);
      if (validParsed.success) {
        expect(validParsed.data.draft.studySchedule).toEqual({
          tuesdayMinutes: 60,
          thursdayMinutes: 60,
          saturdayMinutes: 60,
          timezone: "America/Sao_Paulo",
        });
      }

      expect(
        diagnosticTurnRequestSchema.safeParse({
          messages: [{ role: "user", content: "Hi" }],
          draft: { studySchedule: { mondayMinutes: 721 } },
          locale: "en",
        }).success,
      ).toBe(false);

      expect(
        diagnosticTurnRequestSchema.safeParse({
          messages: [{ role: "user", content: "Hi" }],
          draft: { studySchedule: { fridayMinutes: 30.5 } },
          locale: "en",
        }).success,
      ).toBe(false);
    });
  });

  describe("diagnosticCoachModelOutputSchema", () => {
    it("accepts structured coach reply with partial draftUpdates and readiness flag", () => {
      const parsed = diagnosticCoachModelOutputSchema.safeParse({
        reply: "Great goal! Let's start with one natural-light portrait.",
        draftUpdates: {
          outcome: "Build a 10-portrait natural-light portfolio",
          successCriterion: "10 curated portraits with balanced exposure",
          baselineStatus: "pending",
          firstChallenge: "Shoot 1 portrait near a window in natural light",
        },
        feasibilityNote: "With 90 min/week, consider extending your deadline.",
        readyToConfirm: false,
      });

      expect(parsed.success).toBe(true);
    });

    it("rejects empty reply, invalid baselineStatus, or missing readyToConfirm", () => {
      expect(
        diagnosticCoachModelOutputSchema.safeParse({
          reply: "",
          draftUpdates: {},
          readyToConfirm: false,
        }).success,
      ).toBe(false);

      expect(
        diagnosticCoachModelOutputSchema.safeParse({
          reply: "Ok",
          draftUpdates: { baselineStatus: "unknown" },
          readyToConfirm: false,
        }).success,
      ).toBe(false);

      expect(
        diagnosticCoachModelOutputSchema.safeParse({
          reply: "Ok",
          draftUpdates: {},
        }).success,
      ).toBe(false);
    });

    it("accepts partial studySchedule in draftUpdates and rejects invalid daily minutes", () => {
      const valid = diagnosticCoachModelOutputSchema.safeParse({
        reply: "Got it, 60 minutes on Tuesday, Thursday, and Saturday.",
        draftUpdates: {
          studySchedule: {
            tuesdayMinutes: 60,
            thursdayMinutes: 60,
            saturdayMinutes: 60,
            timezone: "America/Sao_Paulo",
          },
        },
        readyToConfirm: false,
      });

      expect(valid.success).toBe(true);

      expect(
        diagnosticCoachModelOutputSchema.safeParse({
          reply: "Invalid schedule",
          draftUpdates: {
            studySchedule: {
              mondayMinutes: -10,
            },
          },
          readyToConfirm: false,
        }).success,
      ).toBe(false);
    });
  });

  describe("diagnosticCoachRawModelOutputSchema", () => {
    it("generates an OpenAI strict-compatible JSON Schema where every object lists all properties in required", async () => {
      await assertStrictAiOutputSchema(
        diagnosticCoachRawModelOutputSchema,
        "diagnosticCoachRawModelOutputSchema",
      );
    });

    it("accepts nullable fields and unvalidated numbers for studySchedule minutes", () => {
      const parsed = diagnosticCoachRawModelOutputSchema.safeParse({
        reply: "Let's refine your schedule.",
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
      });

      expect(parsed.success).toBe(true);
    });
  });

  describe("normalizeCoachModelOutput", () => {
    it("omits null keys and feasibilityNote, rounds floats, clamps out-of-range minutes, and trims timezone", () => {
      const normalized = normalizeCoachModelOutput({
        reply: "Let's lock in your schedule.",
        feasibilityNote: null,
        readyToConfirm: false,
        draftUpdates: {
          outcome: "  Build a Go API  ",
          targetDate: null,
          currentLevel: null,
          successCriterion: "Pass all integration tests",
          targetValue: null,
          baselineValue: null,
          baselineStatus: "pending",
          firstChallenge: null,
          diagnosticContext: null,
          studySchedule: {
            mondayMinutes: 44.6,
            tuesdayMinutes: 900,
            wednesdayMinutes: -10,
            thursdayMinutes: null,
            fridayMinutes: 0,
            saturdayMinutes: Number.NaN,
            sundayMinutes: Number.POSITIVE_INFINITY,
            timezone: "  America/Sao_Paulo  ",
          },
        },
      });

      expect(normalized).toEqual({
        reply: "Let's lock in your schedule.",
        readyToConfirm: false,
        draftUpdates: {
          outcome: "Build a Go API",
          successCriterion: "Pass all integration tests",
          baselineStatus: "pending",
          studySchedule: {
            mondayMinutes: 45,
            tuesdayMinutes: MAX_DAILY_MINUTES,
            wednesdayMinutes: 0,
            fridayMinutes: 0,
            timezone: "America/Sao_Paulo",
          },
        },
      });
      expect("feasibilityNote" in normalized).toBe(false);
      expect("targetDate" in normalized.draftUpdates).toBe(false);
      expect(
        "thursdayMinutes" in (normalized.draftUpdates.studySchedule ?? {}),
      ).toBe(false);
      expect(
        diagnosticCoachModelOutputSchema.safeParse(normalized).success,
      ).toBe(true);
    });

    it("omits studySchedule when null or when all studySchedule fields are null/blank, and preserves non-empty feasibilityNote", () => {
      const withNullSchedule = normalizeCoachModelOutput({
        reply: "How many hours can you study?",
        feasibilityNote: "  Extend targetDate by 2 weeks.  ",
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
          diagnosticContext: null,
          studySchedule: null,
        },
      });

      expect(withNullSchedule).toEqual({
        reply: "How many hours can you study?",
        feasibilityNote: "Extend targetDate by 2 weeks.",
        readyToConfirm: false,
        draftUpdates: {},
      });

      const withEmptyScheduleFields = normalizeCoachModelOutput({
        reply: "Still need your days.",
        feasibilityNote: "   ",
        readyToConfirm: false,
        draftUpdates: {
          outcome: "",
          targetDate: null,
          currentLevel: null,
          successCriterion: null,
          targetValue: null,
          baselineValue: null,
          baselineStatus: null,
          firstChallenge: null,
          diagnosticContext: {
            toolsOrStack: ["  ", ""],
            blockers: null,
            studyPreferences: null,
            constraints: null,
            notes: "   ",
          },
          studySchedule: {
            mondayMinutes: null,
            tuesdayMinutes: null,
            wednesdayMinutes: null,
            thursdayMinutes: null,
            fridayMinutes: null,
            saturdayMinutes: null,
            sundayMinutes: null,
            timezone: "   ",
          },
        },
      });

      expect(withEmptyScheduleFields).toEqual({
        reply: "Still need your days.",
        readyToConfirm: false,
        draftUpdates: {},
      });
    });

    it("normalizes non-empty diagnosticContext from raw model output and omits empty fields", () => {
      const normalized = normalizeCoachModelOutput({
        reply: "Got it, we will build with VS Code and Vitest.",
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
            toolsOrStack: ["  VS Code ", "Vitest", "VS Code", "  "],
            blockers: ["Mocking Drizzle transactions"],
            studyPreferences: null,
            constraints: ["No laptop on weekends"],
            notes: "  Prefers 30-min focused drills  ",
          },
        },
      });

      expect(normalized.draftUpdates).toEqual({
        diagnosticContext: {
          toolsOrStack: ["VS Code", "Vitest"],
          blockers: ["Mocking Drizzle transactions"],
          studyPreferences: [],
          constraints: ["No laptop on weekends"],
          notes: "Prefers 30-min focused drills",
        },
      });
      expect(
        diagnosticCoachModelOutputSchema.safeParse(normalized).success,
      ).toBe(true);
    });
  });

  describe("resolveEffectiveDiagnosticWeeklyMinutes", () => {
    it("falls back to draft.weeklyMinutes when neither draft nor draftUpdates supplies daily values", () => {
      expect(resolveEffectiveDiagnosticWeeklyMinutes({})).toBeUndefined();
      expect(
        resolveEffectiveDiagnosticWeeklyMinutes({ weeklyMinutes: null }),
      ).toBeUndefined();
      expect(
        resolveEffectiveDiagnosticWeeklyMinutes({
          weeklyMinutes: 150,
          studySchedule: { timezone: "UTC" },
        }),
      ).toBe(150);
      expect(
        resolveEffectiveDiagnosticWeeklyMinutes(
          { weeklyMinutes: 120 },
          { studySchedule: { timezone: "America/Sao_Paulo" } },
        ),
      ).toBe(120);
    });

    it("computes total weekly minutes from draftUpdates.studySchedule over zero or missing draft weeklyMinutes", () => {
      expect(
        resolveEffectiveDiagnosticWeeklyMinutes(
          { weeklyMinutes: 0 },
          {
            studySchedule: {
              tuesdayMinutes: 60,
              thursdayMinutes: 60,
              saturdayMinutes: 60,
            },
          },
        ),
      ).toBe(180);
    });

    it("merges draftUpdates.studySchedule over draft.studySchedule including explicit zero overrides", () => {
      expect(
        resolveEffectiveDiagnosticWeeklyMinutes(
          {
            weeklyMinutes: 999,
            studySchedule: {
              mondayMinutes: 60,
              wednesdayMinutes: 45,
              fridayMinutes: 30,
            },
          },
          {
            studySchedule: {
              mondayMinutes: 0,
              fridayMinutes: 60,
              sundayMinutes: 90,
            },
          },
        ),
      ).toBe(195);
    });
  });

  describe("diagnosticTurnResponseSchema", () => {
    it("validates the complete diagnostic turn API response", () => {
      const parsed = diagnosticTurnResponseSchema.safeParse({
        ok: true,
        reply: "Sounds realistic!",
        draftUpdates: {
          outcome: "Speak conversational English",
          targetDate: "2027-06-01",
        },
        readyToConfirm: true,
        feasibility: {
          isFeasible: true,
          weeksRemaining: 12,
          weeklyMinutes: 180,
          totalAvailableHours: 36,
          minimumRecommendedHours: 10,
          reasonCode: "OK",
        },
        meta: {
          provider: "openai",
          model: "gpt-4o-mini",
          durationMs: 420,
        },
      });

      expect(parsed.success).toBe(true);
    });
  });

  describe("diagnosticBriefSchema and normalizeDiagnosticBrief", () => {
    it("defaults omitted lists/notes and validates limits", () => {
      const parsed = diagnosticBriefSchema.safeParse({
        toolsOrStack: ["  Python  ", "pytest"],
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data).toEqual({
          toolsOrStack: ["Python", "pytest"],
          blockers: [],
          studyPreferences: [],
          constraints: [],
          notes: null,
        });
      }

      expect(
        diagnosticBriefSchema.safeParse({
          toolsOrStack: ["   "],
        }).success,
      ).toBe(false);

      expect(
        diagnosticBriefSchema.safeParse({
          notes: "a".repeat(1001),
        }).success,
      ).toBe(false);

      expect(normalizeDiagnosticBrief(null)).toBeNull();
      expect(
        normalizeDiagnosticBrief({
          toolsOrStack: ["  "],
          blockers: [],
          studyPreferences: [],
          constraints: [],
          notes: "  ",
        }),
      ).toBeNull();
    });
  });

  describe("updateLearningGoalInputSchema", () => {
    it("accepts a non-empty goalId, future targetDate, and valid studySchedule without adding diagnosticContext", () => {
      const parsed = updateLearningGoalInputSchema.safeParse({
        goalId: "  goal_123  ",
        targetDate: "2099-09-01",
        studySchedule: validSchedule,
      });

      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.goalId).toBe("goal_123");
        expect(parsed.data.targetDate).toBe("2099-09-01");
        expect("diagnosticContext" in parsed.data).toBe(false);
      }
    });

    it("accepts and normalizes optional diagnosticContext on update", () => {
      const withBrief = updateLearningGoalInputSchema.safeParse({
        goalId: "goal_123",
        targetDate: "2099-09-01",
        studySchedule: validSchedule,
        diagnosticContext: {
          toolsOrStack: ["Anki", "Anki"],
          blockers: [],
          studyPreferences: ["Spaced repetition"],
          constraints: [],
          notes: "  ",
        },
      });
      expect(withBrief.success).toBe(true);
      if (withBrief.success) {
        expect(withBrief.data.diagnosticContext).toEqual({
          toolsOrStack: ["Anki"],
          blockers: [],
          studyPreferences: ["Spaced repetition"],
          constraints: [],
          notes: null,
        });
      }

      const withNull = updateLearningGoalInputSchema.safeParse({
        goalId: "goal_123",
        targetDate: "2099-09-01",
        studySchedule: validSchedule,
        diagnosticContext: null,
      });
      expect(withNull.success).toBe(true);
      if (withNull.success) {
        expect(withNull.data.diagnosticContext).toBeNull();
      }
    });

    it("rejects empty goalId, invalid dates, today/past dates in schedule timezone, and zero-minute schedules", () => {
      expect(
        updateLearningGoalInputSchema.safeParse({
          goalId: "   ",
          targetDate: "2099-09-01",
          studySchedule: validSchedule,
        }).success,
      ).toBe(false);

      expect(
        updateLearningGoalInputSchema.safeParse({
          goalId: "goal_123",
          targetDate: "2099-02-30",
          studySchedule: validSchedule,
        }).success,
      ).toBe(false);

      const todayInScheduleTz = getLocalIsoDate(validSchedule.timezone);
      expect(
        updateLearningGoalInputSchema.safeParse({
          goalId: "goal_123",
          targetDate: todayInScheduleTz,
          studySchedule: validSchedule,
        }).success,
      ).toBe(false);

      expect(
        updateLearningGoalInputSchema.safeParse({
          goalId: "goal_123",
          targetDate: "2099-09-01",
          studySchedule: {
            timezone: "UTC",
            mondayMinutes: 0,
            tuesdayMinutes: 0,
            wednesdayMinutes: 0,
            thursdayMinutes: 0,
            fridayMinutes: 0,
            saturdayMinutes: 0,
            sundayMinutes: 0,
          },
        }).success,
      ).toBe(false);
    });
  });

  describe("deleteLearningGoalInputSchema", () => {
    it("accepts a non-empty goalId and trims whitespace", () => {
      const parsed = deleteLearningGoalInputSchema.safeParse({
        goalId: "  goal_123  ",
      });

      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.goalId).toBe("goal_123");
      }
    });

    it("rejects empty or blank goalId", () => {
      expect(
        deleteLearningGoalInputSchema.safeParse({ goalId: "" }).success,
      ).toBe(false);
      expect(
        deleteLearningGoalInputSchema.safeParse({ goalId: "   " }).success,
      ).toBe(false);
    });
  });
});
