import { describe, expect, it } from "vitest";
import { assertStrictAiOutputSchema } from "@/test-utils/ai-schema-assertions";
import {
  roadmapCoachOutputSchema,
  roadmapCoachRequestBodySchema,
  roadmapCoachRouteParamsSchema,
} from "./roadmap-coach.schemas";

describe("roadmap-coach.schemas", () => {
  it("verifies roadmapCoachOutputSchema is strict JSON-Schema compliant", async () => {
    await assertStrictAiOutputSchema(
      roadmapCoachOutputSchema,
      "roadmapCoachOutputSchema",
    );
  });

  it("validates route params and bounded coach request body", () => {
    expect(roadmapCoachRouteParamsSchema.parse({ goalId: " goal-1 " })).toEqual(
      {
        goalId: "goal-1",
      },
    );

    const parsed = roadmapCoachRequestBodySchema.parse({
      proposalId: " prop-1 ",
      prompt: "  Make Tuesday's session 25 minutes and simplify step 2.  ",
      scope: { kind: "challenge", id: " c1 " },
      currentContent: {
        milestones: [
          {
            id: "m1",
            title: "Foundations",
            description: "Core skills",
            targetDate: "2030-02-01",
            topics: ["Basics"],
          },
        ],
        challenges: [
          {
            id: "c1",
            milestoneId: "m1",
            title: "Session 1",
            date: "2030-01-07",
            durationMinutes: 45,
            instructions: "Practice basics",
            completionCriterion: "Submit exercise",
          },
        ],
      },
      history: [{ role: "user", text: "Hello" }],
      locale: "en",
    });

    expect(parsed.prompt).toBe(
      "Make Tuesday's session 25 minutes and simplify step 2.",
    );
    expect(parsed.proposalId).toBe("prop-1");
    expect(parsed.scope).toEqual({ kind: "challenge", id: "c1" });
    expect(parsed.history).toHaveLength(1);
  });

  it("rejects empty prompts, oversized prompts, and oversized history", () => {
    const baseContent = {
      milestones: [
        {
          id: "m1",
          title: "Foundations",
          description: "Core skills",
          targetDate: "2030-02-01",
          topics: ["Basics"],
        },
      ],
      challenges: [],
    };

    expect(
      roadmapCoachRequestBodySchema.safeParse({
        prompt: "   ",
        scope: { kind: "week" },
        currentContent: baseContent,
        history: [],
      }).success,
    ).toBe(false);

    expect(
      roadmapCoachRequestBodySchema.safeParse({
        prompt: "a".repeat(1501),
        scope: { kind: "week" },
        currentContent: baseContent,
        history: [],
      }).success,
    ).toBe(false);

    expect(
      roadmapCoachRequestBodySchema.safeParse({
        prompt: "Adjust week",
        scope: { kind: "week" },
        currentContent: baseContent,
        history: Array.from({ length: 21 }, (_, idx) => ({
          role: idx % 2 === 0 ? "user" : "assistant",
          text: `msg ${idx}`,
        })),
      }).success,
    ).toBe(false);
  });
});
