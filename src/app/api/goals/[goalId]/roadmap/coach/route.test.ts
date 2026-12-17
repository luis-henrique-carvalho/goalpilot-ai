import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { AiConfigurationError } from "@/lib/ai/ai-models.server";
import {
  getCorrelationContext,
  type CorrelationContext,
} from "@/lib/observability/context.server";
import {
  RoadmapCoachError,
  type adjustRoadmapWithCoach as AdjustRoadmapWithCoachFn,
} from "@/features/roadmap/server/roadmap-coach.server";
import { RoadmapError } from "@/features/roadmap/server/roadmap-persistence.server";

const mockGetCurrentSession = vi.fn();
const mockHasActiveProSubscription = vi.fn();
const mockAdjustRoadmapWithCoach = vi.fn();

vi.mock("@/lib/auth/session.server", () => ({
  getCurrentSession: () => mockGetCurrentSession(),
}));

vi.mock("@/features/billing/server/billing-queries.server", () => ({
  hasActiveProSubscription: (userId?: string) =>
    mockHasActiveProSubscription(userId),
}));

vi.mock(
  "@/features/roadmap/server/roadmap-coach.server",
  async (importOriginal) => {
    const actual = await importOriginal<{
      RoadmapCoachError: typeof RoadmapCoachError;
      adjustRoadmapWithCoach: typeof AdjustRoadmapWithCoachFn;
    }>();
    return {
      ...actual,
      adjustRoadmapWithCoach: (...args: unknown[]) =>
        mockAdjustRoadmapWithCoach(...args),
    };
  },
);

import { POST } from "./route";

const validBody = {
  proposalId: "prop-1",
  prompt: "Shorten Tuesday's challenge to 25 minutes.",
  scope: { kind: "challenge" as const, id: "c1" },
  currentContent: {
    milestones: [
      {
        id: "m1",
        title: "Foundations",
        description: "Learn fundamentals",
        targetDate: "2030-02-01",
        topics: ["Basics"],
      },
    ],
    challenges: [
      {
        id: "c1",
        milestoneId: "m1",
        title: "First drill",
        date: "2030-01-07",
        durationMinutes: 45,
        instructions: "Practice core concept",
        completionCriterion: "Complete drill",
      },
    ],
  },
  history: [{ role: "user" as const, text: "Can we adjust?" }],
  locale: "en" as const,
};

function makeContext(goalId = "goal-1") {
  return { params: Promise.resolve({ goalId }) };
}

