import { describe, expect, it } from "vitest";
import type { PlanExercise } from "@/domain/training/workout-plan";
import { generateWorkout } from "./workout-generator";

const candidates: PlanExercise[] = [
  {
    id: "bench",
    nameRu: "Жим лёжа",
    nameEn: "Bench Press",
    equipment: ["barbell", "bench"],
    movementType: "push",
    movementPattern: "horizontal_push",
    isBodyweight: false,
    riskTags: [],
    primaryMuscles: ["chest"],
    secondaryMuscles: ["triceps"],
  },
  {
    id: "row",
    nameRu: "Тяга в наклоне",
    nameEn: "Barbell Row",
    equipment: ["barbell"],
    movementType: "pull",
    movementPattern: "horizontal_pull",
    isBodyweight: false,
    riskTags: [],
    primaryMuscles: ["back"],
    secondaryMuscles: ["biceps"],
  },
  {
    id: "lateral",
    nameRu: "Махи в стороны",
    nameEn: "Lateral Raise",
    equipment: ["dumbbells"],
    movementType: "isolation",
    movementPattern: "shoulder_abduction",
    isBodyweight: false,
    riskTags: [],
    primaryMuscles: ["side_delts"],
    secondaryMuscles: [],
  },
];

describe("generateWorkout (no API key → deterministic)", () => {
  it("returns a validated deterministic plan when OPENAI_API_KEY is absent", async () => {
    const result = await generateWorkout({
      candidates,
      request: {
        goal: "hypertrophy",
        focusMuscles: ["chest", "back", "side_delts"],
        durationMinutes: 60,
      },
      apiKey: undefined,
    });

    expect(result.provider).toBe("deterministic");
    expect(result.status).toBe("completed");
    expect(result.workout.exercises.length).toBeGreaterThanOrEqual(3);
    // Every exercise references a real candidate and carries no invented weight.
    const ids = new Set(candidates.map((c) => c.id));
    for (const exercise of result.workout.exercises) {
      expect(ids.has(exercise.exerciseId)).toBe(true);
      expect(exercise.sets.every((s) => s.recommendedWeightKg === null)).toBe(true);
    }
  });
});
