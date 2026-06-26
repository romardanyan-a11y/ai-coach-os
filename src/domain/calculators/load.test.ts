import { describe, expect, it } from "vitest";
import {
  brzyckiE1rm,
  epleyE1rm,
  predictedRepsFromEpley,
  recommendLoad,
} from "./load";

describe("load calculators", () => {
  it("calculates Epley e1RM", () => {
    expect(epleyE1rm(50, 8)).toBeCloseTo(63.33, 2);
  });

  it("calculates Brzycki e1RM", () => {
    expect(brzyckiE1rm(50, 8)).toBeCloseTo(62.07, 2);
  });

  it("predicts reps from Epley estimate", () => {
    expect(predictedRepsFromEpley(63.33, 50)).toBeCloseTo(8, 1);
  });

  it("increases load after upper-range reps at moderate RPE", () => {
    const result = recommendLoad({
      lastWeightKg: 50,
      lastReps: 10,
      lastRpe: 8,
      experienceLevel: "intermediate",
      repRange: [8, 10],
    });

    expect(result.recommendedWeightKg).toBe(52.5);
  });

  it("returns null recommendation without history", () => {
    expect(recommendLoad({}).recommendedWeightKg).toBeNull();
  });
});
