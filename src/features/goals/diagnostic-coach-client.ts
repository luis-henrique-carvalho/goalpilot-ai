import {
  diagnosticTurnResponseSchema,
  type DiagnosticTurnRequest,
  type DiagnosticTurnResponse,
} from "@/features/goals/goals.schemas";

export const DIAGNOSTIC_TURN_TIMEOUT_MS = 30_000;

export interface DiagnosticTurnRequestOptions {
  timeoutMs?: number;
}

export type DiagnosticCoachErrorCode =
  "AI_UNAVAILABLE" | "FORBIDDEN" | "UNAUTHORIZED" | "INVALID_INPUT" | "NETWORK";

export type DiagnosticTurnFetcher = (
  payload: DiagnosticTurnRequest,
) => Promise<DiagnosticTurnResponse>;

/**
 * Typed client-side error thrown when a `/api/diagnostic` turn fails or returns a non-OK status.
 */
export class DiagnosticCoachRequestError extends Error {
  readonly errorCode: DiagnosticCoachErrorCode;

  constructor(errorCode: DiagnosticCoachErrorCode) {
    super(`Diagnostic Coach request failed: ${errorCode}`);
    this.name = "DiagnosticCoachRequestError";
    this.errorCode = errorCode;
  }
}

function resolveResponseErrorCode(
  status: number,
  body: unknown,
): DiagnosticCoachErrorCode {
  if (
    body !== null &&
    typeof body === "object" &&
    "errorCode" in body &&
    typeof body.errorCode === "string"
  ) {
    switch (body.errorCode) {
      case "FORBIDDEN":
      case "UNAUTHORIZED":
      case "INVALID_INPUT":
      case "AI_UNAVAILABLE":
        return body.errorCode;
      default:
        break;
    }
  }

  if (status === 403) {
    return "FORBIDDEN";
  }
  if (status === 401) {
    return "UNAUTHORIZED";
  }
  if (status === 400) {
    return "INVALID_INPUT";
  }
  return "AI_UNAVAILABLE";
}

/**
 * Default browser fetch adapter for `POST /api/diagnostic`.
 */
export async function defaultRequestDiagnosticTurn(
  payload: DiagnosticTurnRequest,
  options?: DiagnosticTurnRequestOptions,
): Promise<DiagnosticTurnResponse> {
  const timeoutMs = options?.timeoutMs ?? DIAGNOSTIC_TURN_TIMEOUT_MS;
  let response: Response;
  try {
    response = await fetch("/api/diagnostic", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new DiagnosticCoachRequestError("NETWORK");
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch (error) {
    if (
      response.ok &&
      error instanceof Error &&
      (error.name === "AbortError" || error.name === "TimeoutError")
    ) {
      throw new DiagnosticCoachRequestError("NETWORK");
    }
    body = null;
  }

  if (!response.ok) {
    throw new DiagnosticCoachRequestError(
      resolveResponseErrorCode(response.status, body),
    );
  }

  const parsed = diagnosticTurnResponseSchema.safeParse(body);
  if (!parsed.success) {
    throw new DiagnosticCoachRequestError("AI_UNAVAILABLE");
  }

  return parsed.data;
}
