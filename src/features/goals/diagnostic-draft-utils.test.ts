import { describe, expect, it } from "vitest";
import {
  buildDiagnosticDraftPayload,
  hasRequiredGoalSummaryFields,
  mergeCoachDraftUpdates,
} from "@/features/goals/diagnostic-draft-utils";
import {
  buildCreateGoalPayload,
  buildUpdateGoalPayload,
  type GoalDraftValues,
} from "@/features/goals/goal-date-utils";
import { getLocalIsoDate } from "@/features/goals/goals.schemas";

function makeBaseDraft(
  overrides: Partial<GoalDraftValues> = {},
): GoalDraftValues {
  return {
    outcome: "",
    targetDate: "",
    currentLevel: "",
    successCriterion: "",
    targetValue: "",
    baselineValue: "",
    firstChallenge: "",
    studySchedule: {
      timezone: "America/Sao_Paulo",
      mondayMinutes: 30,
      tuesdayMinutes: 0,
      wednesdayMinutes: 30,
      thursdayMinutes: 0,
      fridayMinutes: 30,
      saturdayMinutes: 0,
      sundayMinutes: 0,
    },
    ...overrides,
  };
}

describe("diagnostic-draft-utils", () => {
  describe("mergeCoachDraftUpdates", () => {
    it("merges partial studySchedule daily minutes without clobbering unspecified days", () => {
      const current = makeBaseDraft();
      const merged = mergeCoachDraftUpdates(current, {
        studySchedule: {
          tuesdayMinutes: 45,
          thursdayMinutes: 45,
          saturdayMinutes: 60,
        },
      });

      expect(merged.studySchedule).toEqual({
        timezone: "America/Sao_Paulo",
        mondayMinutes: 30,
        tuesdayMinutes: 45,
        wednesdayMinutes: 30,
        thursdayMinutes: 45,
        fridayMinutes: 30,
        saturdayMinutes: 60,
        sundayMinutes: 0,
      });
      expect(current.studySchedule.tuesdayMinutes).toBe(0);
    });

    it("clamps and rounds daily minutes into 0..720 and ignores non-finite values", () => {
      const current = makeBaseDraft();
      const merged = mergeCoachDraftUpdates(current, {
        studySchedule: {
          mondayMinutes: -25,
          tuesdayMinutes: 44.6,
          wednesdayMinutes: 999,
          thursdayMinutes: Number.NaN,
          fridayMinutes: Number.POSITIVE_INFINITY,
        },
      });

      expect(merged.studySchedule).toEqual({
        timezone: "America/Sao_Paulo",
        mondayMinutes: 0,
        tuesdayMinutes: 45,
        wednesdayMinutes: 720,
        thursdayMinutes: 0,
        fridayMinutes: 30,
        saturdayMinutes: 0,
        sundayMinutes: 0,
      });
    });

    it("updates studySchedule.timezone only when valid non-empty IANA timezone is provided", () => {
      const current = makeBaseDraft();

      const withValidTz = mergeCoachDraftUpdates(current, {
        studySchedule: {
          timezone: "  Europe/Lisbon  ",
        },
      });
      expect(withValidTz.studySchedule.timezone).toBe("Europe/Lisbon");

      const withInvalidTz = mergeCoachDraftUpdates(withValidTz, {
        studySchedule: {
          timezone: "Mars/Olympus",
        },
      });
      expect(withInvalidTz.studySchedule.timezone).toBe("Europe/Lisbon");

      const withEmptyTz = mergeCoachDraftUpdates(withValidTz, {
        studySchedule: {
          timezone: "   ",
        },
      });
      expect(withEmptyTz.studySchedule.timezone).toBe("Europe/Lisbon");
    });

    it("merges partial diagnosticContext without clobbering existing fields or creating empty brief", () => {
      const emptyCurrent = makeBaseDraft();
      const unchanged = mergeCoachDraftUpdates(emptyCurrent, {
        diagnosticContext: {
          toolsOrStack: [],
          blockers: [],
          studyPreferences: [],
          constraints: [],
          notes: null,
        },
      });
      expect(unchanged.diagnosticContext).toBeUndefined();

      const withInitial = mergeCoachDraftUpdates(emptyCurrent, {
        diagnosticContext: {
          toolsOrStack: ["VS Code", "TypeScript"],
          blockers: ["Generics"],
          studyPreferences: [],
          constraints: [],
          notes: "Prefers short tasks",
        },
      });
      expect(withInitial.diagnosticContext).toEqual({
        toolsOrStack: ["VS Code", "TypeScript"],
        blockers: ["Generics"],
        studyPreferences: [],
        constraints: [],
        notes: "Prefers short tasks",
      });

      const merged = mergeCoachDraftUpdates(withInitial, {
        diagnosticContext: {
          toolsOrStack: [],
          blockers: [],
          studyPreferences: ["Hands-on drills"],
          constraints: ["Weeknights only"],
          notes: null,
        },
      });
      expect(merged.diagnosticContext).toEqual({
        toolsOrStack: ["VS Code", "TypeScript"],
        blockers: ["Generics"],
        studyPreferences: ["Hands-on drills"],
        constraints: ["Weeknights only"],
        notes: "Prefers short tasks",
      });
    });
  });

  describe("buildDiagnosticDraftPayload", () => {
    it("includes studySchedule per-day breakdown and resolved timezone", () => {
      const draft = makeBaseDraft({
        outcome: "Speak conversational Spanish",
        targetDate: "2027-06-01",
        studySchedule: {
          timezone: "",
          mondayMinutes: 0,
          tuesdayMinutes: 45,
          wednesdayMinutes: 0,
          thursdayMinutes: 45,
          fridayMinutes: 0,
          saturdayMinutes: 60,
          sundayMinutes: 0,
        },
      });

      expect(buildDiagnosticDraftPayload(draft, 150, "Europe/Madrid")).toEqual({
        outcome: "Speak conversational Spanish",
        targetDate: "2027-06-01",
        currentLevel: null,
        successCriterion: null,
        targetValue: null,
        baselineValue: null,
        baselineStatus: "pending",
        firstChallenge: null,
        weeklyMinutes: 150,
        timezone: "Europe/Madrid",
        studySchedule: {
          mondayMinutes: 0,
          tuesdayMinutes: 45,
          wednesdayMinutes: 0,
          thursdayMinutes: 45,
          fridayMinutes: 0,
          saturdayMinutes: 60,
          sundayMinutes: 0,
          timezone: "Europe/Madrid",
        },
      });
    });

    it("omits studySchedule.timezone when resolved timezone is empty", () => {
      const draft = makeBaseDraft();
      const payload = buildDiagnosticDraftPayload(draft, 90, "   ");

      expect(payload.timezone).toBeNull();
      expect(payload.studySchedule).toEqual({
        mondayMinutes: 30,
        tuesdayMinutes: 0,
        wednesdayMinutes: 30,
        thursdayMinutes: 0,
        fridayMinutes: 30,
        saturdayMinutes: 0,
        sundayMinutes: 0,
      });
      expect("diagnosticContext" in payload).toBe(false);
    });

    it("includes normalized diagnosticContext when populated and omits when empty", () => {
      const emptyDraft = makeBaseDraft({
        diagnosticContext: {
          toolsOrStack: [],
          blockers: [],
          studyPreferences: [],
          constraints: [],
          notes: "   ",
        },
      });
      expect(
        "diagnosticContext" in
          buildDiagnosticDraftPayload(emptyDraft, 90, "UTC"),
      ).toBe(false);

      const populatedDraft = makeBaseDraft({
        diagnosticContext: {
          toolsOrStack: ["  Figma ", "Figma"],
          blockers: ["Auto-layout"],
          studyPreferences: ["Daily critiques"],
          constraints: [],
          notes: "  Evening only  ",
        },
      });
      expect(
        buildDiagnosticDraftPayload(populatedDraft, 90, "UTC")
          .diagnosticContext,
      ).toEqual({
        toolsOrStack: ["Figma"],
        blockers: ["Auto-layout"],
        studyPreferences: ["Daily critiques"],
        constraints: [],
        notes: "Evening only",
      });
    });
  });

  describe("buildCreateGoalPayload", () => {
    it("includes normalized diagnosticContext when non-empty and omits when empty", () => {
      const withoutBrief = buildCreateGoalPayload(
        makeBaseDraft({
          outcome: "Learn SQL",
          targetDate: "2099-09-01",
          successCriterion: "Optimize 5 queries",
          firstChallenge: "Run EXPLAIN ANALYZE",
        }),
      );
      expect("diagnosticContext" in withoutBrief).toBe(false);

      const withBrief = buildCreateGoalPayload(
        makeBaseDraft({
          outcome: "Learn SQL",
          targetDate: "2099-09-01",
          successCriterion: "Optimize 5 queries",
          firstChallenge: "Run EXPLAIN ANALYZE",
          diagnosticContext: {
            toolsOrStack: ["PostgreSQL"],
            blockers: ["Window functions"],
            studyPreferences: [],
            constraints: [],
            notes: null,
          },
        }),
      );
      expect(withBrief.diagnosticContext).toEqual({
        toolsOrStack: ["PostgreSQL"],
        blockers: ["Window functions"],
        studyPreferences: [],
        constraints: [],
        notes: null,
      });
    });
  });

  describe("buildUpdateGoalPayload", () => {
    const baseSchedule = {
      timezone: "America/Sao_Paulo",
      mondayMinutes: 45,
      tuesdayMinutes: 45,
      wednesdayMinutes: 45,
      thursdayMinutes: 45,
      fridayMinutes: 45,
      saturdayMinutes: 60,
      sundayMinutes: 0,
    };

    it("omits diagnosticContext when neither initial nor updated brief has content", () => {
      const payload = buildUpdateGoalPayload({
        goalId: "goal_1",
        targetDate: "2099-09-01",
        studySchedule: baseSchedule,
        diagnosticContext: null,
        initialDiagnosticContext: undefined,
      });

      expect("diagnosticContext" in payload).toBe(false);
    });

    it("includes normalized diagnosticContext when populated and sends null when cleared", () => {
      const updated = buildUpdateGoalPayload({
        goalId: "goal_1",
        targetDate: "2099-09-01",
        studySchedule: baseSchedule,
        diagnosticContext: {
          toolsOrStack: [" TypeScript ", "TypeScript"],
          blockers: [],
          studyPreferences: ["Drills"],
          constraints: [],
          notes: "  Evening only  ",
        },
        initialDiagnosticContext: null,
      });

      expect(updated.diagnosticContext).toEqual({
        toolsOrStack: ["TypeScript"],
        blockers: [],
        studyPreferences: ["Drills"],
        constraints: [],
        notes: "Evening only",
      });

      const cleared = buildUpdateGoalPayload({
        goalId: "goal_1",
        targetDate: "2099-09-01",
        studySchedule: baseSchedule,
        diagnosticContext: null,
        initialDiagnosticContext: {
          toolsOrStack: ["TypeScript"],
          blockers: [],
          studyPreferences: [],
          constraints: [],
          notes: null,
        },
      });

      expect("diagnosticContext" in cleared).toBe(true);
      expect(cleared.diagnosticContext).toBeNull();
    });
  });

  describe("hasRequiredGoalSummaryFields", () => {
    function makeCompleteDraft(
      overrides: Partial<GoalDraftValues> = {},
    ): GoalDraftValues {
      return makeBaseDraft({
        outcome: "Speak conversational Spanish",
        targetDate: "2026-12-14",
        successCriterion: "Hold a 15-minute unscripted conversation",
        firstChallenge: "Record a 2-minute self-introduction",
        ...overrides,
      });
    }

    it("returns false for past or today targetDate and true for future targetDate", () => {
      const today = "2026-12-13";
      const tz = "America/Sao_Paulo";

      expect(
        hasRequiredGoalSummaryFields(
          makeCompleteDraft({ targetDate: "2026-12-12" }),
          90,
          tz,
          today,
        ),
      ).toBe(false);

      expect(
        hasRequiredGoalSummaryFields(
          makeCompleteDraft({ targetDate: "2026-12-13" }),
          90,
          tz,
          today,
        ),
      ).toBe(false);

      expect(
        hasRequiredGoalSummaryFields(
          makeCompleteDraft({ targetDate: "2026-12-14" }),
          90,
          tz,
          today,
        ),
      ).toBe(true);
    });

    it("uses getLocalIsoDate(timezone) when today override is omitted and rejects invalid timezone", () => {
      const tz = "America/Sao_Paulo";
      const localToday = getLocalIsoDate(tz);

      expect(
        hasRequiredGoalSummaryFields(
          makeCompleteDraft({ targetDate: localToday }),
          90,
          tz,
        ),
      ).toBe(false);

      expect(
        hasRequiredGoalSummaryFields(
          makeCompleteDraft({ targetDate: "2099-01-01" }),
          90,
          tz,
        ),
      ).toBe(true);

      expect(
        hasRequiredGoalSummaryFields(
          makeCompleteDraft({ targetDate: "2099-01-01" }),
          90,
          "Invalid/Timezone",
        ),
      ).toBe(false);
    });
  });
});
