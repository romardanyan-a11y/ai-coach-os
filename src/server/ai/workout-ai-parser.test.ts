import { afterEach, describe, expect, it, vi } from "vitest";
import { parseWorkoutTextWithAi } from "./workout-ai-parser";

const candidates = [
  {
    id: "bench",
    nameRu: "Жим лежа",
    nameEn: "Bench Press",
    aliases: ["жим", "жим штанги лежа"],
  },
  {
    id: "lat",
    nameRu: "Тяга верхнего блока",
    nameEn: "Lat Pulldown",
    aliases: ["верхний блок", "тяга верхнего"],
  },
];

describe("workout AI parser", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("uses the deterministic parser when API key is missing", async () => {
    const result = await parseWorkoutTextWithAi({
      apiKey: "",
      text: "жим 50 на 8 три подхода",
      candidates,
    });

    expect(result.provider).toBe("rule-based");
    expect(result.model).toBe("rule-based");
    expect(result.parsed.exercises[0].matchedExerciseId).toBe("bench");
    expect(result.parsed.exercises[0].sets).toHaveLength(3);
  });

  it("parses a structured OpenAI response", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          output_text: JSON.stringify({
            exercises: [
              {
                exerciseNameRaw: "жим",
                matchedExerciseId: "bench",
                confidence: 0.93,
                notes: null,
                sets: [
                  { weightKg: 55, reps: 8, rpe: 8, notes: null },
                  { weightKg: 55, reps: 8, rpe: 8, notes: null },
                ],
              },
            ],
            warnings: [],
          }),
          usage: {
            input_tokens: 200,
            output_tokens: 80,
          },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    const result = await parseWorkoutTextWithAi({
      apiKey: "test-key",
      model: "test-model",
      text: "жим 55 на 8 2 подхода rpe 8",
      candidates,
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(result.provider).toBe("openai");
    expect(result.model).toBe("test-model");
    expect(result.parsed.exercises[0]).toMatchObject({
      matchedExerciseId: "bench",
      confidence: 0.93,
    });
    expect(result.parsed.exercises[0].sets).toHaveLength(2);
    expect(result.tokenUsage).toEqual({
      input_tokens: 200,
      output_tokens: 80,
    });
  });

  it("falls back when OpenAI returns an invalid exercise id", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          output_text: JSON.stringify({
            exercises: [
              {
                exerciseNameRaw: "жим",
                matchedExerciseId: "made-up-id",
                confidence: 0.8,
                notes: null,
                sets: [{ weightKg: 50, reps: 8, rpe: null, notes: null }],
              },
            ],
            warnings: [],
          }),
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    const result = await parseWorkoutTextWithAi({
      apiKey: "test-key",
      text: "жим 50 на 8",
      candidates,
    });

    expect(result.provider).toBe("openai");
    expect(result.parsed.exercises[0].matchedExerciseId).toBeNull();
    expect(result.parsed.warnings[0]).toContain("неизвестный exercise id");
  });
});
