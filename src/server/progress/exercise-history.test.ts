import { describe, expect, it } from "vitest";
import { buildExerciseHistory } from "./exercise-history";

describe("exercise history", () => {
  it("builds best set and recommendation from completed sets", () => {
    const history = buildExerciseHistory(
      [
        {
          workoutId: "w1",
          workoutCompletedAt: new Date("2026-06-01T10:00:00.000Z"),
          workoutCreatedAt: new Date("2026-06-01T09:00:00.000Z"),
          weightKg: 50,
          reps: 8,
          rpe: 8,
        },
        {
          workoutId: "w2",
          workoutCompletedAt: new Date("2026-06-08T10:00:00.000Z"),
          workoutCreatedAt: new Date("2026-06-08T09:00:00.000Z"),
          weightKg: 52.5,
          reps: 10,
          rpe: 8,
        },
      ],
      "intermediate",
    );

    expect(history.timesPerformed).toBe(2);
    expect(history.bestE1rm).toBeCloseTo(70, 0);
    expect(history.recommendation.recommendedWeightKg).toBeGreaterThan(52.5);
  });
});
