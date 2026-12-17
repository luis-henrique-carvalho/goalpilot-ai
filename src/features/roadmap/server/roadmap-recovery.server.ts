import "server-only";

import { inngest } from "@/lib/inngest/client";
import { logger } from "@/lib/observability/logger.server";
import {
  failStalePendingRoadmaps,
  getStalePendingRoadmaps,
} from "./roadmap.server";

const PENDING_RETRY_AGE_MS = 2 * 60_000;
const PENDING_ABANDONMENT_AGE_MS = 10 * 60_000;

/**
 * Recover requests whose initial publisher disappeared, and mark long-stuck
 * pending proposals as failed so crashed/unreachable runs never trap the UI.
 */
export const recoverPendingRoadmapsJob = inngest.createFunction(
  { id: "recover-pending-learning-roadmaps", name: "Recover Pending Roadmaps" },
  { cron: "*/2 * * * *" },
  async ({ step }) => {
    const failed = await step.run("fail-abandoned-pending", () =>
      failStalePendingRoadmaps({
        olderThan: new Date(Date.now() - PENDING_ABANDONMENT_AGE_MS),
      }),
    );

    if (failed.length > 0) {
      logger.warn(
        {
          failedCount: failed.length,
          proposalIds: failed.map((item) => item.id),
        },
        "Marked abandoned pending roadmap proposals as failed",
      );
    }

    const pending = await step.run("find-stale-pending", () =>
      getStalePendingRoadmaps({
        olderThan: new Date(Date.now() - PENDING_RETRY_AGE_MS),
      }),
    );
    for (let index = 0; index < pending.length; index += 100) {
      await step.sendEvent(
        `recover-roadmaps-${index / 100}`,
        pending.slice(index, index + 100).map(({ id, userId }) => ({
          id: `roadmap-${id}`,
          name: "app/roadmap.generate",
          data: { userId, proposalId: id },
        })),
      );
    }
    return { failed: failed.length, requeued: pending.length };
  },
);
