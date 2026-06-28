import { describe, expect, it } from "vitest";
import {
  buildWorkoutPlan,
  isCompoundExercise,
  validateWorkoutPlan,
  type PlanExercise,
  type WorkoutPlan,
} from "./workout-plan";

const benchPress: PlanExercise = {
  id: "bench",
  nameRu: "Жим лёжа",
  nameEn: "Bench Press",
  equipment: ["barbell", "bench"],
  movementType: "push",
  movementPattern: "horizontal_push",
  isBodyweight: false,
  riskTags: ["shoulder_stress"],
  primaryMuscles: ["chest"],
  secondaryMuscles: ["triceps", "front_delts"],
};

const inclinePress: PlanExercise = {
  id: "incline",
  nameRu: "Жим под углом",
  nameEn: "Incline Press",
  equipment: ["dumbbells", "bench"],
  movementType: "push",
  movementPattern: "incline_push",
  isBodyweight: false,
  riskTags: [],
  primaryMuscles: ["chest"],
  secondaryMuscles: ["front_delts"],
};

const lateralRaise: PlanExercise = {
  id: "lateral",
  nameRu: "Махи в стороны",
  nameEn: "Lateral Raise",
  equipment: ["dumbbells"],
  movementType: "isolation",
  movementPattern: "shoulder_abduction",
  isBodyweight: false,
  riskTags: [],
  primaryMuscles: ["side_delts"],
  secondaryMuscles: ["traps"],
};

const tricepsPushdown: PlanExercise = {
  id: "pushdown",
  nameRu: "Разгибания на блоке",
  nameEn: "Triceps Pushdown",
  equipment: ["cable"],
  movementType: "isolation",
  movementPattern: "elbow_extension",
  isBodyweight: false,
  riskTags: [],
  primaryMuscles: ["triceps"],
  secondaryMuscles: [],
};

const legPress: PlanExercise = {
  id: "legpress",
  nameRu: "Жим ногами",
  nameEn: "Leg Press",
  equipment: ["machine"],
  movementType: "squat",
  movementPattern: "knee_dominant",
  isBodyweight: false,
  riskTags: ["knee_stress"],
  primaryMuscles: ["quads"],
  secondaryMuscles: ["glutes", "hamstrings"],
};

const pushCandidates = [benchPress, inclinePress, lateralRaise, tricepsPushdown];

describe("isCompoundExercise", () => {
  it("treats isolation movements as not compound", () => {
    expect(isCompoundExercise(lateralRaise)).toBe(false);
    expect(isCompoundExercise(benchPress)).toBe(true);
  });
});

