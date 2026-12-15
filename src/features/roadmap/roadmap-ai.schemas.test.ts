import { describe, it } from "vitest";
import { assertStrictAiOutputSchema } from "@/test-utils/ai-schema-assertions";
import {
  challengeDesignOutputSchema,
  milestoneArchitectOutputSchema,
  roadmapCriticOutputSchema,
  roadmapRepairOutputSchema,
  weekPlanOutlineOutputSchema,
} from "./roadmap-ai.schemas";

describe("roadmap-ai.schemas strict JSON Schema compliance", () => {
  it("verifies milestoneArchitectOutputSchema is strict JSON-Schema compliant", async () => {
    await assertStrictAiOutputSchema(
      milestoneArchitectOutputSchema,
      "milestoneArchitectOutputSchema",
    );
  });

  it("verifies weekPlanOutlineOutputSchema is strict JSON-Schema compliant", async () => {
    await assertStrictAiOutputSchema(
      weekPlanOutlineOutputSchema,
      "weekPlanOutlineOutputSchema",
    );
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
