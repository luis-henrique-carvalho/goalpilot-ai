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

describe("v2 roadmap schema compatibility", () => {
  it("preserves exact v1 object shapes without injecting v2 default properties", async () => {
    const { roadmapContentSchema } = await import("./roadmap.schemas");
    const v1 = {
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
    expect(roadmapContentSchema.parse(v1)).toEqual(v1);
  });

  it("validates optional v2 pedagogical fields on milestones and challenges", async () => {
    const { validateRoadmapContent } = await import("./roadmap.schemas");
    const v2 = {
      pedagogicalSummary: "Build pronunciation confidence before live Q&A.",
      milestones: [
        {
          id: "m1",
          title: "Foundations",
          description: "Core pacing and clarity",
          whyThisPhaseNow: "Sets baseline rhythm for all future speaking.",
          targetDate: "2027-03-01",
          durationWeeks: 4,
          estimatedHours: 12,
          competencyGoal: "Speak 3 minutes with clear signposting.",
          exitProof: "Record an unscripted 3-minute project overview.",
          exitCriteria: ["Clear opening", "Zero filler pauses > 3s"],
          subSkills: [
            {
              topic: "Signposting",
              whatYouWillMaster: "Transition smoothly between sections.",
              commonMistake: "Jumping straight into details without framing.",
            },
          ],
          topics: ["Signposting"],
          prerequisiteMilestoneIds: [],
        },
        {
          id: "m2",
          title: "Live Q&A",
          description: "Handle follow-up questions",
          targetDate: "2027-06-01",
          topics: ["Clarification"],
          prerequisiteMilestoneIds: ["m1"],
        },
      ],
      challenges: [
        {
          id: "c1",
          milestoneId: "m1",
          title: "Baseline intro",
          date: "2026-12-13",
          durationMinutes: 30,
          instructions: "Record your baseline overview",
          completionCriterion: "2-minute audio uploaded",
          whyItMatters: "Establishes your starting pace and clarity.",
          conceptBriefing: {
            summary: "Use Problem -> Approach -> Result framing.",
            mentalModel: "Three-beat elevator arc.",
            keyTakeaways: ["Lead with the user problem"],
          },
          commonPitfalls: [
            {
              pitfall: "Reading slides word for word",
              howToAvoid: "Use a 3-bullet cue card only",
            },
          ],
          steps: [
            {
              title: "Outline 3 bullets",
              minutes: 10,
              instructions: "Write 3 short bullets",
              starterPromptOrCode: "1) Problem: ...\n2) Approach: ...",
              checkpoint: "Each bullet is under 10 words",
            },
            {
              title: "Record take",
              minutes: 20,
              instructions: "Speak from the cue card",
              checkpoint: "Audio lasts 2 minutes",
            },
          ],
          deliverable: {
            artifact: "2-minute voice memo",
            constraints: ["No script reading", "Include 1 concrete metric"],
          },
          hint: "Pause 1 second between bullets.",
          workedExample: {
            title: "Sample API migration pitch",
            scenario: "Explaining a 2-week database migration",
            annotatedExample: "Problem: queries timed out... -> Approach: ...",
            explanation: "Notice the 12-word opening hook.",
          },
          selfCheckRubric: [
            {
              criterion: "Structure",
              doneWell: "All 3 beats are clearly signposted.",
              doneShallow: "Rambles without clear transitions.",
            },
          ],
          resources: [
            {
              title: "Technical Speaking Guide",
              url: "https://example.com/guide",
              searchQuery: "technical presentation structure 3 beats",
              focusSection: "Section 2: Signposting",
              whyReadThis: "Shows concise transition phrases.",
            },
          ],
          isReferenceChallenge: true,
        },
      ],
    };

    const parsed = validateRoadmapContent(
      v2,
      [{ date: "2026-12-13", minutes: 45 }],
      "2027-06-01",
    );
    expect(parsed).toEqual(v2);
  });

  it("rejects unknown or self-referencing prerequisiteMilestoneIds", async () => {
    const { validateRoadmapContent } = await import("./roadmap.schemas");
    const capacity = [{ date: "2026-12-13", minutes: 0 }];
    expect(() =>
      validateRoadmapContent(
        {
          milestones: [
            {
              id: "m1",
              title: "Start",
              description: "Practice",
              targetDate: "2027-06-01",
              topics: [],
              prerequisiteMilestoneIds: ["m1"],
            },
          ],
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
            {
              id: "m1",
              title: "Start",
              description: "Practice",
              targetDate: "2027-06-01",
              topics: [],
              prerequisiteMilestoneIds: ["missing"],
            },
          ],
          challenges: [],
        },
        capacity,
        "2027-06-01",
      ),
    ).toThrow();
  });
});

describe("v3 outline JIT and session/proof input schemas", () => {
  it("accepts outline-only challenges with jitGenerated=false and empty deep fields", async () => {
    const { roadmapContentSchema } = await import("./roadmap.schemas");
    const parsed = roadmapContentSchema.parse({
      milestones: [
        {
          id: "m1",
          title: "Phase 1",
          description: "Foundations",
          targetDate: "2027-03-01",
          topics: ["Basics"],
        },
      ],
      challenges: [
        {
          id: "c-outline",
          milestoneId: "m1",
          title: "Future outline session",
          date: "2027-01-15",
          durationMinutes: 45,
          instructions: "",
          completionCriterion: "",
          weekNumber: 3,
          dayNumber: 9,
          scheduledDateLabel: "Fri · Jan 15",
          modality: "build",
          focusSummary: "Implement parser edge cases",
          jitGenerated: false,
          completed: false,
          completedNote: null,
        },
      ],
    });

    expect(parsed.challenges[0]).toMatchObject({
      weekNumber: 3,
      dayNumber: 9,
      scheduledDateLabel: "Fri · Jan 15",
      modality: "build",
      focusSummary: "Implement parser edge cases",
      jitGenerated: false,
      completed: false,
      completedNote: null,
    });
  });

  it("validates completeSessionInputSchema and recordFinalProofInputSchema boundaries", async () => {
    const { completeSessionInputSchema, recordFinalProofInputSchema } =
      await import("./roadmap.schemas");

    expect(
      completeSessionInputSchema.parse({
        goalId: "goal-1",
        challengeId: "11111111-1111-4111-8111-111111111111",
        note: "  Finished smoothly  ",
      }),
    ).toEqual({
      goalId: "goal-1",
      challengeId: "11111111-1111-4111-8111-111111111111",
      note: "Finished smoothly",
    });

    expect(
      completeSessionInputSchema.safeParse({
        goalId: "goal-1",
        challengeId: "not-a-uuid",
      }).success,
    ).toBe(false);

    expect(
      recordFinalProofInputSchema.parse({ goalId: "goal-1", score: 85 }),
    ).toEqual({ goalId: "goal-1", score: 85 });

    expect(
      recordFinalProofInputSchema.safeParse({ goalId: "goal-1", score: 101 })
        .success,
    ).toBe(false);
    expect(
      recordFinalProofInputSchema.safeParse({ goalId: "goal-1", score: -1 })
        .success,
    ).toBe(false);
    expect(
      recordFinalProofInputSchema.safeParse({ goalId: "goal-1", score: 85.5 })
        .success,
    ).toBe(false);
  });
});
