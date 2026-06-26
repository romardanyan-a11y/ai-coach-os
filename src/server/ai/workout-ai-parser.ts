import { z } from "zod";
import {
  ExerciseCandidate,
  ParsedWorkout,
  parseWorkoutText,
} from "./workout-text-parser";

const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_OPENAI_MODEL = "gpt-5.4-mini";
const PROMPT_VERSION = "workout-parser-v1";

const parsedSetSchema = z.object({
  weightKg: z.number().min(0).max(1000).nullable(),
  reps: z.number().int().min(0).max(500).nullable(),
  rpe: z.number().min(1).max(10).nullable(),
  notes: z.string().nullable(),
});

const parsedWorkoutSchema = z.object({
  exercises: z.array(
    z.object({
      exerciseNameRaw: z.string().min(1),
      matchedExerciseId: z.string().nullable(),
      confidence: z.number().min(0).max(1),
      sets: z.array(parsedSetSchema).min(1).max(30),
      notes: z.string().nullable(),
    }),
  ),
  warnings: z.array(z.string()),
});

type ParsedWorkoutFromModel = z.infer<typeof parsedWorkoutSchema>;

type ParseWorkoutTextWithAiInput = {
  text: string;
  candidates: ExerciseCandidate[];
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  timeoutMs?: number;
};

export type ParseWorkoutTextWithAiResult = {
  parsed: ParsedWorkout;
  provider: "openai" | "rule-based";
  model: string;
  promptVersion: string;
  status: "completed" | "completed_with_fallback";
  latencyMs: number;
  tokenUsage: unknown;
  fallbackReason?: string;
};

export async function parseWorkoutTextWithAi({
  text,
  candidates,
  apiKey = process.env.OPENAI_API_KEY,
  baseUrl = process.env.OPENAI_BASE_URL ?? DEFAULT_OPENAI_BASE_URL,
  model = process.env.OPENAI_MODEL ?? DEFAULT_OPENAI_MODEL,
  timeoutMs = 12_000,
}: ParseWorkoutTextWithAiInput): Promise<ParseWorkoutTextWithAiResult> {
  const startedAt = Date.now();

  if (!apiKey) {
    return buildRuleBasedResult({
      text,
      candidates,
      startedAt,
      fallbackReason: "OPENAI_API_KEY is not configured.",
    });
  }

  try {
    const response = await callOpenAiWorkoutParser({
      text,
      candidates,
      apiKey,
      baseUrl,
      model,
      timeoutMs,
    });
    const parsed = sanitizeModelParsedWorkout(response.parsed, candidates);

    return {
      parsed,
      provider: "openai",
      model,
      promptVersion: PROMPT_VERSION,
      status: "completed",
      latencyMs: Date.now() - startedAt,
      tokenUsage: response.usage,
    };
  } catch (error) {
    return buildRuleBasedResult({
      text,
      candidates,
      startedAt,
      model,
      fallbackReason:
        error instanceof Error ? error.message : "Unknown OpenAI parser error.",
    });
  }
}

