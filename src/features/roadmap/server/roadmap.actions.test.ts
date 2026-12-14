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
vi.mock("@/features/roadmap/server/roadmap-editing.server", () => ({
  saveRoadmapProposalForUser: vi.fn(),
  setMasteredTopicForUser: vi.fn(),
}));
vi.mock("@/features/roadmap/server/roadmap-approval.server", () => ({
  approveRoadmapForUser: vi.fn(),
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
vi.mock("@/features/roadmap/server/roadmap-copy.server", () => ({
  copyActiveRoadmapForUser: vi.fn(),
}));
import { copyActiveRoadmapForUser } from "@/features/roadmap/server/roadmap-copy.server";
import { getCurrentSession } from "@/lib/auth/session.server";
import { hasActiveProSubscription } from "@/features/billing/server/billing-queries.server";
import {
  createRoadmapProposalForUser,
  failRoadmapProposal,
  RoadmapError,
} from "@/features/roadmap/server/roadmap.server";
import { inngest } from "@/lib/inngest/client";
import { approveRoadmapForUser } from "@/features/roadmap/server/roadmap-approval.server";
import {
  approveRoadmapAction,
  copyActiveRoadmapAction,
  generateRoadmapAction,
  saveRoadmapProposalAction,
  setMasteredTopicAction,
} from "./roadmap.actions";
import {
  saveRoadmapProposalForUser,
  setMasteredTopicForUser,
} from "./roadmap-editing.server";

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
});

describe("roadmap draft and mastery actions", () => {
  const content = {
    milestones: [
      {
        id: "m1",
        title: "Speaking",
        description: "Present",
        targetDate: "2099-01-01",
        topics: ["Introductions"],
      },
    ],
    challenges: [],
  };
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getCurrentSession).mockResolvedValue({
      user: { id: "learner" },
    } as never);
    vi.mocked(hasActiveProSubscription).mockResolvedValue(true);
  });
  it("rejects edits and declarations without an authenticated active subscriber", async () => {
    vi.mocked(getCurrentSession).mockResolvedValueOnce(null);
    expect(
      await saveRoadmapProposalAction({
        goalId: "goal",
        proposalId: "p",
        content,
      }),
    ).toEqual({ ok: false, errorCode: "UNAUTHORIZED" });
    vi.mocked(hasActiveProSubscription).mockResolvedValueOnce(false);
    expect(
      await setMasteredTopicAction({
        goalId: "goal",
        topic: "Speaking",
        mastered: true,
      }),
    ).toEqual({ ok: false, errorCode: "FORBIDDEN" });
    expect(saveRoadmapProposalForUser).not.toHaveBeenCalled();
    expect(setMasteredTopicForUser).not.toHaveBeenCalled();
  });
  it("passes session owner to draft edits and propagates ownership failures", async () => {
    vi.mocked(saveRoadmapProposalForUser).mockRejectedValueOnce(
      new RoadmapError("NOT_FOUND", "Missing"),
    );
    expect(
      await saveRoadmapProposalAction({
        goalId: "goal",
        proposalId: "p",
        content,
      }),
    ).toEqual({ ok: false, errorCode: "NOT_FOUND" });
    expect(saveRoadmapProposalForUser).toHaveBeenCalledWith({
      userId: "learner",
      goalId: "goal",
      proposalId: "p",
      content,
    });
  });
  it("updates a mastery declaration without enqueuing inference", async () => {
    expect(
      await setMasteredTopicAction({
        goalId: "goal",
        topic: "Introductions",
        mastered: true,
      }),
    ).toEqual({ ok: true });
    expect(setMasteredTopicForUser).toHaveBeenCalledWith({
      userId: "learner",
      goalId: "goal",
      topic: "Introductions",
      mastered: true,
    });
    expect(inngest.send).not.toHaveBeenCalled();
  });
});

describe("copyActiveRoadmapAction", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getCurrentSession).mockResolvedValue({
      user: { id: "learner" },
    } as never);
    vi.mocked(hasActiveProSubscription).mockResolvedValue(true);
  });
  it("rejects unauthenticated and inactive users", async () => {
    vi.mocked(getCurrentSession).mockResolvedValueOnce(null);
    expect(await copyActiveRoadmapAction({ goalId: "goal" })).toEqual({
      ok: false,
      errorCode: "UNAUTHORIZED",
    });
    vi.mocked(hasActiveProSubscription).mockResolvedValueOnce(false);
    expect(await copyActiveRoadmapAction({ goalId: "goal" })).toEqual({
      ok: false,
      errorCode: "FORBIDDEN",
    });
    expect(copyActiveRoadmapForUser).not.toHaveBeenCalled();
  });
  it("creates a draft for the authenticated owner without enqueuing AI", async () => {
    vi.mocked(copyActiveRoadmapForUser).mockResolvedValue({
      proposalId: "new",
      removedPastChallenges: true,
    });
    expect(await copyActiveRoadmapAction({ goalId: "goal" })).toEqual({
      ok: true,
      proposalId: "new",
      removedPastChallenges: true,
    });
    expect(copyActiveRoadmapForUser).toHaveBeenCalledWith({
      userId: "learner",
      goalId: "goal",
    });
    expect(inngest.send).not.toHaveBeenCalled();
  });
  it("rejects invalid input and preserves missing owner errors", async () => {
    expect(await copyActiveRoadmapAction({ goalId: " " })).toEqual({
      ok: false,
      errorCode: "INVALID_INPUT",
    });
    vi.mocked(copyActiveRoadmapForUser).mockRejectedValueOnce(
      new RoadmapError("NOT_FOUND", "Missing"),
    );
    expect(await copyActiveRoadmapAction({ goalId: "goal" })).toEqual({
      ok: false,
      errorCode: "NOT_FOUND",
    });
  });
});
