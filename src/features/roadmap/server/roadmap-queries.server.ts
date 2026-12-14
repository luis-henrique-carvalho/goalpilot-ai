import "server-only";
import { cache } from "react";
import { getCurrentSession } from "@/lib/auth/session.server";
import {
  getActiveRoadmapForUser,
  getOtherGoalChallengesForUser,
} from "./roadmap-approval.server";
import { getLatestRoadmapForUser } from "./roadmap.server";
import {
  getRoadmapProposalsForUser,
  getMasteredTopicsForUser,
} from "./roadmap-editing.server";

export const getRoadmapProposalForGoal = cache(async (goalId: string) => {
  const session = await getCurrentSession();
  if (!session) return null;
  return getLatestRoadmapForUser({ userId: session.user.id, goalId });
});

export const getActiveRoadmapForGoal = cache(async (goalId: string) => {
  const session = await getCurrentSession();
  if (!session) return null;
  return getActiveRoadmapForUser({ userId: session.user.id, goalId });
});

export const getOtherGoalChallengesForGoal = cache(async (goalId: string) => {
  const session = await getCurrentSession();
  if (!session) return [];
  return getOtherGoalChallengesForUser({ userId: session.user.id, goalId });
});

export const getRoadmapProposalsForGoal = cache(async (goalId: string) => {
  const session = await getCurrentSession();
  if (!session) return [];
  return getRoadmapProposalsForUser({ userId: session.user.id, goalId });
});

export const getMasteredTopicsForGoal = cache(async (goalId: string) => {
  const session = await getCurrentSession();
  if (!session) return [];
  return getMasteredTopicsForUser({ userId: session.user.id, goalId });
});
