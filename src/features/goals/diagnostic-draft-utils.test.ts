import { describe, expect, it } from "vitest";
import {
  buildDiagnosticDraftPayload,
  hasRequiredGoalSummaryFields,
  mergeCoachDraftUpdates,
} from "@/features/goals/diagnostic-draft-utils";
import { getLocalIsoDate } from "@/features/goals/goals.schemas";
import type { GoalDraftValues } from "@/features/goals/goal-date-utils";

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
