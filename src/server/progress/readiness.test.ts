import { describe, expect, it } from "vitest";
import { buildClientReadiness, type ReadinessSetInput } from "./readiness";

const chest = { id: "m-chest", slug: "chest", nameRu: "Грудь", nameEn: "Chest" };
const triceps = { id: "m-triceps", slug: "triceps", nameRu: "Трицепс", nameEn: "Triceps" };

function set(overrides: Partial<ReadinessSetInput>): ReadinessSetInput {
  return {
    rpe: 8,
    setType: "working",
    daysSince: 0,
    muscles: [{ muscleGroup: chest, contribution: 1 }],
    ...overrides,
  };
}

describe("buildClientReadiness", () => {
  it("returns no muscles and a fully ready overall when there are no sets", () => {
    const result = buildClientReadiness([]);
    expect(result.muscles).toEqual([]);
    expect(result.overall).toEqual({ score: 100, status: "ready" });
  });

  it("aggregates stress per muscle group across sets", () => {
    const result = buildClientReadiness([
      set({ muscles: [{ muscleGroup: chest, contribution: 1 }] }),
      set({ muscles: [{ muscleGroup: chest, contribution: 1 }] }),
      set({ muscles: [{ muscleGroup: triceps, contribution: 0.4 }] }),
    ]);

    const chestReadiness = result.muscles.find((m) => m.muscleGroup.id === chest.id);
    const tricepsReadiness = result.muscles.find((m) => m.muscleGroup.id === triceps.id);

    expect(chestReadiness?.setCount).toBe(2);
    expect(tricepsReadiness?.setCount).toBe(1);
    // Heavier aggregate stress on chest means it is less ready than triceps.
    expect(chestReadiness!.score).toBeLessThan(tricepsReadiness!.score);
  });

  it("sorts most fatigued muscle first and reports it as the overall bottleneck", () => {
    const result = buildClientReadiness([
      set({ daysSince: 0, muscles: [{ muscleGroup: chest, contribution: 1 }] }),
      set({ daysSince: 0, muscles: [{ muscleGroup: chest, contribution: 1 }] }),
      set({ daysSince: 0, muscles: [{ muscleGroup: chest, contribution: 1 }] }),
      set({ daysSince: 10, muscles: [{ muscleGroup: triceps, contribution: 0.3 }] }),
    ]);

    expect(result.muscles[0].muscleGroup.id).toBe(chest.id);
    expect(result.overall.score).toBe(result.muscles[0].score);
  });

  it("tracks the most recent training day per muscle", () => {
    const result = buildClientReadiness([
      set({ daysSince: 5, muscles: [{ muscleGroup: chest, contribution: 1 }] }),
      set({ daysSince: 2, muscles: [{ muscleGroup: chest, contribution: 1 }] }),
    ]);

    expect(result.muscles[0].lastTrainedDaysAgo).toBe(2);
  });

  it("treats unknown set types as working sets", () => {
    const known = buildClientReadiness([set({ setType: "working" })]);
    const unknown = buildClientReadiness([set({ setType: "mystery" })]);
    expect(unknown.muscles[0].score).toBe(known.muscles[0].score);
  });
});
