"use server";

import { revalidatePath } from "next/cache";
import { hasActiveProSubscription } from "@/features/billing/server/billing-queries.server";
import { z } from "zod";
import { approveRoadmapForUser } from "@/features/roadmap/server/roadmap-approval.server";
import {
  completeSessionInputSchema,
  recordFinalProofInputSchema,
  roadmapGenerationInputSchema,
  type RoadmapContent,
  type RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";
import { ensureChallengeDetailForUser } from "@/features/roadmap/server/roadmap-jit.server";
import {
  completeSessionForUser,
  createRoadmapProposalForUser,
  failRoadmapProposal,
  recordFinalProofForUser,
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
      id: `roadmap-${proposalId}`,
      name: "app/roadmap.generate",
      data: { userId: session.user.id, proposalId },
    });
    revalidatePath("/[locale]/goals/[goalId]/roadmap", "page");
    return { ok: true };
  } catch (error) {
    if (proposalId)
      await failRoadmapProposal({ userId: session.user.id, proposalId });
    if (
      error instanceof RoadmapError &&
      (error.code === "NOT_FOUND" || error.code === "IN_PROGRESS")
    )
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

export async function approveRoadmapAction(input: {
  goalId: string;
  proposalId: string;
}): Promise<
  | { ok: true }
  | {
      ok: false;
      errorCode:
        | "UNAUTHORIZED"
        | "FORBIDDEN"
        | "INVALID_INPUT"
        | "NOT_FOUND"
        | "NOT_READY"
        | "STALE_WEEK"
        | "INVALID_ROADMAP"
        | "CAPACITY_EXCEEDED"
        | "GENERIC";
    }
> {
  const session = await getCurrentSession();
  if (!session) return { ok: false, errorCode: "UNAUTHORIZED" };
  if (!(await hasActiveProSubscription(session.user.id)))
    return { ok: false, errorCode: "FORBIDDEN" };
  const parsed = z
    .object({
      goalId: z.string().trim().min(1).max(200),
      proposalId: z.string().trim().min(1).max(200),
    })
    .safeParse(input);
  if (!parsed.success) return { ok: false, errorCode: "INVALID_INPUT" };
  try {
    await approveRoadmapForUser({ userId: session.user.id, ...parsed.data });
    revalidatePath("/[locale]/goals/[goalId]/roadmap", "page");
    return { ok: true };
  } catch (error) {
    if (error instanceof RoadmapError && error.code !== "IN_PROGRESS")
      return { ok: false, errorCode: error.code };
    logger.error(
      {
        userId: session.user.id,
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Failed to approve roadmap",
    );
    return { ok: false, errorCode: "GENERIC" };
  }
}

type ExecutionResult =
  | { ok: true; proposal: RoadmapProposalDTO }
  | {
      ok: false;
      errorCode:
        | "UNAUTHORIZED"
        | "FORBIDDEN"
        | "INVALID_INPUT"
        | "NOT_FOUND"
        | "NOT_READY"
        | "INVALID_ROADMAP"
        | "GENERIC";
    };

export async function completeSessionAction(input: {
  goalId: string;
  challengeId: string;
  note?: string;
}): Promise<ExecutionResult> {
  const session = await getCurrentSession();
  if (!session) return { ok: false, errorCode: "UNAUTHORIZED" };
  if (!(await hasActiveProSubscription(session.user.id)))
    return { ok: false, errorCode: "FORBIDDEN" };
  const parsed = completeSessionInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errorCode: "INVALID_INPUT" };
  try {
    const proposal = await completeSessionForUser({
      userId: session.user.id,
      ...parsed.data,
    });
    revalidatePath("/[locale]/goals/[goalId]/roadmap", "page");
    revalidatePath("/[locale]/goals", "page");
    revalidatePath("/[locale]/dashboard", "page");
    return { ok: true, proposal };
  } catch (error) {
    if (
      error instanceof RoadmapError &&
      (error.code === "NOT_FOUND" || error.code === "NOT_READY")
    )
      return { ok: false, errorCode: error.code };
    logger.error(
      {
        userId: session.user.id,
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Failed to complete roadmap session",
    );
    return { ok: false, errorCode: "GENERIC" };
  }
}

export async function recordFinalProofAction(input: {
  goalId: string;
  score: number;
}): Promise<ExecutionResult> {
  const session = await getCurrentSession();
  if (!session) return { ok: false, errorCode: "UNAUTHORIZED" };
  if (!(await hasActiveProSubscription(session.user.id)))
    return { ok: false, errorCode: "FORBIDDEN" };
  const parsed = recordFinalProofInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errorCode: "INVALID_INPUT" };
  try {
    const proposal = await recordFinalProofForUser({
      userId: session.user.id,
      ...parsed.data,
    });
    revalidatePath("/[locale]/goals/[goalId]/roadmap", "page");
    revalidatePath("/[locale]/goals", "page");
    revalidatePath("/[locale]/dashboard", "page");
    return { ok: true, proposal };
  } catch (error) {
    if (
      error instanceof RoadmapError &&
      (error.code === "NOT_FOUND" ||
        error.code === "NOT_READY" ||
        error.code === "INVALID_ROADMAP")
    )
      return { ok: false, errorCode: error.code };
    logger.error(
      {
        userId: session.user.id,
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Failed to record final goal proof",
    );
    return { ok: false, errorCode: "GENERIC" };
  }
}

const ensureSessionDetailInputSchema = z.object({
  goalId: z.string().trim().min(1).max(200),
  challengeId: z.string().trim().uuid(),
});

type EnsureSessionDetailResult =
  | { ok: true; challenge: RoadmapContent["challenges"][number] }
  | {
      ok: false;
      errorCode:
        | "UNAUTHORIZED"
        | "FORBIDDEN"
        | "INVALID_INPUT"
        | "NOT_FOUND"
        | "NOT_READY"
        | "INVALID_ROADMAP"
        | "GENERIC";
    };

export async function ensureSessionDetailAction(input: {
  goalId: string;
  challengeId: string;
}): Promise<EnsureSessionDetailResult> {
  const session = await getCurrentSession();
  if (!session) return { ok: false, errorCode: "UNAUTHORIZED" };
  if (!(await hasActiveProSubscription(session.user.id)))
    return { ok: false, errorCode: "FORBIDDEN" };
  const parsed = ensureSessionDetailInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errorCode: "INVALID_INPUT" };
  try {
    const challenge = await ensureChallengeDetailForUser({
      userId: session.user.id,
      ...parsed.data,
    });
    revalidatePath("/[locale]/goals/[goalId]/roadmap", "page");
    revalidatePath("/[locale]/goals", "page");
    return { ok: true, challenge };
  } catch (error) {
    if (
      error instanceof RoadmapError &&
      (error.code === "NOT_FOUND" ||
        error.code === "NOT_READY" ||
        error.code === "INVALID_ROADMAP")
    )
      return { ok: false, errorCode: error.code };
    logger.error(
      {
        userId: session.user.id,
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Failed to enrich session detail",
    );
    return { ok: false, errorCode: "GENERIC" };
  }
}
