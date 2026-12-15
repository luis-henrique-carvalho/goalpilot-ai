import "server-only";

import { z } from "zod";
import { getEntitlementForUser } from "@/features/billing/server/billing.server";
import { getLocalIsoDate } from "@/features/goals/goals.schemas";
import { recordLearningAnalyticsEvent } from "@/features/goals/server/goals.server";
import {
  getRemainingAvailability,
  getWeekStart,
  validateRoadmapContent,
  type RoadmapContent,
} from "@/features/roadmap/roadmap.schemas";
import { getOtherGoalChallengesForUser } from "@/features/roadmap/server/roadmap-approval.server";
import {
  completeRoadmapProposal,
  failRoadmapProposal,
  loadRoadmapGenerationContext,
} from "@/features/roadmap/server/roadmap.server";
import { inngest } from "@/lib/inngest/client";
import { executeAiInference } from "@/lib/inngest/functions";
import { logger } from "@/lib/observability/logger.server";

const eventSchema = z.object({
  userId: z.string().min(1),
  proposalId: z.string().min(1),
});

type RoadmapContext = {
  goal: Pick<
    NonNullable<
      Awaited<ReturnType<typeof loadRoadmapGenerationContext>>
    >["goal"],
    | "outcome"
    | "targetDate"
    | "currentLevel"
    | "successCriterion"
    | "targetValue"
    | "baselineValue"
    | "firstChallenge"
  >;
  proposal: { locale: string };
  masteredTopics: string[];
};
type RoadmapStep = Parameters<typeof executeAiInference>[0]["step"];

async function getAvailableMinutes(
  userId: string,
  context: {
    goal: { id: string; targetDate: string };
    schedule: Parameters<typeof getRemainingAvailability>[1];
  },
  today: string,
) {
  const commitments = await getOtherGoalChallengesForUser({
    userId,
    goalId: context.goal.id,
  });
  return getRemainingAvailability(today, context.schedule)
    .filter((day) => day.date <= context.goal.targetDate)
    .map((day) => ({
      ...day,
      minutes: Math.max(
        0,
        day.minutes -
          commitments
            .filter((item) => item.date === day.date)
            .reduce((total, item) => total + item.durationMinutes, 0),
      ),
    }));
}

async function inferRoadmap(
  context: RoadmapContext,
  today: string,
  availability: { date: string; minutes: number }[],
  userId: string,
  step: RoadmapStep,
) {
  const prompt = JSON.stringify({
    goal: {
      outcome: context.goal.outcome,
      targetDate: context.goal.targetDate,
      currentLevel: context.goal.currentLevel,
      successCriterion: context.goal.successCriterion,
      targetValue: context.goal.targetValue,
      baselineValue: context.goal.baselineValue,
      firstChallenge: context.goal.firstChallenge,
    },
    today,
    availability,
    masteredTopics: context.masteredTopics,
  });
  const result = await executeAiInference({
    event: {
      data: {
        userId,
        prompt,
        maxTokens: 4096,
        systemPrompt: [
          "You are the GoalPilot AI learning coach. Generate a learning roadmap with milestones in chronological order, between the current local date and the goal target date, leading to the goal.",
          context.proposal.locale === "pt-BR"
            ? "Write all descriptive text in Brazilian Portuguese."
            : "Write all descriptive text in English.",
          "Return a JSON object only, no markdown, with keys milestones and challenges. No other output.",
          "Each milestone: id (unique string), title, description, targetDate (YYYY-MM-DD), topics (array of short strings).",
          "Each challenge: id (unique string), milestoneId (existing milestone id), title, date (YYYY-MM-DD), durationMinutes (positive integer), instructions, completionCriterion.",
          "Only schedule challenges on availability dates with positive minutes; their durations combined on each day cannot exceed that day's minutes. If all days have zero minutes, challenges must be an empty array; otherwise include at least one challenge.",
          "Use the firstChallenge from the diagnostic where practical, adapting it to available time. Include no detailed future-week challenges.",
          "Consider masteredTopics as learner declarations, not verified performance, when designing the roadmap.",
        ].join("\n"),
      },
    },
    step,
  });
  const text = result.text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  const content = validateRoadmapContent(
    JSON.parse(text),
    availability,
    context.goal.targetDate,
  );
  return { content, result };
}

