import {
  goalPrescription,
  perSessionSetCap,
  weeklyVolumeLandmarks,
  type GoalPrescription,
  type TrainingGoal,
} from "./principles";

export type PlanExercise = {
  id: string;
  nameRu: string;
  nameEn: string;
  equipment: string[];
  movementType: string | null;
  movementPattern: string | null;
  isBodyweight: boolean;
  riskTags: string[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
};

export type MuscleReadinessInput = {
  muscleSlug: string;
  score: number;
};

export type PlanRequest = {
  goal: TrainingGoal;
  /** Target muscle slugs; empty means full-body / coach's choice. */
  focusMuscles: string[];
  durationMinutes: number;
  /** Available equipment; null/undefined means do not filter. */
  equipment?: string[] | null;
  experienceLevel?: string | null;
  /** Risk tags to avoid, derived from active client constraints. */
  avoidRiskTags?: string[];
  readiness?: MuscleReadinessInput[];
};

export type PlannedSet = {
  targetRepsMin: number | null;
  targetRepsMax: number | null;
  recommendedWeightKg: number | null;
  targetRpe: number | null;
};

export type PlannedExercise = {
  exerciseId: string;
  name: string;
  orderIndex: number;
  sets: PlannedSet[];
  restSeconds: number | null;
  reason: string;
};

export type WorkoutPlan = {
  title: string;
  goal: TrainingGoal;
  estimatedDurationMinutes: number;
  exercises: PlannedExercise[];
  warnings: string[];
  coachNotes?: string;
};

const MAX_EXERCISES = 8;
const MIN_EXERCISES = 3;
const READINESS_AVOID_THRESHOLD = 40;
const READINESS_CAUTION_THRESHOLD = 75;
// Approximate working time under tension per set, added to the rest interval
// when estimating session duration.
const WORK_SECONDS_COMPOUND = 45;
const WORK_SECONDS_ISOLATION = 30;
const TRANSITION_SECONDS = 45;

export function isCompoundExercise(exercise: PlanExercise): boolean {
  if (exercise.movementType === "isolation") return false;
  // Multi-muscle movements without an explicit type are treated as compound.
  return exercise.primaryMuscles.length + exercise.secondaryMuscles.length > 1;
}

function hasRequiredEquipment(
  exercise: PlanExercise,
  available: Set<string> | null,
): boolean {
  if (!available) return true;
  if (exercise.isBodyweight && exercise.equipment.length === 0) return true;
  return exercise.equipment.every((item) => available.has(item));
}

function readinessFor(
  muscleSlug: string,
  readiness: MuscleReadinessInput[] | undefined,
): number | null {
  const found = readiness?.find((entry) => entry.muscleSlug === muscleSlug);
  return found ? found.score : null;
}

function lowestPrimaryReadiness(
  exercise: PlanExercise,
  readiness: MuscleReadinessInput[] | undefined,
): number | null {
  const scores = exercise.primaryMuscles
    .map((muscle) => readinessFor(muscle, readiness))
    .filter((score): score is number => score !== null);
  return scores.length ? Math.min(...scores) : null;
}

function relevanceScore(exercise: PlanExercise, focus: Set<string>): number {
  if (focus.size === 0) {
    // Full body: prefer compounds that hit more musculature.
    const breadth = exercise.primaryMuscles.length + exercise.secondaryMuscles.length * 0.5;
    return breadth + (isCompoundExercise(exercise) ? 1 : 0);
  }
  let score = 0;
  for (const muscle of exercise.primaryMuscles) {
    if (focus.has(muscle)) score += 2;
  }
  for (const muscle of exercise.secondaryMuscles) {
    if (focus.has(muscle)) score += 0.5;
  }
  return score;
}

function buildSets(
  count: number,
  prescription: GoalPrescription,
  targetRpe: number,
): PlannedSet[] {
  return Array.from({ length: count }, () => ({
    targetRepsMin: prescription.repRange[0],
    targetRepsMax: prescription.repRange[1],
    // Load is intentionally left for the deterministic load engine / coach,
    // which uses per-exercise history. The generator never invents weights.
    recommendedWeightKg: null,
    targetRpe,
  }));
}

function exerciseSeconds(isCompound: boolean, sets: number, restSeconds: number): number {
  const work = isCompound ? WORK_SECONDS_COMPOUND : WORK_SECONDS_ISOLATION;
  return sets * (restSeconds + work) + TRANSITION_SECONDS;
}

function muscleLabel(slug: string): string {
  return slug.replace(/_/g, " ");
}

/**
 * Deterministic, evidence-guided workout builder (ADR-004). Picks exercises
 * from the provided candidates only, compounds first, respecting equipment,
 * client constraints, muscle readiness, per-session volume caps and a time
 * budget. Loads are never invented — that is the load engine's job.
 */
export function buildWorkoutPlan(
  candidates: PlanExercise[],
  request: PlanRequest,
): WorkoutPlan {
  const prescription = goalPrescription(request.goal);
  const focus = new Set(request.focusMuscles);
  const avoid = new Set(request.avoidRiskTags ?? []);
  const available = request.equipment && request.equipment.length > 0
    ? new Set(request.equipment)
    : null;
  const warnings: string[] = [];

  const eligible = candidates.filter((exercise) => {
    if (!hasRequiredEquipment(exercise, available)) return false;
    if (exercise.riskTags.some((tag) => avoid.has(tag))) return false;
    if (focus.size > 0 && relevanceScore(exercise, focus) <= 0) return false;
    const readiness = lowestPrimaryReadiness(exercise, request.readiness);
    if (readiness !== null && readiness < READINESS_AVOID_THRESHOLD) return false;
    return true;
  });

  if (candidates.some((e) => e.riskTags.some((tag) => avoid.has(tag)))) {
    warnings.push("Часть упражнений исключена из-за ограничений клиента.");
  }

  // Compounds first, then by how well they hit the target muscles.
  const ordered = [...eligible].sort((a, b) => {
    const compoundDelta = Number(isCompoundExercise(b)) - Number(isCompoundExercise(a));
    if (compoundDelta !== 0) return compoundDelta;
    const relevanceDelta = relevanceScore(b, focus) - relevanceScore(a, focus);
    if (relevanceDelta !== 0) return relevanceDelta;
    return a.id.localeCompare(b.id);
  });

  const timeBudgetSeconds = request.durationMinutes * 60;
  const setsPerMuscle = new Map<string, number>();
  const usedPatterns = new Map<string, number>();
  const chosen: PlannedExercise[] = [];
  let spentSeconds = 0;

  for (const exercise of ordered) {
    if (chosen.length >= MAX_EXERCISES) break;

    const compound = isCompoundExercise(exercise);
    const pattern = exercise.movementPattern ?? exercise.movementType ?? exercise.id;
    if ((usedPatterns.get(pattern) ?? 0) >= 2) continue;

    // Respect per-session volume caps on the primary muscles.
    const baseSets = compound ? prescription.compoundSets : prescription.isolationSets;
    const caution = exercise.primaryMuscles.some((muscle) => {
      const score = readinessFor(muscle, request.readiness);
      return score !== null && score < READINESS_CAUTION_THRESHOLD;
    });
    let sets = caution ? Math.max(2, baseSets - 1) : baseSets;

    const capRoom = Math.min(
      ...exercise.primaryMuscles.map(
        (muscle) => perSessionSetCap(muscle) - (setsPerMuscle.get(muscle) ?? 0),
      ),
      sets,
    );
    if (exercise.primaryMuscles.length > 0 && capRoom <= 0) continue;
    if (Number.isFinite(capRoom)) sets = Math.min(sets, Math.max(1, capRoom));

    const restSeconds = compound
      ? prescription.restSecondsCompound
      : prescription.restSecondsIsolation;
    const cost = exerciseSeconds(compound, sets, restSeconds);
    if (chosen.length >= MIN_EXERCISES && spentSeconds + cost > timeBudgetSeconds) {
      continue;
    }

    const targetRpe = caution ? Math.max(6, prescription.targetRpe - 1) : prescription.targetRpe;
    const focusedMuscle =
      exercise.primaryMuscles.find((muscle) => focus.has(muscle)) ??
      exercise.primaryMuscles[0] ??
      "целевые мышцы";
    const reasonParts = [
      `${compound ? "Базовое" : "Изолирующее"} движение на ${muscleLabel(focusedMuscle)}`,
    ];
    if (caution) {
      reasonParts.push("объём и RPE снижены из-за неполного восстановления");
    }

    chosen.push({
      exerciseId: exercise.id,
      name: exercise.nameRu,
      orderIndex: chosen.length + 1,
      sets: buildSets(sets, prescription, targetRpe),
      restSeconds,
      reason: `${reasonParts.join("; ")}.`,
    });

    spentSeconds += cost;
    usedPatterns.set(pattern, (usedPatterns.get(pattern) ?? 0) + 1);
    for (const muscle of exercise.primaryMuscles) {
      setsPerMuscle.set(muscle, (setsPerMuscle.get(muscle) ?? 0) + sets);
    }
  }

  if (chosen.length < MIN_EXERCISES) {
    warnings.push(
      "Недостаточно подходящих упражнений под заданные оборудование и ограничения.",
    );
  }

  for (const muscle of focus) {
    const score = readinessFor(muscle, request.readiness);
    if (score !== null && score < READINESS_AVOID_THRESHOLD) {
      warnings.push(
        `Готовность мышцы «${muscleLabel(muscle)}» ниже 40 — тяжёлая прямая работа исключена.`,
      );
    }
  }

  return {
    title: buildTitle(request),
    goal: request.goal,
    estimatedDurationMinutes: Math.round(spentSeconds / 60),
    exercises: chosen,
    warnings,
    coachNotes:
      "Веса подбираются по истории и самочувствию. Проверьте RPE после первого рабочего подхода и при необходимости скорректируйте нагрузку.",
  };
}

function buildTitle(request: PlanRequest): string {
  const goalLabel: Record<TrainingGoal, string> = {
    strength: "Сила",
    hypertrophy: "Гипертрофия",
    endurance: "Выносливость",
    general: "Общая",
  };
  const focusLabel = request.focusMuscles.length
    ? request.focusMuscles.slice(0, 2).map(muscleLabel).join(" / ")
    : "всё тело";
  return `${goalLabel[request.goal]} — ${focusLabel}`;
}

export type ValidationContext = {
  candidateIds: Set<string>;
  avoidRiskTags?: string[];
  riskTagsByExercise?: Map<string, string[]>;
  readiness?: MuscleReadinessInput[];
  primaryMusclesByExercise?: Map<string, string[]>;
};

/**
 * Safety validation pipeline (TASK 9.3 / AI spec). Returns warnings and a
 * sanitized plan with unknown/duplicate exercises removed. Used to vet any
 * plan — including one refined by the LLM — before a coach sees it.
 */
export function validateWorkoutPlan(
  plan: WorkoutPlan,
  context: ValidationContext,
): { plan: WorkoutPlan; warnings: string[] } {
  const warnings = [...plan.warnings];
  const seenIds = new Set<string>();
  const setsPerMuscle = new Map<string, number>();
  const sanitized: PlannedExercise[] = [];

  for (const exercise of plan.exercises) {
    if (!context.candidateIds.has(exercise.exerciseId)) {
      warnings.push(`Упражнение "${exercise.name}" вне списка кандидатов и убрано.`);
      continue;
    }
    if (seenIds.has(exercise.exerciseId)) {
      warnings.push(`Дубликат упражнения "${exercise.name}" убран.`);
      continue;
    }
    if (exercise.sets.length === 0) {
      warnings.push(`У упражнения "${exercise.name}" нет подходов и оно убрано.`);
      continue;
    }

    const riskTags = context.riskTagsByExercise?.get(exercise.exerciseId) ?? [];
    if (riskTags.some((tag) => (context.avoidRiskTags ?? []).includes(tag))) {
      warnings.push(
        `Упражнение "${exercise.name}" может конфликтовать с ограничениями клиента — проверьте вручную.`,
      );
    }

    const primaryMuscles = context.primaryMusclesByExercise?.get(exercise.exerciseId) ?? [];
    for (const muscle of primaryMuscles) {
      const next = (setsPerMuscle.get(muscle) ?? 0) + exercise.sets.length;
      setsPerMuscle.set(muscle, next);
      const readiness = readinessFor(muscle, context.readiness);
      if (readiness !== null && readiness < READINESS_AVOID_THRESHOLD) {
        warnings.push(
          `Мышца «${muscleLabel(muscle)}» слабо восстановлена (${readiness}) — нагрузка под вопросом.`,
        );
      }
    }

    seenIds.add(exercise.exerciseId);
    sanitized.push({ ...exercise, orderIndex: sanitized.length + 1 });
  }

  for (const [muscle, sets] of setsPerMuscle) {
    const { mrv } = weeklyVolumeLandmarks(muscle);
    const cap = perSessionSetCap(muscle);
    if (sets > cap) {
      warnings.push(
        `На мышцу «${muscleLabel(muscle)}» запланировано ${sets} подходов за сессию — выше разумного для одной тренировки (~${cap}, недельный максимум ~${mrv}).`,
      );
    }
  }

  return {
    plan: { ...plan, exercises: sanitized, warnings: dedupe(warnings) },
    warnings: dedupe(warnings),
  };
}

function dedupe(values: string[]): string[] {
  return [...new Set(values)];
}
