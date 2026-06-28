import type { PlanExercise } from "@/domain/training/workout-plan";

/**
 * Pure mappers that turn persisted entities into the shapes the deterministic
 * workout builder understands (TASK 9.1 context builder). Kept free of Prisma
 * runtime types so they can be unit tested in isolation.
 */

export type ExerciseWithMuscles = {
  id: string;
  nameRu: string;
  nameEn: string;
  equipment: string[];
  movementType: string | null;
  movementPattern: string | null;
  isBodyweight: boolean;
  riskTags: string[];
  muscles: Array<{ involvement: string; muscleGroup: { slug: string } }>;
};

export function toPlanExercise(exercise: ExerciseWithMuscles): PlanExercise {
  const primaryMuscles: string[] = [];
  const secondaryMuscles: string[] = [];
  for (const muscle of exercise.muscles) {
    if (muscle.involvement === "primary") {
      primaryMuscles.push(muscle.muscleGroup.slug);
    } else {
      secondaryMuscles.push(muscle.muscleGroup.slug);
    }
  }

  return {
    id: exercise.id,
    nameRu: exercise.nameRu,
    nameEn: exercise.nameEn,
    equipment: exercise.equipment,
    movementType: exercise.movementType,
    movementPattern: exercise.movementPattern,
    isBodyweight: exercise.isBodyweight,
    riskTags: exercise.riskTags,
    primaryMuscles,
    secondaryMuscles,
  };
}

const FOCUS_GROUPS: Record<string, string[]> = {
  full_body: [],
  fullbody: [],
  general: [],
  upper_body: [
    "chest",
    "back",
    "lats",
    "traps",
    "front_delts",
    "side_delts",
    "rear_delts",
    "biceps",
    "triceps",
  ],
  lower_body: ["quads", "hamstrings", "glutes", "calves", "adductors", "abductors"],
  legs: ["quads", "hamstrings", "glutes", "calves", "adductors", "abductors"],
  push: ["chest", "front_delts", "side_delts", "triceps"],
  pull: ["back", "lats", "rear_delts", "biceps", "traps"],
  core: ["abs", "obliques", "lower_back"],
};

const KNOWN_MUSCLES = new Set([
  "chest",
  "back",
  "lats",
  "traps",
  "shoulders",
  "front_delts",
  "side_delts",
  "rear_delts",
  "biceps",
  "triceps",
  "forearms",
  "quads",
  "hamstrings",
  "glutes",
  "calves",
  "abs",
  "obliques",
  "lower_back",
  "adductors",
  "abductors",
]);

/**
 * Resolves a free-form focus token (e.g. "upper_body", "push", or a muscle
 * slug) into target muscle slugs. Empty array means full-body / coach's choice.
 */
export function resolveFocusMuscles(focus?: string | null): string[] {
  const value = (focus ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (!value) return [];
  if (value in FOCUS_GROUPS) return FOCUS_GROUPS[value];
  if (KNOWN_MUSCLES.has(value)) return [value];
  return [];
}

const BODY_PART_RISK_TAGS: Record<string, string[]> = {
  shoulder: ["shoulder_stress"],
  shoulders: ["shoulder_stress"],
  плечо: ["shoulder_stress"],
  knee: ["knee_stress"],
  knees: ["knee_stress"],
  колено: ["knee_stress"],
  back: ["lower_back_stress", "lower_back_position"],
  lower_back: ["lower_back_stress", "lower_back_position"],
  spine: ["lower_back_stress", "lower_back_position"],
  спина: ["lower_back_stress", "lower_back_position"],
  поясница: ["lower_back_stress", "lower_back_position"],
  hamstring: ["hamstring_stress"],
  hamstrings: ["hamstring_stress"],
};

export type ConstraintInput = {
  bodyPart?: string | null;
  active?: boolean | null;
};

/**
 * Derives risk tags to avoid from active client constraints, so injured body
 * parts steer exercise selection (AI spec hard rule: respect constraints).
 */
export function extractAvoidRiskTags(constraints: ConstraintInput[]): string[] {
  const tags = new Set<string>();
  for (const constraint of constraints) {
    if (constraint.active === false) continue;
    const part = (constraint.bodyPart ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (!part) continue;
    for (const tag of BODY_PART_RISK_TAGS[part] ?? []) {
      tags.add(tag);
    }
    tags.add(`${part}_stress`);
  }
  return [...tags];
}
