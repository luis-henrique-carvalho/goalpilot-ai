"use server";

import { revalidatePath } from "next/cache";
import { hasActiveProSubscription } from "@/features/billing/server/billing-queries.server";
import { z } from "zod";
import { approveRoadmapForUser } from "@/features/roadmap/server/roadmap-approval.server";
import { copyActiveRoadmapForUser } from "@/features/roadmap/server/roadmap-copy.server";
import {
  roadmapContentSchema,
  roadmapGenerationInputSchema,
  type RoadmapContent,
} from "@/features/roadmap/roadmap.schemas";
import {
  saveRoadmapProposalForUser,
  setMasteredTopicForUser,
} from "./roadmap-editing.server";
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

type EditResult =
  | { ok: true }
  | {
      ok: false;
      errorCode:
        | "UNAUTHORIZED"
        | "FORBIDDEN"
        | "INVALID_INPUT"
        | "NOT_FOUND"
        | "NOT_READY"
        | "GENERIC";
    };

export async function saveRoadmapProposalAction(input: {
  goalId: string;
  proposalId: string;
  content: RoadmapContent;
}): Promise<EditResult> {
  const session = await getCurrentSession();
  if (!session) return { ok: false, errorCode: "UNAUTHORIZED" };
  if (!(await hasActiveProSubscription(session.user.id)))
    return { ok: false, errorCode: "FORBIDDEN" };
  const parsed = z
    .object({
      goalId: z.string().trim().min(1).max(200),
      proposalId: z.string().trim().min(1).max(200),
      content: roadmapContentSchema,
    })
    .safeParse(input);
  if (!parsed.success) return { ok: false, errorCode: "INVALID_INPUT" };
  try {
    await saveRoadmapProposalForUser({
      userId: session.user.id,
      ...parsed.data,
    });
    revalidatePath("/[locale]/goals/[goalId]/roadmap", "page");
    return { ok: true };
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
      "Failed to save roadmap draft",
    );
    return { ok: false, errorCode: "GENERIC" };
  }
}

export async function setMasteredTopicAction(input: {
  goalId: string;
  topic: string;
  mastered: boolean;
}): Promise<EditResult> {
  const session = await getCurrentSession();
  if (!session) return { ok: false, errorCode: "UNAUTHORIZED" };
  if (!(await hasActiveProSubscription(session.user.id)))
    return { ok: false, errorCode: "FORBIDDEN" };
  const parsed = z
    .object({
      goalId: z.string().trim().min(1).max(200),
      topic: z.string().trim().min(1).max(2000),
      mastered: z.boolean(),
    })
    .safeParse(input);
  if (!parsed.success) return { ok: false, errorCode: "INVALID_INPUT" };
  try {
    await setMasteredTopicForUser({ userId: session.user.id, ...parsed.data });
    revalidatePath("/[locale]/goals/[goalId]/roadmap", "page");
    return { ok: true };
  } catch (error) {
    if (error instanceof RoadmapError && error.code === "NOT_FOUND")
      return { ok: false, errorCode: error.code };
    logger.error(
      {
        userId: session.user.id,
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Failed to update mastered topic",
    );
    return { ok: false, errorCode: "GENERIC" };
  }
}

export async function copyActiveRoadmapAction(input: {
  goalId: string;
}): Promise<
  | { ok: true; proposalId: string; removedPastChallenges: boolean }
  | {
      ok: false;
      errorCode:
        | "UNAUTHORIZED"
        | "FORBIDDEN"
        | "INVALID_INPUT"
        | "NOT_FOUND"
        | "GENERIC";
    }
> {
  const session = await getCurrentSession();
  if (!session) return { ok: false, errorCode: "UNAUTHORIZED" };
  if (!(await hasActiveProSubscription(session.user.id)))
    return { ok: false, errorCode: "FORBIDDEN" };
  const parsed = z
    .object({ goalId: z.string().trim().min(1).max(200) })
    .safeParse(input);
  if (!parsed.success) return { ok: false, errorCode: "INVALID_INPUT" };
  try {
    const result = await copyActiveRoadmapForUser({
      userId: session.user.id,
      goalId: parsed.data.goalId,
    });
    revalidatePath("/[locale]/goals/[goalId]/roadmap", "page");
    return { ok: true, ...result };
  } catch (error) {
    if (error instanceof RoadmapError && error.code === "NOT_FOUND")
      return { ok: false, errorCode: "NOT_FOUND" };
    logger.error(
      {
        userId: session.user.id,
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Failed to copy active roadmap",
    );
    return { ok: false, errorCode: "GENERIC" };
  }
}
