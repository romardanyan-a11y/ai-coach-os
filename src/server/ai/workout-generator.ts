import { z } from "zod";
import { activeTrainingPrinciples, type TrainingGoal } from "../../domain/training/principles";
import {
  buildWorkoutPlan,
  isCompoundExercise,
  validateWorkoutPlan,
  type PlanExercise,
  type PlanRequest,
  type WorkoutPlan,
} from "../../domain/training/workout-plan";

const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_OPENAI_MODEL = "gpt-5.4-mini";
const PROMPT_VERSION = "workout-generator-v1";

export type GenerateWorkoutInput = {
  candidates: PlanExercise[];
  request: PlanRequest;
  notes?: string | null;
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  timeoutMs?: number;
};

export type GenerateWorkoutResult = {
  workout: WorkoutPlan;
  provider: "openai" | "deterministic";
  model: string;
  promptVersion: string;
  status: "completed" | "completed_with_fallback";
  latencyMs: number;
  tokenUsage: unknown;
  fallbackReason?: string;
};

const modelSetSchema = z.object({
  targetRepsMin: z.number().int().min(1).max(100).nullable(),
  targetRepsMax: z.number().int().min(1).max(100).nullable(),
  targetRpe: z.number().min(1).max(10).nullable(),
});

const modelWorkoutSchema = z.object({
  title: z.string().min(1),
  exercises: z
    .array(
      z.object({
        exerciseId: z.string().min(1),
        name: z.string().min(1),
        sets: z.array(modelSetSchema).min(1).max(10),
        restSeconds: z.number().int().min(0).max(600).nullable(),
        reason: z.string(),
      }),
    )
    .min(1)
    .max(12),
  warnings: z.array(z.string()),
  coachNotes: z.string().nullable(),
});

type ModelWorkout = z.infer<typeof modelWorkoutSchema>;

export async function generateWorkout({
  candidates,
  request,
  notes,
  apiKey = process.env.OPENAI_API_KEY,
  baseUrl = process.env.OPENAI_BASE_URL ?? DEFAULT_OPENAI_BASE_URL,
  model = process.env.OPENAI_MODEL ?? DEFAULT_OPENAI_MODEL,
  timeoutMs = 15_000,
}: GenerateWorkoutInput): Promise<GenerateWorkoutResult> {
  const startedAt = Date.now();
  // The deterministic plan is always the source of truth and the fallback.
  const draft = buildWorkoutPlan(candidates, request);
  const validationContext = buildValidationContext(candidates, request);

  if (!apiKey) {
    const { plan } = validateWorkoutPlan(draft, validationContext);
    return {
      workout: plan,
      provider: "deterministic",
      model: "deterministic",
      promptVersion: "deterministic-v1",
      status: "completed",
      latencyMs: Date.now() - startedAt,
      tokenUsage: null,
    };
  }

  try {
    const response = await callOpenAiGenerator({
      candidates,
      request,
      notes,
      draft,
      apiKey,
      baseUrl,
      model,
      timeoutMs,
    });
    const refined = modelWorkoutToPlan(response.workout, request);
    const { plan } = validateWorkoutPlan(refined, validationContext);

    // If validation stripped the plan below a usable size, trust the draft.
    if (plan.exercises.length < Math.min(3, draft.exercises.length)) {
      const fallback = validateWorkoutPlan(draft, validationContext);
      return {
        workout: fallback.plan,
        provider: "deterministic",
        model,
        promptVersion: `${PROMPT_VERSION}:fallback`,
        status: "completed_with_fallback",
        latencyMs: Date.now() - startedAt,
        tokenUsage: response.usage,
        fallbackReason: "AI-план не прошёл валидацию, использован детерминированный план.",
      };
    }

    return {
      workout: plan,
      provider: "openai",
      model,
      promptVersion: PROMPT_VERSION,
      status: "completed",
      latencyMs: Date.now() - startedAt,
      tokenUsage: response.usage,
    };
  } catch (error) {
    const { plan } = validateWorkoutPlan(draft, validationContext);
    return {
      workout: plan,
      provider: "deterministic",
      model,
      promptVersion: `${PROMPT_VERSION}:fallback`,
      status: "completed_with_fallback",
      latencyMs: Date.now() - startedAt,
      tokenUsage: null,
      fallbackReason:
        error instanceof Error ? error.message : "Unknown workout generator error.",
    };
  }
}

function buildValidationContext(candidates: PlanExercise[], request: PlanRequest) {
  return {
    candidateIds: new Set(candidates.map((candidate) => candidate.id)),
    avoidRiskTags: request.avoidRiskTags,
    readiness: request.readiness,
    riskTagsByExercise: new Map(candidates.map((c) => [c.id, c.riskTags])),
    primaryMusclesByExercise: new Map(candidates.map((c) => [c.id, c.primaryMuscles])),
  };
}

