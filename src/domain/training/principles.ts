/**
 * Evidence knowledge layer.
 *
 * Encodes conservative, source-backed resistance-training defaults so the
 * workout generator does not rely on model memory (see 06_AI_SYSTEM_SPEC.md).
 * Numbers are intentionally mainstream and err toward safety; they are
 * starting points a coach reviews, not prescriptions.
 */

export type TrainingGoal = "strength" | "hypertrophy" | "endurance" | "general";

export type GoalPrescription = {
  /** Inclusive target repetition window for working sets. */
  repRange: [number, number];
  /** Target RPE (rate of perceived exertion, 1-10). */
  targetRpe: number;
  /** Target reps-in-reserve window (proximity to failure). */
  targetRirRange: [number, number];
  /** Rest between sets for multi-joint/compound work, seconds. */
  restSecondsCompound: number;
  /** Rest between sets for single-joint/isolation work, seconds. */
  restSecondsIsolation: number;
  /** Typical working intensity as a fraction of 1RM. */
  intensityPctOf1rm: [number, number];
  /** Default working sets for a compound exercise in one session. */
  compoundSets: number;
  /** Default working sets for an isolation exercise in one session. */
  isolationSets: number;
};

const GOAL_PRESCRIPTIONS: Record<TrainingGoal, GoalPrescription> = {
  // Heavy loads, low reps, long rest. ACSM: strength ~>=80% 1RM, 2-3 sets.
  strength: {
    repRange: [3, 6],
    targetRpe: 8,
    targetRirRange: [1, 2],
    restSecondsCompound: 180,
    restSecondsIsolation: 120,
    intensityPctOf1rm: [0.8, 0.9],
    compoundSets: 4,
    isolationSets: 3,
  },
  // Moderate loads/reps; effort close to failure drives growth across a wide
  // load span (~30-80% 1RM) when sets are taken near failure.
  hypertrophy: {
    repRange: [8, 12],
    targetRpe: 8,
    targetRirRange: [1, 3],
    restSecondsCompound: 150,
    restSecondsIsolation: 90,
    intensityPctOf1rm: [0.67, 0.8],
    compoundSets: 3,
    isolationSets: 3,
  },
  // Light loads, high reps, short rest.
  endurance: {
    repRange: [15, 20],
    targetRpe: 7,
    targetRirRange: [2, 4],
    restSecondsCompound: 75,
    restSecondsIsolation: 60,
    intensityPctOf1rm: [0.4, 0.6],
    compoundSets: 3,
    isolationSets: 2,
  },
  // Balanced default for general fitness clients.
  general: {
    repRange: [8, 12],
    targetRpe: 7,
    targetRirRange: [2, 4],
    restSecondsCompound: 120,
    restSecondsIsolation: 75,
    intensityPctOf1rm: [0.6, 0.75],
    compoundSets: 3,
    isolationSets: 3,
  },
};

export function normalizeGoal(goal?: string | null): TrainingGoal {
  const value = (goal ?? "").trim().toLowerCase();
  if (value === "strength" || value === "сила") return "strength";
  if (
    value === "hypertrophy" ||
    value === "muscle" ||
    value === "гипертрофия" ||
    value === "масса"
  ) {
    return "hypertrophy";
  }
  if (value === "endurance" || value === "выносливость") return "endurance";
  return "general";
}

export function goalPrescription(goal: TrainingGoal): GoalPrescription {
  return GOAL_PRESCRIPTIONS[goal];
}

export type VolumeLandmarks = {
  /** Minimum effective volume — weekly sets needed to grow. */
  mev: number;
  /** Maximum adaptive volume — productive working range. */
  mav: number;
  /** Maximum recoverable volume — upper ceiling before overreaching. */
  mrv: number;
};

type MuscleSizeClass = "large" | "medium" | "small";

// Larger muscle groups tolerate (and often need) more weekly volume than small
// ones. Landmarks below are conservative mainstream values per muscle/week.
const SIZE_LANDMARKS: Record<MuscleSizeClass, VolumeLandmarks> = {
  large: { mev: 10, mav: 18, mrv: 22 },
  medium: { mev: 8, mav: 14, mrv: 18 },
  small: { mev: 6, mav: 12, mrv: 16 },
};

const MUSCLE_SIZE_CLASS: Record<string, MuscleSizeClass> = {
  chest: "large",
  back: "large",
  lats: "large",
  quads: "large",
  hamstrings: "large",
  glutes: "large",
  shoulders: "medium",
  side_delts: "medium",
  front_delts: "small",
  rear_delts: "small",
  biceps: "medium",
  triceps: "medium",
  traps: "medium",
  forearms: "small",
  calves: "small",
  abs: "small",
  obliques: "small",
  lower_back: "small",
  adductors: "small",
  abductors: "small",
};

export function muscleSizeClass(muscleSlug: string): MuscleSizeClass {
  return MUSCLE_SIZE_CLASS[muscleSlug] ?? "medium";
}

export function weeklyVolumeLandmarks(muscleSlug: string): VolumeLandmarks {
  return SIZE_LANDMARKS[muscleSizeClass(muscleSlug)];
}

