import { describe, expect, it } from "vitest";
import { layoutRoadmap } from "./roadmap-map-layout";

describe("roadmap graph layout", () => {
  it("keeps all forty milestones and thirty expanded challenges in distinct intervals", () => {
    const milestones = Array.from({ length: 40 }, (_, i) => ({
      id: `m${i}`,
      title: "A long title ".repeat(100),
      description: "description",
      targetDate: "2027-01-01",
      topics: [],
    }));
    const challenges = Array.from({ length: 30 }, (_, i) => ({
      id: `c${i}`,
      milestoneId: i < 15 ? "m0" : `m${i - 15}`,
      title: "A long challenge title ".repeat(100),
      date: "2026-12-14",
      durationMinutes: 15,
      instructions: "instruction",
      completionCriterion: "criterion",
    }));
    const positions = layoutRoadmap(
      milestones,
      challenges,
      milestones.map((m) => m.id),
    );
    const rectangles = [...positions.entries()].map(([id, p]) => ({
      id,
      ...p,
      width: id.startsWith("milestone") ? 224 : 208,
      height: 136,
    }));
    expect(rectangles).toHaveLength(70);
    for (let i = 0; i < rectangles.length; i++)
      for (let j = i + 1; j < rectangles.length; j++) {
        const a = rectangles[i],
          b = rectangles[j];
        const overlaps =
          a.x < b.x + b.width &&
          a.x + a.width > b.x &&
          a.y < b.y + b.height &&
          a.y + a.height > b.y;
        expect(overlaps, `${a.id} overlaps ${b.id}`).toBe(false);
      }
  });
});
