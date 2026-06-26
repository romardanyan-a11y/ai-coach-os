import { describe, expect, it } from "vitest";
import { buildClientInsight } from "./client-insight";

const now = new Date("2026-06-25T12:00:00.000Z");

function workout(daysAgo: number, sets = 12) {
  return {
    completedAt: new Date(now.getTime() - daysAgo * 86_400_000).toISOString(),
    exercises: [
      {
        sets: Array.from({ length: sets }, (_, index) => ({ id: index })),
      },
    ],
  };
}

describe("client insight", () => {
  it("starts cautiously without workout history", () => {
    const insight = buildClientInsight({
      workoutHistory: [],
      clientConstraints: [],
      latestMeasurement: null,
      previousMeasurement: null,
      now,
    });

    expect(insight.score).toBe(58);
    expect(insight.tone).toBe("partial");
    expect(insight.nextAction).toContain("первую тренировку");
  });

  it("keeps a ready tone for stable recent training", () => {
    const insight = buildClientInsight({
      workoutHistory: [workout(2), workout(5)],
      clientConstraints: [],
      latestMeasurement: { weightKg: 80 },
      previousMeasurement: { weightKg: 79.5 },
      now,
    });

    expect(insight.score).toBe(88);
    expect(insight.tone).toBe("ready");
    expect(insight.reason).toContain("Ритм стабильный");
  });

  it("downgrades readiness after a long break and active constraints", () => {
    const insight = buildClientInsight({
      workoutHistory: [workout(16, 6)],
      clientConstraints: [{ active: true }, { active: true }],
      latestMeasurement: { weightKg: 84 },
      previousMeasurement: { weightKg: 81.5 },
      now,
    });

    expect(insight.score).toBe(36);
    expect(insight.tone).toBe("fatigued");
    expect(insight.reason).toContain("перерыв больше двух недель");
    expect(insight.reason).toContain("есть активные ограничения");
  });

  it("ignores inactive constraints", () => {
    const insight = buildClientInsight({
      workoutHistory: [workout(2)],
      clientConstraints: [{ active: false }],
      latestMeasurement: null,
      previousMeasurement: null,
      now,
    });

    expect(insight.score).toBe(88);
    expect(insight.tone).toBe("ready");
  });
});
