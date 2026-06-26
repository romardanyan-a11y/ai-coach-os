import { describe, expect, it } from "vitest";
import { parseWorkoutText } from "./workout-text-parser";

const candidates = [
  {
    id: "bench",
    nameRu: "Жим лежа",
    nameEn: "Bench Press",
    aliases: ["жим", "жим штанги лежа"],
  },
  {
    id: "lat",
    nameRu: "Тяга верхнего блока",
    nameEn: "Lat Pulldown",
    aliases: ["верхний блок", "тяга верхнего"],
  },
];

describe("workout text parser", () => {
  it("parses exercise aliases, load, set count and rpe", () => {
    const parsed = parseWorkoutText(
      "жим 50 на 8 три подхода, тяга верхнего 45 на 12 4 подхода rpe 8",
      candidates,
    );

    expect(parsed.exercises).toHaveLength(2);
    expect(parsed.exercises[0].matchedExerciseId).toBe("bench");
    expect(parsed.exercises[0].sets).toHaveLength(3);
    expect(parsed.exercises[0].sets[0]).toMatchObject({
      weightKg: 50,
      reps: 8,
    });
    expect(parsed.exercises[1].sets).toHaveLength(4);
    expect(parsed.exercises[1].sets[0].rpe).toBe(8);
  });

  it("returns warning when no exercise matches", () => {
    const parsed = parseWorkoutText("что-то непонятное 10 на 10", candidates);

    expect(parsed.exercises).toHaveLength(0);
    expect(parsed.warnings[0]).toContain("Не удалось");
  });
});
