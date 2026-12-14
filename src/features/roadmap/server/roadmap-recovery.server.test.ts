import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/inngest/client", () => ({
  inngest: {
    createFunction: (_options: unknown, _trigger: unknown, handler: unknown) =>
      handler,
  },
}));
vi.mock("@/features/roadmap/server/roadmap.server", () => ({
  getStalePendingRoadmaps: vi.fn(),
}));

import { getStalePendingRoadmaps } from "./roadmap.server";
import { recoverPendingRoadmapsJob } from "./roadmap-recovery.server";

const run = recoverPendingRoadmapsJob as unknown as (
  args: unknown,
) => Promise<unknown>;

describe("roadmap publication recovery", () => {
  beforeEach(() => vi.clearAllMocks());

  it("re-enqueues a saved proposal when the initial publisher disappeared", async () => {
    vi.mocked(getStalePendingRoadmaps).mockResolvedValue([
      { id: "proposal", userId: "learner" },
    ]);
    const sendEvent = vi.fn();
    const step = {
      run: async (_name: string, operation: () => Promise<unknown>) =>
        operation(),
      sendEvent,
    };
    await run({ step });
    expect(sendEvent).toHaveBeenCalledWith("recover-roadmaps-0", [
      {
        id: "roadmap-proposal",
        name: "app/roadmap.generate",
        data: { userId: "learner", proposalId: "proposal" },
      },
    ]);
  });
});
