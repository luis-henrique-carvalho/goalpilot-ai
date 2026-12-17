import type { RoadmapContent } from "@/features/roadmap/roadmap.schemas";

function cleanOptionalText(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function cleanOptionalPositiveInt(
  value: number | undefined,
): number | undefined {
  if (value === undefined || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value);
  return rounded > 0 ? rounded : undefined;
}

export function cloneRoadmapContent(proposal: RoadmapContent): RoadmapContent {
  return structuredClone({
    ...(proposal.pedagogicalSummary !== undefined
      ? { pedagogicalSummary: proposal.pedagogicalSummary }
      : {}),
    milestones: proposal.milestones,
    challenges: proposal.challenges,
  });
}

export function normalizeRoadmapContent(
  content: RoadmapContent,
): RoadmapContent {
  const milestoneIds = new Set(content.milestones.map((m) => m.id));
  const pedagogicalSummary = cleanOptionalText(content.pedagogicalSummary);

  return {
    ...(pedagogicalSummary !== undefined ? { pedagogicalSummary } : {}),
    milestones: content.milestones.map((m) => {
      const {
        whyThisPhaseNow,
        competencyGoal,
        exitProof,
        durationWeeks,
        estimatedHours,
        prerequisiteMilestoneIds,
        ...rest
      } = m;
      const cleanedWhy = cleanOptionalText(whyThisPhaseNow);
      const cleanedGoal = cleanOptionalText(competencyGoal);
      const cleanedProof = cleanOptionalText(exitProof);
      const cleanedWeeks = cleanOptionalPositiveInt(durationWeeks);
      const cleanedHours = cleanOptionalPositiveInt(estimatedHours);
      const cleanedPrereqs =
        prerequisiteMilestoneIds !== undefined
          ? [...new Set(prerequisiteMilestoneIds)].filter(
              (id) => id !== m.id && milestoneIds.has(id),
            )
          : undefined;

      return {
        ...rest,
        topics: m.topics.map((t) => t.trim()).filter(Boolean),
        ...(cleanedWhy !== undefined ? { whyThisPhaseNow: cleanedWhy } : {}),
        ...(cleanedWeeks !== undefined ? { durationWeeks: cleanedWeeks } : {}),
        ...(cleanedHours !== undefined ? { estimatedHours: cleanedHours } : {}),
        ...(cleanedGoal !== undefined ? { competencyGoal: cleanedGoal } : {}),
        ...(cleanedProof !== undefined ? { exitProof: cleanedProof } : {}),
        ...(cleanedPrereqs !== undefined
          ? { prerequisiteMilestoneIds: cleanedPrereqs }
          : {}),
      };
    }),
    challenges: content.challenges.map((c) => {
      const { whyItMatters, hint, ...rest } = c;
      const cleanedWhy = cleanOptionalText(whyItMatters);
      const cleanedHint = cleanOptionalText(hint);
      return {
        ...rest,
        ...(cleanedWhy !== undefined ? { whyItMatters: cleanedWhy } : {}),
        ...(cleanedHint !== undefined ? { hint: cleanedHint } : {}),
      };
    }),
  };
}

export function removeMilestoneFromContent(
  content: RoadmapContent,
  milestoneId: string,
  reassignToMilestoneId?: string,
): RoadmapContent {
  if (content.milestones.length <= 1) return content;
  const remaining = content.milestones.filter((m) => m.id !== milestoneId);
  if (remaining.length === content.milestones.length) return content;

  const fallbackId =
    reassignToMilestoneId &&
    remaining.some((m) => m.id === reassignToMilestoneId)
      ? reassignToMilestoneId
      : remaining[0].id;

  return {
    ...content,
    milestones: remaining.map((m) =>
      m.prerequisiteMilestoneIds !== undefined
        ? {
            ...m,
            prerequisiteMilestoneIds: m.prerequisiteMilestoneIds.filter(
              (id) => id !== milestoneId,
            ),
          }
        : m,
    ),
    challenges: content.challenges.map((c) =>
      c.milestoneId === milestoneId ? { ...c, milestoneId: fallbackId } : c,
    ),
  };
}
