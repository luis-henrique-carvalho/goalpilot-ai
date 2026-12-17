import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/inngest/client", () => ({
  inngest: {
    createFunction: (_options: unknown, _trigger: unknown, handler: unknown) =>
      handler,
  },
}));
vi.mock("@/lib/observability/logger.server", () => ({
  logger: {
    warn: vi.fn(),
  },
}));
vi.mock("@/features/roadmap/server/roadmap.server", () => ({
  failStalePendingRoadmaps: vi.fn(),
  getStalePendingRoadmaps: vi.fn(),
}));

import { logger } from "@/lib/observability/logger.server";
import {
  failStalePendingRoadmaps,
  getStalePendingRoadmaps,
} from "./roadmap.server";
import { recoverPendingRoadmapsJob } from "./roadmap-recovery.server";

const run = recoverPendingRoadmapsJob as unknown as (
  args: unknown,
) => Promise<unknown>;

describe("roadmap publication recovery", () => {
  beforeEach(() => vi.clearAllMocks());

  it("re-enqueues a saved proposal when the initial publisher disappeared", async () => {
    vi.mocked(failStalePendingRoadmaps).mockResolvedValue([]);
    vi.mocked(getStalePendingRoadmaps).mockResolvedValue([
      { id: "proposal", userId: "learner" },
    ]);
    const sendEvent = vi.fn();
    const step = {
      run: async (_name: string, operation: () => Promise<unknown>) =>
        operation(),
      sendEvent,
    };
    const result = await run({ step });
    expect(result).toEqual({ failed: 0, requeued: 1 });
    expect(sendEvent).toHaveBeenCalledWith("recover-roadmaps-0", [
      {
        id: "roadmap-proposal",
        name: "app/roadmap.generate",
        data: { userId: "learner", proposalId: "proposal" },
      },
    ]);
  });

  it("marks abandoned pending proposals as failed before looking for recent stale items", async () => {
    vi.mocked(failStalePendingRoadmaps).mockResolvedValue([
      { id: "abandoned-1", userId: "learner-1" },
    ]);
    vi.mocked(getStalePendingRoadmaps).mockResolvedValue([]);
    const sendEvent = vi.fn();
    const step = {
      run: async (_name: string, operation: () => Promise<unknown>) =>
        operation(),
      sendEvent,
    };

    const result = await run({ step });
    expect(result).toEqual({ failed: 1, requeued: 0 });
    expect(sendEvent).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith(
      { failedCount: 1, proposalIds: ["abandoned-1"] },
      "Marked abandoned pending roadmap proposals as failed",
    );
  });
});
