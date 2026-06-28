import {
  calculateReadiness,
  readinessStatus,
  type MuscleSetStress,
  type ReadinessStatus,
} from "../../domain/calculators/recovery";

export type MuscleGroupRef = {
  id: string;
  slug: string;
  nameRu: string;
  nameEn: string;
};

export type ReadinessSetInput = {
  rpe: number | null;
  setType?: string | null;
  daysSince: number;
  muscles: Array<{
    muscleGroup: MuscleGroupRef;
    contribution: number;
  }>;
};

export type MuscleReadiness = {
  muscleGroup: MuscleGroupRef;
  score: number;
  status: ReadinessStatus;
  remainingFatigue: number;
  setCount: number;
  lastTrainedDaysAgo: number | null;
};

export type ClientReadiness = {
  overall: {
    score: number;
    status: ReadinessStatus;
  };
  muscles: MuscleReadiness[];
};

const KNOWN_SET_TYPES: MuscleSetStress["setType"][] = [
  "warmup",
  "working",
  "drop",
  "failure",
];

function normalizeSetType(setType?: string | null): MuscleSetStress["setType"] {
  if (setType && (KNOWN_SET_TYPES as string[]).includes(setType)) {
    return setType as MuscleSetStress["setType"];
  }
  return "working";
}

/**
 * Aggregates completed sets into per-muscle readiness using the deterministic
 * recovery calculator. Only muscles the client actually trained in the window
 * are returned, sorted most-fatigued first so the coach sees risks at the top.
 */
export function buildClientReadiness(sets: ReadinessSetInput[]): ClientReadiness {
  const stressByMuscle = new Map<
    string,
    { ref: MuscleGroupRef; stress: MuscleSetStress[]; minDaysSince: number }
  >();

  for (const set of sets) {
    const setType = normalizeSetType(set.setType);
    for (const muscle of set.muscles) {
      const existing = stressByMuscle.get(muscle.muscleGroup.id);
      const entry: MuscleSetStress = {
        contribution: muscle.contribution,
        rpe: set.rpe,
        setType,
        daysSince: set.daysSince,
      };
      if (existing) {
        existing.stress.push(entry);
        existing.minDaysSince = Math.min(existing.minDaysSince, set.daysSince);
      } else {
        stressByMuscle.set(muscle.muscleGroup.id, {
          ref: muscle.muscleGroup,
          stress: [entry],
          minDaysSince: set.daysSince,
        });
      }
    }
  }

  const muscles: MuscleReadiness[] = [];
  for (const { ref, stress, minDaysSince } of stressByMuscle.values()) {
    const readiness = calculateReadiness(stress);
    muscles.push({
      muscleGroup: ref,
      score: readiness.score,
      status: readiness.status,
      remainingFatigue: roundTwoDecimals(readiness.remainingFatigue),
      setCount: stress.length,
      lastTrainedDaysAgo: Number.isFinite(minDaysSince) ? minDaysSince : null,
    });
  }

  muscles.sort((a, b) => a.score - b.score || a.muscleGroup.slug.localeCompare(b.muscleGroup.slug));

  const overallScore = muscles.length
    ? Math.min(...muscles.map((muscle) => muscle.score))
    : 100;

  return {
    overall: {
      score: overallScore,
      status: readinessStatus(overallScore),
    },
    muscles,
  };
}

function roundTwoDecimals(value: number) {
  return Math.round(value * 100) / 100;
}
