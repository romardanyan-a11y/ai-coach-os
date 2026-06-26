export type ExerciseCandidate = {
  id: string;
  nameRu: string;
  nameEn: string;
  aliases: string[];
};

export type ParsedWorkout = {
  exercises: Array<{
    exerciseNameRaw: string;
    matchedExerciseId: string | null;
    confidence: number;
    sets: Array<{
      weightKg?: number | null;
      reps?: number | null;
      rpe?: number | null;
      notes?: string;
    }>;
    notes?: string;
  }>;
  warnings: string[];
};

const numberWords = new Map([
  ["один", 1],
  ["одна", 1],
  ["одно", 1],
  ["два", 2],
  ["две", 2],
  ["три", 3],
  ["четыре", 4],
  ["пять", 5],
  ["шесть", 6],
  ["семь", 7],
  ["восемь", 8],
  ["девять", 9],
  ["десять", 10],
]);

export function parseWorkoutText(
  text: string,
  candidates: ExerciseCandidate[],
): ParsedWorkout {
  const normalized = normalizeText(text);
  const warnings: string[] = [];

  if (!normalized) {
    return { exercises: [], warnings: ["Пустой текст тренировки."] };
  }

  const matches = findExerciseMatches(normalized, candidates);

  if (matches.length === 0) {
    return {
      exercises: [],
      warnings: ["Не удалось сопоставить упражнения с базой."],
    };
  }

  const exercises = matches.map((match, index) => {
    const nextMatch = matches[index + 1];
    const segment = normalized.slice(
      match.index,
      nextMatch ? nextMatch.index : normalized.length,
    );
    const setTemplate = parseSetTemplate(segment);

    if (!setTemplate.weightKg || !setTemplate.reps) {
      warnings.push(`Не полностью распознана нагрузка для "${match.raw}".`);
    }

    return {
      exerciseNameRaw: match.raw,
      matchedExerciseId: match.candidate.id,
      confidence: match.confidence,
      sets: Array.from({ length: setTemplate.setCount }, () => ({
        weightKg: setTemplate.weightKg,
        reps: setTemplate.reps,
        rpe: setTemplate.rpe,
      })),
    };
  });

  return { exercises, warnings };
}

function findExerciseMatches(text: string, candidates: ExerciseCandidate[]) {
  const aliases = candidates
    .flatMap((candidate) =>
      [candidate.nameRu, candidate.nameEn, ...candidate.aliases].map((alias) => ({
        alias: normalizeText(alias),
        candidate,
      })),
    )
    .filter((item) => item.alias.length >= 3)
    .sort((a, b) => b.alias.length - a.alias.length);

  const usedRanges: Array<[number, number]> = [];
  const matches: Array<{
    index: number;
    raw: string;
    confidence: number;
    candidate: ExerciseCandidate;
  }> = [];

  for (const item of aliases) {
    const index = text.indexOf(item.alias);

    if (index < 0) continue;

    const end = index + item.alias.length;
    const overlaps = usedRanges.some(([start, rangeEnd]) => {
      return index < rangeEnd && end > start;
    });

    if (overlaps) continue;

    usedRanges.push([index, end]);
    matches.push({
      index,
      raw: item.alias,
      confidence: item.alias.length <= 4 ? 0.72 : 0.9,
      candidate: item.candidate,
    });
  }

  return matches.sort((a, b) => a.index - b.index);
}

function parseSetTemplate(segment: string) {
  const loadMatch = segment.match(
    /(?<weight>\d+(?:[.,]\d+)?)\s*(?:кг|kg)?\s*(?:на|x|х|по)\s*(?<reps>\d+)/i,
  );
  const setCountMatch = segment.match(
    /(?<count>\d+|один|одна|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять)\s*(?:подход|подхода|подходов|сета|сет)/i,
  );
  const rpeMatch = segment.match(/rpe\s*(?<rpe>\d+(?:[.,]\d+)?)/i);

  return {
    weightKg: loadMatch?.groups?.weight
      ? parseNumber(loadMatch.groups.weight)
      : null,
    reps: loadMatch?.groups?.reps ? Number(loadMatch.groups.reps) : null,
    setCount: parseSetCount(setCountMatch?.groups?.count),
    rpe: rpeMatch?.groups?.rpe ? parseNumber(rpeMatch.groups.rpe) : null,
  };
}

function parseSetCount(value?: string) {
  if (!value) return 1;

  if (/^\d+$/.test(value)) {
    return clamp(Number(value), 1, 20);
  }

  return clamp(numberWords.get(value) ?? 1, 1, 20);
}

function parseNumber(value: string) {
  return Number(value.replace(",", "."));
}

function normalizeText(value: string) {
  return value.trim().toLowerCase().replaceAll("ё", "е").replace(/\s+/g, " ");
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
