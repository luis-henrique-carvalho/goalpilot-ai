"use server";

import { revalidatePath } from "next/cache";
import { hasActiveProSubscription } from "@/features/billing/server/billing-queries.server";
import {
  createLearningGoalInputSchema,
  type CreateLearningGoalInput,
  type LearningGoalDTO,
} from "@/features/goals/goals.schemas";
import {
  createLearningGoalForUser,
  GoalsError,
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

/**
 * Creates a Learning Goal and upserts the User's shared Study Schedule.
 * Enforces authentication, active Pro Subscription entitlement, and Zod validation.
 */
export async function createLearningGoalAction(
  input: CreateLearningGoalInput,
): Promise<CreateLearningGoalActionResult> {
  const session = await getCurrentSession();
  if (!session) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const isPro = await hasActiveProSubscription(session.user.id);
  if (!isPro) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const parsed = createLearningGoalInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errorCode: "INVALID_INPUT" };
  }

  return runServerActionWithCorrelation(
    session.user.id,
    "goals.createLearningGoal",
    async () => {
      try {
        const goal = await createLearningGoalForUser({
          userId: session.user.id,
          input: parsed.data,
        });
        revalidatePath("/[locale]/dashboard", "page");
        revalidatePath("/[locale]/goals/new", "page");
        return { ok: true, goal };
      } catch (error) {
        if (error instanceof GoalsError) {
          return { ok: false, errorCode: error.code };
        }
        await reportServerError(error, {
          source: "goals-action",
          userId: session.user.id,
          tags: {
            action: "createLearningGoalAction",
          },
        });
        return { ok: false, errorCode: "GENERIC" };
      }
    },
  );
}