describe("buildWorkoutPlan", () => {
  it("orders compounds before isolation work", () => {
    const plan = buildWorkoutPlan(pushCandidates, {
      goal: "hypertrophy",
      focusMuscles: ["chest", "side_delts", "triceps"],
      durationMinutes: 60,
    });

    const compoundIds = ["bench", "incline"];
    const firstIsolationIndex = plan.exercises.findIndex(
      (e) => !compoundIds.includes(e.exerciseId),
    );
    const lastCompoundIndex = plan.exercises.reduce(
      (last, e, i) => (compoundIds.includes(e.exerciseId) ? i : last),
      -1,
    );
    expect(lastCompoundIndex).toBeLessThan(firstIsolationIndex);
    expect(plan.exercises[0].orderIndex).toBe(1);
  });

  it("applies goal-specific rep ranges and rest", () => {
    const plan = buildWorkoutPlan(pushCandidates, {
      goal: "strength",
      focusMuscles: ["chest"],
      durationMinutes: 60,
    });
    const bench = plan.exercises.find((e) => e.exerciseId === "bench");
    expect(bench?.sets[0].targetRepsMax).toBeLessThanOrEqual(6);
    expect(bench?.restSeconds).toBe(180);
    expect(bench?.sets.every((s) => s.recommendedWeightKg === null)).toBe(true);
  });

  it("excludes exercises that conflict with client constraints", () => {
    const plan = buildWorkoutPlan(pushCandidates, {
      goal: "hypertrophy",
      focusMuscles: ["chest"],
      durationMinutes: 60,
      avoidRiskTags: ["shoulder_stress"],
    });
    expect(plan.exercises.some((e) => e.exerciseId === "bench")).toBe(false);
    expect(plan.warnings.some((w) => w.includes("ограничени"))).toBe(true);
  });

  it("filters by available equipment", () => {
    const plan = buildWorkoutPlan(pushCandidates, {
      goal: "hypertrophy",
      focusMuscles: ["chest", "triceps", "side_delts"],
      durationMinutes: 60,
      equipment: ["dumbbells", "bench"],
    });
    // Only incline (dumbbells+bench) qualifies; cable/barbell ones drop out.
    expect(plan.exercises.some((e) => e.exerciseId === "incline")).toBe(true);
    expect(plan.exercises.some((e) => e.exerciseId === "pushdown")).toBe(false);
    expect(plan.exercises.some((e) => e.exerciseId === "bench")).toBe(false);
  });

  it("avoids heavy direct work on poorly recovered muscles", () => {
    const plan = buildWorkoutPlan(pushCandidates, {
      goal: "hypertrophy",
      focusMuscles: ["chest"],
      durationMinutes: 60,
      readiness: [{ muscleSlug: "chest", score: 25 }],
    });
    expect(plan.exercises.some((e) => ["bench", "incline"].includes(e.exerciseId))).toBe(false);
    expect(plan.warnings.some((w) => w.includes("ниже 40"))).toBe(true);
  });

  it("reduces volume and RPE on cautiously recovered muscles", () => {
    const fresh = buildWorkoutPlan([legPress], {
      goal: "hypertrophy",
      focusMuscles: ["quads"],
      durationMinutes: 60,
    });
    const cautious = buildWorkoutPlan([legPress], {
      goal: "hypertrophy",
      focusMuscles: ["quads"],
      durationMinutes: 60,
      readiness: [{ muscleSlug: "quads", score: 55 }],
    });
    expect(cautious.exercises[0].sets.length).toBeLessThan(fresh.exercises[0].sets.length);
    expect(cautious.exercises[0].sets[0].targetRpe!).toBeLessThan(
      fresh.exercises[0].sets[0].targetRpe!,
    );
  });

  it("keeps the session within a rough time budget", () => {
    const plan = buildWorkoutPlan(pushCandidates, {
      goal: "hypertrophy",
      focusMuscles: ["chest", "triceps", "side_delts"],
      durationMinutes: 30,
    });
    expect(plan.estimatedDurationMinutes).toBeLessThanOrEqual(40);
    expect(plan.exercises.length).toBeGreaterThanOrEqual(3);
  });
});

describe("validateWorkoutPlan", () => {
  const basePlan: WorkoutPlan = {
    title: "Test",
    goal: "hypertrophy",
    estimatedDurationMinutes: 45,
    warnings: [],
    exercises: [
      {
        exerciseId: "bench",
        name: "Жим лёжа",
        orderIndex: 1,
        sets: [{ targetRepsMin: 8, targetRepsMax: 12, recommendedWeightKg: null, targetRpe: 8 }],
        restSeconds: 150,
        reason: "ok",
      },
    ],
  };

  it("drops exercises that are not in the candidate set", () => {
    const result = validateWorkoutPlan(
      {
        ...basePlan,
        exercises: [
          ...basePlan.exercises,
          { ...basePlan.exercises[0], exerciseId: "ghost", name: "Выдуманное" },
        ],
      },
      { candidateIds: new Set(["bench"]) },
    );
    expect(result.plan.exercises).toHaveLength(1);
    expect(result.warnings.some((w) => w.includes("вне списка кандидатов"))).toBe(true);
  });

  it("removes duplicate exercises and renumbers order", () => {
    const result = validateWorkoutPlan(
      { ...basePlan, exercises: [basePlan.exercises[0], basePlan.exercises[0]] },
      { candidateIds: new Set(["bench"]) },
    );
    expect(result.plan.exercises).toHaveLength(1);
    expect(result.plan.exercises[0].orderIndex).toBe(1);
    expect(result.warnings.some((w) => w.includes("Дубликат"))).toBe(true);
  });

  it("warns when per-session volume on a muscle is excessive", () => {
    const manySets = Array.from({ length: 14 }, () => ({
      targetRepsMin: 8,
      targetRepsMax: 12,
      recommendedWeightKg: null,
      targetRpe: 8,
    }));
    const result = validateWorkoutPlan(
      { ...basePlan, exercises: [{ ...basePlan.exercises[0], sets: manySets }] },
      {
        candidateIds: new Set(["bench"]),
        primaryMusclesByExercise: new Map([["bench", ["chest"]]]),
      },
    );
    expect(result.warnings.some((w) => w.includes("выше разумного"))).toBe(true);
  });
});
