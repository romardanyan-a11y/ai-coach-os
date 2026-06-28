import { describe, expect, it } from "vitest";
import {
  extractAvoidRiskTags,
  resolveFocusMuscles,
  toPlanExercise,
  type ExerciseWithMuscles,
} from "./generation-context";

describe("toPlanExercise", () => {
  it("splits muscles into primary and secondary by involvement", () => {
    const exercise: ExerciseWithMuscles = {
      id: "bench",
      nameRu: "Жим лёжа",
      nameEn: "Bench Press",
      equipment: ["barbell", "bench"],
      movementType: "push",
      movementPattern: "horizontal_push",
      isBodyweight: false,
      riskTags: ["shoulder_stress"],
      muscles: [
        { involvement: "primary", muscleGroup: { slug: "chest" } },
        { involvement: "secondary", muscleGroup: { slug: "triceps" } },
        { involvement: "secondary", muscleGroup: { slug: "front_delts" } },
      ],
    };

    const plan = toPlanExercise(exercise);
    expect(plan.primaryMuscles).toEqual(["chest"]);
    expect(plan.secondaryMuscles).toEqual(["triceps", "front_delts"]);
    expect(plan.riskTags).toEqual(["shoulder_stress"]);
  });
});

describe("resolveFocusMuscles", () => {
  it("expands group tokens", () => {
    expect(resolveFocusMuscles("push")).toContain("chest");
    expect(resolveFocusMuscles("push")).toContain("triceps");
    expect(resolveFocusMuscles("upper-body")).toContain("lats");
    expect(resolveFocusMuscles("legs")).toContain("quads");
  });

  it("accepts a single known muscle slug", () => {
    expect(resolveFocusMuscles("biceps")).toEqual(["biceps"]);
  });

  it("returns empty for full body or unknown focus", () => {
    expect(resolveFocusMuscles("full_body")).toEqual([]);
    expect(resolveFocusMuscles(undefined)).toEqual([]);
    expect(resolveFocusMuscles("nonsense")).toEqual([]);
  });
});

describe("extractAvoidRiskTags", () => {
  it("maps active constraint body parts to risk tags", () => {
    const tags = extractAvoidRiskTags([
      { bodyPart: "shoulder", active: true },
      { bodyPart: "knee", active: true },
    ]);
    expect(tags).toContain("shoulder_stress");
    expect(tags).toContain("knee_stress");
  });

  it("ignores inactive constraints", () => {
    expect(extractAvoidRiskTags([{ bodyPart: "shoulder", active: false }])).toEqual([]);
  });

  it("adds a generic body-part stress tag for unmapped parts", () => {
    expect(extractAvoidRiskTags([{ bodyPart: "elbow", active: true }])).toContain(
      "elbow_stress",
    );
  });
});
