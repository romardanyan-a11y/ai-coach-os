"use client";

import { AlertTriangle, Clock, Dumbbell, Loader2, Sparkles } from "lucide-react";
import { FormEvent, useState } from "react";
import { track } from "@/lib/telemetry";

type ClientOption = { id: string; fullName: string };

type GeneratedSet = {
  targetRepsMin: number | null;
  targetRepsMax: number | null;
  recommendedWeightKg: number | null;
  targetRpe: number | null;
};

type GeneratedExercise = {
  exerciseId: string;
  name: string;
  orderIndex: number;
  sets: GeneratedSet[];
  restSeconds: number | null;
  reason: string;
};

type GeneratedWorkout = {
  title: string;
  goal: string;
  estimatedDurationMinutes: number;
  exercises: GeneratedExercise[];
  warnings: string[];
  coachNotes?: string | null;
};

type GenerateResponse = {
  workout: GeneratedWorkout;
  provider: string;
  fallbackReason?: string;
};

const GOALS = [
  { value: "hypertrophy", label: "Масса" },
  { value: "strength", label: "Сила" },
  { value: "endurance", label: "Выносливость" },
  { value: "general", label: "Общая" },
];

const FOCUS = [
  { value: "full_body", label: "Всё тело" },
  { value: "upper_body", label: "Верх" },
  { value: "lower_body", label: "Низ" },
  { value: "push", label: "Жимовые" },
  { value: "pull", label: "Тяговые" },
  { value: "core", label: "Кор" },
];

const EQUIPMENT = ["barbell", "dumbbells", "machine", "cable", "bench", "bodyweight"];
const EQUIPMENT_LABEL: Record<string, string> = {
  barbell: "Штанга",
  dumbbells: "Гантели",
  machine: "Тренажёры",
  cable: "Блоки",
  bench: "Скамья",
  bodyweight: "Свой вес",
};

function repsLabel(set: GeneratedSet): string {
  if (set.targetRepsMin && set.targetRepsMax) {
    return set.targetRepsMin === set.targetRepsMax
      ? `${set.targetRepsMin}`
      : `${set.targetRepsMin}–${set.targetRepsMax}`;
  }
  return set.targetRepsMax ? `${set.targetRepsMax}` : "—";
}

export function WorkoutGenerator({
  clients,
  selectedClientId,
}: {
  clients: ClientOption[];
  selectedClientId: string;
}) {
  const [clientId, setClientId] = useState(selectedClientId || clients[0]?.id || "");
  const [goal, setGoal] = useState("hypertrophy");
  const [focus, setFocus] = useState("full_body");
  const [duration, setDuration] = useState(60);
  const [equipment, setEquipment] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<GenerateResponse | null>(null);

  function toggleEquipment(item: string) {
    setEquipment((current) =>
      current.includes(item) ? current.filter((value) => value !== item) : [...current, item],
    );
  }

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!clientId) {
      setMessage("Сначала выберите клиента.");
      return;
    }
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch("/api/ai/generate-workout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          goal,
          focus,
          durationMinutes: duration,
          equipment: equipment.length ? equipment : undefined,
          notes: notes.trim() ? notes.trim() : undefined,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(payload?.error?.message ?? "Не удалось сгенерировать тренировку.");
        setResult(null);
        return;
      }
      setResult(payload.data as GenerateResponse);
      track("ai_workout_generated", { goal, focus, durationMinutes: duration });
    } catch {
      setMessage("Сеть недоступна. Попробуйте ещё раз.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-5 flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-lg bg-[#00e5ff]/12 text-[#00e5ff]">
          <Sparkles className="h-5 w-5" aria-hidden />
        </div>
        <div>
          <h2 className="text-lg font-semibold">AI-генератор</h2>
          <p className="text-xs text-[#8e8e93]">
            План на основе готовности мышц, ограничений и доказательной методики.
          </p>
        </div>
      </div>

      <form onSubmit={generate} className="flex flex-col gap-3">
        <label className="text-xs uppercase tracking-[0.16em] text-[#8e8e93]">
          Клиент
          <select
            className="mt-1"
            value={clientId}
            onChange={(event) => setClientId(event.target.value)}
          >
            {clients.length === 0 ? <option value="">Нет клиентов</option> : null}
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.fullName}
              </option>
            ))}
          </select>
        </label>

        <div>
          <div className="text-xs uppercase tracking-[0.16em] text-[#8e8e93]">Цель</div>
          <div className="mt-2 grid grid-cols-4 gap-1 rounded-lg bg-[#0e0e0e] p-1">
            {GOALS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setGoal(option.value)}
                className={`h-9 rounded-md text-xs font-semibold transition ${
                  goal === option.value ? "bg-[#d4ff00] text-[#171e00]" : "text-[#8e8e93]"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs uppercase tracking-[0.16em] text-[#8e8e93]">Фокус</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {FOCUS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFocus(option.value)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  focus === option.value
                    ? "border-[#d4ff00] bg-[#d4ff00]/10 text-[#d4ff00]"
                    : "border-[#2c2c2e] text-[#8e8e93]"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <label className="text-xs uppercase tracking-[0.16em] text-[#8e8e93]">
          Длительность: <span className="coach-data text-[#e5e2e1]">{duration} мин</span>
          <input
            type="range"
            min={20}
            max={120}
            step={5}
            value={duration}
            onChange={(event) => setDuration(Number(event.target.value))}
            className="mt-2 min-h-0"
            style={{ accentColor: "#000000" }}
          />
        </label>

        <div>
          <div className="text-xs uppercase tracking-[0.16em] text-[#8e8e93]">Оборудование</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {EQUIPMENT.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleEquipment(item)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  equipment.includes(item)
                    ? "border-[#d4ff00] bg-[#d4ff00]/10 text-[#d4ff00]"
                    : "border-[#2c2c2e] text-[#8e8e93]"
                }`}
              >
                {EQUIPMENT_LABEL[item] ?? item}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-[#8e8e93]">
            Пусто — без ограничений по инвентарю.
          </p>
        </div>

        <textarea
          rows={2}
          placeholder="Заметки тренеру: «сегодня не грузить ноги»"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />

        <button type="submit" disabled={pending} className="flex items-center justify-center gap-2">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
          {pending ? "Генерация…" : "Сгенерировать"}
        </button>
      </form>

      {message ? (
        <div className="rounded-lg border border-[#5f2724] bg-[#251615] px-3 py-2 text-sm text-[#ffb4ab]">
          {message}
        </div>
      ) : null}

      {result ? <GeneratedPlan response={result} /> : null}
    </div>
  );
}

