import { describe, expect, it } from "vitest";
import { calculateReadiness, readinessStatus } from "./recovery";

describe("recovery calculator", () => {
  it("classifies status by readiness score", () => {
    expect(readinessStatus(30)).toBe("fatigued");
    expect(readinessStatus(60)).toBe("partial");
    expect(readinessStatus(90)).toBe("ready");
  });

  it("decays fatigue over time", () => {
    const fresh = calculateReadiness([
      { contribution: 1, rpe: 9, setType: "working", daysSince: 0 },
      { contribution: 1, rpe: 9, setType: "working", daysSince: 0 },
      { contribution: 1, rpe: 9, setType: "working", daysSince: 0 },
    ]);
    const recovered = calculateReadiness([
      { contribution: 1, rpe: 9, setType: "working", daysSince: 4 },
      { contribution: 1, rpe: 9, setType: "working", daysSince: 4 },
      { contribution: 1, rpe: 9, setType: "working", daysSince: 4 },
    ]);

    expect(recovered.score).toBeGreaterThan(fresh.score);
  });
});
