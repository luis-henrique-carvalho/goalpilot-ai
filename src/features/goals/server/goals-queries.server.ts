import "server-only";

import { cache } from "react";
import type { EntitlementDTO } from "@/features/billing/billing.schemas";
import { getUserEntitlement } from "@/features/billing/server/billing-queries.server";
import type {
  LearningGoalDTO,
  StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import {
  getStudyScheduleForUser,
  listLearningGoalsForUser,
} from "@/features/goals/server/goals.server";
import { getCurrentSession } from "@/lib/auth/session.server";

export interface UserGoalsDashboardData {
  goals: LearningGoalDTO[];
  studySchedule: StudyScheduleDTO | null;
  entitlement: EntitlementDTO;
}

/**
 * Cached per-request DAL query returning the authenticated User's Learning Goals,
 * shared Study Schedule, and Pro Subscription entitlement.
 */
export const getUserGoalsDashboardData = cache(
  async (): Promise<UserGoalsDashboardData> => {
    const session = await getCurrentSession();
    if (!session) {
      return {
        goals: [],
        studySchedule: null,
        entitlement: await getUserEntitlement(),
      };
    }

    const [goals, studySchedule, entitlement] = await Promise.all([
      listLearningGoalsForUser(session.user.id),
      getStudyScheduleForUser(session.user.id),
      getUserEntitlement(session.user.id),
    ]);

    return {
      goals,
      studySchedule,
      entitlement,
    };
  },
);
