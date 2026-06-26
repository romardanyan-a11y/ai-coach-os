export type MuscleSetStress = {
  contribution: number;
  rpe?: number | null;
  setType?: "warmup" | "working" | "drop" | "failure";
  daysSince: number;
};

export type ReadinessStatus = "ready" | "partial" | "fatigued";

export type ReadinessResult = {
  score: number;
  status: ReadinessStatus;
  remainingFatigue: number;
};

const DECAY_K = 0.45;

export function calculateReadiness(sets: MuscleSetStress[]): ReadinessResult {
  const remainingFatigue = sets.reduce((total, set) => {
    const setStress =
      set.contribution * rpeFactor(set.rpe ?? 8) * setTypeFactor(set.setType ?? "working");
    return total + setStress * Math.exp(-DECAY_K * Math.max(0, set.daysSince));
  }, 0);

  const score = clamp(Math.round(100 - remainingFatigue * 10), 0, 100);

  return {
    score,
    status: readinessStatus(score),
    remainingFatigue,
  };
}

export function readinessStatus(score: number): ReadinessStatus {
  if (score < 40) return "fatigued";
  if (score < 75) return "partial";
  return "ready";
}

function rpeFactor(rpe: number) {
  if (rpe <= 6) return 0.7;
  if (rpe <= 7) return 1;
  if (rpe <= 8) return 1.2;
  if (rpe <= 9) return 1.5;
  return 1.8;
}

function setTypeFactor(setType: MuscleSetStress["setType"]) {
  if (setType === "warmup") return 0.35;
  if (setType === "drop") return 1.15;
  if (setType === "failure") return 1.35;
  return 1;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
