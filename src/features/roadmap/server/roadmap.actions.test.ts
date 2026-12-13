import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session.server", () => ({ getCurrentSession: vi.fn() }));
vi.mock("@/features/billing/server/billing-queries.server", () => ({
  hasActiveProSubscription: vi.fn(),
}));
vi.mock("@/lib/inngest/client", () => ({ inngest: { send: vi.fn() } }));
vi.mock("@/lib/observability/logger.server", () => ({
  logger: { error: vi.fn() },
}));
vi.mock("@/features/roadmap/server/roadmap.server", () => ({
  createRoadmapProposalForUser: vi.fn(),
  failRoadmapProposal: vi.fn(),
  RoadmapError: class RoadmapError extends Error {
    constructor(public readonly code: string) {
      super(code);
    }
  },
}));
import { getCurrentSession } from "@/lib/auth/session.server";
import { hasActiveProSubscription } from "@/features/billing/server/billing-queries.server";
import {
  createRoadmapProposalForUser,
  failRoadmapProposal,
  RoadmapError,
} from "@/features/roadmap/server/roadmap.server";
import { inngest } from "@/lib/inngest/client";
import { generateRoadmapAction } from "./roadmap.actions";

describe("generateRoadmapAction", () => {
  const input = { goalId: "goal", locale: "en" as const };
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getCurrentSession).mockResolvedValue({
      user: { id: "learner" },
    } as never);
    vi.mocked(hasActiveProSubscription).mockResolvedValue(true);
  });
  it("rejects missing authentication and inactive subscriptions", async () => {
    vi.mocked(getCurrentSession).mockResolvedValueOnce(null);
    expect(await generateRoadmapAction(input)).toEqual({
      ok: false,
      errorCode: "UNAUTHORIZED",
    });
    vi.mocked(hasActiveProSubscription).mockResolvedValueOnce(false);
    expect(await generateRoadmapAction(input)).toEqual({
      ok: false,
      errorCode: "FORBIDDEN",
    });
    expect(createRoadmapProposalForUser).not.toHaveBeenCalled();
  });
  it("checks ownership and reports missing goal without scheduling work", async () => {
    vi.mocked(createRoadmapProposalForUser).mockRejectedValueOnce(
      new RoadmapError("NOT_FOUND", "Missing goal"),
    );
    expect(await generateRoadmapAction(input)).toEqual({
      ok: false,
      errorCode: "NOT_FOUND",
    });
    expect(inngest.send).not.toHaveBeenCalled();
  });
  it("marks the pending proposal failed when the queue is unavailable", async () => {
    vi.mocked(createRoadmapProposalForUser).mockResolvedValueOnce("proposal");
    vi.mocked(inngest.send).mockRejectedValueOnce(new Error("unavailable"));
    expect(await generateRoadmapAction(input)).toEqual({
      ok: false,
      errorCode: "GENERIC",
    });
    expect(failRoadmapProposal).toHaveBeenCalledWith({
      userId: "learner",
      proposalId: "proposal",
    });
  });
});
