import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { AiConfigurationError } from "@/lib/ai/ai-models.server";
import {
  getCorrelationContext,
  type CorrelationContext,
} from "@/lib/observability/context.server";

const mockGetCurrentSession = vi.fn();
const mockHasActiveProSubscription = vi.fn();
const mockRunDiagnosticCoachTurn = vi.fn();

vi.mock("@/lib/auth/session.server", () => ({
  getCurrentSession: () => mockGetCurrentSession(),
}));

vi.mock("@/features/billing/server/billing-queries.server", () => ({
  hasActiveProSubscription: (userId?: string) =>
    mockHasActiveProSubscription(userId),
}));

vi.mock("@/features/goals/server/diagnostic-ai.server", () => ({
  runDiagnosticCoachTurn: (...args: unknown[]) =>
    mockRunDiagnosticCoachTurn(...args),
}));

import { POST } from "./route";

describe("POST /api/diagnostic", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentSession.mockResolvedValue({
      user: { id: "usr_1", email: "ada@example.com" },
      session: { id: "ses_1" },
    });
    mockHasActiveProSubscription.mockResolvedValue(true);
    mockRunDiagnosticCoachTurn.mockResolvedValue({
      ok: true,
      reply: "What kind of portraits do you want to shoot first?",
      draftUpdates: {
        outcome: "Build a 10-portrait portfolio",
        baselineStatus: "pending",
      },
      readyToConfirm: false,
      meta: {
        provider: "openai",
        model: "gpt-4o-mini",
        durationMs: 240,
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 401 UNAUTHORIZED when caller is unauthenticated", async () => {
    mockGetCurrentSession.mockResolvedValue(null);

    const response = await POST(
      new Request("http://localhost:3000/api/diagnostic", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: "Learn photography" }],
          locale: "en",
        }),
      }),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      ok: false,
      errorCode: "UNAUTHORIZED",
    });
    expect(mockHasActiveProSubscription).not.toHaveBeenCalled();
    expect(mockRunDiagnosticCoachTurn).not.toHaveBeenCalled();
  });

  it("returns 403 FORBIDDEN when caller lacks an active Pro Subscription", async () => {
    mockHasActiveProSubscription.mockResolvedValue(false);

    const response = await POST(
      new Request("http://localhost:3000/api/diagnostic", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: "Learn photography" }],
          locale: "en",
        }),
      }),
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      ok: false,
      errorCode: "FORBIDDEN",
    });
    expect(mockHasActiveProSubscription).toHaveBeenCalledWith("usr_1");
    expect(mockRunDiagnosticCoachTurn).not.toHaveBeenCalled();
  });

  it("returns 400 INVALID_JSON on malformed JSON and 400 INVALID_INPUT with fieldErrors on invalid payload", async () => {
    const badJsonResponse = await POST(
      new Request("http://localhost:3000/api/diagnostic", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{broken",
      }),
    );

    expect(badJsonResponse.status).toBe(400);
    expect(await badJsonResponse.json()).toEqual({
      ok: false,
      errorCode: "INVALID_JSON",
    });

    const invalidInputResponse = await POST(
      new Request("http://localhost:3000/api/diagnostic", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: [],
          locale: "fr",
        }),
      }),
    );

    expect(invalidInputResponse.status).toBe(400);
    expect(await invalidInputResponse.json()).toEqual({
      ok: false,
      errorCode: "INVALID_INPUT",
      fieldErrors: expect.objectContaining({
        messages: expect.any(Array),
        locale: expect.any(Array),
      }),
    });
    expect(mockRunDiagnosticCoachTurn).not.toHaveBeenCalled();
  });

  it("returns 200 structured coach payload, propagates locale, and binds CorrelationContext", async () => {
    let observedContext: CorrelationContext | undefined;
    mockRunDiagnosticCoachTurn.mockImplementationOnce(async () => {
      observedContext = { ...getCorrelationContext() };
      return {
        ok: true,
        reply: "Ótimo! Qual é o seu nível atual?",
        draftUpdates: {
          outcome: "Portfólio de retratos",
          baselineStatus: "pending",
          firstChallenge: "Tirar 1 retrato em luz natural",
        },
        readyToConfirm: false,
        feasibility: {
          isFeasible: true,
          weeksRemaining: 8,
          weeklyMinutes: 180,
          totalAvailableHours: 24,
          minimumRecommendedHours: 10,
          reasonCode: "OK",
        },
        meta: {
          provider: "openai",
          model: "gpt-4o-mini",
          durationMs: 180,
        },
      };
    });

    const response = await POST(
      new NextRequest("http://localhost:3000/api/diagnostic", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-request-id": "req-diag-123",
        },
        body: JSON.stringify({
          messages: [{ role: "user", content: "Quero aprender fotografia" }],
          draft: { weeklyMinutes: 180, timezone: "America/Sao_Paulo" },
          locale: "pt-BR",
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("x-request-id")).toBe("req-diag-123");
    expect(observedContext).toMatchObject({
      requestId: "req-diag-123",
      userId: "usr_1",
      locale: "pt-BR",
      source: "api.diagnostic",
    });
    expect(mockRunDiagnosticCoachTurn).toHaveBeenCalledWith({
      userId: "usr_1",
      messages: [{ role: "user", content: "Quero aprender fotografia" }],
      draft: { weeklyMinutes: 180, timezone: "America/Sao_Paulo" },
      locale: "pt-BR",
    });
    expect(await response.json()).toMatchObject({
      ok: true,
      reply: "Ótimo! Qual é o seu nível atual?",
      readyToConfirm: false,
    });
  });

  it("forwards draft.studySchedule and returns draftUpdates.studySchedule, feasibility, and readyToConfirm; rejects invalid studySchedule", async () => {
    mockRunDiagnosticCoachTurn.mockResolvedValueOnce({
      ok: true,
      reply: "180 minutes a week puts you on track. Confirm when ready!",
      draftUpdates: {
        studySchedule: {
          tuesdayMinutes: 60,
          thursdayMinutes: 60,
          saturdayMinutes: 60,
        },
      },
      readyToConfirm: true,
      feasibility: {
        isFeasible: true,
        weeksRemaining: 5,
        weeklyMinutes: 180,
        totalAvailableHours: 15,
        minimumRecommendedHours: 10,
        reasonCode: "OK",
      },
      meta: {
        provider: "openai",
        model: "gpt-4o-mini",
        durationMs: 190,
      },
    });

    const validResponse = await POST(
      new NextRequest("http://localhost:3000/api/diagnostic", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: [
            { role: "user", content: "I can study 60 min on Tue/Thu/Sat" },
          ],
          draft: {
            outcome: "Build a typed CLI",
            targetDate: "2026-07-06",
            successCriterion: "Passes integration suite",
            firstChallenge: "Write Zod config parser",
            weeklyMinutes: 0,
            timezone: "UTC",
            studySchedule: {
              mondayMinutes: 0,
              timezone: "UTC",
            },
          },
          locale: "en",
        }),
      }),
    );

    expect(validResponse.status).toBe(200);
    expect(mockRunDiagnosticCoachTurn).toHaveBeenCalledWith({
      userId: "usr_1",
      messages: [
        { role: "user", content: "I can study 60 min on Tue/Thu/Sat" },
      ],
      draft: expect.objectContaining({
        weeklyMinutes: 0,
        studySchedule: {
          mondayMinutes: 0,
          timezone: "UTC",
        },
      }),
      locale: "en",
    });
    expect(await validResponse.json()).toMatchObject({
      ok: true,
      draftUpdates: {
        studySchedule: {
          tuesdayMinutes: 60,
          thursdayMinutes: 60,
          saturdayMinutes: 60,
        },
      },
      feasibility: {
        isFeasible: true,
        weeklyMinutes: 180,
        reasonCode: "OK",
      },
      readyToConfirm: true,
    });

    const invalidScheduleResponse = await POST(
      new Request("http://localhost:3000/api/diagnostic", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: "Learn Go" }],
          draft: {
            studySchedule: {
              mondayMinutes: -5,
            },
          },
          locale: "en",
        }),
      }),
    );

    expect(invalidScheduleResponse.status).toBe(400);
    expect(await invalidScheduleResponse.json()).toMatchObject({
      ok: false,
      errorCode: "INVALID_INPUT",
    });
    expect(mockRunDiagnosticCoachTurn).toHaveBeenCalledTimes(1);
  });

  it("returns 503 AI_UNAVAILABLE on AiConfigurationError or upstream AI failure", async () => {
    mockRunDiagnosticCoachTurn.mockRejectedValueOnce(
      new AiConfigurationError("Missing OPENAI_API_KEY"),
    );

    const configErrResponse = await POST(
      new Request("http://localhost:3000/api/diagnostic", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: "Learn piano" }],
          locale: "en",
        }),
      }),
    );

    expect(configErrResponse.status).toBe(503);
    expect(await configErrResponse.json()).toEqual({
      ok: false,
      errorCode: "AI_UNAVAILABLE",
    });

    mockRunDiagnosticCoachTurn.mockRejectedValueOnce(
      new Error("Provider rate limit exceeded"),
    );

    const providerErrResponse = await POST(
      new Request("http://localhost:3000/api/diagnostic", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: "Learn piano" }],
          locale: "en",
        }),
      }),
    );

    expect(providerErrResponse.status).toBe(503);
    expect(await providerErrResponse.json()).toEqual({
      ok: false,
      errorCode: "AI_UNAVAILABLE",
    });

    mockRunDiagnosticCoachTurn.mockRejectedValueOnce(
      new DOMException(
        "The operation was aborted due to timeout",
        "TimeoutError",
      ),
    );

    const timeoutErrResponse = await POST(
      new Request("http://localhost:3000/api/diagnostic", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: "Learn piano" }],
          locale: "en",
        }),
      }),
    );

    expect(timeoutErrResponse.status).toBe(503);
    expect(await timeoutErrResponse.json()).toEqual({
      ok: false,
      errorCode: "AI_UNAVAILABLE",
    });
  });
});
