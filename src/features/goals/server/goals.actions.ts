"use server";

import { revalidatePath } from "next/cache";
import { hasActiveProSubscription } from "@/features/billing/server/billing-queries.server";
import {
  createLearningGoalInputSchema,
  deleteLearningGoalInputSchema,
  resolveGoalValidationErrorCode,
  updateLearningGoalInputSchema,
  type CreateLearningGoalInput,
  type DeleteLearningGoalInput,
  type LearningGoalDTO,
  type StudyScheduleDTO,
  type UpdateLearningGoalInput,
} from "@/features/goals/goals.schemas";
import {
  createLearningGoalForUser,
  deleteLearningGoalForUser,
  GoalsError,
  updateLearningGoalForUser,
  type GoalsErrorCode,
} from "@/features/goals/server/goals.server";
import { getCurrentSession } from "@/lib/auth/session.server";
import { runServerActionWithCorrelation } from "@/lib/observability/context.server";
import { reportServerError } from "@/lib/observability/error-reporter.server";

export type GoalsActionErrorCode =
  "UNAUTHORIZED" | "FORBIDDEN" | "GENERIC" | GoalsErrorCode;

export type CreateLearningGoalActionResult =
  | { ok: true; goal: LearningGoalDTO }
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

/**
 * Creates a Learning Goal and upserts the User's shared Study Schedule.
 * Enforces authentication, active Pro Subscription entitlement, and Zod validation.
 */
export async function createLearningGoalAction(
  input: CreateLearningGoalInput,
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

  return runServerActionWithCorrelation(
    auth.userId,
    "goals.createLearningGoal",
    async () => {
      try {
        const goal = await createLearningGoalForUser({
          userId: auth.userId,
          input: parsed.data,
        });
        revalidatePath("/[locale]/dashboard", "page");
        revalidatePath("/[locale]/goals", "page");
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
