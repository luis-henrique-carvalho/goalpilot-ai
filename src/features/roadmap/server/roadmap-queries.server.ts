import "server-only";
import { cache } from "react";
import { getCurrentSession } from "@/lib/auth/session.server";
import { getLatestRoadmapForUser } from "./roadmap.server";

export const getRoadmapProposalForGoal = cache(async (goalId: string) => {
  const session = await getCurrentSession();
  if (!session) return null;
  return getLatestRoadmapForUser({ userId: session.user.id, goalId });
});
