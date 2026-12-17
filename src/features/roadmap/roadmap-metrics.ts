import type {
  RoadmapContent,
  RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";

export type RoadmapMilestoneDTO = RoadmapContent["milestones"][number];
export type RoadmapSessionDTO = RoadmapContent["challenges"][number];

export type MilestoneStatus = "completed" | "active" | "locked" | "available";

export type SessionModalityKey =
  "speaking" | "practice" | "reading" | "simulation" | "review";

export interface DerivedRoadmapMetrics {
  completedCount: number;
  totalCount: number;
  percent: number;
  pendingSessions: RoadmapSessionDTO[];
  todaySession: RoadmapSessionDTO | null;
  currentMilestoneId: string | null;
  completedMilestoneIds: Set<string>;
  lockedMilestoneIds: Set<string>;
  allSessionsCompleted: boolean;
}

const KNOWN_MODALITIES = new Set<SessionModalityKey>([
  "speaking",
  "practice",
  "reading",
  "simulation",
  "review",
]);

/** Derives linear cursor, pending backlog, current milestone, and prerequisite locks. */
export function deriveRoadmapMetrics(
  roadmap: Pick<
    RoadmapProposalDTO,
    "milestones" | "challenges" | "progressDayIndex"
  >,
): DerivedRoadmapMetrics {
  const sessions = roadmap.challenges;
  const totalCount = sessions.length;
  const completedCount = sessions.filter((s) => Boolean(s.completed)).length;
  const percent =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const cursorIndex = Math.min(
    roadmap.progressDayIndex ?? 0,
    Math.max(0, totalCount - 1),
  );
  const pendingSessions = sessions.filter(
    (s, idx) => !s.completed && idx < (roadmap.progressDayIndex ?? 0),
  );
  const todaySession =
    sessions.find((s, idx) => !s.completed && idx >= cursorIndex) ??
    pendingSessions[0] ??
    null;

  const completedMilestoneIds = collectCompletedMilestones(
    roadmap.milestones,
    sessions,
  );
  const lockedMilestoneIds = collectLockedMilestones(
    roadmap.milestones,
    sessions,
    completedMilestoneIds,
    todaySession?.milestoneId ?? null,
  );
  const currentMilestoneId =
    todaySession?.milestoneId ??
    roadmap.milestones.find((m) => !completedMilestoneIds.has(m.id))?.id ??
    roadmap.milestones[0]?.id ??
    null;

  return {
    completedCount,
    totalCount,
    percent,
    pendingSessions,
    todaySession,
    currentMilestoneId,
    completedMilestoneIds,
    lockedMilestoneIds,
    allSessionsCompleted: totalCount > 0 && completedCount === totalCount,
  };
}

function collectCompletedMilestones(
  milestones: RoadmapMilestoneDTO[],
  sessions: RoadmapSessionDTO[],
): Set<string> {
  const completed = new Set<string>();
  for (const milestone of milestones) {
    const msSessions = sessions.filter((s) => s.milestoneId === milestone.id);
    if (
      msSessions.length > 0 &&
      msSessions.every((s) => Boolean(s.completed))
    ) {
      completed.add(milestone.id);
    }
  }
  return completed;
}

function collectLockedMilestones(
  milestones: RoadmapMilestoneDTO[],
  sessions: RoadmapSessionDTO[],
  completedMilestoneIds: ReadonlySet<string>,
  todayMilestoneId: string | null,
): Set<string> {
  const locked = new Set<string>();
  for (const milestone of milestones) {
    if (completedMilestoneIds.has(milestone.id)) continue;
    const prereqs = milestone.prerequisiteMilestoneIds ?? [];
    const hasUnmetPrereq = prereqs.some((id) => !completedMilestoneIds.has(id));
    const hasStarted = sessions.some(
      (s) =>
        s.milestoneId === milestone.id &&
        (Boolean(s.completed) || Boolean(s.jitGenerated)),
    );
    if (hasUnmetPrereq && !hasStarted && milestone.id !== todayMilestoneId) {
      locked.add(milestone.id);
    }
  }
  return locked;
}

/** Resolves the display status for a single milestone node. */
export function getMilestoneStatus(
  milestoneId: string,
  metrics: DerivedRoadmapMetrics,
): MilestoneStatus {
  if (metrics.completedMilestoneIds.has(milestoneId)) return "completed";
  if (milestoneId === metrics.currentMilestoneId) return "active";
  if (metrics.lockedMilestoneIds.has(milestoneId)) return "locked";
  return "available";
}

/** Normalizes a session modality string to a known i18n key when available. */
export function normalizeModalityKey(
  modality?: string,
): SessionModalityKey | null {
  if (!modality) return null;
  const normalized = modality.trim().toLowerCase() as SessionModalityKey;
  return KNOWN_MODALITIES.has(normalized) ? normalized : null;
}

/** Builds a safe HTTPS search fallback URL for unverified study resources. */
export function buildResourceSearchUrl(searchQuery: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`;
}
