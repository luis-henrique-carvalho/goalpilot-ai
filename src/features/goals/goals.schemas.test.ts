import { describe, expect, it } from "vitest";
import {
  createLearningGoalInputSchema,
  evaluateGoalFeasibility,
  studyScheduleInputSchema,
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
});
