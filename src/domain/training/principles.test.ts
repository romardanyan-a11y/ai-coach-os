import { describe, expect, it } from "vitest";
import {
  activeTrainingPrinciples,
  goalPrescription,
  normalizeGoal,
  perSessionSetCap,
  weeklyVolumeLandmarks,
} from "./principles";

describe("normalizeGoal", () => {
  it("maps known goals and aliases", () => {
    expect(normalizeGoal("strength")).toBe("strength");
    expect(normalizeGoal("сила")).toBe("strength");
    expect(normalizeGoal("hypertrophy")).toBe("hypertrophy");
    expect(normalizeGoal("масса")).toBe("hypertrophy");
    expect(normalizeGoal("выносливость")).toBe("endurance");
  });

  it("falls back to general for unknown input", () => {
    expect(normalizeGoal(undefined)).toBe("general");
    expect(normalizeGoal("something")).toBe("general");
  });
});

describe("goalPrescription", () => {
  it("uses heavier loads and lower reps for strength than hypertrophy", () => {
    const strength = goalPrescription("strength");
    const hypertrophy = goalPrescription("hypertrophy");

    expect(strength.repRange[1]).toBeLessThan(hypertrophy.repRange[0] + 1);
    expect(strength.intensityPctOf1rm[0]).toBeGreaterThan(hypertrophy.intensityPctOf1rm[0]);
    expect(strength.restSecondsCompound).toBeGreaterThanOrEqual(hypertrophy.restSecondsCompound);
  });

  it("uses lighter loads and higher reps for endurance", () => {
    const endurance = goalPrescription("endurance");
    expect(endurance.repRange[0]).toBeGreaterThanOrEqual(15);
    expect(endurance.intensityPctOf1rm[1]).toBeLessThanOrEqual(0.6);
  });

  it("rests longer on compounds than isolation across goals", () => {
    for (const goal of ["strength", "hypertrophy", "endurance", "general"] as const) {
      const p = goalPrescription(goal);
      expect(p.restSecondsCompound).toBeGreaterThanOrEqual(p.restSecondsIsolation);
    }
  });
});

describe("weeklyVolumeLandmarks", () => {
  it("gives larger muscles more adaptive volume than smaller ones", () => {
    const chest = weeklyVolumeLandmarks("chest");
    const calves = weeklyVolumeLandmarks("calves");
    expect(chest.mav).toBeGreaterThan(calves.mav);
    expect(chest.mev).toBeLessThanOrEqual(chest.mav);
    expect(chest.mav).toBeLessThanOrEqual(chest.mrv);
  });

  it("defaults unknown muscles to a medium profile", () => {
    expect(weeklyVolumeLandmarks("unknown_muscle")).toEqual(weeklyVolumeLandmarks("biceps"));
  });
});

describe("perSessionSetCap", () => {
  it("is roughly half the weekly adaptive volume and never above 10", () => {
    expect(perSessionSetCap("chest")).toBeLessThanOrEqual(10);
    expect(perSessionSetCap("chest")).toBeGreaterThan(0);
    expect(perSessionSetCap("calves")).toBeLessThan(perSessionSetCap("chest") + 1);
  });
});

describe("training principles catalog", () => {
  it("every active principle is source-backed and versioned", () => {
    const principles = activeTrainingPrinciples();
    expect(principles.length).toBeGreaterThan(0);
    for (const principle of principles) {
      expect(principle.sources.length).toBeGreaterThan(0);
      expect(principle.version).toMatch(/^training-principles-/);
      expect(principle.summary.length).toBeGreaterThan(20);
    }
  });
});