/**
 * Upper bound of *direct* working sets for one muscle in a single session.
 * Trained ideally >=2x/week, so a session should carry roughly half of the
 * adaptive weekly volume, never more than ~10 hard sets at once.
 */
export function perSessionSetCap(muscleSlug: string): number {
  const { mav } = weeklyVolumeLandmarks(muscleSlug);
  return Math.min(10, Math.ceil(mav / 2));
}

export type TrainingPrinciple = {
  id: string;
  title: string;
  summary: string;
  goal: string;
  population: string;
  confidenceLevel: "low" | "medium" | "high";
  sources: string[];
  active: boolean;
  version: string;
};

const VERSION = "training-principles-v1";

export const TRAINING_PRINCIPLES: TrainingPrinciple[] = [
  {
    id: "weekly_volume",
    title: "Недельный объём ~10+ рабочих подходов на мышцу",
    summary:
      "Около 10 и более рабочих подходов на мышечную группу в неделю заметно увеличивают гипертрофию по сравнению с малым объёмом; рост продолжается примерно до 20 подходов с убывающей отдачей. Крупные мышцы переносят больше объёма, чем мелкие.",
    goal: "hypertrophy",
    population: "healthy_adults",
    confidenceLevel: "high",
    sources: [
      "https://pubmed.ncbi.nlm.nih.gov/28834797/",
      "https://acsm.org/resistance-training-guidelines-update-2026/",
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC8884877/",
    ],
    active: true,
    version: VERSION,
  },
  {
    id: "rep_load_continuum",
    title: "Континуум повторений: сила / масса / выносливость",
    summary:
      "Сила лучше всего растёт на тяжёлых весах и малом числе повторов (≈80–100% 1ПМ, 1–6 повторов); гипертрофия — на умеренных (≈60–80% 1ПМ, 6–12), хотя при работе близко к отказу диапазон нагрузок шире; локальная выносливость — на лёгких весах и 15+ повторах.",
    goal: "all",
    population: "healthy_adults",
    confidenceLevel: "high",
    sources: [
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC7927075/",
      "https://acsm.org/resistance-training-guidelines-update-2026/",
    ],
    active: true,
    version: VERSION,
  },
  {
    id: "proximity_to_failure",
    title: "Работа близко к отказу (RIR 0–3)",
    summary:
      "Для гипертрофии важно доводить подходы близко к мышечному отказу; 1–3 повтора в запасе (RIR) дают сопоставимый рост с работой до отказа при меньшей утомляемости и риске. Удобно задавать целевой RIR/RPE и под него подбирать вес.",
    goal: "hypertrophy",
    population: "trained_adults",
    confidenceLevel: "medium",
    sources: [
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC11127506/",
      "https://www.tandfonline.com/doi/full/10.1080/02640414.2024.2321021",
    ],
    active: true,
    version: VERSION,
  },
  {
    id: "rest_intervals",
    title: "Отдых между подходами ≥2 минут на базовых",
    summary:
      "Более длинный отдых (около 2–3 минут) на многосуставных упражнениях даёт больший прирост силы и массы, чем 1 минута. На изолирующих движениях достаточно 1–2 минут.",
    goal: "all",
    population: "trained_adults",
    confidenceLevel: "medium",
    sources: [
      "https://pubmed.ncbi.nlm.nih.gov/26605807/",
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC11349676/",
    ],
    active: true,
    version: VERSION,
  },
  {
    id: "training_frequency",
    title: "Тренировать мышцу ≥2 раз в неделю",
    summary:
      "При равном недельном объёме частота 2 раза в неделю на мышечную группу даёт не меньший, а часто больший рост, чем 1 раз. Поэтому объём недели стоит делить минимум на две сессии.",
    goal: "hypertrophy",
    population: "healthy_adults",
    confidenceLevel: "high",
    sources: [
      "https://pubmed.ncbi.nlm.nih.gov/27102172/",
      "https://pubmed.ncbi.nlm.nih.gov/30558493/",
    ],
    active: true,
    version: VERSION,
  },
  {
    id: "progressive_overload",
    title: "Прогрессивная перегрузка",
    summary:
      "Чтобы прогресс продолжался, со временем нужно повышать нагрузку: вес, повторы или качественный объём — постепенно и контролируемо, отслеживая технику и восстановление.",
    goal: "all",
    population: "healthy_adults",
    confidenceLevel: "high",
    sources: ["https://pmc.ncbi.nlm.nih.gov/articles/PMC7927075/"],
    active: true,
    version: VERSION,
  },
  {
    id: "exercise_order",
    title: "Базовые упражнения раньше изолирующих",
    summary:
      "Многосуставные упражнения выполняют в начале тренировки, пока выше свежесть и техника, а изолирующие — после. Это стандартная рекомендация по порядку упражнений.",
    goal: "all",
    population: "healthy_adults",
    confidenceLevel: "medium",
    sources: ["https://acsm.org/resistance-training-guidelines-update-2026/"],
    active: true,
    version: VERSION,
  },
];

export function activeTrainingPrinciples(): TrainingPrinciple[] {
  return TRAINING_PRINCIPLES.filter((principle) => principle.active);
}
