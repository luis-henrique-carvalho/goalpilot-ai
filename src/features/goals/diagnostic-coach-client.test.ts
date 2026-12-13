import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  defaultRequestDiagnosticTurn,
  DIAGNOSTIC_TURN_TIMEOUT_MS,
  DiagnosticCoachRequestError,
} from "./diagnostic-coach-client";
import type { DiagnosticTurnRequest } from "./goals.schemas";

const samplePayload: DiagnosticTurnRequest = {
  messages: [{ role: "user", content: "I want to learn TypeScript" }],
  draft: {
    weeklyMinutes: 120,
    timezone: "UTC",
  },
  locale: "en",
};

describe("defaultRequestDiagnosticTurn", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("passes an AbortSignal with the default 30s timeout to fetch", async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          reply: "Great! What target date do you have in mind?",
          draftUpdates: { outcome: "Master TypeScript type system" },
          readyToConfirm: false,
          meta: {
            provider: "openai",
            model: "gpt-4o-mini",
            durationMs: 42,
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await defaultRequestDiagnosticTurn(samplePayload);

    expect(timeoutSpy).toHaveBeenCalledWith(DIAGNOSTIC_TURN_TIMEOUT_MS);
    expect(DIAGNOSTIC_TURN_TIMEOUT_MS).toBe(30_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(result.reply).toBe("Great! What target date do you have in mind?");
  });

  it("maps AbortError and TimeoutError rejections into NETWORK errors", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(
        new DOMException("The operation was aborted.", "AbortError"),
      )
      .mockRejectedValueOnce(
        new DOMException("The operation timed out.", "TimeoutError"),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      defaultRequestDiagnosticTurn(samplePayload),
    ).rejects.toMatchObject({
      name: "DiagnosticCoachRequestError",
      errorCode: "NETWORK",
    });

    await expect(
      defaultRequestDiagnosticTurn(samplePayload),
    ).rejects.toMatchObject({
      name: "DiagnosticCoachRequestError",
      errorCode: "NETWORK",
    });
  });

  it("aborts stalled requests after timeoutMs and throws NETWORK", async () => {
    const fetchMock = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => {
              reject(init.signal?.reason);
            },
            { once: true },
          );
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      defaultRequestDiagnosticTurn(samplePayload, { timeoutMs: 5 }),
    ).rejects.toThrowError(new DiagnosticCoachRequestError("NETWORK"));
  });

  it("maps 503 responses to AI_UNAVAILABLE", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: false, errorCode: "AI_UNAVAILABLE" }), {
        status: 503,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      defaultRequestDiagnosticTurn(samplePayload),
    ).rejects.toMatchObject({
      name: "DiagnosticCoachRequestError",
      errorCode: "AI_UNAVAILABLE",
    });
  });
});
