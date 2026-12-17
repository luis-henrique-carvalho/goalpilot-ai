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
vi.mock("@/features/roadmap/server/roadmap-approval.server", () => ({
  approveRoadmapForUser: vi.fn(),
}));
vi.mock("@/features/roadmap/server/roadmap-jit.server", () => ({
  ensureChallengeDetailForUser: vi.fn(),
}));
vi.mock("@/features/roadmap/server/roadmap.server", () => ({
  createRoadmapProposalForUser: vi.fn(),
  failRoadmapProposal: vi.fn(),
  completeSessionForUser: vi.fn(),
  recordFinalProofForUser: vi.fn(),
  RoadmapError: class RoadmapError extends Error {
    constructor(public readonly code: string) {
      super(code);
    }
  },
}));
import { revalidatePath } from "next/cache";
import { getCurrentSession } from "@/lib/auth/session.server";
import { hasActiveProSubscription } from "@/features/billing/server/billing-queries.server";
import {
  completeSessionForUser,
  createRoadmapProposalForUser,
  failRoadmapProposal,
  recordFinalProofForUser,
  RoadmapError,
} from "@/features/roadmap/server/roadmap.server";
import { inngest } from "@/lib/inngest/client";
import { approveRoadmapForUser } from "@/features/roadmap/server/roadmap-approval.server";
import { ensureChallengeDetailForUser } from "@/features/roadmap/server/roadmap-jit.server";
import {
  approveRoadmapAction,
  completeSessionAction,
  ensureSessionDetailAction,
  generateRoadmapAction,
  recordFinalProofAction,
} from "./roadmap.actions";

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
  it("publishes with a stable event ID for recovery deduplication", async () => {
    vi.mocked(createRoadmapProposalForUser).mockResolvedValueOnce("proposal");
    expect(await generateRoadmapAction(input)).toEqual({ ok: true });
    expect(inngest.send).toHaveBeenCalledWith({
      id: "roadmap-proposal",
      name: "app/roadmap.generate",
      data: { userId: "learner", proposalId: "proposal" },
    });
    expect(revalidatePath).toHaveBeenCalledWith(
      "/[locale]/goals/[goalId]/roadmap",
      "page",
    );
    expect(revalidatePath).toHaveBeenCalledWith("/[locale]/goals", "page");
    expect(revalidatePath).toHaveBeenCalledWith("/[locale]/dashboard", "page");
  });
  it("preserves NOT_READY when an active roadmap is already locked without scheduling work", async () => {
    vi.mocked(createRoadmapProposalForUser).mockRejectedValueOnce(
      new RoadmapError("NOT_READY", "Active roadmap is already locked"),
    );
    expect(await generateRoadmapAction(input)).toEqual({
      ok: false,
      errorCode: "NOT_READY",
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

describe("approveRoadmapAction", () => {
  const input = { goalId: "goal", proposalId: "proposal" };
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getCurrentSession).mockResolvedValue({
      user: { id: "learner" },
    } as never);
    vi.mocked(hasActiveProSubscription).mockResolvedValue(true);
  });
  it("requires an authenticated active subscriber", async () => {
    vi.mocked(getCurrentSession).mockResolvedValueOnce(null);
    expect(await approveRoadmapAction(input)).toEqual({
      ok: false,
      errorCode: "UNAUTHORIZED",
    });
    vi.mocked(hasActiveProSubscription).mockResolvedValueOnce(false);
    expect(await approveRoadmapAction(input)).toEqual({
      ok: false,
      errorCode: "FORBIDDEN",
    });
    expect(approveRoadmapForUser).not.toHaveBeenCalled();
  });
  it("passes the server session owner and preserves capacity errors", async () => {
    vi.mocked(approveRoadmapForUser).mockRejectedValueOnce(
      new RoadmapError("CAPACITY_EXCEEDED", "Too much"),
    );
    expect(await approveRoadmapAction(input)).toEqual({
      ok: false,
      errorCode: "CAPACITY_EXCEEDED",
    });
    expect(approveRoadmapForUser).toHaveBeenCalledWith({
      userId: "learner",
      ...input,
    });
  });
  it("revalidates roadmap, goals, and dashboard pages after approving a roadmap", async () => {
    vi.mocked(approveRoadmapForUser).mockResolvedValueOnce(undefined);
    expect(await approveRoadmapAction(input)).toEqual({ ok: true });
    expect(revalidatePath).toHaveBeenCalledWith(
      "/[locale]/goals/[goalId]/roadmap",
      "page",
    );
    expect(revalidatePath).toHaveBeenCalledWith("/[locale]/goals", "page");
    expect(revalidatePath).toHaveBeenCalledWith("/[locale]/dashboard", "page");
  });
});

describe("completeSessionAction and recordFinalProofAction", () => {
  const challengeId = "11111111-1111-4111-8111-111111111111";
  const mockProposal = {
    id: "prop-1",
    goalId: "goal",
    status: "completed" as const,
    isActive: true,
    weekStart: "2026-12-14",
    timezone: "UTC",
    progressDayIndex: 1,
    finalProofTaken: false,
    finalProofScore: null,
    milestones: [],
    challenges: [],
  };

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getCurrentSession).mockResolvedValue({
      user: { id: "learner" },
    } as never);
    vi.mocked(hasActiveProSubscription).mockResolvedValue(true);
  });

  it("rejects unauthenticated and non-Pro users on session completion and final proof", async () => {
    vi.mocked(getCurrentSession).mockResolvedValueOnce(null);
    expect(
      await completeSessionAction({ goalId: "goal", challengeId }),
    ).toEqual({ ok: false, errorCode: "UNAUTHORIZED" });

    vi.mocked(hasActiveProSubscription).mockResolvedValueOnce(false);
    expect(await recordFinalProofAction({ goalId: "goal", score: 80 })).toEqual(
      { ok: false, errorCode: "FORBIDDEN" },
    );

    expect(completeSessionForUser).not.toHaveBeenCalled();
    expect(recordFinalProofForUser).not.toHaveBeenCalled();
  });

  it("validates inputs and delegates session completion to completeSessionForUser", async () => {
    expect(
      await completeSessionAction({ goalId: "goal", challengeId: "invalid" }),
    ).toEqual({ ok: false, errorCode: "INVALID_INPUT" });

    vi.mocked(completeSessionForUser).mockResolvedValueOnce(mockProposal);
    expect(
      await completeSessionAction({
        goalId: "goal",
        challengeId,
        note: "  Good drill  ",
      }),
    ).toEqual({ ok: true, proposal: mockProposal });

    expect(completeSessionForUser).toHaveBeenCalledWith({
      userId: "learner",
      goalId: "goal",
      challengeId,
      note: "Good drill",
    });

    vi.mocked(completeSessionForUser).mockRejectedValueOnce(
      new RoadmapError("NOT_FOUND", "Missing"),
    );
    expect(
      await completeSessionAction({ goalId: "goal", challengeId }),
    ).toEqual({ ok: false, errorCode: "NOT_FOUND" });
  });

  it("validates score bounds and preserves NOT_READY errors on recordFinalProofAction", async () => {
    expect(
      await recordFinalProofAction({ goalId: "goal", score: 120 }),
    ).toEqual({ ok: false, errorCode: "INVALID_INPUT" });

    vi.mocked(recordFinalProofForUser).mockRejectedValueOnce(
      new RoadmapError("NOT_READY", "Sessions incomplete"),
    );
    expect(await recordFinalProofAction({ goalId: "goal", score: 92 })).toEqual(
      { ok: false, errorCode: "NOT_READY" },
    );

    vi.mocked(recordFinalProofForUser).mockResolvedValueOnce({
      ...mockProposal,
      finalProofTaken: true,
      finalProofScore: 92,
    });
    expect(await recordFinalProofAction({ goalId: "goal", score: 92 })).toEqual(
      {
        ok: true,
        proposal: {
          ...mockProposal,
          finalProofTaken: true,
          finalProofScore: 92,
        },
      },
    );
  });

  it("enforces auth, Pro check, input validation, and error preservation on ensureSessionDetailAction", async () => {
    vi.mocked(getCurrentSession).mockResolvedValueOnce(null);
    expect(
      await ensureSessionDetailAction({ goalId: "goal", challengeId }),
    ).toEqual({ ok: false, errorCode: "UNAUTHORIZED" });

    vi.mocked(hasActiveProSubscription).mockResolvedValueOnce(false);
    expect(
      await ensureSessionDetailAction({ goalId: "goal", challengeId }),
    ).toEqual({ ok: false, errorCode: "FORBIDDEN" });

    expect(
      await ensureSessionDetailAction({
        goalId: "goal",
        challengeId: "bad-uuid",
      }),
    ).toEqual({ ok: false, errorCode: "INVALID_INPUT" });

    const enrichedChallenge = {
      id: challengeId,
      milestoneId: "m1",
      title: "JIT Challenge",
      date: "2027-01-18",
      durationMinutes: 45,
      instructions: "Complete drill",
      completionCriterion: "Passes checks",
      jitGenerated: true,
    };
    vi.mocked(ensureChallengeDetailForUser).mockResolvedValueOnce(
      enrichedChallenge,
    );
    expect(
      await ensureSessionDetailAction({ goalId: "goal", challengeId }),
    ).toEqual({ ok: true, challenge: enrichedChallenge });
    expect(revalidatePath).toHaveBeenCalledWith("/[locale]/dashboard", "page");
    expect(ensureChallengeDetailForUser).toHaveBeenCalledWith({
      userId: "learner",
      goalId: "goal",
      challengeId,
    });

    vi.mocked(ensureChallengeDetailForUser).mockRejectedValueOnce(
      new RoadmapError("NOT_READY", "Pending proposal"),
    );
    expect(
      await ensureSessionDetailAction({ goalId: "goal", challengeId }),
    ).toEqual({ ok: false, errorCode: "NOT_READY" });
  });
});
