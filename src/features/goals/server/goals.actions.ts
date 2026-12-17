"use server";

import { revalidatePath } from "next/cache";
import { hasActiveProSubscription } from "@/features/billing/server/billing-queries.server";
import {
  createLearningGoalInputSchema,
  deleteLearningGoalInputSchema,
  resolveGoalValidationErrorCode,
  suggestGoalCriterionInputSchema,
  updateLearningGoalInputSchema,
  type CreateLearningGoalInput,
  type DeleteLearningGoalInput,
  type DiagnosticLocale,
  type LearningGoalDTO,
  type StudyScheduleDTO,
  type SuggestGoalCriterionInput,
  type UpdateLearningGoalInput,
} from "@/features/goals/goals.schemas";
import { suggestGoalCriterionWithAi } from "@/features/goals/server/goal-suggestion.server";
import {
  createLearningGoalForUser,
  deleteLearningGoalForUser,
  GoalsError,
  updateLearningGoalForUser,
  type GoalsErrorCode,
} from "@/features/goals/server/goals.server";
import {
  createRoadmapProposalForUser,
  failRoadmapProposal,
} from "@/features/roadmap/server/roadmap.server";
import { getCurrentSession } from "@/lib/auth/session.server";
import { inngest } from "@/lib/inngest/client";
import { runServerActionWithCorrelation } from "@/lib/observability/context.server";
import { reportServerError } from "@/lib/observability/error-reporter.server";
import { logger } from "@/lib/observability/logger.server";

export type GoalsActionErrorCode =
  "UNAUTHORIZED" | "FORBIDDEN" | "GENERIC" | GoalsErrorCode;

export type CreateLearningGoalActionResult =
  | { ok: true; goal: LearningGoalDTO }
  | { ok: false; errorCode: GoalsActionErrorCode };

export type SuggestGoalCriterionActionResult =
  | { ok: true; successCriterion: string; source: "ai" | "fallback" }
  | { ok: false; errorCode: GoalsActionErrorCode };

export type UpdateLearningGoalActionResult =
  | { ok: true; goal: LearningGoalDTO; studySchedule: StudyScheduleDTO }
  | { ok: false; errorCode: GoalsActionErrorCode };

export type DeleteLearningGoalActionResult =
  | { ok: true; deletedGoalId: string }
  | { ok: false; errorCode: GoalsActionErrorCode };

async function authorizeProGoalMutation(): Promise<
  | { ok: true; userId: string }
  | { ok: false; errorCode: "UNAUTHORIZED" | "FORBIDDEN" }
> {
  const session = await getCurrentSession();
  if (!session) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const isPro = await hasActiveProSubscription(session.user.id);
  if (!isPro) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  return { ok: true, userId: session.user.id };
}

async function mapGoalsActionError(
  error: unknown,
  userId: string,
  action: string,
): Promise<{ ok: false; errorCode: GoalsActionErrorCode }> {
  if (error instanceof GoalsError) {
    return { ok: false, errorCode: error.code };
  }

  await reportServerError(error, {
    source: "goals-action",
    userId,
    tags: { action },
  });
  return { ok: false, errorCode: "GENERIC" };
}

async function queueInitialRoadmapPreview(
  userId: string,
  goalId: string,
  locale: DiagnosticLocale,
): Promise<void> {
  let proposalId: string | undefined;
  try {
    proposalId = await createRoadmapProposalForUser({
      userId,
      goalId,
      locale,
    });
    await inngest.send({
      id: `roadmap-${proposalId}`,
      name: "app/roadmap.generate",
      data: { userId, proposalId },
    });
  } catch (error) {
    if (proposalId) {
      await failRoadmapProposal({ userId, proposalId }).catch(() => undefined);
    }
    logger.warn(
      {
        userId,
        goalId,
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Failed to queue initial roadmap preview after goal creation",
    );
  }
}

/**
 * Creates a Learning Goal, upserts the User's shared Study Schedule, and queues
 * the initial Roadmap Preview generation in Inngest.
 * Enforces authentication, active Pro Subscription entitlement, and Zod validation.
 */
export async function createLearningGoalAction(
  input: CreateLearningGoalInput,
  options?: { locale?: DiagnosticLocale },
): Promise<CreateLearningGoalActionResult> {
  const auth = await authorizeProGoalMutation();
  if (!auth.ok) {
    return auth;
  }

  const parsed = createLearningGoalInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      errorCode: resolveGoalValidationErrorCode(parsed.error.issues),
    };
  }

  const locale: DiagnosticLocale = options?.locale === "pt-BR" ? "pt-BR" : "en";

  return runServerActionWithCorrelation(
    auth.userId,
    "goals.createLearningGoal",
    async () => {
      try {
        const goal = await createLearningGoalForUser({
          userId: auth.userId,
          input: parsed.data,
        });
        await queueInitialRoadmapPreview(auth.userId, goal.id, locale);
        revalidatePath("/[locale]/dashboard", "page");
        revalidatePath("/[locale]/goals", "page");
        revalidatePath("/[locale]/goals/[goalId]/roadmap", "page");
        revalidatePath("/[locale]/goals/new", "page");
        return { ok: true, goal };
      } catch (error) {
        return mapGoalsActionError(
          error,
          auth.userId,
          "createLearningGoalAction",
        );
      }
    },
  );
}

