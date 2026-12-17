import { describe, expect, it } from "vitest";
import { assertStrictAiOutputSchema } from "@/test-utils/ai-schema-assertions";
import {
  challengeDesignOutputSchema,
  challengeModalitySchema,
  fullJourneyOutlineOutputSchema,
  milestoneArchitectOutputSchema,
  roadmapCriticOutputSchema,
  roadmapRepairOutputSchema,
} from "./roadmap-ai.schemas";

describe("roadmap-ai.schemas strict JSON Schema compliance", () => {
  it("verifies milestoneArchitectOutputSchema is strict JSON-Schema compliant", async () => {
    await assertStrictAiOutputSchema(
      milestoneArchitectOutputSchema,
      "milestoneArchitectOutputSchema",
    );
  });

  it("verifies fullJourneyOutlineOutputSchema is strict JSON-Schema compliant and validates modalities", async () => {
    await assertStrictAiOutputSchema(
      fullJourneyOutlineOutputSchema,
      "fullJourneyOutlineOutputSchema",
    );
    for (const modality of [
      "speaking",
      "practice",
      "reading",
      "simulation",
      "review",
    ]) {
      expect(challengeModalitySchema.parse(modality)).toBe(modality);
    }
    expect(challengeModalitySchema.safeParse("invalid").success).toBe(false);
  });

  it("verifies challengeDesignOutputSchema is strict JSON-Schema compliant", async () => {
    await assertStrictAiOutputSchema(
      challengeDesignOutputSchema,
      "challengeDesignOutputSchema",
    );
  });

  it("verifies roadmapCriticOutputSchema is strict JSON-Schema compliant", async () => {
    await assertStrictAiOutputSchema(
      roadmapCriticOutputSchema,
      "roadmapCriticOutputSchema",
    );
  });

  it("verifies roadmapRepairOutputSchema is strict JSON-Schema compliant", async () => {
    await assertStrictAiOutputSchema(
      roadmapRepairOutputSchema,
      "roadmapRepairOutputSchema",
    );
  });
});