function GeneratedPlan({ response }: { response: GenerateResponse }) {
  const { workout } = response;
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-lg border border-[#2c2c2e] bg-[#131313] p-4 coach-surface">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold">{workout.title}</h3>
          <span className="shrink-0 rounded-full border border-[#00e5ff]/40 bg-[#00e5ff]/10 px-2.5 py-1 text-[11px] font-semibold text-[#00e5ff]">
            {response.provider === "openai" ? "AI" : "Алгоритм"}
          </span>
        </div>
        <div className="mt-2 flex items-center gap-4 text-xs text-[#8e8e93]">
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            <span className="coach-data">~{workout.estimatedDurationMinutes} мин</span>
          </span>
          <span className="flex items-center gap-1">
            <Dumbbell className="h-3.5 w-3.5" aria-hidden />
            <span className="coach-data">{workout.exercises.length} упр.</span>
          </span>
        </div>
      </div>

      {workout.warnings.length > 0 ? (
        <div className="rounded-lg border border-[#444932] bg-[#1c1f14] p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#c5c9ac]">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
            Предупреждения
          </div>
          <ul className="mt-2 flex flex-col gap-1">
            {workout.warnings.map((warning, index) => (
              <li key={index} className="text-xs text-[#c5c9ac]">
                • {warning}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <ol className="flex flex-col gap-2">
        {workout.exercises.map((exercise) => (
          <li
            key={exercise.exerciseId}
            className="rounded-lg border border-[#2c2c2e] bg-[#131313] p-3 coach-surface"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-md bg-[#1e2127] text-xs font-bold text-[#d4ff00] coach-data">
                  {exercise.orderIndex}
                </span>
                <span className="font-semibold">{exercise.name}</span>
              </div>
              {exercise.restSeconds ? (
                <span className="coach-data text-[11px] text-[#8e8e93]">
                  отдых {exercise.restSeconds}с
                </span>
              ) : null}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {exercise.sets.map((set, index) => (
                <span
                  key={index}
                  className="coach-data rounded-md border border-[#2c2c2e] bg-[#0e0e0e] px-2 py-1 text-[11px] text-[#e5e2e1]"
                >
                  {repsLabel(set)} повт{set.targetRpe ? ` · RPE ${set.targetRpe}` : ""}
                </span>
              ))}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-[#8e8e93]">{exercise.reason}</p>
          </li>
        ))}
      </ol>

      {workout.coachNotes ? (
        <div className="rounded-lg border border-[#2c2c2e] bg-[#1e2127] p-3 text-xs leading-relaxed text-[#c5c9ac]">
          {workout.coachNotes}
        </div>
      ) : null}
    </div>
  );
}
