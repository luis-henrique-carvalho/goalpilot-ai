import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/inngest/client", () => ({
  inngest: {
    createFunction: (_options: unknown, _trigger: unknown, handler: unknown) =>
      handler,
  },
}));
vi.mock("@/features/billing/server/billing.server", () => ({
  getEntitlementForUser: vi.fn(),
}));
vi.mock("@/features/goals/server/goals.server", () => ({
  recordLearningAnalyticsEvent: vi.fn(),
}));
vi.mock("@/features/roadmap/server/roadmap.server", () => ({
  loadRoadmapGenerationContext: vi.fn(),
  completeRoadmapProposal: vi.fn(),
  failRoadmapProposal: vi.fn(),
}));
vi.mock("@/lib/inngest/functions", () => ({ executeAiInference: vi.fn() }));
vi.mock("@/lib/observability/logger.server", () => ({
  logger: { warn: vi.fn() },
}));

import { getEntitlementForUser } from "@/features/billing/server/billing.server";
import { recordLearningAnalyticsEvent } from "@/features/goals/server/goals.server";
import {
  completeRoadmapProposal,
  failRoadmapProposal,
  loadRoadmapGenerationContext,
} from "@/features/roadmap/server/roadmap.server";
import { executeAiInference } from "@/lib/inngest/functions";
import { generateRoadmapJob } from "./roadmap-job.server";

const run = generateRoadmapJob as unknown as (
  args: unknown,
) => Promise<{ status: string }>;
const step = {
  run: async (_name: string, operation: () => Promise<unknown>) => operation(),
};
const event = { data: { userId: "learner", proposalId: "proposal" } };

describe("roadmap background generation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getEntitlementForUser).mockResolvedValue({
      isPro: true,
    } as never);
  });
  it("does not generate for a user without an active subscription", async () => {
    vi.mocked(getEntitlementForUser).mockResolvedValue({
      isPro: false,
    } as never);
    expect(await run({ event, step })).toEqual({ status: "failed" });
    expect(executeAiInference).not.toHaveBeenCalled();
    expect(failRoadmapProposal).toHaveBeenCalledWith({
      userId: "learner",
      proposalId: "proposal",
    });
  });
  it("rejects a proposal not owned by the event user before AI inference", async () => {
    vi.mocked(loadRoadmapGenerationContext).mockResolvedValue(null);
    expect(await run({ event, step })).toEqual({ status: "unavailable" });
    expect(executeAiInference).not.toHaveBeenCalled();
    expect(completeRoadmapProposal).not.toHaveBeenCalled();
  });
  it("stores failure and records categorical telemetry when inference fails", async () => {
    vi.mocked(loadRoadmapGenerationContext).mockResolvedValue({
      goal: {
        id: "goal",
        outcome: "Private goal text",
        targetDate: "2099-01-01",
        currentLevel: null,
        successCriterion: "Private criterion",
        targetValue: null,
        baselineValue: null,
        firstChallenge: "Private challenge",
      },
      schedule: {
        timezone: "UTC",
        mondayMinutes: 60,
        tuesdayMinutes: 60,
        wednesdayMinutes: 60,
        thursdayMinutes: 60,
        fridayMinutes: 60,
        saturdayMinutes: 60,
        sundayMinutes: 60,
      },
      proposal: { locale: "en" },
    } as never);
    vi.mocked(executeAiInference).mockRejectedValue(
      new Error("provider unavailable"),
    );
    expect(await run({ event, step })).toEqual({ status: "failed" });
    expect(failRoadmapProposal).toHaveBeenCalledWith({
      userId: "learner",
      proposalId: "proposal",
    });
    expect(
      JSON.stringify(vi.mocked(recordLearningAnalyticsEvent).mock.calls),
    ).not.toContain("Private");
  });
  it("persists a valid localized proposal and records usage without private text", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T12:00:00Z"));
    try {
      vi.mocked(loadRoadmapGenerationContext).mockResolvedValue({
        goal: {
          id: "goal",
          outcome: "Private goal",
          targetDate: "2027-06-01",
          currentLevel: null,
          successCriterion: "Private criterion",
          targetValue: null,
          baselineValue: null,
          firstChallenge: "Private challenge",
        },
        schedule: {
          timezone: "UTC",
          mondayMinutes: 60,
          tuesdayMinutes: 60,
          wednesdayMinutes: 60,
          thursdayMinutes: 60,
          fridayMinutes: 60,
          saturdayMinutes: 60,
          sundayMinutes: 60,
        },
        proposal: { locale: "pt-BR" },
        masteredTopics: ["Apresentação"],
      } as never);
      vi.mocked(executeAiInference).mockResolvedValue({
        text: JSON.stringify({
          milestones: [
            {
              id: "m1",
              title: "Conversar",
              description: "Apresentar projeto",
              targetDate: "2027-06-01",
              topics: ["Apresentação"],
            },
          ],
          challenges: [
            {
              id: "c1",
              milestoneId: "m1",
              title: "Falar",
              date: "2026-12-13",
              durationMinutes: 30,
              instructions: "Grave sua apresentação",
              completionCriterion: "Fale dois minutos",
            },
          ],
        }),
        provider: "openai",
        model: "test-model",
        usage: { inputTokens: 100, outputTokens: 50, totalTokens: 150 },
      });
      expect(await run({ event, step })).toEqual({ status: "completed" });
      expect(completeRoadmapProposal).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: "learner",
          proposalId: "proposal",
          weekStart: "2026-12-07",
          content: expect.objectContaining({
            challenges: [expect.objectContaining({ title: "Falar" })],
          }),
        }),
      );
      expect(executeAiInference).toHaveBeenCalledWith(
        expect.objectContaining({
          event: {
            data: expect.objectContaining({
              systemPrompt: expect.stringContaining("Brazilian Portuguese"),
            }),
          },
        }),
      );
      const inferenceRequest = vi.mocked(executeAiInference).mock.calls[0][0];
      expect(
        JSON.parse((inferenceRequest.event.data as { prompt: string }).prompt)
          .masteredTopics,
      ).toEqual(["Apresentação"]);
      expect(recordLearningAnalyticsEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: "ai_roadmap_generated",
          metadata: expect.objectContaining({
            inputTokens: 100,
            totalTokens: 150,
            locale: "pt-BR",
          }),
        }),
      );
      expect(
        JSON.stringify(vi.mocked(recordLearningAnalyticsEvent).mock.calls),
      ).not.toContain("Private");
    } finally {
      vi.useRealTimers();
    }
  });
});