/**
 * Suggests a concrete, observable success criterion (final proof) for the 3-step goal wizard.
 * Enforces authentication and active Pro Subscription entitlement, with deterministic fallback.
 */
export async function suggestGoalCriterionAction(
  input: SuggestGoalCriterionInput,
): Promise<SuggestGoalCriterionActionResult> {
  const auth = await authorizeProGoalMutation();
  if (!auth.ok) {
    return auth;
  }

  const parsed = suggestGoalCriterionInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errorCode: "INVALID_INPUT" };
  }

  return runServerActionWithCorrelation(
    auth.userId,
    "goals.suggestGoalCriterion",
    async () => {
      const suggestion = await suggestGoalCriterionWithAi(parsed.data);
      return {
        ok: true,
        successCriterion: suggestion.successCriterion,
        source: suggestion.source,
      };
    },
  );
}

/**
 * Updates an owned Learning Goal's targetDate and the User's shared Study Schedule.
 * Enforces authentication, active Pro Subscription entitlement, and Zod validation.
 */
export async function updateLearningGoalAction(
  input: UpdateLearningGoalInput,
): Promise<UpdateLearningGoalActionResult> {
  const auth = await authorizeProGoalMutation();
  if (!auth.ok) {
    return auth;
  }

  const parsed = updateLearningGoalInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      errorCode: resolveGoalValidationErrorCode(parsed.error.issues),
    };
  }

  return runServerActionWithCorrelation(
    auth.userId,
    "goals.updateLearningGoal",
    async () => {
      try {
        const result = await updateLearningGoalForUser({
          userId: auth.userId,
          input: parsed.data,
        });
        revalidatePath("/[locale]/dashboard", "page");
        revalidatePath("/[locale]/goals", "page");
        revalidatePath("/[locale]/goals/new", "page");
        return {
          ok: true,
          goal: result.goal,
          studySchedule: result.studySchedule,
        };
      } catch (error) {
        return mapGoalsActionError(
          error,
          auth.userId,
          "updateLearningGoalAction",
        );
      }
    },
  );
}

/**
 * Deletes an owned Learning Goal while preserving the User's shared Study Schedule.
 * Enforces authentication, active Pro Subscription entitlement, and Zod validation.
 */
export async function deleteLearningGoalAction(
  input: DeleteLearningGoalInput,
): Promise<DeleteLearningGoalActionResult> {
  const auth = await authorizeProGoalMutation();
  if (!auth.ok) {
    return auth;
  }

  const parsed = deleteLearningGoalInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errorCode: "INVALID_INPUT" };
  }

  return runServerActionWithCorrelation(
    auth.userId,
    "goals.deleteLearningGoal",
    async () => {
      try {
        const result = await deleteLearningGoalForUser({
          userId: auth.userId,
          goalId: parsed.data.goalId,
        });
        revalidatePath("/[locale]/dashboard", "page");
        revalidatePath("/[locale]/goals", "page");
        return {
          ok: true,
          deletedGoalId: result.deletedGoalId,
        };
      } catch (error) {
        return mapGoalsActionError(
          error,
          auth.userId,
          "deleteLearningGoalAction",
        );
      }
    },
  );
}
