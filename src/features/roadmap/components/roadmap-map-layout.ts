import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

type Milestone = RoadmapProposalDTO["milestones"][number];
type Challenge = RoadmapProposalDTO["challenges"][number];

export type NodePlacement = {
  x: number;
  y: number;
  side: "left" | "right";
};

const ROW_STEP = 148;
const BLOCK_PADDING = 116;

/** Allocate left/right radial columns around the center goal, preventing node overlap. */
export function layoutRoadmap(
  milestones: Milestone[],
  challenges: Challenge[],
  expanded: string[],
) {
  const split = Math.ceil(milestones.length / 2);
  const groups: Array<{ side: "left" | "right"; items: Milestone[] }> = [
    { side: "left", items: milestones.slice(0, split) },
    { side: "right", items: milestones.slice(split) },
  ];
  const positions = new Map<string, NodePlacement>();
  const challengeCount = (id: string) =>
    expanded.includes(id)
      ? challenges.filter((c) => c.milestoneId === id).length
      : 0;

  for (const { side, items } of groups) {
    const heights = items.map(
      (m) => Math.max(1, challengeCount(m.id)) * ROW_STEP + BLOCK_PADDING,
    );
    let y = -heights.reduce((sum, h) => sum + h, 0) / 2;
    const isLeft = side === "left";

    items.forEach((m, index) => {
      positions.set(`milestone-${m.id}`, {
        x: isLeft ? -460 : 240,
        y,
        side,
      });
      if (expanded.includes(m.id)) {
        challenges
          .filter((c) => c.milestoneId === m.id)
          .forEach((c, cIdx) => {
            positions.set(`challenge-${c.id}`, {
              x: isLeft ? -780 : 570,
              y: y + cIdx * ROW_STEP,
              side,
            });
          });
      }
      y += heights[index];
    });
  }

  return positions;
}