async function saveGeneratedRoadmap(params: {
  userId: string;
  proposalId: string;
  today: string;
  timezone: string;
  content: RoadmapContent;
  generationMetadata: Record<string, unknown>;
}) {
  const { userId, proposalId, today, timezone, content, generationMetadata } =
    params;
  const latestContext = await loadRoadmapGenerationContext({
    userId,
    proposalId,
  });
  if (!latestContext) throw new Error("Proposal unavailable");
  const latestToday = getLocalIsoDate(latestContext.schedule.timezone);
  if (latestToday !== today || latestContext.schedule.timezone !== timezone)
    throw new Error("Schedule day changed during generation");
  const latestAvailability = await getAvailableMinutes(
    userId,
    latestContext,
    latestToday,
  );
  validateRoadmapContent(
    content,
    latestAvailability,
    latestContext.goal.targetDate,
  );
  await completeRoadmapProposal({
    userId,
    proposalId,
    weekStart: getWeekStart(today),
    timezone,
    content,
    generationMetadata,
  });
}

async function recordFailure(
  step: RoadmapStep,
  userId: string,
  proposalId: string,
  goalId: string | undefined,
  startedAt: number,
  error: unknown,
) {
  await step.run("mark-failed", async () => {
    await failRoadmapProposal({ userId, proposalId });
    try {
      await recordLearningAnalyticsEvent({
        userId,
        goalId,
        eventType: "ai_roadmap_error",
        metadata: {
          durationMs: Date.now() - startedAt,
          errorName: error instanceof Error ? error.name : "UnknownError",
        },
      });
    } catch {
      logger.warn({ userId }, "Roadmap failure analytics unavailable");
    }
  });
  logger.warn(
    {
      userId,
      proposalId,
      errorName: error instanceof Error ? error.name : "UnknownError",
    },
    "Roadmap generation failed",
  );
}

export const generateRoadmapJob = inngest.createFunction(
  {
    id: "generate-learning-roadmap",
    name: "Generate Learning Roadmap",
    retries: 0,
    idempotency: "event.data.proposalId",
    onFailure: async ({ event }) => {
      const original = eventSchema.safeParse(event.data.event.data);
      if (!original.success) return;
      await failRoadmapProposal(original.data);
      logger.warn(
        { userId: original.data.userId, proposalId: original.data.proposalId },
        "Roadmap job exhausted retries",
      );
    },
  },
  { event: "app/roadmap.generate" },
  async ({ event, step }) => {
    const parsed = eventSchema.safeParse(event.data);
    if (!parsed.success) throw new Error("Invalid roadmap event");
    const { userId, proposalId } = parsed.data;
    const startedAt = Date.now();
    let goalId: string | undefined;
    try {
      const context = await step.run("load-owned-goal", async () => {
        if (!(await getEntitlementForUser(userId)).isPro)
          throw new Error("Subscription unavailable");
        return loadRoadmapGenerationContext({ userId, proposalId });
      });
      if (!context) return { status: "unavailable" };
      goalId = context.goal.id;
      const today = getLocalIsoDate(context.schedule.timezone);
      if (context.goal.targetDate < today)
        throw new Error("Goal deadline passed");
      const availability = await step.run("load-available-capacity", () =>
        getAvailableMinutes(userId, context, today),
      );
      const { content, result } = await inferRoadmap(
        context,
        today,
        availability,
        userId,
        step,
      );
      await step.run("save-proposal", () =>
        saveGeneratedRoadmap({
          userId,
          proposalId,
          today,
          timezone: context.schedule.timezone,
          content,
          generationMetadata: {
            provider: result.provider,
            model: result.model,
            usage: result.usage,
          },
        }),
      );
      await step.run("record-success", async () => {
        try {
          await recordLearningAnalyticsEvent({
            userId,
            goalId,
            eventType: "ai_roadmap_generated",
            metadata: {
              locale: context.proposal.locale,
              provider: result.provider,
              model: result.model,
              inputTokens: result.usage.inputTokens,
              outputTokens: result.usage.outputTokens,
              totalTokens: result.usage.totalTokens,
              durationMs: Date.now() - startedAt,
            },
          });
        } catch {
          logger.warn({ userId, goalId }, "Roadmap analytics unavailable");
        }
      });
      return { status: "completed" };
    } catch (error) {
      await recordFailure(step, userId, proposalId, goalId, startedAt, error);
      return { status: "failed" };
    }
  },
);