async function callOpenAiWorkoutParser({
  text,
  candidates,
  apiKey,
  baseUrl,
  model,
  timeoutMs,
}: Required<
  Pick<
    ParseWorkoutTextWithAiInput,
    "text" | "candidates" | "apiKey" | "baseUrl" | "model" | "timeoutMs"
  >
>) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/responses`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        input: [
          {
            role: "system",
            content: [
              {
                type: "input_text",
                text: [
                  "Ты парсер тренировок для тренера.",
                  "Верни только структуру по схеме.",
                  "Сопоставляй упражнения только с переданным списком exercise ids.",
                  "Если не уверен в упражнении, matchedExerciseId должен быть null и добавь warning.",
                  "Не выдумывай веса, повторы или RPE: если значения нет в тексте, ставь null.",
                ].join(" "),
              },
            ],
          },
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: JSON.stringify({
                  workoutText: text,
                  exercises: candidates.map((candidate) => ({
                    id: candidate.id,
                    nameRu: candidate.nameRu,
                    nameEn: candidate.nameEn,
                    aliases: candidate.aliases,
                  })),
                }),
              },
            ],
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "parsed_workout",
            strict: true,
            schema: parsedWorkoutJsonSchema,
          },
        },
      }),
      signal: controller.signal,
    });

    const json = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(
        json?.error?.message ?? `OpenAI parser failed with ${response.status}.`,
      );
    }

    const outputText = extractOutputText(json);
    const parsedJson = JSON.parse(outputText);
    const parsed = parsedWorkoutSchema.parse(parsedJson);

    return {
      parsed,
      usage: json?.usage ?? null,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

function buildRuleBasedResult({
  text,
  candidates,
  startedAt,
  model = "rule-based",
  fallbackReason,
}: {
  text: string;
  candidates: ExerciseCandidate[];
  startedAt: number;
  model?: string;
  fallbackReason: string;
}): ParseWorkoutTextWithAiResult {
  const parsed = parseWorkoutText(text, candidates);

  return {
    parsed,
    provider: "rule-based",
    model,
    promptVersion:
      model === "rule-based" ? "deterministic-v0" : `${PROMPT_VERSION}:fallback`,
    status: model === "rule-based" ? "completed" : "completed_with_fallback",
    latencyMs: Date.now() - startedAt,
    tokenUsage: null,
    fallbackReason,
  };
}

function sanitizeModelParsedWorkout(
  parsed: ParsedWorkoutFromModel,
  candidates: ExerciseCandidate[],
): ParsedWorkout {
  const exerciseIds = new Set(candidates.map((candidate) => candidate.id));
  const warnings = [...parsed.warnings];

  return {
    exercises: parsed.exercises.map((exercise) => {
      const matchedExerciseId =
        exercise.matchedExerciseId && exerciseIds.has(exercise.matchedExerciseId)
          ? exercise.matchedExerciseId
          : null;

      if (exercise.matchedExerciseId && !matchedExerciseId) {
        warnings.push(
          `Модель вернула неизвестный exercise id для "${exercise.exerciseNameRaw}".`,
        );
      }

      return {
        exerciseNameRaw: exercise.exerciseNameRaw,
        matchedExerciseId,
        confidence: exercise.confidence,
        sets: exercise.sets.map((set) => ({
          weightKg: set.weightKg,
          reps: set.reps,
          rpe: set.rpe,
          ...(set.notes ? { notes: set.notes } : {}),
        })),
        ...(exercise.notes ? { notes: exercise.notes } : {}),
      };
    }),
    warnings,
  };
}

function extractOutputText(response: unknown) {
  if (
    response &&
    typeof response === "object" &&
    "output_text" in response &&
    typeof response.output_text === "string"
  ) {
    return response.output_text;
  }

  if (!response || typeof response !== "object" || !("output" in response)) {
    throw new Error("OpenAI response did not include output text.");
  }

  const output = response.output;

  if (!Array.isArray(output)) {
    throw new Error("OpenAI response output has unexpected shape.");
  }

  const text = output
    .flatMap((item) => {
      if (!item || typeof item !== "object" || !("content" in item)) return [];
      const content = item.content;
      if (!Array.isArray(content)) return [];

      return content.flatMap((part) => {
        if (!part || typeof part !== "object") return [];
        if ("text" in part && typeof part.text === "string") return [part.text];
        if ("output_text" in part && typeof part.output_text === "string") {
          return [part.output_text];
        }
        return [];
      });
    })
    .join("");

  if (!text) {
    throw new Error("OpenAI response output text was empty.");
  }

  return text;
}

const parsedWorkoutJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["exercises", "warnings"],
  properties: {
    exercises: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "exerciseNameRaw",
          "matchedExerciseId",
          "confidence",
          "sets",
          "notes",
        ],
        properties: {
          exerciseNameRaw: { type: "string" },
          matchedExerciseId: { type: ["string", "null"] },
          confidence: { type: "number", minimum: 0, maximum: 1 },
          notes: { type: ["string", "null"] },
          sets: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["weightKg", "reps", "rpe", "notes"],
              properties: {
                weightKg: { type: ["number", "null"], minimum: 0, maximum: 1000 },
                reps: { type: ["integer", "null"], minimum: 0, maximum: 500 },
                rpe: { type: ["number", "null"], minimum: 1, maximum: 10 },
                notes: { type: ["string", "null"] },
              },
            },
          },
        },
      },
    },
    warnings: {
      type: "array",
      items: { type: "string" },
    },
  },
} as const;
