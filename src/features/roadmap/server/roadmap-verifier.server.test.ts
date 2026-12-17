import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type {
  ChallengeDesignOutput,
  FullJourneyOutlineSlot,
  MilestoneArchitectOutput,
} from "../roadmap-ai.schemas";
import {
  buildJourneyAvailability,
  filterAndCheckCuratedSources,
  isSafePublicHttpsUrl,
  toPersistedJourneyRoadmapContent,
  toPersistedRoadmapContent,
  verifyAndNormalizeSingleChallenge,
  verifyAndNormalizeWeek,
  verifyFullJourneyOutline,
  verifyMilestonesTopology,
} from "./roadmap-verifier.server";

function makeMilestone(
  overrides: Partial<MilestoneArchitectOutput["milestones"][number]> = {},
): MilestoneArchitectOutput["milestones"][number] {
  return {
    tempId: "m1",
    title: "Foundations",
    targetDate: "2027-01-15",
    durationWeeks: 2,
    estimatedHours: 8,
    whyThisPhaseNow: "Builds core mental models first.",
    description: "Master core concepts and syntax.",
    competencyGoal: "Write clean modules independently.",
    exitProof: "Complete a small tested CLI tool.",
    exitCriteria: ["All unit tests pass", "Zero type errors"],
    prerequisiteTempIds: [],
    subSkills: [
      {
        topic: "Type Narrowing",
        whatYouWillMaster: "Discriminated unions and guards",
        commonMistake: "Overusing type assertions instead of narrowing",
      },
    ],
    ...overrides,
  };
}

function makeChallenge(
  overrides: Partial<ChallengeDesignOutput> = {},
): ChallengeDesignOutput {
  return {
    title: "Practice Type Narrowing",
    date: "2026-12-14",
    durationMinutes: 45,
    milestoneTempId: "m1",
    isReferenceChallenge: false,
    instructions: "Implement a discriminated union parser with tests.",
    completionCriterion: "All 4 parser cases pass with zero casts.",
    whyItMatters: "Prevents runtime crashes on malformed external payloads.",
    conceptBriefing: {
      title: "Exhaustive Switching",
      explanation: "TypeScript narrows union members inside switch blocks.",
      mentalModelSummary: "Tag first, narrow once at the boundary.",
    },
    commonPitfalls: [
      {
        mistake: "Using `as` casts inside handlers",
        howToAvoid: "Write a type guard or `switch (item.kind)` check.",
      },
    ],
    steps: [
      {
        title: "Define union types",
        instruction: "Create the Result union with ok and err variants.",
        minutes: 15,
        starterPromptOrCode: "type Result = { ok: true } | { ok: false };",
        checkpoint: "Compiler accepts both variants.",
      },
      {
        title: "Write exhaustive handler",
        instruction: "Implement handleResult with never check.",
        minutes: 30,
        starterPromptOrCode: null,
        checkpoint: "Adding a third variant triggers a compile error.",
      },
    ],
    deliverable: {
      artifact: "parser.ts with unit tests",
      constraints: ["Zero `any` or `as` casts", "Include 1 error-case test"],
    },
    hint: "Use a `never` helper in the `default` branch.",
    workedExample: {
      title: "Payment status reducer",
      codeOrSample: "switch (s.kind) { case 'paid': return s.receiptId; }",
      walkthrough: [
        "Line 1 switches on the literal discriminant `kind`.",
        "Inside `paid`, `receiptId` is safely accessible.",
      ],
    },
    selfCheckRubric: [
      {
        criterion: "Exhaustiveness",
        goodSignal: "Compiler catches unhandled variants automatically.",
        shallowWarning: "Uses fallback `default: return null` silently.",
      },
    ],
    resources: [
      {
        title: "TypeScript Narrowing Docs",
        url: "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
        sourceType: "documentation",
        focusSection: "Discriminated unions",
        whyReadThis: "Explains exhaustiveness checking with `never`.",
        searchQuery: "typescript handbook narrowing discriminated unions",
      },
    ],
    ...overrides,
  };
}

