import { epleyE1rm, recommendLoad } from "../../domain/calculators/load";

export type CompletedSet = {
  workoutId: string;
  workoutCompletedAt: Date | null;
  workoutCreatedAt: Date;
  weightKg: number;
  reps: number;
  rpe: number | null;
};

export function buildExerciseHistory(sets: CompletedSet[], experienceLevel?: string | null) {
  const sortedSets = [...sets].sort((a, b) => {
    const aTime = (a.workoutCompletedAt ?? a.workoutCreatedAt).getTime();
    const bTime = (b.workoutCompletedAt ?? b.workoutCreatedAt).getTime();
    return bTime - aTime;
  });
  const bestSet = sortedSets.reduce<CompletedSet | null>((best, set) => {
    if (!best) return set;
    return epleyE1rm(set.weightKg, set.reps) > epleyE1rm(best.weightKg, best.reps)
      ? set
      : best;
  }, null);
  const lastSet = sortedSets[0] ?? null;
  const lastDate = lastSet ? lastSet.workoutCompletedAt ?? lastSet.workoutCreatedAt : null;
  const daysSinceLastPerformance = lastDate
    ? Math.floor((Date.now() - lastDate.getTime()) / 86_400_000)
    : null;

  return {
    timesPerformed: new Set(sortedSets.map((set) => set.workoutId)).size,
    lastPerformances: sortedSets.slice(0, 5).map((set) => ({
      workoutId: set.workoutId,
      performedAt: (set.workoutCompletedAt ?? set.workoutCreatedAt).toISOString(),
      weightKg: set.weightKg,
      reps: set.reps,
      rpe: set.rpe,
      e1rm: roundOneDecimal(epleyE1rm(set.weightKg, set.reps)),
    })),
    bestSet: bestSet
      ? {
          workoutId: bestSet.workoutId,
          performedAt: (
            bestSet.workoutCompletedAt ?? bestSet.workoutCreatedAt
          ).toISOString(),
          weightKg: bestSet.weightKg,
          reps: bestSet.reps,
          rpe: bestSet.rpe,
          e1rm: roundOneDecimal(epleyE1rm(bestSet.weightKg, bestSet.reps)),
        }
      : null,
    bestE1rm: bestSet ? roundOneDecimal(epleyE1rm(bestSet.weightKg, bestSet.reps)) : null,
    recommendation: recommendLoad({
      lastWeightKg: lastSet?.weightKg,
      lastReps: lastSet?.reps,
      lastRpe: lastSet?.rpe,
      daysSinceLastPerformance,
      experienceLevel,
      repRange: [8, 10],
    }),
  };
}

function roundOneDecimal(value: number) {
  return Math.round(value * 10) / 10;
}
