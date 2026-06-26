export type LoadRecommendationInput = {
  lastWeightKg?: number | null;
  lastReps?: number | null;
  lastRpe?: number | null;
  readinessScore?: number | null;
  daysSinceLastPerformance?: number | null;
  experienceLevel?: string | null;
  repRange?: [number, number];
};

export type LoadRecommendation = {
  recommendedWeightKg: number | null;
  repRange: [number, number];
  targetRpe: number;
  confidence: number;
  reason: string;
};

export function epleyE1rm(weightKg: number, reps: number) {
  assertPositive(weightKg, "weightKg");
  assertPositive(reps, "reps");
  return weightKg * (1 + reps / 30);
}

export function brzyckiE1rm(weightKg: number, reps: number) {
  assertPositive(weightKg, "weightKg");
  assertPositive(reps, "reps");

  if (reps >= 37) {
    throw new RangeError("Brzycki formula requires reps below 37.");
  }

  return (weightKg * 36) / (37 - reps);
}

export function predictedRepsFromEpley(estimatedOneRepMax: number, targetWeightKg: number) {
  assertPositive(estimatedOneRepMax, "estimatedOneRepMax");
  assertPositive(targetWeightKg, "targetWeightKg");
  return Math.max(0, 30 * (estimatedOneRepMax / targetWeightKg - 1));
}

export function recommendLoad(input: LoadRecommendationInput): LoadRecommendation {
  const repRange = input.repRange ?? [8, 10];
  const targetRpe = 8;

  if (!input.lastWeightKg || !input.lastReps) {
    return {
      recommendedWeightKg: null,
      repRange,
      targetRpe,
      confidence: 0.35,
      reason: "Нет истории по упражнению: тренеру нужно выбрать консервативный стартовый вес.",
    };
  }

  let multiplier = 1;
  const reasons: string[] = [];
  const isBeginner = input.experienceLevel === "beginner";
  const jump = isBeginner ? 0.025 : 0.05;

  if (input.lastReps >= repRange[1] && (input.lastRpe ?? targetRpe) <= 8) {
    multiplier += jump;
    reasons.push("прошлый подход достиг верхней границы повторений при RPE не выше 8");
  }

  if ((input.lastRpe ?? 0) >= 9) {
    multiplier -= 0.05;
    reasons.push("прошлый RPE был высоким");
  }

  if ((input.daysSinceLastPerformance ?? 0) > 21) {
    multiplier -= isBeginner ? 0.1 : 0.075;
    reasons.push("после упражнения был длинный перерыв");
  }

  if ((input.readinessScore ?? 100) < 40) {
    multiplier -= 0.1;
    reasons.push("готовность целевых мышц ниже 40");
  }

  const recommendedWeightKg = roundToIncrement(input.lastWeightKg * multiplier, 2.5);

  return {
    recommendedWeightKg,
    repRange,
    targetRpe,
    confidence: Math.max(0.45, Math.min(0.9, reasons.length ? 0.75 : 0.65)),
    reason: reasons.length
      ? `Рекомендация основана на истории: ${reasons.join(", ")}.`
      : "Рекомендация сохраняет прошлую нагрузку, так как явных причин менять вес нет.",
  };
}

function roundToIncrement(value: number, increment: number) {
  return Math.max(increment, Math.round(value / increment) * increment);
}

function assertPositive(value: number, name: string) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive number.`);
  }
}
