import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

type Milestone = RoadmapProposalDTO["milestones"][number];
type Challenge = RoadmapProposalDTO["challenges"][number];
/** Allocate a separate vertical interval for each branch, preventing node overlap. */
export function layoutRoadmap(
  milestones: Milestone[],
  challenges: Challenge[],
  expanded: string[],
) {
  const groups = [
    milestones.filter((_, i) => i % 2 === 0),
    milestones.filter((_, i) => i % 2 !== 0),
  ];
  const positions = new Map<string, { x: number; y: number }>();
  groups.forEach((side, sideIndex) => {
    const count = (id: string) =>
      expanded.includes(id)
        ? challenges.filter((c) => c.milestoneId === id).length
        : 0;
    const height = (id: string) => Math.max(1, count(id)) * 160 + 24;
    let y = -side.reduce((sum, m) => sum + height(m.id), 0) / 2;
    const direction = sideIndex === 0 ? -1 : 1;
    side.forEach((m) => {
      positions.set(`milestone-${m.id}`, { x: direction * 440, y });
      if (expanded.includes(m.id))
        challenges
          .filter((c) => c.milestoneId === m.id)
          .forEach((c, i) =>
            positions.set(`challenge-${c.id}`, {
              x: direction * 760,
              y: y + i * 160,
            }),
          );
      y += height(m.id);
    });
  });
  return positions;
}