describe("POST /api/goals/[goalId]/roadmap/coach", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentSession.mockResolvedValue({
      user: { id: "usr_1", email: "ada@example.com" },
      session: { id: "ses_1" },
    });
    mockHasActiveProSubscription.mockResolvedValue(true);
    mockAdjustRoadmapWithCoach.mockResolvedValue({
      ok: true,
      reply: "Adjusted your Tuesday drill to 25 minutes.",
      changeSummary: "Shortened First drill from 45m to 25m.",
      changedNodeIds: ["c1"],
      proposedContent: {
        ...validBody.currentContent,
        challenges: [
          {
            ...validBody.currentContent.challenges[0]!,
            durationMinutes: 25,
          },
        ],
      },
      draftProposal: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 401 UNAUTHORIZED when unauthenticated", async () => {
    mockGetCurrentSession.mockResolvedValue(null);

    const response = await POST(
      new Request("http://localhost:3000/api/goals/goal-1/roadmap/coach", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validBody),
      }),
      makeContext("goal-1"),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      ok: false,
      errorCode: "UNAUTHORIZED",
    });
    expect(mockHasActiveProSubscription).not.toHaveBeenCalled();
    expect(mockAdjustRoadmapWithCoach).not.toHaveBeenCalled();
  });

  it("returns 403 FORBIDDEN when caller lacks active Pro subscription", async () => {
    mockHasActiveProSubscription.mockResolvedValue(false);

    const response = await POST(
      new Request("http://localhost:3000/api/goals/goal-1/roadmap/coach", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validBody),
      }),
      makeContext("goal-1"),
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      ok: false,
      errorCode: "FORBIDDEN",
    });
    expect(mockHasActiveProSubscription).toHaveBeenCalledWith("usr_1");
    expect(mockAdjustRoadmapWithCoach).not.toHaveBeenCalled();
  });

  it("returns 400 INVALID_JSON on malformed JSON and 400 INVALID_INPUT on invalid params or body", async () => {
    const badJsonResponse = await POST(
      new Request("http://localhost:3000/api/goals/goal-1/roadmap/coach", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{broken",
      }),
      makeContext("goal-1"),
    );
    expect(badJsonResponse.status).toBe(400);
    expect(await badJsonResponse.json()).toEqual({
      ok: false,
      errorCode: "INVALID_JSON",
    });

    const badParamResponse = await POST(
      new Request("http://localhost:3000/api/goals/%20/roadmap/coach", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validBody),
      }),
      makeContext("   "),
    );
    expect(badParamResponse.status).toBe(400);
    expect(await badParamResponse.json()).toMatchObject({
      ok: false,
      errorCode: "INVALID_INPUT",
    });

    const badBodyResponse = await POST(
      new Request("http://localhost:3000/api/goals/goal-1/roadmap/coach", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...validBody, prompt: "   " }),
      }),
      makeContext("goal-1"),
    );
    expect(badBodyResponse.status).toBe(400);
    expect(await badBodyResponse.json()).toMatchObject({
      ok: false,
      errorCode: "INVALID_INPUT",
      fieldErrors: expect.objectContaining({
        prompt: expect.any(Array),
      }),
    });
    expect(mockAdjustRoadmapWithCoach).not.toHaveBeenCalled();
  });

  it("returns 404 NOT_FOUND and 422 domain validation errors from coach service", async () => {
    mockAdjustRoadmapWithCoach.mockRejectedValueOnce(
      new RoadmapCoachError("NOT_FOUND", "Goal not found"),
    );
    const notFoundRes = await POST(
      new Request("http://localhost:3000/api/goals/goal-404/roadmap/coach", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validBody),
      }),
      makeContext("goal-404"),
    );
    expect(notFoundRes.status).toBe(404);
    expect(await notFoundRes.json()).toEqual({
      ok: false,
      errorCode: "NOT_FOUND",
    });

    for (const code of [
      "CAPACITY_EXCEEDED",
      "INVALID_ROADMAP",
      "INVALID_SCOPE",
      "NOT_READY",
    ] as const) {
      mockAdjustRoadmapWithCoach.mockRejectedValueOnce(
        new RoadmapCoachError(code, `Failed: ${code}`),
      );
      const errRes = await POST(
        new Request("http://localhost:3000/api/goals/goal-1/roadmap/coach", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(validBody),
        }),
        makeContext("goal-1"),
      );
      expect(errRes.status).toBe(422);
      expect(await errRes.json()).toEqual({
        ok: false,
        errorCode: code,
      });
    }

    mockAdjustRoadmapWithCoach.mockRejectedValueOnce(
      new RoadmapError(
        "NOT_READY",
        "Only preview roadmaps can be adjusted by Coach",
      ),
    );
    const activeErrRes = await POST(
      new Request("http://localhost:3000/api/goals/goal-1/roadmap/coach", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validBody),
      }),
      makeContext("goal-1"),
    );
    expect(activeErrRes.status).toBe(422);
    expect(await activeErrRes.json()).toEqual({
      ok: false,
      errorCode: "NOT_READY",
    });
  });

  it("returns 503 AI_UNAVAILABLE when AI configuration or inference fails", async () => {
    mockAdjustRoadmapWithCoach.mockRejectedValueOnce(
      new AiConfigurationError("Missing OPENAI_API_KEY"),
    );
    const configErrRes = await POST(
      new Request("http://localhost:3000/api/goals/goal-1/roadmap/coach", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validBody),
      }),
      makeContext("goal-1"),
    );
    expect(configErrRes.status).toBe(503);
    expect(await configErrRes.json()).toEqual({
      ok: false,
      errorCode: "AI_UNAVAILABLE",
    });

    mockAdjustRoadmapWithCoach.mockRejectedValueOnce(
      new Error("Upstream timeout"),
    );
    const runtimeErrRes = await POST(
      new Request("http://localhost:3000/api/goals/goal-1/roadmap/coach", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validBody),
      }),
      makeContext("goal-1"),
    );
    expect(runtimeErrRes.status).toBe(503);
    expect(await runtimeErrRes.json()).toEqual({
      ok: false,
      errorCode: "AI_UNAVAILABLE",
    });
  });

  it("returns 200 structured preview payload with draftProposal and binds CorrelationContext", async () => {
    let observedContext: CorrelationContext | undefined;
    mockAdjustRoadmapWithCoach.mockImplementationOnce(async () => {
      observedContext = { ...getCorrelationContext() };
      return {
        ok: true,
        reply: "Cloned active roadmap and updated challenge.",
        changeSummary: "Shortened First drill to 25m.",
        changedNodeIds: ["c1-cloned"],
        proposedContent: validBody.currentContent,
        draftProposal: {
          id: "draft-1",
          goalId: "goal-1",
          status: "completed",
          isActive: false,
          weekStart: "2030-01-07",
          timezone: "UTC",
          progressDayIndex: 0,
          finalProofTaken: false,
          finalProofScore: null,
          milestones: validBody.currentContent.milestones,
          challenges: validBody.currentContent.challenges,
        },
      };
    });

    const response = await POST(
      new NextRequest("http://localhost:3000/api/goals/goal-1/roadmap/coach", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-request-id": "req-coach-123",
        },
        body: JSON.stringify(validBody),
      }),
      makeContext("goal-1"),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("x-request-id")).toBe("req-coach-123");
    expect(observedContext).toMatchObject({
      requestId: "req-coach-123",
      userId: "usr_1",
      locale: "en",
      source: "api.roadmap.coach",
    });
    expect(mockAdjustRoadmapWithCoach).toHaveBeenCalledWith({
      userId: "usr_1",
      goalId: "goal-1",
      proposalId: "prop-1",
      prompt: "Shorten Tuesday's challenge to 25 minutes.",
      scope: { kind: "challenge", id: "c1" },
      currentContent: validBody.currentContent,
      history: [{ role: "user", text: "Can we adjust?" }],
      locale: "en",
    });
    expect(await response.json()).toMatchObject({
      ok: true,
      reply: "Cloned active roadmap and updated challenge.",
      changeSummary: "Shortened First drill to 25m.",
      changedNodeIds: ["c1-cloned"],
      draftProposal: {
        id: "draft-1",
        status: "completed",
        isActive: false,
      },
    });
  });
});
