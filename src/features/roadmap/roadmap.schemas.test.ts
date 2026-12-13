import { describe, expect, it } from "vitest";
import { getRemainingAvailability } from "./roadmap.schemas";

describe("remaining availability in the learner's local week", () => {
  it("only includes Sunday when starting on Sunday", () => {
    expect(
      getRemainingAvailability("2026-12-13", {
        mondayMinutes: 60,
        tuesdayMinutes: 60,
        wednesdayMinutes: 60,
        thursdayMinutes: 60,
        fridayMinutes: 60,
        saturdayMinutes: 60,
        sundayMinutes: 0,
      }),
    ).toEqual([{ date: "2026-12-13", minutes: 0 }]);
  });

  it("keeps only the remaining days, even across year boundaries", () => {
    expect(
      getRemainingAvailability("2026-12-31", {
        mondayMinutes: 10,
        tuesdayMinutes: 20,
        wednesdayMinutes: 30,
        thursdayMinutes: 40,
        fridayMinutes: 50,
        saturdayMinutes: 60,
        sundayMinutes: 70,
      }),
    ).toEqual([
      { date: "2026-12-31", minutes: 40 },
      { date: "2027-01-01", minutes: 50 },
      { date: "2027-01-02", minutes: 60 },
      { date: "2027-01-03", minutes: 70 },
    ]);
  });
});

describe("generated roadmap validation", () => {
  const proposal = {
    milestones: [
      {
        id: "m1",
        title: "Speak clearly",
        description: "Explain a project",
        targetDate: "2027-06-01",
        topics: ["Introduction"],
      },
    ],
    challenges: [
      {
        id: "c1",
        milestoneId: "m1",
        title: "Introduce yourself",
        date: "2026-12-13",
        durationMinutes: 30,
        instructions: "Record your introduction",
        completionCriterion: "Speak for two minutes",
      },
    ],
  };
  it("rejects content which exceeds the day's available time", async () => {
    const { validateRoadmapContent } = await import("./roadmap.schemas");
    expect(() =>
      validateRoadmapContent(
        proposal,
        [{ date: "2026-12-13", minutes: 15 }],
        "2027-06-01",
      ),
    ).toThrow();
  });
  it("rejects challenges beyond the remaining local week", async () => {
    const { validateRoadmapContent } = await import("./roadmap.schemas");
    expect(() =>
      validateRoadmapContent(
        proposal,
        [{ date: "2026-12-14", minutes: 60 }],
        "2027-06-01",
      ),
    ).toThrow();
  });
  it("allows a proposal with no challenges when the remaining week has zero availability", async () => {
    const { validateRoadmapContent } = await import("./roadmap.schemas");
    expect(
      validateRoadmapContent(
        { ...proposal, challenges: [] },
        [{ date: "2026-12-13", minutes: 0 }],
        "2027-06-01",
      ).challenges,
    ).toEqual([]);
  });
});

describe("generated roadmap coherence", () => {
  const milestone = {
    id: "m1",
    title: "Start",
    description: "Practice",
    targetDate: "2027-06-01",
    topics: [],
  };
  it("rejects empty current-week challenges if time is available", async () => {
    const { validateRoadmapContent } = await import("./roadmap.schemas");
    expect(() =>
      validateRoadmapContent(
        { milestones: [milestone], challenges: [] },
        [{ date: "2026-12-13", minutes: 30 }],
        "2027-06-01",
      ),
    ).toThrow();
  });
  it("rejects milestones before today or out of sequence", async () => {
    const { validateRoadmapContent } = await import("./roadmap.schemas");
    const capacity = [{ date: "2026-12-13", minutes: 0 }];
    expect(() =>
      validateRoadmapContent(
        {
          milestones: [{ ...milestone, targetDate: "2026-12-12" }],
          challenges: [],
        },
        capacity,
        "2027-06-01",
      ),
    ).toThrow();
    expect(() =>
      validateRoadmapContent(
        {
          milestones: [
            milestone,
            { ...milestone, id: "m2", targetDate: "2027-01-01" },
          ],
          challenges: [],
        },
        capacity,
        "2027-06-01",
      ),
    ).toThrow();
  });
});
