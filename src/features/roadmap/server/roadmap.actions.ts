"use server";

import { revalidatePath } from "next/cache";
import { hasActiveProSubscription } from "@/features/billing/server/billing-queries.server";
import { roadmapGenerationInputSchema } from "@/features/roadmap/roadmap.schemas";
import {
  createRoadmapProposalForUser,
  failRoadmapProposal,
  RoadmapError,
} from "@/features/roadmap/server/roadmap.server";
import { getCurrentSession } from "@/lib/auth/session.server";
import { inngest } from "@/lib/inngest/client";
import { logger } from "@/lib/observability/logger.server";

export async function generateRoadmapAction(input: {
  goalId: string;
  locale: "en" | "pt-BR";
}): Promise<
  | { ok: true }
  | {
      ok: false;
      errorCode:
        | "UNAUTHORIZED"
        | "FORBIDDEN"
        | "NOT_FOUND"
        | "INVALID_INPUT"
        | "IN_PROGRESS"
        | "GENERIC";
    }
> {
  const session = await getCurrentSession();
  if (!session) return { ok: false, errorCode: "UNAUTHORIZED" };
  if (!(await hasActiveProSubscription(session.user.id)))
    return { ok: false, errorCode: "FORBIDDEN" };
  const parsed = roadmapGenerationInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errorCode: "INVALID_INPUT" };
  let proposalId: string | undefined;
  try {
    proposalId = await createRoadmapProposalForUser({
      userId: session.user.id,
      ...parsed.data,
    });
    await inngest.send({
      name: "app/roadmap.generate",
      data: { userId: session.user.id, proposalId },
    });
    revalidatePath("/[locale]/goals/[goalId]/roadmap", "page");
    return { ok: true };
  } catch (error) {
    if (proposalId)
      await failRoadmapProposal({ userId: session.user.id, proposalId });
    if (error instanceof RoadmapError)
      return { ok: false, errorCode: error.code };
    logger.error(
      {
        userId: session.user.id,
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Failed to queue roadmap generation",
    );
    return { ok: false, errorCode: "GENERIC" };
  }
}
