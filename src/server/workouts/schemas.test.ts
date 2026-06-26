import { describe, expect, it } from "vitest";
import {
  addWorkoutExerciseSchema,
  addWorkoutSetMediaSchema,
  addWorkoutSetSchema,
  createWorkoutSchema,
  updateWorkoutSchema,
} from "./schemas";

describe("workout schemas", () => {
  it("accepts an empty workout draft payload", () => {
    const result = createWorkoutSchema.parse({});

    expect(result.title).toBeUndefined();
    expect(result.mode).toBe("start");
  });

  it("accepts planned workout metadata", () => {
    const result = createWorkoutSchema.parse({
      mode: "plan",
      scheduledAt: "2026-06-24T14:30:00.000Z",
      notes: "Легкая неделя после отпуска",
    });

    expect(result.mode).toBe("plan");
    expect(result.scheduledAt).toBe("2026-06-24T14:30:00.000Z");
    expect(result.notes).toBe("Легкая неделя после отпуска");
  });

  it("coerces workout exercise numeric fields", () => {
    const result = addWorkoutExerciseSchema.parse({
      exerciseId: "00000000-0000-0000-0000-000000000000",
      plannedSets: "3",
      plannedWeightKg: "50",
      plannedRpe: "8",
    });

    expect(result.plannedSets).toBe(3);
    expect(result.plannedWeightKg).toBe(50);
    expect(result.plannedRpe).toBe(8);
  });

  it("rejects impossible RPE values", () => {
    expect(() => addWorkoutSetSchema.parse({ rpe: 11 })).toThrow();
  });

  it("accepts workout set technique media", () => {
    const result = addWorkoutSetMediaSchema.parse({
      externalUrl: "https://t.me/example/42",
      coachNote: "Колени чуть мягче на старте.",
    });

    expect(result.source).toBe("external_url");
    expect(result.coachNote).toBe("Колени чуть мягче на старте.");
  });

  it("rejects invalid workout set media links", () => {
    expect(() =>
      addWorkoutSetMediaSchema.parse({ externalUrl: "not a link" }),
    ).toThrow();
  });

  it("accepts planned workout actions", () => {
    expect(updateWorkoutSchema.parse({ action: "start" }).action).toBe("start");
    expect(updateWorkoutSchema.parse({ action: "cancel" }).action).toBe("cancel");
  });
});