describe("roadmap-verifier.server", () => {
  describe("isSafePublicHttpsUrl", () => {
    it("allows public HTTPS URLs and blocks non-HTTPS, localhost, metadata, and private IPs", () => {
      expect(
        isSafePublicHttpsUrl(
          "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
        ),
      ).toBe(true);
      expect(isSafePublicHttpsUrl("http://example.com/docs")).toBe(false);
      expect(isSafePublicHttpsUrl("https://localhost:3000/secret")).toBe(false);
      expect(isSafePublicHttpsUrl("https://127.0.0.1/admin")).toBe(false);
      expect(
        isSafePublicHttpsUrl("https://169.254.169.254/latest/meta-data/"),
      ).toBe(false);
      expect(
        isSafePublicHttpsUrl(
          "https://metadata.google.internal/computeMetadata",
        ),
      ).toBe(false);
      expect(isSafePublicHttpsUrl("https://10.0.0.5/internal")).toBe(false);
      expect(isSafePublicHttpsUrl("https://192.168.1.1/router")).toBe(false);
      expect(isSafePublicHttpsUrl("https://172.16.0.10/db")).toBe(false);
      expect(isSafePublicHttpsUrl("https://[::1]/local")).toBe(false);
      expect(isSafePublicHttpsUrl("https://user:pass@example.com/")).toBe(
        false,
      );
      expect(isSafePublicHttpsUrl("javascript:alert(1)")).toBe(false);
    });
  });

  describe("filterAndCheckCuratedSources", () => {
    it("keeps only safe reachable HTTPS URLs and drops private or unreachable links", async () => {
      const checkUrlReachable = vi
        .fn<(url: string) => Promise<boolean>>()
        .mockImplementation(async (url) => !url.includes("404"));

      const result = await filterAndCheckCuratedSources(
        [
          {
            url: "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
            title: "TS Narrowing",
            sourceType: "url",
          },
          {
            url: "https://127.0.0.1/secret",
            title: "Loopback",
            sourceType: "url",
          },
          {
            url: "https://example.com/404",
            title: "Broken",
            sourceType: "url",
          },
          {
            url: "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
            title: "Duplicate",
            sourceType: "url",
          },
        ],
        { checkUrlReachable },
      );

      expect(result.verifiedUrls).toEqual([
        "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
      ]);
      expect(result.resources).toEqual([
        {
          url: "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
          title: "TS Narrowing",
        },
      ]);
      expect(checkUrlReachable).toHaveBeenCalledTimes(2);
    });
  });

  describe("verifyMilestonesTopology", () => {
    const baseSchedule = {
      mondayMinutes: 60,
      tuesdayMinutes: 60,
      wednesdayMinutes: 60,
      thursdayMinutes: 60,
      fridayMinutes: 60,
      saturdayMinutes: 60,
      sundayMinutes: 60,
    };

    it("rejects cyclic prerequisites, out-of-bounds dates, empty subSkills, and infeasible hours", () => {
      const result = verifyMilestonesTopology(
        {
          pedagogicalSummary: "Structured progression.",
          milestones: [
            makeMilestone({
              tempId: "m1",
              targetDate: "2026-12-20",
              estimatedHours: 100,
              prerequisiteTempIds: ["m2"],
              subSkills: [],
            }),
            makeMilestone({
              tempId: "m2",
              targetDate: "2026-12-18",
              estimatedHours: 100,
              prerequisiteTempIds: ["m1"],
              exitCriteria: [],
            }),
          ],
        },
        {
          today: "2026-12-14",
          targetDate: "2026-12-21",
          schedule: baseSchedule,
        },
      );

      expect(result.ok).toBe(false);
      expect(result.defects.map((d) => d.field)).toEqual(
        expect.arrayContaining([
          "prerequisiteTempIds",
          "targetDate",
          "subSkills",
          "exitCriteria",
          "estimatedHours",
        ]),
      );
    });

    it("accepts a valid acyclic milestone DAG within schedule capacity", () => {
      const result = verifyMilestonesTopology(
        {
          pedagogicalSummary: "Solid two-phase plan.",
          milestones: [
            makeMilestone({
              tempId: "m1",
              targetDate: "2026-12-28",
              estimatedHours: 8,
            }),
            makeMilestone({
              tempId: "m2",
              targetDate: "2027-01-15",
              estimatedHours: 10,
              prerequisiteTempIds: ["m1"],
            }),
          ],
        },
        {
          today: "2026-12-14",
          targetDate: "2027-01-15",
          schedule: baseSchedule,
        },
      );

      expect(result.ok).toBe(true);
      expect(result.defects).toEqual([]);
    });
  });

  describe("verifyAndNormalizeWeek", () => {
    const milestones = [makeMilestone()];

    it("strips hallucinated URLs to null with verifiedByWebSearch=false while preserving curated URLs", () => {
      const challenge = makeChallenge({
        resources: [
          {
            title: "Verified Docs",
            url: "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
            sourceType: "documentation",
            focusSection: "Narrowing",
            whyReadThis: "Official reference.",
            searchQuery: "typescript narrowing",
          },
          {
            title: "Invented Blog",
            url: "https://hallucinated.example.com/magic-guide",
            sourceType: "article",
            focusSection: "Overview",
            whyReadThis: "Quick overview.",
            searchQuery: "typescript discriminated union guide",
          },
        ],
      });

      const result = verifyAndNormalizeWeek({
        challenges: [challenge],
        milestones,
        remainingDays: [{ date: "2026-12-14", minutes: 60 }],
        targetDate: "2027-01-15",
        baselineStatus: "recorded",
        masteredTopics: [],
        verifiedUrls: [
          "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
        ],
      });

      expect(result.ok).toBe(true);
      expect(result.normalizedChallenges[0]?.resources).toEqual([
        expect.objectContaining({
          title: "Verified Docs",
          url: "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
          verifiedByWebSearch: true,
        }),
        expect.objectContaining({
          title: "Invented Blog",
          url: null,
          verifiedByWebSearch: false,
          searchQuery: "typescript discriminated union guide",
        }),
      ]);
    });

    it("normalizes step minutes so their exact integer sum equals durationMinutes", () => {
      const challenge = makeChallenge({
        durationMinutes: 40,
        steps: [
          {
            title: "Step 1",
            instruction: "Read",
            minutes: 10,
            starterPromptOrCode: null,
            checkpoint: "Done 1",
          },
          {
            title: "Step 2",
            instruction: "Build",
            minutes: 10,
            starterPromptOrCode: null,
            checkpoint: "Done 2",
          },
          {
            title: "Step 3",
            instruction: "Test",
            minutes: 10,
            starterPromptOrCode: null,
            checkpoint: "Done 3",
          },
        ],
      });

      const result = verifyAndNormalizeWeek({
        challenges: [challenge],
        milestones,
        remainingDays: [{ date: "2026-12-14", minutes: 60 }],
        targetDate: "2027-01-15",
        baselineStatus: "recorded",
        masteredTopics: [],
        verifiedUrls: [],
      });

      expect(result.ok).toBe(true);
      const stepMinutes = result.normalizedChallenges[0]!.steps.map(
        (s) => s.minutes,
      );
      expect(stepMinutes.every((m) => Number.isInteger(m) && m >= 1)).toBe(
        true,
      );
      expect(stepMinutes.reduce((a, b) => a + b, 0)).toBe(40);
    });

    it("enforces isReferenceChallenge on challenge #1 when baselineStatus is pending", () => {
      const result = verifyAndNormalizeWeek({
        challenges: [makeChallenge({ isReferenceChallenge: false })],
        milestones,
        remainingDays: [{ date: "2026-12-14", minutes: 60 }],
        targetDate: "2027-01-15",
        baselineStatus: "pending",
        masteredTopics: [],
        verifiedUrls: [],
      });

      expect(result.ok).toBe(false);
      expect(result.defects).toContainEqual(
        expect.objectContaining({
          challengeIndex: 0,
          field: "isReferenceChallenge",
        }),
      );
    });

    it("flags challenges that repeat masteredTopics as primary introductory content", () => {
      const result = verifyAndNormalizeWeek({
        challenges: [
          makeChallenge({
            title: "Learn Variables",
            isReferenceChallenge: false,
          }),
        ],
        milestones,
        remainingDays: [{ date: "2026-12-14", minutes: 60 }],
        targetDate: "2027-01-15",
        baselineStatus: "recorded",
        masteredTopics: ["Variables"],
        verifiedUrls: [],
      });

      expect(result.ok).toBe(false);
      expect(result.defects).toContainEqual(
        expect.objectContaining({
          challengeIndex: 0,
          field: "title",
        }),
      );
    });

    it("rejects challenges exceeding shared daily capacity or scheduled on closed days", () => {
      const result = verifyAndNormalizeWeek({
        challenges: [
          makeChallenge({ date: "2026-12-14", durationMinutes: 45 }),
          makeChallenge({ date: "2026-12-15", durationMinutes: 30 }),
        ],
        milestones,
        remainingDays: [
          { date: "2026-12-14", minutes: 30 },
          { date: "2026-12-15", minutes: 0 },
        ],
        targetDate: "2027-01-15",
        baselineStatus: "recorded",
        masteredTopics: [],
        verifiedUrls: [],
      });

      expect(result.ok).toBe(false);
      expect(result.defects).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            challengeIndex: 0,
            field: "durationMinutes",
          }),
          expect.objectContaining({ challengeIndex: 1, field: "date" }),
        ]),
      );
    });

    it("maps verified normalized output into valid RoadmapContent for relational persistence", () => {
      const challenge = makeChallenge({ isReferenceChallenge: true });
      const verified = verifyAndNormalizeWeek({
        challenges: [challenge],
        milestones,
        remainingDays: [{ date: "2026-12-14", minutes: 60 }],
        targetDate: "2027-01-15",
        baselineStatus: "pending",
        masteredTopics: [],
        verifiedUrls: [
          "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
        ],
      });

      expect(verified.ok).toBe(true);
      const content = toPersistedRoadmapContent(
        {
          pedagogicalSummary: "Start with discriminated unions.",
          milestones,
        },
        verified.normalizedChallenges,
      );

      expect(content.pedagogicalSummary).toBe(
        "Start with discriminated unions.",
      );
      expect(content.milestones[0]?.topics).toEqual(["Type Narrowing"]);
      expect(content.challenges[0]).toMatchObject({
        milestoneId: "m1",
        isReferenceChallenge: true,
        resources: [
          expect.objectContaining({
            url: "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
            verifiedByWebSearch: true,
          }),
        ],
      });
    });
  });

  describe("full-journey availability, outline verification, and single-challenge JIT normalization", () => {
    it("builds full-range availability from today to targetDate subtracting competing commitments", () => {
      const days = buildJourneyAvailability({
        today: "2026-12-14",
        targetDate: "2026-12-23",
        schedule: {
          mondayMinutes: 60,
          tuesdayMinutes: 0,
          wednesdayMinutes: 45,
          thursdayMinutes: 0,
          fridayMinutes: 30,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
        remainingDays: [
          { date: "2026-12-14", minutes: 30 }, // Competing goal already took 30m on Mon Dec 14
        ],
        commitments: [{ date: "2026-12-21", durationMinutes: 20 }],
      });

      expect(days).toHaveLength(10);
      expect(days.find((d) => d.date === "2026-12-14")?.minutes).toBe(30);
      expect(days.find((d) => d.date === "2026-12-16")?.minutes).toBe(45);
      expect(days.find((d) => d.date === "2026-12-21")?.minutes).toBe(40);
      expect(days.find((d) => d.date === "2026-12-22")?.minutes).toBe(0);
    });

    it("verifies full-journey outline slots across multiple weeks and rejects capacity or milestone errors", () => {
      const milestones = [
        makeMilestone({ tempId: "m1", targetDate: "2026-12-21" }),
        makeMilestone({
          tempId: "m2",
          targetDate: "2026-12-28",
          prerequisiteTempIds: ["m1"],
        }),
      ];
      const availability = [
        { date: "2026-12-14", minutes: 45 },
        { date: "2026-12-21", minutes: 45 },
        { date: "2026-12-28", minutes: 45 },
      ];
      const validSlots: FullJourneyOutlineSlot[] = [
        {
          tempId: "s1",
          milestoneTempId: "m1",
          weekNumber: 1,
          dayNumber: 1,
          date: "2026-12-14",
          scheduledDateLabel: "Mon · Dec 14",
          title: "Baseline narrow parser",
          modality: "practice",
          durationMinutes: 45,
          focusSummary: "Implement initial discriminated union parser",
          targetSubSkill: "Type Narrowing",
          isReferenceChallenge: true,
        },
        {
          tempId: "s2",
          milestoneTempId: "m2",
          weekNumber: 2,
          dayNumber: 2,
          date: "2026-12-21",
          scheduledDateLabel: "",
          title: "Timed API simulation",
          modality: "simulation",
          durationMinutes: 45,
          focusSummary: "Handle async webhook narrowing under timer",
          targetSubSkill: "Type Narrowing",
          isReferenceChallenge: false,
        },
      ];

      const validResult = verifyFullJourneyOutline({
        slots: validSlots,
        milestones,
        journeyAvailability: availability,
        targetDate: "2026-12-28",
        baselineStatus: "pending",
        locale: "en",
      });
      expect(validResult.ok).toBe(true);
      expect(validResult.normalizedSlots[1]?.scheduledDateLabel).toBeTruthy();

      const invalidResult = verifyFullJourneyOutline({
        slots: [
          { ...validSlots[0]!, isReferenceChallenge: false },
          {
            ...validSlots[1]!,
            milestoneTempId: "missing",
            durationMinutes: 90,
          },
        ],
        milestones,
        journeyAvailability: availability,
        targetDate: "2026-12-28",
        baselineStatus: "pending",
        locale: "en",
      });
      expect(invalidResult.ok).toBe(false);
      expect(invalidResult.defects.map((d) => d.field)).toEqual(
        expect.arrayContaining([
          "isReferenceChallenge",
          "milestoneTempId",
          "durationMinutes",
        ]),
      );
    });

    it("normalizes a single JIT challenge and persists mixed hydrated + lightweight outline journey", () => {
      const milestones = [makeMilestone()];
      const single = verifyAndNormalizeSingleChallenge({
        challenge: makeChallenge({
          durationMinutes: 45,
          steps: [
            {
              title: "Step 1",
              instruction: "Read",
              minutes: 10,
              starterPromptOrCode: null,
              checkpoint: "Done",
            },
            {
              title: "Step 2",
              instruction: "Practice",
              minutes: 20,
              starterPromptOrCode: null,
              checkpoint: "Done",
            },
          ],
          resources: [
            {
              title: "Verified",
              url: "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
              sourceType: "documentation",
              focusSection: "Narrowing",
              whyReadThis: "Ref",
              searchQuery: "ts narrowing",
            },
            {
              title: "Unverified",
              url: "https://fake.example.com/nope",
              sourceType: "article",
              focusSection: "Intro",
              whyReadThis: "Extra",
              searchQuery: "ts unions",
            },
          ],
        }),
        milestones,
        availableDayMinutes: 45,
        targetDate: "2027-01-15",
        verifiedUrls: [
          "https://www.typescriptlang.org/docs/handbook/2/narrowing.html",
        ],
      });

      expect(single.ok).toBe(true);
      expect(
        single.normalized.steps.reduce((sum, step) => sum + step.minutes, 0),
      ).toBe(45);
      expect(single.normalized.resources[0]?.verifiedByWebSearch).toBe(true);
      expect(single.normalized.resources[1]?.url).toBeNull();
      expect(single.normalized.resources[1]?.verifiedByWebSearch).toBe(false);

      const slots: FullJourneyOutlineSlot[] = [
        {
          tempId: "s1",
          milestoneTempId: "m1",
          weekNumber: 1,
          dayNumber: 1,
          date: "2026-12-14",
          scheduledDateLabel: "Mon · Dec 14",
          title: "Practice Type Narrowing",
          modality: "practice",
          durationMinutes: 45,
          focusSummary: "Implement discriminated union parser",
          targetSubSkill: "Type Narrowing",
          isReferenceChallenge: false,
        },
        {
          tempId: "s2",
          milestoneTempId: "m1",
          weekNumber: 2,
          dayNumber: 2,
          date: "2026-12-21",
          scheduledDateLabel: "Mon · Dec 21",
          title: "Future JIT Review",
          modality: "review",
          durationMinutes: 30,
          focusSummary: "Review exhaustiveness edge cases",
          targetSubSkill: "Type Narrowing",
          isReferenceChallenge: false,
        },
      ];

      const persisted = toPersistedJourneyRoadmapContent({
        architect: {
          pedagogicalSummary: "Structured progression.",
          milestones,
        },
        slots,
        hydratedBySlotIndex: new Map([[0, single.normalized]]),
        locale: "en",
      });

      expect(persisted.challenges).toHaveLength(2);
      expect(persisted.challenges[0]).toMatchObject({
        jitGenerated: true,
        weekNumber: 1,
        dayNumber: 1,
        modality: "practice",
        focusSummary: "Implement discriminated union parser",
      });
      expect(persisted.challenges[0]?.steps).toHaveLength(2);
      expect(persisted.challenges[1]).toMatchObject({
        jitGenerated: false,
        weekNumber: 2,
        dayNumber: 2,
        modality: "review",
        instructions: "Review exhaustiveness edge cases",
        focusSummary: "Review exhaustiveness edge cases",
      });
      expect(persisted.challenges[1]?.steps).toBeUndefined();
      expect(persisted.challenges[1]?.conceptBriefing).toBeUndefined();
    });
  });
});