function modelWorkoutToPlan(workout: ModelWorkout, request: PlanRequest): WorkoutPlan {
  const exercises = workout.exercises.map((exercise, index) => ({
    exerciseId: exercise.exerciseId,
    name: exercise.name,
    orderIndex: index + 1,
    sets: exercise.sets.map((set) => ({
      targetRepsMin: set.targetRepsMin,
      targetRepsMax: set.targetRepsMax,
      // Loads are never produced by the model.
      recommendedWeightKg: null,
      targetRpe: set.targetRpe,
    })),
    restSeconds: exercise.restSeconds,
    reason: exercise.reason,
  }));

  const estimatedDurationMinutes = Math.round(
    exercises.reduce(
      (total, exercise) =>
        total + exercise.sets.length * ((exercise.restSeconds ?? 90) + 40) + 45,
      0,
    ) / 60,
  );

  return {
    title: workout.title,
    goal: request.goal,
    estimatedDurationMinutes,
    exercises,
    warnings: workout.warnings,
    coachNotes: workout.coachNotes ?? undefined,
  };
}

async function callOpenAiGenerator({
  candidates,
  request,
  notes,
  draft,
  apiKey,
  baseUrl,
  model,
  timeoutMs,
}: {
  candidates: PlanExercise[];
  request: PlanRequest;
  notes?: string | null;
  draft: WorkoutPlan;
  apiKey: string;
  baseUrl: string;
  model: string;
  timeoutMs: number;
}) {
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
                  "Ты ассистент профессионального фитнес-тренера, а не замена тренеру.",
                  "Составь безопасную практичную тренировку в зале.",
                  "Используй ТОЛЬКО упражнения из переданного списка кандидатов (по их id).",
                  "Не выдумывай exercise id, не добавляй веса — вес подбирает тренер.",
                  "Базовые (многосуставные) упражнения ставь раньше изолирующих.",
                  "Уважай ограничения клиента и готовность мышц: при готовности ниже 40 избегай тяжёлой прямой работы.",
                  "Соблюдай разумный недельный/сессионный объём и диапазоны повторов под цель.",
                  "Не давай медицинских заключений. Если есть риск или неуверенность — добавь warning.",
                  "Верни строго JSON по схеме.",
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
                  request: {
                    goal: request.goal,
                    focusMuscles: request.focusMuscles,
                    durationMinutes: request.durationMinutes,
                    equipment: request.equipment ?? null,
                    experienceLevel: request.experienceLevel ?? null,
                    notes: notes ?? null,
                  },
                  avoidRiskTags: request.avoidRiskTags ?? [],
                  readiness: request.readiness ?? [],
                  principles: activeTrainingPrinciples().map((p) => ({
                    id: p.id,
                    summary: p.summary,
                  })),
                  candidates: candidates.map((candidate) => ({
                    id: candidate.id,
                    nameRu: candidate.nameRu,
                    nameEn: candidate.nameEn,
                    isCompound: isCompoundExercise(candidate),
                    equipment: candidate.equipment,
                    movementPattern: candidate.movementPattern,
                    primaryMuscles: candidate.primaryMuscles,
                    secondaryMuscles: candidate.secondaryMuscles,
                    riskTags: candidate.riskTags,
                  })),
                  deterministicDraft: draft,
                }),
              },
            ],
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "generated_workout",
            strict: true,
            schema: generatedWorkoutJsonSchema,
          },
        },
      }),
      signal: controller.signal,
    });

    const json = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(
        json?.error?.message ?? `OpenAI generator failed with ${response.status}.`,
      );
    }

    const outputText = extractOutputText(json);
    const workout = modelWorkoutSchema.parse(JSON.parse(outputText));

    return { workout, usage: json?.usage ?? null };
  } finally {
    clearTimeout(timeoutId);
  }
}

function extractOutputText(response: unknown): string {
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

  const output = (response as { output: unknown }).output;
  if (!Array.isArray(output)) {
    throw new Error("OpenAI response output has unexpected shape.");
  }

  const text = output
    .flatMap((item) => {
      if (!item || typeof item !== "object" || !("content" in item)) return [];
      const content = (item as { content: unknown }).content;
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

// Goal is recomputed server-side; the model only chooses exercises/sets/order.
export type { TrainingGoal };

const generatedWorkoutJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "exercises", "warnings", "coachNotes"],
  properties: {
    title: { type: "string" },
    coachNotes: { type: ["string", "null"] },
    warnings: { type: "array", items: { type: "string" } },
    exercises: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["exerciseId", "name", "sets", "restSeconds", "reason"],
        properties: {
          exerciseId: { type: "string" },
          name: { type: "string" },
          restSeconds: { type: ["integer", "null"], minimum: 0, maximum: 600 },
          reason: { type: "string" },
          sets: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["targetRepsMin", "targetRepsMax", "targetRpe"],
              properties: {
                targetRepsMin: { type: ["integer", "null"], minimum: 1, maximum: 100 },
                targetRepsMax: { type: ["integer", "null"], minimum: 1, maximum: 100 },
                targetRpe: { type: ["number", "null"], minimum: 1, maximum: 10 },
              },
            },
          },
        },
      },
    },
  },
} as const;
