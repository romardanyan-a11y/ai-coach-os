export type ClientInsightTone = "ready" | "partial" | "fatigued" | "muted";

export type ClientInsight = {
  score: number;
  tone: ClientInsightTone;
  label: string;
  reason: string;
  nextAction: string;
};

export type ClientInsightWorkout = {
  createdAt?: string;
  startedAt?: string | null;
  completedAt?: string | null;
  exercises: Array<{
    sets: unknown[];
  }>;
};

export type ClientInsightConstraint = {
  active?: boolean;
};

export type ClientInsightMeasurement = {
  weightKg: number | null;
};

export type ClientInsightInput = {
  workoutHistory: ClientInsightWorkout[];
  clientConstraints: ClientInsightConstraint[];
  latestMeasurement: ClientInsightMeasurement | null;
  previousMeasurement: ClientInsightMeasurement | null;
  now?: Date;
};

export function buildClientInsight({
  workoutHistory,
  clientConstraints,
  latestMeasurement,
  previousMeasurement,
  now = new Date(),
}: ClientInsightInput): ClientInsight {
  if (workoutHistory.length === 0) {
    return {
      score: 58,
      tone: "partial",
      label: "Start",
      reason: "Истории тренировок пока нет, нагрузку лучше выбирать от техники и RPE.",
      nextAction: "Проведите первую тренировку и сохраните 2-3 рабочих подхода.",
    };
  }

  const lastWorkout = workoutHistory[0];
  const lastWorkoutDate = new Date(
    lastWorkout.completedAt ?? lastWorkout.startedAt ?? lastWorkout.createdAt ?? "",
  );
  const daysSinceLastWorkout = Number.isFinite(lastWorkoutDate.getTime())
    ? Math.max(0, Math.floor((now.getTime() - lastWorkoutDate.getTime()) / 86_400_000))
    : 0;
  const totalSets = workoutHistory.reduce(
    (total, workout) => total + countWorkoutSets(workout),
    0,
  );
  const activeConstraintCount = clientConstraints.filter(
    (constraint) => constraint.active !== false,
  ).length;
  const weightDelta =
    latestMeasurement?.weightKg && previousMeasurement?.weightKg
      ? latestMeasurement.weightKg - previousMeasurement.weightKg
      : null;

  let score = 88;
  const reasons: string[] = [];

  if (daysSinceLastWorkout >= 14) {
    score -= 22;
    reasons.push("перерыв больше двух недель");
  } else if (daysSinceLastWorkout >= 7) {
    score -= 10;
    reasons.push("прошла неделя без тренировки");
  }

  if (activeConstraintCount > 0) {
    score -= Math.min(24, activeConstraintCount * 8);
    reasons.push("есть активные ограничения");
  }

  if (totalSets < 12) {
    score -= 8;
    reasons.push("мало истории по нагрузкам");
  }

  if (weightDelta !== null && Math.abs(weightDelta) >= 2) {
    score -= 6;
    reasons.push("заметное изменение веса");
  }

  score = Math.max(18, Math.min(100, score));
  const tone = getInsightTone(score);
  const label = tone === "ready" ? "Ready" : tone === "partial" ? "Watch" : "Care";
  const reason = reasons.length
    ? `Учтите: ${reasons.join(", ")}.`
    : "Ритм стабильный, можно работать от обычного плана.";
  const nextAction =
    tone === "ready"
      ? "Следующий шаг: держите план и обновляйте рабочие веса."
      : tone === "partial"
        ? "Следующий шаг: начните с разминочных подходов и проверьте RPE."
        : "Следующий шаг: снизьте объём и обходите ограничения.";

  return { score, tone, label, reason, nextAction };
}

function countWorkoutSets(workout: ClientInsightWorkout) {
  return workout.exercises.reduce(
    (total, exercise) => total + exercise.sets.length,
    0,
  );
}

function getInsightTone(score: number): ClientInsightTone {
  if (score < 45) return "fatigued";
  if (score < 74) return "partial";
  return "ready";
}
