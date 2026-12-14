import "server-only";

import { inngest } from "@/lib/inngest/client";
import { getStalePendingRoadmaps } from "./roadmap.server";

/** Recover requests persisted before their publisher could enqueue the job. */
export const recoverPendingRoadmapsJob = inngest.createFunction(
  { id: "recover-pending-learning-roadmaps", name: "Recover Pending Roadmaps" },
  { cron: "*/2 * * * *" },
  async ({ step }) => {
    const pending = await step.run("find-stale-pending", () =>
      getStalePendingRoadmaps({ olderThan: new Date(Date.now() - 2 * 60_000) }),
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
    return { requeued: pending.length };
  },
);
