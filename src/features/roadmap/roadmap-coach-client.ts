import {
  roadmapContentSchema,
  type RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import type {
  RoadmapCoachRequestBody,
  RoadmapCoachSuccessResponse,
} from "@/features/roadmap/roadmap-coach.schemas";

export const ROADMAP_COACH_CLIENT_TIMEOUT_MS = 35_000;

export type RoadmapCoachClientErrorCode =
  | "FORBIDDEN"
  | "UNAUTHORIZED"
  | "INVALID_INPUT"
  | "NOT_FOUND"
  | "NOT_READY"
  | "INVALID_SCOPE"
  | "CAPACITY_EXCEEDED"
  | "INVALID_ROADMAP"
  | "AI_UNAVAILABLE"
  | "NETWORK";

export class RoadmapCoachRequestError extends Error {
  readonly errorCode: RoadmapCoachClientErrorCode;

  constructor(errorCode: RoadmapCoachClientErrorCode) {
    super(`Roadmap Coach request failed: ${errorCode}`);
    this.name = "RoadmapCoachRequestError";
    this.errorCode = errorCode;
  }
}

function resolveErrorCode(
  status: number,
  body: unknown,
): RoadmapCoachClientErrorCode {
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
      case "NOT_FOUND":
      case "NOT_READY":
      case "INVALID_SCOPE":
      case "CAPACITY_EXCEEDED":
      case "INVALID_ROADMAP":
      case "AI_UNAVAILABLE":
        return body.errorCode;
      default:
        break;
    }
  }

  if (status === 403) return "FORBIDDEN";
  if (status === 401) return "UNAUTHORIZED";
  if (status === 404) return "NOT_FOUND";
  if (status === 400) return "INVALID_INPUT";
  if (status === 422) return "INVALID_ROADMAP";
  return "AI_UNAVAILABLE";
}

function isValidDraftProposal(value: unknown): value is RoadmapProposalDTO {
  if (value === null || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.id !== "string" ||
    typeof candidate.goalId !== "string" ||
    typeof candidate.isActive !== "boolean" ||
    typeof candidate.weekStart !== "string" ||
    typeof candidate.timezone !== "string"
  ) {
    return false;
  }
  return roadmapContentSchema.safeParse(candidate).success;
}

function parseCoachSuccessResponse(
  body: unknown,
): RoadmapCoachSuccessResponse | null {
  if (body === null || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;
  if (
    record.ok !== true ||
    typeof record.reply !== "string" ||
    typeof record.changeSummary !== "string" ||
    !Array.isArray(record.changedNodeIds) ||
    !record.changedNodeIds.every((id) => typeof id === "string")
  ) {
    return null;
  }

  const contentResult = roadmapContentSchema.safeParse(record.proposedContent);
  if (!contentResult.success) return null;

  const draftProposal =
    record.draftProposal === null || record.draftProposal === undefined
      ? null
      : isValidDraftProposal(record.draftProposal)
        ? record.draftProposal
        : undefined;

  if (draftProposal === undefined) return null;

  return {
    ok: true,
    reply: record.reply,
    changeSummary: record.changeSummary,
    changedNodeIds: record.changedNodeIds,
    proposedContent: contentResult.data,
    draftProposal,
  };
}

/**
 * Browser fetch adapter for `POST /api/goals/[goalId]/roadmap/coach`.
 */
export async function requestRoadmapCoachTurn(
  goalId: string,
  payload: RoadmapCoachRequestBody,
  options?: { timeoutMs?: number },
): Promise<RoadmapCoachSuccessResponse> {
  const timeoutMs = options?.timeoutMs ?? ROADMAP_COACH_CLIENT_TIMEOUT_MS;
  let response: Response;
  try {
    response = await fetch(
      `/api/goals/${encodeURIComponent(goalId)}/roadmap/coach`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      },
    );
  } catch {
    throw new RoadmapCoachRequestError("NETWORK");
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
      throw new RoadmapCoachRequestError("NETWORK");
    }
    body = null;
  }

  if (!response.ok) {
    throw new RoadmapCoachRequestError(resolveErrorCode(response.status, body));
  }

  const parsed = parseCoachSuccessResponse(body);
  if (!parsed) {
    throw new RoadmapCoachRequestError("AI_UNAVAILABLE");
  }

  return parsed;
}
