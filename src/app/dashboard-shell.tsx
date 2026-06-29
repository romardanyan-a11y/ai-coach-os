"use client";

import { buildClientInsight } from "@/domain/coach/client-insight";
import {
  Activity,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Dumbbell,
  Gauge,
  History,
  Loader2,
  LogOut,
  PlayCircle,
  Plus,
  Search,
  Sparkles,
  Target,
  Users,
  Video,
} from "lucide-react";
import { FormEvent, ReactNode, useEffect, useState } from "react";
import { BillingScreen } from "./_components/billing-screen";
import { BottomNav } from "./_components/bottom-nav";
import { SetRow, type SetPatch } from "./_components/set-row";
import { SwipeToDelete } from "./_components/swipe-to-delete";
import { TechniqueVideo } from "./_components/technique-video";
import { TelegramInit } from "./_components/telegram-init";
import { WorkoutGenerator } from "./_components/workout-generator";
import { track } from "@/lib/telemetry";

type ClientItem = {
  id: string;
  fullName: string;
  primaryGoal: string | null;
  experienceLevel: string | null;
  currentWeightKg?: number | null;
  notes?: string | null;
  status: string;
};

type SessionView = {
  user: {
    id: string;
    email: string | null;
    displayName: string | null;
  };
  tenant: {
    id: string;
    name: string;
  };
  role: string;
};

type Props = {
  initialSession: SessionView | null;
  initialClients: ClientItem[];
  initialWorkoutHistory: WorkoutView[];
  initialBodyMeasurements: BodyMeasurementView[];
  initialClientConstraints: ClientConstraintView[];
  loadError: string | null;
};

type AuthMode = "register" | "login";
type AppView =
  | "home"
  | "clients"
  | "log"
  | "stats"
  | "library"
  | "ai"
  | "billing";

type ExerciseSearchItem = {
  id: string;
  nameRu: string;
  nameEn: string;
  primaryMuscles: string[];
  techniqueMedia?: ExerciseTechniqueMediaView[];
};

type ExerciseTechniqueMediaView = {
  id: string;
  source: string;
  status: string;
  title: string | null;
  description: string | null;
  externalUrl: string | null;
  telegramMessageUrl: string | null;
  telegramChatId: string | null;
  telegramMessageId: number | null;
  telegramFileId: string | null;
  telegramUniqueFileId: string | null;
  storageProvider: string | null;
  storageKey: string | null;
  mimeType: string | null;
  durationSeconds: number | null;
  isPrimary: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

type WorkoutSetMediaView = {
  id: string;
  source: string;
  status: string;
  authorRole: string | null;
  externalUrl: string | null;
  telegramFileId: string | null;
  telegramUniqueFileId: string | null;
  storageProvider: string | null;
  storageKey: string | null;
  mimeType: string | null;
  durationSeconds: number | null;
  caption: string | null;
  coachNote: string | null;
  createdAt: string;
  attachedAt: string | null;
};

type WorkoutView = {
  id: string;
  clientId?: string;
  createdAt?: string;
  updatedAt?: string;
  scheduledAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  title: string | null;
  status: string;
  goal?: string | null;
  notes?: string | null;
  exercises: Array<{
    id: string;
    exercise: {
      id: string;
      nameRu: string;
      nameEn: string;
      techniqueMedia?: ExerciseTechniqueMediaView[];
    };
    sets: Array<{
      id: string;
      setIndex: number;
      actualWeightKg: number | null;
      actualReps: number | null;
      rpe: number | null;
      media?: WorkoutSetMediaView[];
    }>;
  }>;
};

type BodyMeasurementView = {
  id: string;
  clientId: string;
  measuredAt: string;
  weightKg: number | null;
  bodyFatPercent: number | null;
  waistCm: number | null;
  chestCm: number | null;
  hipCm: number | null;
  armCm: number | null;
  thighCm: number | null;
  notes: string | null;
};

type ClientConstraintView = {
  id: string;
  clientId: string;
  type: string;
  bodyPart: string | null;
  description: string;
  severity: string | null;
  active: boolean;
  createdAt: string;
};

const offlineExercises: ExerciseSearchItem[] = [
  {
    id: "offline-bench-press",
    nameRu: "Жим лежа",
    nameEn: "Bench Press",
    primaryMuscles: ["chest"],
    techniqueMedia: [
      {
        id: "offline-technique-bench",
        source: "telegram_post",
        status: "published",
        title: "Жим лежа: эталон техники",
        description: "Демо-ссылка на будущий пост в закрытом Telegram-канале.",
        externalUrl: null,
        telegramMessageUrl: "https://t.me/example/42",
        telegramChatId: null,
        telegramMessageId: null,
        telegramFileId: null,
        telegramUniqueFileId: null,
        storageProvider: null,
        storageKey: null,
        mimeType: null,
        durationSeconds: null,
        isPrimary: true,
        sortOrder: 0,
        createdAt: new Date(0).toISOString(),
        updatedAt: new Date(0).toISOString(),
      },
    ],
  },
  {
    id: "offline-lat-pulldown",
    nameRu: "Тяга верхнего блока",
    nameEn: "Lat Pulldown",
    primaryMuscles: ["lats"],
    techniqueMedia: [],
  },
  {
    id: "offline-leg-press",
    nameRu: "Жим ногами",
    nameEn: "Leg Press",
    primaryMuscles: ["quads"],
    techniqueMedia: [],
  },
];

let offlineIdCounter = 1;

function createOfflineId(prefix: string) {
  offlineIdCounter += 1;
  return `${prefix}-${offlineIdCounter}`;
}

type ExerciseHistoryView = {
  exercise: {
    id: string;
    nameRu: string;
    nameEn: string;
  };
  timesPerformed: number;
  bestE1rm: number | null;
  bestSet: {
    weightKg: number;
    reps: number;
    rpe: number | null;
    e1rm: number;
  } | null;
  recommendation: {
    recommendedWeightKg: number | null;
    repRange: [number, number];
    targetRpe: number;
    confidence: number;
    reason: string;
  };
};

type ParsedWorkoutView = {
  exercises: Array<{
    exerciseNameRaw: string;
    matchedExerciseId: string | null;
    confidence: number;
    sets: Array<{
      weightKg?: number | null;
      reps?: number | null;
      rpe?: number | null;
    }>;
  }>;
  warnings: string[];
};

export function DashboardShell({
  initialSession,
  initialClients,
  initialWorkoutHistory,
  initialBodyMeasurements,
  initialClientConstraints,
  loadError,
}: Props) {
  const [session, setSession] = useState(initialSession);
  const [clients, setClients] = useState(initialClients);
  const [offlineDemo, setOfflineDemo] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("register");
  const [view, setView] = useState<AppView>("home");
  const [selectedClientId, setSelectedClientId] = useState(
    initialClients[0]?.id ?? "",
  );
  const [activeWorkout, setActiveWorkout] = useState<WorkoutView | null>(null);
  const [workoutHistory, setWorkoutHistory] =
    useState<WorkoutView[]>(initialWorkoutHistory);
  const [bodyMeasurements, setBodyMeasurements] = useState<BodyMeasurementView[]>(
    initialBodyMeasurements,
  );
  const [clientConstraints, setClientConstraints] = useState<
    ClientConstraintView[]
  >(initialClientConstraints);
  const [exerciseHistory, setExerciseHistory] =
    useState<ExerciseHistoryView | null>(null);
  const [parsedWorkout, setParsedWorkout] = useState<ParsedWorkoutView | null>(
    null,
  );
  const [exerciseResults, setExerciseResults] = useState<ExerciseSearchItem[]>(
    [],
  );
  const [selectedWorkoutExerciseId, setSelectedWorkoutExerciseId] = useState("");
  const [authPending, setAuthPending] = useState(false);
  const [clientPending, setClientPending] = useState(false);
  const [measurementPending, setMeasurementPending] = useState(false);
  const [constraintPending, setConstraintPending] = useState(false);
  const [workoutPending, setWorkoutPending] = useState(false);
  const [message, setMessage] = useState(loadError);
  const selectedClient =
    clients.find((client) => client.id === selectedClientId) ?? clients[0] ?? null;
  const totalLoggedSets = workoutHistory.reduce(
    (workoutTotal, workout) => workoutTotal + countWorkoutSets(workout),
    0,
  );
  const todayWorkoutCount = workoutHistory.filter((workout) =>
    workout.createdAt ? isToday(workout.createdAt) : false,
  ).length;
  const stats = [
    { label: "Клиенты", value: String(clients.length), icon: Users },
    { label: "Сегодня", value: String(todayWorkoutCount), icon: CalendarDays },
    { label: "Подходы", value: String(totalLoggedSets), icon: Dumbbell },
    {
      label: "e1RM",
      value: exerciseHistory?.bestE1rm ? `${exerciseHistory.bestE1rm}` : "-",
      icon: Gauge,
    },
  ];

  async function loadClientWorkouts(clientId: string) {
    if (!clientId || offlineDemo) {
      setWorkoutHistory([]);
      return [];
    }

    const response = await fetch(`/api/clients/${clientId}/workouts`);
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось загрузить тренировки.");
      setWorkoutHistory([]);
      return [];
    }

    const items = json.data.items as WorkoutView[];
    setWorkoutHistory(items);
    return items;
  }

  async function loadClientMeasurements(clientId: string) {
    if (!clientId || offlineDemo) {
      setBodyMeasurements([]);
      return [];
    }

    const response = await fetch(`/api/clients/${clientId}/measurements`);
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось загрузить замеры.");
      setBodyMeasurements([]);
      return [];
    }

    const items = json.data.items as BodyMeasurementView[];
    setBodyMeasurements(items);
    return items;
  }

  async function loadClientConstraints(clientId: string) {
    if (!clientId || offlineDemo) {
      setClientConstraints([]);
      return [];
    }

    const response = await fetch(`/api/clients/${clientId}/constraints`);
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось загрузить ограничения.");
      setClientConstraints([]);
      return [];
    }

    const items = json.data.items as ClientConstraintView[];
    setClientConstraints(items);
    return items;
  }

  async function loadClientsFromDatabase() {
    const response = await fetch("/api/clients?limit=8");
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось загрузить клиентов.");
      return [];
    }

    return json.data.items as ClientItem[];
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthPending(true);
    setMessage(null);

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const endpoint =
      authMode === "register" ? "/api/auth/register" : "/api/auth/login";
    const tenantName = String(form.get("tenantName") ?? "").trim();
    const payload =
      authMode === "register"
        ? {
            email: String(form.get("email") ?? ""),
            password: String(form.get("password") ?? ""),
            displayName: String(form.get("displayName") ?? ""),
            ...(tenantName ? { tenantName } : {}),
          }
        : {
            email: String(form.get("email") ?? ""),
            password: String(form.get("password") ?? ""),
          };

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось войти.");
      setAuthPending(false);
      return;
    }

    const nextClients = await loadClientsFromDatabase();
    setOfflineDemo(false);
    setSession(json.data);
    setClients(nextClients);
    setSelectedClientId(nextClients[0]?.id ?? "");
    if (nextClients[0]?.id) {
      await Promise.all([
        loadClientWorkouts(nextClients[0].id),
        loadClientMeasurements(nextClients[0].id),
        loadClientConstraints(nextClients[0].id),
      ]);
    }
    setAuthPending(false);
  }

  async function loginDemo() {
    setAuthPending(true);
    setMessage(null);

    try {
      const response = await fetch("/api/auth/demo", {
        method: "POST",
      });
      const json = await response.json();

      if (!response.ok) {
        setMessage(json.error?.message ?? "Не удалось войти в demo-аккаунт.");
        setAuthPending(false);
        return;
      }

      const nextClients = json.data.clients ?? [];
      setOfflineDemo(false);
      setSession(json.data);
      setClients(nextClients);
      setSelectedClientId(nextClients[0]?.id ?? "");
      if (nextClients[0]?.id) {
        const [nextWorkoutHistory] = await Promise.all([
          loadClientWorkouts(nextClients[0].id),
          loadClientMeasurements(nextClients[0].id),
          loadClientConstraints(nextClients[0].id),
        ]);
        setWorkoutHistory(nextWorkoutHistory);
      } else {
        setWorkoutHistory([]);
        setBodyMeasurements([]);
        setClientConstraints([]);
      }
      setAuthPending(false);
    } catch {
      setMessage("Не удалось подключиться к серверу для demo-входа.");
      setAuthPending(false);
    }
  }

  async function logout() {
    setMessage(null);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    setSession(null);
    setClients([]);
    setSelectedClientId("");
    setActiveWorkout(null);
    setWorkoutHistory([]);
    setBodyMeasurements([]);
    setClientConstraints([]);
    setExerciseHistory(null);
    setParsedWorkout(null);
    setExerciseResults([]);
    setSelectedWorkoutExerciseId("");
    setOfflineDemo(false);
    setView("home");
    setAuthMode("register");
  }

  async function selectClient(clientId: string) {
    setSelectedClientId(clientId);
    setActiveWorkout(null);
    setExerciseHistory(null);
    setParsedWorkout(null);
    setSelectedWorkoutExerciseId("");
    if (clientId) {
      await Promise.all([
        loadClientWorkouts(clientId),
        loadClientMeasurements(clientId),
        loadClientConstraints(clientId),
      ]);
    } else {
      setWorkoutHistory([]);
      setBodyMeasurements([]);
      setClientConstraints([]);
    }
  }

  async function selectWorkoutExercise(workoutExerciseId: string) {
    setSelectedWorkoutExerciseId(workoutExerciseId);
    const exerciseId = activeWorkout?.exercises.find(
      (item) => item.id === workoutExerciseId,
    )?.exercise.id;

    if (exerciseId) {
      await loadExerciseHistory(exerciseId);
    } else {
      setExerciseHistory(null);
    }
  }

  async function createClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setClientPending(true);
    setMessage(null);

    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    if (offlineDemo) {
      const client = {
        id: createOfflineId("offline-client"),
        fullName: String(form.get("fullName") ?? ""),
        primaryGoal: String(form.get("primaryGoal") ?? "") || null,
        experienceLevel: String(form.get("experienceLevel") ?? "") || null,
        status: "active",
      };

      setClients((current) => [client, ...current]);
      setSelectedClientId(client.id);
      setWorkoutHistory([]);
      setBodyMeasurements([]);
      formElement.reset();
      setClientPending(false);
      return;
    }

    const response = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: String(form.get("fullName") ?? ""),
        primaryGoal: String(form.get("primaryGoal") ?? "") || null,
        experienceLevel: String(form.get("experienceLevel") ?? "") || null,
        currentWeightKg: String(form.get("currentWeightKg") ?? "") || null,
      }),
    });
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось создать клиента.");
      setClientPending(false);
      return;
    }

    setClients((current) => {
      const nextClients = [json.data.client, ...current];
      setSelectedClientId((currentClientId) => currentClientId || nextClients[0].id);
      return nextClients;
    });
    setWorkoutHistory([]);
    setBodyMeasurements([]);
    track("client_created");
    formElement.reset();
    setClientPending(false);
  }

  async function updateClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedClientId) {
      setMessage("Сначала выберите клиента.");
      return;
    }

    setClientPending(true);
    setMessage(null);

    const form = new FormData(event.currentTarget);

    if (offlineDemo) {
      const updatedClient = {
        fullName: String(form.get("fullName") ?? ""),
        primaryGoal: String(form.get("primaryGoal") ?? "") || null,
        experienceLevel: String(form.get("experienceLevel") ?? "") || null,
        currentWeightKg: Number(form.get("currentWeightKg") || 0) || null,
        notes: String(form.get("notes") ?? "") || null,
      };

      setClients((current) =>
        current.map((client) =>
          client.id === selectedClientId ? { ...client, ...updatedClient } : client,
        ),
      );
      setClientPending(false);
      return;
    }

    const response = await fetch(`/api/clients/${selectedClientId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: String(form.get("fullName") ?? ""),
        primaryGoal: String(form.get("primaryGoal") ?? "") || null,
        experienceLevel: String(form.get("experienceLevel") ?? "") || null,
        currentWeightKg: String(form.get("currentWeightKg") ?? "") || null,
        notes: String(form.get("notes") ?? "") || null,
      }),
    });
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось обновить клиента.");
      setClientPending(false);
      return;
    }

    setClients((current) =>
      current.map((client) =>
        client.id === json.data.client.id ? json.data.client : client,
      ),
    );
    setMessage("Профиль клиента обновлен.");
    setClientPending(false);
  }

  async function archiveClient(clientId: string) {
    const client = clients.find((item) => item.id === clientId);

    if (!client) {
      setMessage("Клиент не найден.");
      return;
    }

    if (
      !window.confirm(
        `Архивировать клиента "${client.fullName}"? История тренировок сохранится.`,
      )
    ) {
      return;
    }

    setClientPending(true);
    setMessage(null);

    const nextClients = clients.filter((item) => item.id !== clientId);
    const nextSelectedClientId =
      selectedClientId === clientId
        ? nextClients[0]?.id ?? ""
        : selectedClientId;

    if (offlineDemo) {
      setClients(nextClients);
      setSelectedClientId(nextSelectedClientId);
      if (selectedClientId === clientId) {
        setActiveWorkout(null);
        setWorkoutHistory([]);
        setBodyMeasurements([]);
        setClientConstraints([]);
        setExerciseHistory(null);
        setParsedWorkout(null);
        setExerciseResults([]);
        setSelectedWorkoutExerciseId("");
      }
      setClientPending(false);
      return;
    }

    const response = await fetch(`/api/clients/${clientId}`, {
      method: "DELETE",
    });
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось архивировать клиента.");
      setClientPending(false);
      return;
    }

    setClients(nextClients);

    if (selectedClientId === clientId) {
      setSelectedClientId(nextSelectedClientId);
      setActiveWorkout(null);
      setExerciseHistory(null);
      setParsedWorkout(null);
      setExerciseResults([]);
      setSelectedWorkoutExerciseId("");

      if (nextSelectedClientId) {
        await Promise.all([
          loadClientWorkouts(nextSelectedClientId),
          loadClientMeasurements(nextSelectedClientId),
          loadClientConstraints(nextSelectedClientId),
        ]);
      } else {
        setWorkoutHistory([]);
        setBodyMeasurements([]);
        setClientConstraints([]);
      }
    }

    setMessage(`Клиент "${client.fullName}" отправлен в архив.`);
    setClientPending(false);
  }

  async function createBodyMeasurement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedClientId) {
      setMessage("Сначала выберите клиента.");
      return;
    }

    setMeasurementPending(true);
    setMessage(null);

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload = {
      weightKg: String(form.get("weightKg") ?? "") || null,
      bodyFatPercent: String(form.get("bodyFatPercent") ?? "") || null,
      waistCm: String(form.get("waistCm") ?? "") || null,
      notes: String(form.get("measurementNotes") ?? "") || null,
    };

    if (offlineDemo) {
      const measurement: BodyMeasurementView = {
        id: createOfflineId("offline-measurement"),
        clientId: selectedClientId,
        measuredAt: new Date().toISOString(),
        weightKg: Number(payload.weightKg) || null,
        bodyFatPercent: Number(payload.bodyFatPercent) || null,
        waistCm: Number(payload.waistCm) || null,
        chestCm: null,
        hipCm: null,
        armCm: null,
        thighCm: null,
        notes: payload.notes,
      };

      setBodyMeasurements((current) => [measurement, ...current]);
      if (measurement.weightKg) {
        setClients((current) =>
          current.map((client) =>
            client.id === selectedClientId
              ? { ...client, currentWeightKg: measurement.weightKg }
              : client,
          ),
        );
      }
      formElement.reset();
      setMeasurementPending(false);
      return;
    }

    const response = await fetch(`/api/clients/${selectedClientId}/measurements`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось сохранить замер.");
      setMeasurementPending(false);
      return;
    }

    const measurement = json.data.measurement as BodyMeasurementView;
    setBodyMeasurements((current) => [measurement, ...current]);
    if (measurement.weightKg) {
      setClients((current) =>
        current.map((client) =>
          client.id === selectedClientId
            ? { ...client, currentWeightKg: measurement.weightKg }
            : client,
        ),
      );
    }
    formElement.reset();
    setMeasurementPending(false);
  }

  async function createClientConstraint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedClientId) {
      setMessage("Сначала выберите клиента.");
      return;
    }

    setConstraintPending(true);
    setMessage(null);

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload = {
      type: String(form.get("constraintType") ?? ""),
      bodyPart: String(form.get("constraintBodyPart") ?? "") || null,
      description: String(form.get("constraintDescription") ?? ""),
      severity: String(form.get("constraintSeverity") ?? "") || null,
    };

    if (offlineDemo) {
      setClientConstraints((current) => [
        {
          id: createOfflineId("offline-constraint"),
          clientId: selectedClientId,
          active: true,
          createdAt: new Date().toISOString(),
          ...payload,
        },
        ...current,
      ]);
      formElement.reset();
      setConstraintPending(false);
      return;
    }

    const response = await fetch(`/api/clients/${selectedClientId}/constraints`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось сохранить ограничение.");
      setConstraintPending(false);
      return;
    }

    setClientConstraints((current) => [
      json.data.constraint as ClientConstraintView,
      ...current,
    ]);
    formElement.reset();
    setConstraintPending(false);
  }

  async function deleteClientConstraint(constraintId: string) {
    setConstraintPending(true);
    setMessage(null);

    if (offlineDemo) {
      setClientConstraints((current) =>
        current.filter((constraint) => constraint.id !== constraintId),
      );
      setConstraintPending(false);
      return;
    }

    const response = await fetch(`/api/client-constraints/${constraintId}`, {
      method: "DELETE",
    });
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось убрать ограничение.");
      setConstraintPending(false);
      return;
    }

    setClientConstraints((current) =>
      current.filter((constraint) => constraint.id !== constraintId),
    );
    setConstraintPending(false);
  }

  async function createWorkout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedClientId) {
      setMessage("Сначала добавьте или выберите клиента.");
      return;
    }

    setWorkoutPending(true);
    setMessage(null);

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const submitter = (event.nativeEvent as SubmitEvent)
      .submitter as HTMLButtonElement | null;
    const mode = submitter?.value === "plan" ? "plan" : "start";
    const scheduledAtValue = String(form.get("scheduledAt") ?? "");
    const scheduledAt = scheduledAtValue
      ? new Date(scheduledAtValue).toISOString()
      : null;

    if (mode === "plan" && !scheduledAt) {
      setMessage("Укажите дату и время для плановой тренировки.");
      setWorkoutPending(false);
      return;
    }

    if (offlineDemo) {
      const workout = {
        id: createOfflineId("offline-workout"),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        scheduledAt,
        startedAt: mode === "start" ? new Date().toISOString() : null,
        completedAt: null,
        title: String(form.get("title") ?? "") || "Тренировка",
        status: mode === "plan" ? "planned" : "in_progress",
        goal: String(form.get("goal") ?? "") || null,
        notes: String(form.get("workoutNotes") ?? "") || null,
        exercises: [],
      };
      setActiveWorkout(workout);
      setWorkoutHistory((current) => [workout, ...current]);
      setWorkoutPending(false);
      return;
    }

    const response = await fetch(`/api/clients/${selectedClientId}/workouts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode,
        title: String(form.get("title") ?? "") || "Тренировка",
        scheduledAt,
        goal: String(form.get("goal") ?? "") || null,
        notes: String(form.get("workoutNotes") ?? "") || null,
      }),
    });
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось создать тренировку.");
      setWorkoutPending(false);
      return;
    }

    setActiveWorkout(json.data.workout);
    setWorkoutHistory((current) => [json.data.workout, ...current]);
    track("workout_created", { mode });
    formElement.reset();
    setWorkoutPending(false);
  }

  async function updateWorkoutAction(
    workout: WorkoutView,
    action: "start" | "cancel",
  ) {
    setWorkoutPending(true);
    setMessage(null);

    if (offlineDemo) {
      const updatedWorkout = {
        ...workout,
        status: action === "start" ? "in_progress" : "cancelled",
        startedAt:
          action === "start"
            ? workout.startedAt ?? new Date().toISOString()
            : workout.startedAt,
        updatedAt: new Date().toISOString(),
      };
      setActiveWorkout(updatedWorkout);
      setWorkoutHistory((current) =>
        current.map((item) => (item.id === workout.id ? updatedWorkout : item)),
      );
      setWorkoutPending(false);
      return;
    }

    const response = await fetch(`/api/workouts/${workout.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const json = await response.json();

    if (!response.ok) {
      setMessage(
        json.error?.message ??
          (action === "start"
            ? "Не удалось начать тренировку."
            : "Не удалось отменить тренировку."),
      );
      setWorkoutPending(false);
      return;
    }

    const updatedWorkout = json.data.workout as WorkoutView;
    setActiveWorkout(updatedWorkout);
    setWorkoutHistory((current) =>
      current.map((item) => (item.id === updatedWorkout.id ? updatedWorkout : item)),
    );
    setWorkoutPending(false);
  }

  function startWorkout(workout: WorkoutView) {
    return updateWorkoutAction(workout, "start");
  }

  function cancelWorkout(workout: WorkoutView) {
    return updateWorkoutAction(workout, "cancel");
  }

  async function searchExercises(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorkoutPending(true);
    setMessage(null);

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const exerciseQuery = String(form.get("exerciseQuery") ?? "").toLowerCase();

    if (offlineDemo) {
      setExerciseResults(
        offlineExercises.filter((exercise) => {
          return (
            exercise.nameRu.toLowerCase().includes(exerciseQuery) ||
            exercise.nameEn.toLowerCase().includes(exerciseQuery)
          );
        }),
      );
      setWorkoutPending(false);
      return;
    }

    const query = encodeURIComponent(String(form.get("exerciseQuery") ?? ""));
    const response = await fetch(`/api/exercises/search?q=${query}&limit=6`);
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось найти упражнения.");
      setWorkoutPending(false);
      return;
    }

    setExerciseResults(json.data.items);
    setWorkoutPending(false);
  }

  async function addExercise(exerciseId: string) {
    if (!activeWorkout) return;

    setWorkoutPending(true);
    setMessage(null);

    if (offlineDemo) {
      const exercise =
        offlineExercises.find((item) => item.id === exerciseId) ??
        offlineExercises[0];
      const workoutExerciseId = createOfflineId("offline-workout-exercise");

      setActiveWorkout({
        ...activeWorkout,
        exercises: [
          ...activeWorkout.exercises,
          {
            id: workoutExerciseId,
            exercise: {
              id: exercise.id,
              nameRu: exercise.nameRu,
              nameEn: exercise.nameEn,
              techniqueMedia: exercise.techniqueMedia ?? [],
            },
            sets: [],
          },
        ],
      });
      setSelectedWorkoutExerciseId(workoutExerciseId);
      setExerciseHistory({
        exercise: {
          id: exercise.id,
          nameRu: exercise.nameRu,
          nameEn: exercise.nameEn,
        },
        timesPerformed: 0,
        bestE1rm: null,
        bestSet: null,
        recommendation: {
          recommendedWeightKg: null,
          repRange: [8, 10],
          targetRpe: 8,
          confidence: 0.35,
          reason:
            "Нет истории по упражнению: тренеру нужно выбрать консервативный стартовый вес.",
        },
      });
      setWorkoutPending(false);
      return;
    }

    const response = await fetch(`/api/workouts/${activeWorkout.id}/exercises`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        exerciseId,
        plannedSets: 3,
        plannedRepsMin: 8,
        plannedRepsMax: 12,
        plannedRpe: 8,
      }),
    });
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось добавить упражнение.");
      setWorkoutPending(false);
      return;
    }

    const workout = json.data.workout;
    setActiveWorkout(workout);
    setWorkoutHistory((current) =>
      current.map((item) => (item.id === workout.id ? workout : item)),
    );
    setSelectedWorkoutExerciseId(
      workout.exercises[workout.exercises.length - 1]?.id ?? "",
    );
    await loadExerciseHistory(exerciseId);
    setWorkoutPending(false);
  }

  async function loadExerciseHistory(exerciseId: string) {
    if (!selectedClientId) return;

    const response = await fetch(
      `/api/exercises/${exerciseId}/history?clientId=${selectedClientId}`,
    );
    const json = await response.json();

    if (response.ok) {
      setExerciseHistory(json.data);
    }
  }

  async function addSet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedWorkoutExerciseId) {
      setMessage("Сначала добавьте упражнение.");
      return;
    }

    setWorkoutPending(true);
    setMessage(null);

    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    if (offlineDemo && activeWorkout) {
      setActiveWorkout({
        ...activeWorkout,
        exercises: activeWorkout.exercises.map((exercise) => {
          if (exercise.id !== selectedWorkoutExerciseId) return exercise;

          return {
            ...exercise,
            sets: [
              ...exercise.sets,
              {
                id: createOfflineId("offline-set"),
                setIndex: exercise.sets.length + 1,
                actualWeightKg: Number(form.get("actualWeightKg") || 0),
                actualReps: Number(form.get("actualReps") || 0),
                rpe: Number(form.get("rpe") || 0) || null,
                media: [],
              },
            ],
          };
        }),
      });
      formElement.reset();
      setWorkoutPending(false);
      return;
    }

    const response = await fetch(
      `/api/workout-exercises/${selectedWorkoutExerciseId}/sets`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actualWeightKg: String(form.get("actualWeightKg") ?? "") || null,
          actualReps: String(form.get("actualReps") ?? "") || null,
          rpe: String(form.get("rpe") ?? "") || null,
        }),
      },
    );
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось добавить подход.");
      setWorkoutPending(false);
      return;
    }

    setActiveWorkout(json.data.workout);
    setWorkoutHistory((current) =>
      current.map((item) =>
        item.id === json.data.workout.id ? json.data.workout : item,
      ),
    );
    formElement.reset();
    setWorkoutPending(false);
  }

  async function updateWorkoutSet(
    setId: string,
    patch: {
      actualWeightKg?: number | null;
      actualReps?: number | null;
      rpe?: number | null;
    },
  ) {
    if (offlineDemo && activeWorkout) {
      setActiveWorkout({
        ...activeWorkout,
        exercises: activeWorkout.exercises.map((exercise) => ({
          ...exercise,
          sets: exercise.sets.map((set) =>
            set.id === setId ? { ...set, ...patch } : set,
          ),
        })),
      });
      return;
    }

    const response = await fetch(`/api/workout-sets/${setId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const json = await response.json().catch(() => null);

    if (!response.ok) {
      setMessage(json?.error?.message ?? "Не удалось обновить подход.");
      return;
    }

    setActiveWorkout(json.data.workout);
    setWorkoutHistory((current) =>
      current.map((item) =>
        item.id === json.data.workout.id ? json.data.workout : item,
      ),
    );
  }

  async function deleteWorkoutSet(setId: string) {
    if (offlineDemo && activeWorkout) {
      setActiveWorkout({
        ...activeWorkout,
        exercises: activeWorkout.exercises.map((exercise) => ({
          ...exercise,
          sets: exercise.sets.filter((set) => set.id !== setId),
        })),
      });
      return;
    }

    const response = await fetch(`/api/workout-sets/${setId}`, { method: "DELETE" });
    const json = await response.json().catch(() => null);

    if (!response.ok) {
      setMessage(json?.error?.message ?? "Не удалось удалить подход.");
      return;
    }

    setActiveWorkout(json.data.workout);
    setWorkoutHistory((current) =>
      current.map((item) =>
        item.id === json.data.workout.id ? json.data.workout : item,
      ),
    );
  }

  async function addQuickSet() {
    setView("log");
    if (!activeWorkout) {
      setMessage("Сначала начните тренировку.");
      return;
    }
    if (!selectedWorkoutExerciseId) {
      setMessage("Выберите упражнение, чтобы добавить подход.");
      return;
    }
    setMessage(null);

    if (offlineDemo) {
      setActiveWorkout({
        ...activeWorkout,
        exercises: activeWorkout.exercises.map((exercise) =>
          exercise.id === selectedWorkoutExerciseId
            ? {
                ...exercise,
                sets: [
                  ...exercise.sets,
                  {
                    id: createOfflineId("offline-set"),
                    setIndex: exercise.sets.length + 1,
                    actualWeightKg: null,
                    actualReps: null,
                    rpe: null,
                    media: [],
                  },
                ],
              }
            : exercise,
        ),
      });
      return;
    }

    const response = await fetch(
      `/api/workout-exercises/${selectedWorkoutExerciseId}/sets`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actualWeightKg: null, actualReps: null, rpe: null }),
      },
    );
    const json = await response.json().catch(() => null);

    if (!response.ok) {
      setMessage(json?.error?.message ?? "Не удалось добавить подход.");
      return;
    }

    setActiveWorkout(json.data.workout);
    setWorkoutHistory((current) =>
      current.map((item) =>
        item.id === json.data.workout.id ? json.data.workout : item,
      ),
    );
  }

  async function addSetMedia(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const setId = String(form.get("setId") ?? "");
    const externalUrl = String(form.get("externalUrl") ?? "").trim();
    const coachNote = String(form.get("coachNote") ?? "").trim();
    const caption = String(form.get("caption") ?? "").trim();

    if (!setId) {
      setMessage("Сначала выберите подход.");
      return;
    }

    if (!externalUrl) {
      setMessage("Добавьте ссылку на видео или кружок.");
      return;
    }

    if (!activeWorkout) return;

    setWorkoutPending(true);
    setMessage(null);

    if (offlineDemo) {
      const media: WorkoutSetMediaView = {
        id: createOfflineId("offline-set-media"),
        source: "external_url",
        status: "attached",
        authorRole: "coach",
        externalUrl,
        telegramFileId: null,
        telegramUniqueFileId: null,
        storageProvider: null,
        storageKey: null,
        mimeType: null,
        durationSeconds: null,
        caption: caption || null,
        coachNote: coachNote || null,
        createdAt: new Date().toISOString(),
        attachedAt: new Date().toISOString(),
      };
      const workout = {
        ...activeWorkout,
        exercises: activeWorkout.exercises.map((exercise) => ({
          ...exercise,
          sets: exercise.sets.map((set) =>
            set.id === setId
              ? { ...set, media: [...(set.media ?? []), media] }
              : set,
          ),
        })),
      };

      setActiveWorkout(workout);
      setWorkoutHistory((current) =>
        current.map((item) => (item.id === workout.id ? workout : item)),
      );
      formElement.reset();
      setWorkoutPending(false);
      return;
    }

    const response = await fetch(`/api/workout-sets/${setId}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        externalUrl,
        coachNote: coachNote || null,
        caption: caption || null,
      }),
    });
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось прикрепить видео.");
      setWorkoutPending(false);
      return;
    }

    const workout = json.data.workout;
    setActiveWorkout(workout);
    setWorkoutHistory((current) =>
      current.map((item) => (item.id === workout.id ? workout : item)),
    );
    formElement.reset();
    setWorkoutPending(false);
  }

  async function addExerciseTechniqueMedia(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const exerciseId = String(form.get("exerciseId") ?? "");
    let techniqueUrl = String(form.get("techniqueUrl") ?? "").trim();
    // Accept links pasted without a protocol (e.g. "t.me/channel/123").
    if (techniqueUrl && !/^https?:\/\//i.test(techniqueUrl)) {
      techniqueUrl = `https://${techniqueUrl}`;
    }
    const title = String(form.get("techniqueTitle") ?? "").trim();

    if (!exerciseId) {
      setMessage("Сначала выберите упражнение.");
      return;
    }

    if (!techniqueUrl) {
      setMessage("Добавьте ссылку на эталонное видео.");
      return;
    }

    setWorkoutPending(true);
    setMessage(null);

    const media: ExerciseTechniqueMediaView = {
      id: createOfflineId("exercise-technique-media"),
      source: techniqueUrl.includes("t.me/") ? "telegram_post" : "external_video",
      status: "published",
      title: title || "Эталон техники",
      description: null,
      externalUrl: techniqueUrl.includes("t.me/") ? null : techniqueUrl,
      telegramMessageUrl: techniqueUrl.includes("t.me/") ? techniqueUrl : null,
      telegramChatId: null,
      telegramMessageId: null,
      telegramFileId: null,
      telegramUniqueFileId: null,
      storageProvider: null,
      storageKey: null,
      mimeType: null,
      durationSeconds: null,
      isPrimary: true,
      sortOrder: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (offlineDemo) {
      applyExerciseTechniqueMedia(exerciseId, media);
      formElement.reset();
      setWorkoutPending(false);
      return;
    }

    const response = await fetch(`/api/exercises/${exerciseId}/technique-media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source: media.source,
        title: media.title,
        externalUrl: media.externalUrl,
        telegramMessageUrl: media.telegramMessageUrl,
        isPrimary: true,
      }),
    });
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось сохранить эталон техники.");
      setWorkoutPending(false);
      return;
    }

    applyExerciseTechniqueMedia(exerciseId, json.data.media);
    formElement.reset();
    setWorkoutPending(false);
  }

  function applyExerciseTechniqueMedia(
    exerciseId: string,
    media: ExerciseTechniqueMediaView,
  ) {
    const applyToWorkout = (workout: WorkoutView) => ({
      ...workout,
      exercises: workout.exercises.map((item) =>
        item.exercise.id === exerciseId
          ? {
              ...item,
              exercise: {
                ...item.exercise,
                techniqueMedia: [
                  media,
                  ...(item.exercise.techniqueMedia ?? []).map((existing) => ({
                    ...existing,
                    isPrimary: false,
                  })),
                ],
              },
            }
          : item,
      ),
    });

    setActiveWorkout((current) => (current ? applyToWorkout(current) : current));
    setWorkoutHistory((current) =>
      current.map((workout) => applyToWorkout(workout)),
    );
    setExerciseResults((current) =>
      current.map((exercise) =>
        exercise.id === exerciseId
          ? {
              ...exercise,
              techniqueMedia: [
                media,
                ...(exercise.techniqueMedia ?? []).map((existing) => ({
                  ...existing,
                  isPrimary: false,
                })),
              ],
            }
          : exercise,
      ),
    );
  }

  async function completeWorkout() {
    if (!activeWorkout) return;

    setWorkoutPending(true);
    setMessage(null);

    if (offlineDemo) {
      setActiveWorkout({
        ...activeWorkout,
        status: "completed",
      });
      setWorkoutHistory((current) =>
        current.map((workout) =>
          workout.id === activeWorkout.id ? { ...workout, status: "completed" } : workout,
        ),
      );
      setWorkoutPending(false);
      return;
    }

    const response = await fetch(`/api/workouts/${activeWorkout.id}/complete`, {
      method: "POST",
    });
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось завершить тренировку.");
      setWorkoutPending(false);
      return;
    }

    setActiveWorkout(json.data.workout);
    setWorkoutHistory((current) =>
      current.map((workout) =>
        workout.id === json.data.workout.id ? json.data.workout : workout,
      ),
    );
    setWorkoutPending(false);
  }

  async function parseWorkoutText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedClientId) {
      setMessage("Сначала выберите клиента.");
      return;
    }

    setWorkoutPending(true);
    setMessage(null);

    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    if (offlineDemo) {
      setParsedWorkout({
        exercises: [
          {
            exerciseNameRaw: "жим",
            matchedExerciseId: "offline-bench-press",
            confidence: 0.72,
            sets: [
              { weightKg: 50, reps: 8, rpe: 8 },
              { weightKg: 50, reps: 8, rpe: 8 },
              { weightKg: 50, reps: 8, rpe: 8 },
            ],
          },
          {
            exerciseNameRaw: "тяга верхнего",
            matchedExerciseId: "offline-lat-pulldown",
            confidence: 0.9,
            sets: [
              { weightKg: 45, reps: 12, rpe: 8 },
              { weightKg: 45, reps: 12, rpe: 8 },
              { weightKg: 45, reps: 12, rpe: 8 },
              { weightKg: 45, reps: 12, rpe: 8 },
            ],
          },
        ],
        warnings: [],
      });
      setWorkoutPending(false);
      return;
    }

    const response = await fetch("/api/ai/parse-workout-text", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: selectedClientId,
        workoutId: activeWorkout?.id ?? null,
        text: String(form.get("workoutText") ?? ""),
      }),
    });
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось разобрать текст.");
      setWorkoutPending(false);
      return;
    }

    setParsedWorkout(json.data.parsed);
    setWorkoutPending(false);
  }

  async function confirmParsedWorkout() {
    if (!parsedWorkout || !selectedClientId) {
      setMessage("Нет распознанной тренировки для подтверждения.");
      return;
    }

    setWorkoutPending(true);
    setMessage(null);

    if (offlineDemo) {
      const targetWorkout =
        activeWorkout ??
        ({
          id: createOfflineId("offline-workout"),
          title: "Тренировка из текста",
          status: "in_progress",
          exercises: [],
        } satisfies WorkoutView);

      const parsedExercises = parsedWorkout.exercises
        .filter((exercise) => exercise.matchedExerciseId)
        .map((exercise) => {
          const matchedExercise =
            offlineExercises.find((item) => item.id === exercise.matchedExerciseId) ??
            offlineExercises[0];

          return {
            id: `${createOfflineId("offline-workout-exercise")}-${matchedExercise.id}`,
            exercise: {
              id: matchedExercise.id,
              nameRu: matchedExercise.nameRu,
              nameEn: matchedExercise.nameEn,
              techniqueMedia: matchedExercise.techniqueMedia ?? [],
            },
            sets: exercise.sets.map((set, index) => ({
              id: `${createOfflineId("offline-set")}-${index}`,
              setIndex: index + 1,
              actualWeightKg: set.weightKg ?? null,
              actualReps: set.reps ?? null,
              rpe: set.rpe ?? null,
              media: [],
            })),
          };
        });

      setActiveWorkout({
        ...targetWorkout,
        exercises: [...targetWorkout.exercises, ...parsedExercises],
      });
      setWorkoutHistory((current) => {
        const nextWorkout = {
          ...targetWorkout,
          exercises: [...targetWorkout.exercises, ...parsedExercises],
        };
        const exists = current.some((workout) => workout.id === nextWorkout.id);
        return exists
          ? current.map((workout) => (workout.id === nextWorkout.id ? nextWorkout : workout))
          : [nextWorkout, ...current];
      });
      setSelectedWorkoutExerciseId(parsedExercises.at(-1)?.id ?? "");
      setParsedWorkout(null);
      setWorkoutPending(false);
      return;
    }

    const response = await fetch("/api/ai/confirm-parsed-workout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: selectedClientId,
        workoutId: activeWorkout?.id ?? null,
        parsed: parsedWorkout,
      }),
    });
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error?.message ?? "Не удалось сохранить разбор.");
      setWorkoutPending(false);
      return;
    }

    const workout = json.data.workout;
    setActiveWorkout(workout);
    setWorkoutHistory((current) => {
      const exists = current.some((item) => item.id === workout.id);
      return exists
        ? current.map((item) => (item.id === workout.id ? workout : item))
        : [workout, ...current];
    });
    setSelectedWorkoutExerciseId(
      workout.exercises[workout.exercises.length - 1]?.id ?? "",
    );
    setParsedWorkout(null);
    setWorkoutPending(false);
  }

  return (
    <main className="min-h-screen px-4 py-4 text-[#e5e2e1] sm:px-6">
      <TelegramInit authenticated={Boolean(session)} />
      <div className="mx-auto grid w-full max-w-6xl gap-5 lg:grid-cols-[430px_1fr]">
        <section className="coach-phone mx-auto flex min-h-[calc(100vh-32px)] w-full max-w-[430px] flex-col overflow-hidden rounded-[28px] border border-[#2c2c2e] bg-[#131313] px-5 pb-4 pt-3 shadow-2xl shadow-black/60 sm:min-h-[840px]">
          <div className="coach-status flex items-center justify-between text-xs font-semibold text-[#e5e2e1]">
            <span>9:41</span>
            <span className="h-3 w-16 rounded-full bg-[#e5e2e1]" />
          </div>

          <div className="coach-brand mt-10 flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#d4ff00] text-[#171e00]">
              <Activity className="h-5 w-5" aria-hidden />
            </div>
            <div>
              <div className="text-xl font-black tracking-wide">AI COACH</div>
              <div className="text-xs text-[#8e8e93]">OS for trainers</div>
            </div>
            {session ? (
              <button
                aria-label="Выйти"
                className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#2c2c2e] text-[#8e8e93] transition hover:border-black hover:text-black"
                onClick={logout}
                type="button"
              >
                <LogOut className="h-4 w-4" aria-hidden />
              </button>
            ) : null}
          </div>

          {session ? (
            <TrainerHome
              activeWorkout={activeWorkout}
              clients={clients}
              bodyMeasurements={bodyMeasurements}
              clientConstraints={clientConstraints}
              exerciseResults={exerciseResults}
              exerciseHistory={exerciseHistory}
              parsedWorkout={parsedWorkout}
              workoutHistory={workoutHistory}
              selectedClientId={selectedClientId}
              selectedWorkoutExerciseId={selectedWorkoutExerciseId}
              session={session}
              stats={stats}
              view={view}
              message={message}
              offlineDemo={offlineDemo}
              clientPending={clientPending}
              measurementPending={measurementPending}
              constraintPending={constraintPending}
              workoutPending={workoutPending}
              onAddExercise={addExercise}
              onAddExerciseTechniqueMedia={addExerciseTechniqueMedia}
              onAddSet={addSet}
              onUpdateSet={updateWorkoutSet}
              onDeleteSet={deleteWorkoutSet}
              onQuickAdd={addQuickSet}
              onAddSetMedia={addSetMedia}
              onCancelWorkout={cancelWorkout}
              onCompleteWorkout={completeWorkout}
              onConfirmParsedWorkout={confirmParsedWorkout}
              onCreateClient={createClient}
              onCreateBodyMeasurement={createBodyMeasurement}
              onCreateClientConstraint={createClientConstraint}
              onDeleteClientConstraint={deleteClientConstraint}
              onUpdateClient={updateClient}
              onArchiveClient={archiveClient}
              onCreateWorkout={createWorkout}
              onParseWorkoutText={parseWorkoutText}
              onSearchExercises={searchExercises}
              onSelectClient={selectClient}
              onSelectWorkoutExercise={selectWorkoutExercise}
              onSelectWorkout={setActiveWorkout}
              onStartWorkout={startWorkout}
              onViewChange={setView}
            />
          ) : (
            <AuthPanel
              authMode={authMode}
              authPending={authPending}
              message={message}
              onModeChange={setAuthMode}
              onDemoLogin={loginDemo}
              onSubmit={submitAuth}
            />
          )}
        </section>

        <section className="hidden min-h-[calc(100vh-32px)] flex-col justify-between rounded-[28px] border border-[#2c2c2e] bg-[#131313]/95 p-8 lg:flex">
          <div>
            <div className="text-sm font-semibold uppercase tracking-[0.22em] text-[#d4ff00]">
              Command center
            </div>
            <h1 className="mt-6 max-w-xl text-5xl font-semibold leading-tight tracking-normal">
              Тренерская панель, где клиент, нагрузка и AI-подсказки видны сразу.
            </h1>
            <div className="mt-8 grid max-w-xl grid-cols-3 gap-3">
              {stats.map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-[#2c2c2e] bg-[#1e2127] p-4"
                >
                  <stat.icon className="h-5 w-5 text-[#d4ff00]" aria-hidden />
                  <div className="coach-data mt-5 text-2xl font-bold">
                    {stat.value}
                  </div>
                  <div className="mt-1 text-xs uppercase tracking-[0.16em] text-[#8e8e93]">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-[1.1fr_0.9fr] gap-4">
            <div className="rounded-2xl border border-[#2c2c2e] bg-[#1e2127] p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs uppercase tracking-[0.18em] text-[#8e8e93]">
                  Active athlete
                </span>
                <StatusPill tone={selectedClient ? "ready" : "muted"}>
                  {selectedClient ? "Ready" : "No client"}
                </StatusPill>
              </div>
              <h2 className="mt-6 text-3xl font-semibold">
                {selectedClient?.fullName ?? "Выберите клиента"}
              </h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-[#8e8e93]">
                {selectedClient
                  ? `${selectedClient.primaryGoal ?? "Цель не указана"} · ${
                      selectedClient.experienceLevel ?? "уровень не указан"
                    }`
                  : "После выбора клиента здесь появятся цель, уровень и история нагрузки."}
              </p>
              <div className="mt-6 grid grid-cols-3 gap-2">
                <MetricTile
                  label="Вес"
                  value={
                    selectedClient?.currentWeightKg
                      ? `${selectedClient.currentWeightKg}`
                      : "-"
                  }
                />
                <MetricTile label="Трен." value={String(workoutHistory.length)} />
                <MetricTile label="Сеты" value={String(totalLoggedSets)} />
              </div>
            </div>
            <div className="coach-glass rounded-2xl border border-[#2c2c2e] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-[0.18em] text-[#8e8e93]">
                  Live workout
                </span>
                <Sparkles className="h-5 w-5 text-[#00e5ff]" aria-hidden />
              </div>
              <h2 className="mt-6 text-2xl font-semibold">
                {activeWorkout?.title ?? "Нет активной тренировки"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#8e8e93]">
                {activeWorkout
                  ? `${activeWorkout.exercises.length} упражнений · ${countWorkoutSets(
                      activeWorkout,
                    )} подходов`
                  : "Начните тренировку, добавьте упражнения и фиксируйте подходы в плотном логере."}
              </p>
              <div className="mt-6 rounded-2xl border border-[#31484d] bg-[#071417] p-4">
                <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#00e5ff]">
                  <Sparkles className="h-4 w-4" aria-hidden />
                  AI parser
                </div>
                <p className="mt-3 text-sm leading-6 text-[#c5c9ac]">
                  Можно вставить текст тренировки, принять разбор и сразу сохранить
                  подходы в историю клиента.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function AuthPanel({
  authMode,
  authPending,
  message,
  onModeChange,
  onDemoLogin,
  onSubmit,
}: {
  authMode: AuthMode;
  authPending: boolean;
  message: string | null;
  onModeChange: (mode: AuthMode) => void;
  onDemoLogin: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const authStepLabel = authMode === "register" ? "Новый тренер" : "С возвращением";

  return (
    <div className="coach-auth-shell mt-12 flex flex-1 flex-col">
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full bg-[#1e2127] px-3 py-1 text-xs font-semibold text-[#c5c9ac] coach-surface">
          {authStepLabel}
        </span>
        <span className="coach-data text-xs text-[#8e8e93]">01 / 02</span>
      </div>

      <div className="mt-5 h-1 w-full rounded-full bg-[#353534]">
        <div
          className={`h-1 rounded-full bg-[#d4ff00] ${
            authMode === "register" ? "w-2/5" : "w-3/5"
          }`}
        />
      </div>

      <h1 className="mt-7 text-3xl font-semibold leading-tight tracking-normal">
        {authMode === "register"
          ? "Создать аккаунт тренера"
          : "Вернуться в аккаунт"}
      </h1>
      <p className="mt-3 text-sm leading-5 text-[#8e8e93]">
        {authMode === "register"
          ? "Первый вход создаст ваш личный tenant и профиль тренера."
          : "Войдите, чтобы продолжить работу с клиентами."}
      </p>

      <div className="mt-7 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#0e0e0e] p-1.5 coach-surface">
        <button
          className={`h-11 rounded-xl text-sm font-semibold ${
            authMode === "register"
              ? "bg-[#d4ff00] text-[#171e00] shadow-[0_10px_22px_rgba(0,0,0,0.18)]"
              : "text-[#8e8e93]"
          }`}
          type="button"
          onClick={() => onModeChange("register")}
        >
          Регистрация
        </button>
        <button
          className={`h-11 rounded-xl text-sm font-semibold ${
            authMode === "login"
              ? "bg-[#d4ff00] text-[#171e00] shadow-[0_10px_22px_rgba(0,0,0,0.18)]"
              : "text-[#8e8e93]"
          }`}
          type="button"
          onClick={() => onModeChange("login")}
        >
          Вход
        </button>
      </div>

      <form
        className="mt-5 flex flex-1 flex-col gap-3.5 rounded-2xl bg-[#1e2127] p-3.5 coach-surface"
        onSubmit={onSubmit}
      >
        {authMode === "register" ? (
          <>
            <Field name="displayName" placeholder="Имя тренера" required />
            <Field name="tenantName" placeholder="Название команды" />
          </>
        ) : null}
        <Field name="email" placeholder="Email" required type="email" />
        <Field name="password" placeholder="Пароль" required type="password" />

        {message ? (
          <div className="rounded-xl border border-[#5f2724] bg-[#251615] px-4 py-3 text-sm leading-5 text-[#ffb4ab]">
            {message}
          </div>
        ) : null}

        <button
          className="mt-auto flex h-14 items-center justify-center gap-2 rounded-xl bg-[#d4ff00] pl-4 pr-3.5 text-sm font-bold text-[#171e00] shadow-[0_14px_32px_rgba(0,0,0,0.22)] disabled:bg-[#5f6350] disabled:shadow-none"
          disabled={authPending}
        >
          {authPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <>
              Продолжить <ArrowRight className="h-4 w-4" aria-hidden />
            </>
          )}
        </button>
        <button
          className="h-12 rounded-xl border border-[#444932] text-sm font-semibold text-[#e5e2e1] hover:border-[#d4ff00] hover:text-[#d4ff00] disabled:text-[#5f6350]"
          disabled={authPending}
          onClick={onDemoLogin}
          type="button"
        >
          Демо вход
        </button>
      </form>
    </div>
  );
}

function TrainerHome({
  activeWorkout,
  session,
  clients,
  bodyMeasurements,
  clientConstraints,
  exerciseResults,
  exerciseHistory,
  parsedWorkout,
  workoutHistory,
  selectedClientId,
  selectedWorkoutExerciseId,
  stats,
  view,
  message,
  offlineDemo,
  clientPending,
  measurementPending,
  constraintPending,
  workoutPending,
  onAddExercise,
  onAddExerciseTechniqueMedia,
  onAddSet,
  onUpdateSet,
  onDeleteSet,
  onAddSetMedia,
  onCancelWorkout,
  onCompleteWorkout,
  onConfirmParsedWorkout,
  onCreateClient,
  onCreateBodyMeasurement,
  onCreateClientConstraint,
  onDeleteClientConstraint,
  onUpdateClient,
  onArchiveClient,
  onCreateWorkout,
  onParseWorkoutText,
  onSearchExercises,
  onSelectClient,
  onSelectWorkoutExercise,
  onSelectWorkout,
  onStartWorkout,
  onViewChange,
  onQuickAdd,
}: {
  activeWorkout: WorkoutView | null;
  session: SessionView;
  clients: ClientItem[];
  bodyMeasurements: BodyMeasurementView[];
  clientConstraints: ClientConstraintView[];
  exerciseResults: ExerciseSearchItem[];
  exerciseHistory: ExerciseHistoryView | null;
  parsedWorkout: ParsedWorkoutView | null;
  workoutHistory: WorkoutView[];
  selectedClientId: string;
  selectedWorkoutExerciseId: string;
  stats: { label: string; value: string; icon: typeof Users }[];
  view: AppView;
  message: string | null;
  offlineDemo: boolean;
  clientPending: boolean;
  measurementPending: boolean;
  constraintPending: boolean;
  workoutPending: boolean;
  onAddExercise: (exerciseId: string) => void;
  onAddExerciseTechniqueMedia: (event: FormEvent<HTMLFormElement>) => void;
  onAddSet: (event: FormEvent<HTMLFormElement>) => void;
  onUpdateSet: (setId: string, patch: SetPatch) => void;
  onDeleteSet: (setId: string) => void;
  onAddSetMedia: (event: FormEvent<HTMLFormElement>) => void;
  onCancelWorkout: (workout: WorkoutView) => void;
  onCompleteWorkout: () => void;
  onConfirmParsedWorkout: () => void;
  onCreateClient: (event: FormEvent<HTMLFormElement>) => void;
  onCreateBodyMeasurement: (event: FormEvent<HTMLFormElement>) => void;
  onCreateClientConstraint: (event: FormEvent<HTMLFormElement>) => void;
  onDeleteClientConstraint: (constraintId: string) => void;
  onUpdateClient: (event: FormEvent<HTMLFormElement>) => void;
  onArchiveClient: (clientId: string) => void;
  onCreateWorkout: (event: FormEvent<HTMLFormElement>) => void;
  onParseWorkoutText: (event: FormEvent<HTMLFormElement>) => void;
  onSearchExercises: (event: FormEvent<HTMLFormElement>) => void;
  onSelectClient: (clientId: string) => void;
  onSelectWorkoutExercise: (workoutExerciseId: string) => void;
  onSelectWorkout: (workout: WorkoutView) => void;
  onStartWorkout: (workout: WorkoutView) => void;
  onViewChange: (view: AppView) => void;
  onQuickAdd: () => void;
}) {
  return (
    <div className="mt-7 flex flex-1 flex-col pb-28">
      <div>
      {view === "home" ? (
        <DashboardPanel
          session={session}
          stats={stats}
          clients={clients}
          workoutHistory={workoutHistory}
          clientConstraints={clientConstraints}
          bodyMeasurements={bodyMeasurements}
          offlineDemo={offlineDemo}
          onViewChange={onViewChange}
          onSelectClient={onSelectClient}
        />
      ) : view === "clients" ? (
        <ClientsPanel
          clients={clients}
          bodyMeasurements={bodyMeasurements}
          clientConstraints={clientConstraints}
          clientPending={clientPending}
          measurementPending={measurementPending}
          constraintPending={constraintPending}
          message={message}
          selectedClientId={selectedClientId}
          workoutHistory={workoutHistory}
          onCreateClient={onCreateClient}
          onCreateBodyMeasurement={onCreateBodyMeasurement}
          onCreateClientConstraint={onCreateClientConstraint}
          onDeleteClientConstraint={onDeleteClientConstraint}
          onUpdateClient={onUpdateClient}
          onArchiveClient={onArchiveClient}
          onSelectClient={onSelectClient}
          onViewChange={onViewChange}
        />
      ) : view === "log" ? (
        <WorkoutPanel
          activeWorkout={activeWorkout}
          clients={clients}
          exerciseResults={exerciseResults}
          exerciseHistory={exerciseHistory}
          parsedWorkout={parsedWorkout}
          workoutHistory={workoutHistory}
          message={message}
          selectedClientId={selectedClientId}
          selectedWorkoutExerciseId={selectedWorkoutExerciseId}
          workoutPending={workoutPending}
          onAddExercise={onAddExercise}
          onAddExerciseTechniqueMedia={onAddExerciseTechniqueMedia}
          onAddSet={onAddSet}
          onUpdateSet={onUpdateSet}
          onDeleteSet={onDeleteSet}
          onAddSetMedia={onAddSetMedia}
          onCancelWorkout={onCancelWorkout}
          onCompleteWorkout={onCompleteWorkout}
          onConfirmParsedWorkout={onConfirmParsedWorkout}
          onCreateWorkout={onCreateWorkout}
          onParseWorkoutText={onParseWorkoutText}
          onSearchExercises={onSearchExercises}
          onSelectClient={onSelectClient}
          onSelectWorkoutExercise={onSelectWorkoutExercise}
          onSelectWorkout={onSelectWorkout}
          onStartWorkout={onStartWorkout}
        />
      ) : view === "stats" ? (
        <StatsPanel workoutHistory={workoutHistory} stats={stats} />
      ) : view === "ai" ? (
        <WorkoutGenerator
          clients={clients.map((client) => ({ id: client.id, fullName: client.fullName }))}
          selectedClientId={selectedClientId}
        />
      ) : view === "billing" ? (
        <BillingScreen />
      ) : (
        <TechniqueLibraryPanel
          activeWorkout={activeWorkout}
          exerciseResults={exerciseResults}
          message={message}
          workoutPending={workoutPending}
          onAddExercise={onAddExercise}
          onAddExerciseTechniqueMedia={onAddExerciseTechniqueMedia}
          onSearchExercises={onSearchExercises}
          onViewChange={onViewChange}
        />
      )}
      </div>
      <BottomNav view={view} onViewChange={onViewChange} onQuickAdd={onQuickAdd} />
    </div>
  );
}

function DashboardPanel({
  session,
  stats,
  clients,
  workoutHistory,
  clientConstraints,
  bodyMeasurements,
  offlineDemo,
  onViewChange,
  onSelectClient,
}: {
  session: SessionView;
  stats: { label: string; value: string; icon: typeof Users }[];
  clients: ClientItem[];
  workoutHistory: WorkoutView[];
  clientConstraints: ClientConstraintView[];
  bodyMeasurements: BodyMeasurementView[];
  offlineDemo: boolean;
  onViewChange: (view: AppView) => void;
  onSelectClient: (clientId: string) => void;
}) {
  const firstName = (session.user.displayName ?? "тренер").split(" ")[0];
  const dateLabel = new Date()
    .toLocaleDateString("ru-RU", {
      weekday: "long",
      day: "numeric",
      month: "long",
    })
    .toUpperCase();
  const insight = buildClientInsight({
    workoutHistory,
    clientConstraints,
    latestMeasurement: bodyMeasurements[0] ?? null,
    previousMeasurement: bodyMeasurements[1] ?? null,
  });
  const todayWorkouts = workoutHistory.filter((workout) =>
    workout.createdAt ? isToday(workout.createdAt) : false,
  );
  const clientName = (clientId?: string) =>
    clients.find((client) => client.id === clientId)?.fullName ?? "Клиент";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-extrabold leading-tight">
          Привет, {firstName}
        </h1>
        <p className="mt-1 text-xs font-bold uppercase tracking-[0.12em] text-[#75786b]">
          {dateLabel}
        </p>
        {offlineDemo ? (
          <p className="mt-2 inline-block rounded-full border border-[#e4e2e1] bg-[#efedec] px-3 py-1 text-xs text-[#44483d]">
            Локальный demo-режим без сохранения
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className={`relative flex h-28 flex-col justify-between overflow-hidden rounded-xl border border-[#e4e2e1] bg-white p-4 ${
              index === 0 ? "border-l-4 border-l-black" : ""
            }`}
          >
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#75786b]">
              {stat.label}
            </span>
            <span className="coach-data text-[32px] font-bold leading-none text-[#1a1c18]">
              {stat.value}
            </span>
            <stat.icon
              className="absolute -bottom-2 -right-2 h-14 w-14 text-black/5"
              aria-hidden
            />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { id: "ai" as const, label: "AI-план", Icon: Sparkles },
          { id: "library" as const, label: "Техника", Icon: BookOpen },
          { id: "billing" as const, label: "Тариф", Icon: CreditCard },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onViewChange(id)}
            className="flex flex-col items-center gap-2 rounded-xl border border-[#e4e2e1] bg-white py-4 text-xs font-bold text-[#1a1c18] transition active:scale-[0.97]"
          >
            <Icon className="h-5 w-5 text-black" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-lg font-bold">Расписание на сегодня</h2>
          <button
            type="button"
            onClick={() => onViewChange("stats")}
            className="!min-h-0 !border-0 !bg-transparent !p-0 text-xs font-bold uppercase tracking-wide text-[#75786b] underline"
          >
            Все
          </button>
        </div>
        {todayWorkouts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#c5c8ba] bg-white p-6 text-center">
            <p className="text-sm text-[#75786b]">На сегодня тренировок нет.</p>
            <button
              type="button"
              onClick={() => onViewChange("clients")}
              className="mx-auto mt-3 h-10 rounded-lg bg-black px-4 text-sm font-bold text-white"
            >
              К клиентам
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {todayWorkouts.map((workout, index) => {
              const done = workout.status === "completed";
              return (
                <button
                  type="button"
                  key={workout.id}
                  onClick={() => {
                    if (workout.clientId) onSelectClient(workout.clientId);
                    onViewChange("log");
                  }}
                  className={`flex items-center gap-3 rounded-xl border border-[#e4e2e1] bg-white p-3 text-left transition active:scale-[0.99] ${
                    index === 0 && !done
                      ? "border-l-4 border-l-black"
                      : "border-l-4 border-l-[#c5c8ba]"
                  } ${done ? "opacity-60" : ""}`}
                >
                  <div className="grid h-11 w-11 flex-none place-items-center rounded-lg bg-[#efedec]">
                    {done ? (
                      <CheckCircle2 className="h-5 w-5 text-[#75786b]" aria-hidden />
                    ) : (
                      <Dumbbell className="h-5 w-5 text-black" aria-hidden />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-bold">
                      {clientName(workout.clientId)}
                    </h3>
                    <p className="truncate text-[11px] font-bold uppercase tracking-wide text-[#75786b]">
                      {workout.title ?? "Тренировка"}
                    </p>
                  </div>
                  {done ? (
                    <span className="coach-data text-xs font-bold uppercase text-[#75786b]">
                      Готово
                    </span>
                  ) : (
                    <span className="rounded-md bg-black px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-white">
                      Открыть
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-[#e4e2e1] bg-[#f5f3f3] p-4">
        <div className="mb-2 flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-black" aria-hidden />
          <span className="text-[11px] font-bold uppercase tracking-[0.12em]">
            AI Coach Insight
          </span>
        </div>
        <p className="text-sm leading-5 text-[#1a1c18]">{insight.reason}</p>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#e4e2e1]">
          <div
            className="h-full rounded-full bg-black"
            style={{ width: `${Math.max(4, Math.min(100, insight.score))}%` }}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-[10px] font-bold uppercase tracking-wide text-[#75786b]">
          <span>Готовность</span>
          <span>{insight.score}%</span>
        </div>
      </section>
    </div>
  );
}

function StatsPanel({
  workoutHistory,
  stats,
}: {
  workoutHistory: WorkoutView[];
  stats: { label: string; value: string; icon: typeof Users }[];
}) {
  const totalWorkouts = workoutHistory.length;
  const totalSets = workoutHistory.reduce(
    (total, workout) => total + countWorkoutSets(workout),
    0,
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-extrabold leading-tight">Статистика</h1>
        <p className="mt-1 text-xs font-bold uppercase tracking-[0.12em] text-[#75786b]">
          Ваш кинетический прогресс
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex h-28 flex-col justify-between rounded-xl border border-[#e4e2e1] bg-white p-4">
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#75786b]">
            Всего тренировок
          </span>
          <span className="coach-data text-[32px] font-bold leading-none">
            {totalWorkouts}
          </span>
        </div>
        <div className="flex h-28 flex-col justify-between rounded-xl border border-[#e4e2e1] bg-white p-4">
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#75786b]">
            Всего подходов
          </span>
          <span className="coach-data text-[32px] font-bold leading-none">
            {totalSets}
          </span>
        </div>
        {stats.slice(0, 2).map((stat) => (
          <div
            key={stat.label}
            className="flex h-24 flex-col justify-between rounded-xl border border-[#e4e2e1] bg-white p-4"
          >
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#75786b]">
              {stat.label}
            </span>
            <span className="coach-data text-2xl font-bold leading-none">
              {stat.value}
            </span>
          </div>
        ))}
      </div>

      <section>
        <h2 className="mb-3 text-lg font-bold">Недавние логи</h2>
        {workoutHistory.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#c5c8ba] bg-white p-6 text-center">
            <p className="text-sm text-[#75786b]">
              История тренировок появится здесь.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {workoutHistory.slice(0, 12).map((workout) => (
              <div
                key={workout.id}
                className="rounded-xl border border-[#e4e2e1] bg-white p-4"
              >
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#75786b]">
                  {formatWorkoutDate(workout)}
                </p>
                <h3 className="mt-1 font-bold">
                  {workout.title ?? "Тренировка"}
                </h3>
                <div className="mt-2 flex items-center gap-2 text-xs text-[#75786b]">
                  <span className="coach-data">
                    {countWorkoutSets(workout)} подходов
                  </span>
                  <span aria-hidden>•</span>
                  <span>{formatWorkoutStatus(workout.status)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function TechniqueLibraryPanel({
  activeWorkout,
  exerciseResults,
  message,
  workoutPending,
  onAddExercise,
  onAddExerciseTechniqueMedia,
  onSearchExercises,
  onViewChange,
}: {
  activeWorkout: WorkoutView | null;
  exerciseResults: ExerciseSearchItem[];
  message: string | null;
  workoutPending: boolean;
  onAddExercise: (exerciseId: string) => void;
  onAddExerciseTechniqueMedia: (event: FormEvent<HTMLFormElement>) => void;
  onSearchExercises: (event: FormEvent<HTMLFormElement>) => void;
  onViewChange: (view: AppView) => void;
}) {
  const exercisesWithMedia = exerciseResults.filter(
    (exercise) => (exercise.techniqueMedia?.length ?? 0) > 0,
  ).length;
  const selectedExerciseId = exerciseResults[0]?.id ?? "";

  return (
    <section className="mt-5 flex-1 space-y-4">
      <section className="rounded-2xl bg-[#131313] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.08)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#d4ff00]" aria-hidden />
              <span className="text-xs uppercase tracking-[0.16em] text-[#8e8e93]">
                Technique library
              </span>
            </div>
            <h2 className="mt-3 text-2xl font-semibold text-balance">
              База техники
            </h2>
          </div>
          <div className="rounded-md bg-[#1c1f14] px-3 py-2 text-right shadow-[0_0_0_1px_rgba(0,0,0,0.18)]">
            <div className="coach-data text-lg font-semibold text-[#d4ff00]">
              {exercisesWithMedia}
            </div>
            <div className="text-[11px] text-[#8e8e93]">с видео</div>
          </div>
        </div>

        <form className="mt-4" onSubmit={onSearchExercises}>
          <div className="grid grid-cols-[1fr_52px] gap-2">
            <Field name="exerciseQuery" placeholder="Найти упражнение" />
            <button
              aria-label="Найти упражнение"
              className="grid h-12 place-items-center rounded-2xl bg-[#d4ff00] text-[#171e00] transition-[scale,background-color] duration-150 ease-out active:scale-[0.96]"
              disabled={workoutPending}
            >
              <Search className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </form>

        {message ? (
          <div className="mt-3 rounded-2xl border border-[#5f2724] bg-[#251615] px-4 py-3 text-sm text-[#ffb4ab]">
            {message}
          </div>
        ) : null}
      </section>

      {exerciseResults.length > 0 ? (
        <form
          className="rounded-2xl bg-[#071417] p-4 shadow-[0_0_0_1px_rgba(92,96,82,0.14)]"
          onSubmit={onAddExerciseTechniqueMedia}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Эталон техники</h2>
            <Video className="h-5 w-5 text-[#00e5ff]" aria-hidden />
          </div>
          <select
            className="mt-3 h-12 w-full rounded-2xl border border-[#31484d] bg-[#0e0e0e] px-4 text-sm text-[#e5e2e1] outline-none focus:border-[#00e5ff]"
            defaultValue={selectedExerciseId}
            name="exerciseId"
          >
            {exerciseResults.map((exercise) => (
              <option key={exercise.id} value={exercise.id}>
                {exercise.nameRu}
              </option>
            ))}
          </select>
          <div className="mt-3 grid grid-cols-[1fr_0.82fr] gap-2">
            <Field name="techniqueUrl" placeholder="Ссылка на видео" type="url" />
            <Field name="techniqueTitle" placeholder="Название" />
          </div>
          <button
            className="mt-3 h-12 w-full rounded-2xl bg-[#00e5ff] text-sm font-bold text-[#001f24] transition-[scale,background-color] duration-150 ease-out active:scale-[0.96]"
            disabled={workoutPending}
          >
            Сохранить эталон
          </button>
        </form>
      ) : null}

      <div className="space-y-3">
        {exerciseResults.length === 0 ? (
          <div className="rounded-2xl bg-[#131313] p-4 text-sm text-[#8e8e93] shadow-[0_0_0_1px_rgba(255,255,255,0.08)]">
            Найдите упражнение, чтобы добавить эталон техники.
          </div>
        ) : (
          exerciseResults.map((exercise) => {
            const primaryMedia = getPrimaryTechniqueMedia(
              exercise.techniqueMedia,
            );

            return (
              <article
                key={exercise.id}
                className="rounded-2xl bg-[#131313] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.08)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-balance">
                      {exercise.nameRu}
                    </h3>
                    <p className="mt-1 text-xs text-[#8e8e93]">
                      {exercise.nameEn}
                    </p>
                    <p className="mt-2 text-xs text-[#c5c9ac]">
                      {exercise.primaryMuscles.join(", ") || "general"}
                    </p>
                  </div>
                  {(exercise.techniqueMedia?.length ?? 0) > 0 ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#d4ff00]" aria-hidden />
                  ) : (
                    <Video className="h-5 w-5 shrink-0 text-[#8e8e93]" aria-hidden />
                  )}
                </div>

                <div className="mt-3 grid gap-2">
                  <TechniqueVideo media={primaryMedia} />
                  <button
                    className="h-11 rounded-2xl border border-[#444932] text-sm font-bold text-[#e5e2e1] transition-[scale,border-color,color] duration-150 ease-out active:scale-[0.96] disabled:border-[#2c2c2e] disabled:text-[#5f6350]"
                    disabled={!activeWorkout || workoutPending}
                    onClick={() => {
                      onAddExercise(exercise.id);
                      onViewChange("log");
                    }}
                    type="button"
                  >
                    {activeWorkout ? "Добавить в тренировку" : "Нет активной тренировки"}
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}

function ClientsPanel({
  clients,
  bodyMeasurements,
  clientConstraints,
  clientPending,
  measurementPending,
  constraintPending,
  message,
  selectedClientId,
  workoutHistory,
  onCreateClient,
  onCreateBodyMeasurement,
  onCreateClientConstraint,
  onDeleteClientConstraint,
  onUpdateClient,
  onArchiveClient,
  onSelectClient,
  onViewChange,
}: {
  clients: ClientItem[];
  bodyMeasurements: BodyMeasurementView[];
  clientConstraints: ClientConstraintView[];
  clientPending: boolean;
  measurementPending: boolean;
  constraintPending: boolean;
  message: string | null;
  selectedClientId: string;
  workoutHistory: WorkoutView[];
  onCreateClient: (event: FormEvent<HTMLFormElement>) => void;
  onCreateBodyMeasurement: (event: FormEvent<HTMLFormElement>) => void;
  onCreateClientConstraint: (event: FormEvent<HTMLFormElement>) => void;
  onDeleteClientConstraint: (constraintId: string) => void;
  onUpdateClient: (event: FormEvent<HTMLFormElement>) => void;
  onArchiveClient: (clientId: string) => void;
  onSelectClient: (clientId: string) => void;
  onViewChange: (view: AppView) => void;
}) {
  const selectedClient =
    clients.find((client) => client.id === selectedClientId) ?? clients[0];
  const completedWorkouts = workoutHistory.filter(
    (workout) => workout.status === "completed",
  ).length;
  const totalSets = workoutHistory.reduce(
    (workoutTotal, workout) =>
      workoutTotal +
      workout.exercises.reduce(
        (exerciseTotal, exercise) => exerciseTotal + exercise.sets.length,
        0,
      ),
    0,
  );
  const latestMeasurement = bodyMeasurements[0] ?? null;
  const previousMeasurement = bodyMeasurements[1] ?? null;
  const weightDelta =
    latestMeasurement?.weightKg && previousMeasurement?.weightKg
      ? latestMeasurement.weightKg - previousMeasurement.weightKg
      : null;
  const insight = buildClientInsight({
    workoutHistory,
    clientConstraints,
    latestMeasurement,
    previousMeasurement,
  });
  const [clientQuery, setClientQuery] = useState("");
  const filteredClients = clients.filter((client) =>
    client.fullName.toLowerCase().includes(clientQuery.trim().toLowerCase()),
  );

  return (
    <>
      <form
        className="mt-5 rounded-2xl border border-[#2c2c2e] bg-[#1e2127] p-4"
        onSubmit={onCreateClient}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Новый клиент</h2>
          <Plus className="h-5 w-5 text-[#d4ff00]" aria-hidden />
        </div>
        <div className="grid gap-3">
          <Field name="fullName" placeholder="ФИО клиента" required />
          <Field name="primaryGoal" placeholder="Цель" />
          <div className="grid grid-cols-2 gap-3">
            <Field name="experienceLevel" placeholder="Уровень" />
            <Field name="currentWeightKg" placeholder="Вес" inputMode="decimal" />
          </div>
        </div>
        {message ? (
          <div className="mt-3 rounded-2xl border border-[#5f2724] bg-[#251615] px-4 py-3 text-sm text-[#ffb4ab]">
            {message}
          </div>
        ) : null}
        <button
          className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#d4ff00] text-sm font-bold text-[#171e00] disabled:bg-[#5f6350]"
          disabled={clientPending}
        >
          {clientPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            "Добавить"
          )}
        </button>
      </form>

      {selectedClient ? (
        <section className="mt-5 rounded-2xl border border-[#2c2c2e] bg-[#131313] p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-[#d4ff00]">
                Профиль
              </p>
              <h2 className="mt-2 text-xl font-semibold">
                {selectedClient.fullName}
              </h2>
              <p className="mt-1 text-sm text-[#8e8e93]">
                {selectedClient.primaryGoal ?? "Цель не указана"} ·{" "}
                {selectedClient.experienceLevel ?? "уровень не указан"}
              </p>
            </div>
            <button
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#d4ff00] text-[#171e00]"
              type="button"
              onClick={() => onViewChange("log")}
            >
              <Dumbbell className="h-4 w-4" aria-hidden />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <MetricTile
              label="Вес"
              value={
                selectedClient.currentWeightKg
                  ? `${selectedClient.currentWeightKg} кг`
                  : "-"
              }
            />
            <MetricTile label="Трен." value={String(workoutHistory.length)} />
            <MetricTile label="Подх." value={String(totalSets)} />
          </div>

          <div className="mt-4 grid grid-cols-[1fr_auto] gap-3 rounded-2xl border border-[#444932] bg-[#1c1f14] p-3">
            <div>
              <div className="text-xs uppercase tracking-[0.16em] text-[#8e8e93]">
                Readiness
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#353534]">
                <div
                  className="h-full rounded-full bg-[#d4ff00]"
                  style={{ width: `${insight.score}%` }}
                />
              </div>
              <p className="mt-2 text-xs leading-5 text-[#c5c9ac]">
                {insight.reason}
              </p>
              <p className="mt-2 text-xs font-semibold text-[#e5e2e1]">
                {insight.nextAction}
              </p>
            </div>
            <StatusPill tone={insight.tone}>{insight.label}</StatusPill>
          </div>

          <section className="mt-4 rounded-2xl border border-[#5f2724] bg-[#251615] p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">Ограничения</h3>
                <p className="mt-1 text-xs leading-5 text-[#ffb4ab]">
                  Травмы, запреты и зоны, где нужна осторожность.
                </p>
              </div>
              <StatusPill tone={clientConstraints.length ? "fatigued" : "muted"}>
                {clientConstraints.length || "None"}
              </StatusPill>
            </div>

            <form className="mt-3 grid gap-2" onSubmit={onCreateClientConstraint}>
              <div className="text-xs text-[#8e8e93]">Новое ограничение</div>
              <div className="grid grid-cols-3 gap-2">
                <Field name="constraintType" placeholder="Тип" required />
                <Field name="constraintBodyPart" placeholder="Зона" />
                <Field name="constraintSeverity" placeholder="Важность" />
              </div>
              <Field
                name="constraintDescription"
                placeholder="Описание ограничения"
                required
              />
              <button
                className="h-11 rounded-xl border-0 bg-[#ffb4ab] text-sm font-bold text-[#3a0d0a] disabled:bg-[#5f6350] disabled:text-[#2a2a24]"
                disabled={constraintPending}
              >
                {constraintPending ? "Сохраняем..." : "Добавить ограничение"}
              </button>
            </form>

            {clientConstraints.length ? (
              <div className="mt-3 space-y-2">
                {clientConstraints.slice(0, 4).map((constraint) => (
                  <SwipeToDelete
                    key={constraint.id}
                    disabled={constraintPending}
                    onDelete={() => onDeleteClientConstraint(constraint.id)}
                  >
                    <div className="rounded-xl border border-[#5f2724] bg-[#131313] px-3 py-2">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold">
                          {constraint.type}
                          {constraint.bodyPart ? ` · ${constraint.bodyPart}` : ""}
                        </span>
                        <span className="coach-data text-xs text-[#ffb4ab]">
                          {constraint.severity ?? "note"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-[#c5c9ac]">
                        {constraint.description}
                      </p>
                    </div>
                  </SwipeToDelete>
                ))}
              </div>
            ) : null}
          </section>

          <section className="mt-4 rounded-2xl border border-[#2c2c2e] bg-[#1e2127] p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">Замеры</h3>
                <p className="mt-1 text-xs leading-5 text-[#8e8e93]">
                  Вес, талия и состав тела в одной истории.
                </p>
              </div>
              <StatusPill tone={latestMeasurement ? "partial" : "muted"}>
                {latestMeasurement ? formatDate(latestMeasurement.measuredAt) : "New"}
              </StatusPill>
            </div>

            {latestMeasurement ? (
              <div className="mt-3 grid grid-cols-3 gap-2">
                <MetricTile
                  label="Вес"
                  value={
                    latestMeasurement.weightKg
                      ? `${latestMeasurement.weightKg}`
                      : "-"
                  }
                />
                <MetricTile
                  label="Жир"
                  value={
                    latestMeasurement.bodyFatPercent
                      ? `${latestMeasurement.bodyFatPercent}%`
                      : "-"
                  }
                />
                <MetricTile
                  label="Дельта"
                  value={
                    weightDelta === null
                      ? "-"
                      : `${weightDelta > 0 ? "+" : ""}${weightDelta.toFixed(1)}`
                  }
                />
              </div>
            ) : null}

            {(() => {
              const series = bodyMeasurements
                .filter((measurement) => measurement.weightKg != null)
                .slice(0, 8)
                .reverse();
              if (series.length < 2) return null;
              const weights = series.map(
                (measurement) => measurement.weightKg as number,
              );
              const min = Math.min(...weights);
              const max = Math.max(...weights);
              const range = max - min || 1;
              return (
                <div className="mt-3 rounded-2xl border border-[#e4e2e1] bg-white p-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#75786b]">
                      Динамика веса
                    </span>
                    {weightDelta !== null ? (
                      <span className="coach-data text-xs font-bold text-[#1a1c18]">
                        {weightDelta > 0 ? "+" : ""}
                        {weightDelta.toFixed(1)} кг
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-3 flex h-24 items-end gap-1.5">
                    {series.map((measurement, index) => {
                      const height =
                        20 +
                        (((measurement.weightKg as number) - min) / range) * 80;
                      const isLast = index === series.length - 1;
                      return (
                        <div
                          key={measurement.id}
                          className={`flex-1 rounded-t ${
                            isLast ? "bg-black" : "bg-[#e4e2e1]"
                          }`}
                          style={{ height: `${height}%` }}
                          title={`${measurement.weightKg} кг`}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            <form
              className="mt-3 grid gap-2"
              onSubmit={onCreateBodyMeasurement}
            >
              <div className="text-xs text-[#8e8e93]">Новый замер</div>
              <div className="grid grid-cols-3 gap-2">
                <Field name="weightKg" placeholder="Вес, кг" inputMode="decimal" />
                <Field
                  name="bodyFatPercent"
                  placeholder="% жира"
                  inputMode="decimal"
                />
                <Field name="waistCm" placeholder="Талия, см" inputMode="decimal" />
              </div>
              <Field name="measurementNotes" placeholder="Комментарий к замеру" />
              <button
                className="h-11 rounded-xl border-0 bg-[#d4ff00] text-sm font-bold text-[#171e00] disabled:bg-[#5f6350] disabled:text-[#2a2a24]"
                disabled={measurementPending}
              >
                {measurementPending ? "Сохраняем..." : "Добавить замер"}
              </button>
            </form>

            {bodyMeasurements.length > 0 ? (
              <div className="mt-3 space-y-2">
                {bodyMeasurements.slice(0, 4).map((measurement) => (
                  <div
                    key={measurement.id}
                    className="grid grid-cols-[64px_1fr_auto] items-center gap-2 rounded-2xl bg-[#131313] px-3 py-2 text-sm"
                  >
                    <span className="coach-data text-xs text-[#8e8e93]">
                      {formatDate(measurement.measuredAt)}
                    </span>
                    <span className="coach-data">
                      {measurement.weightKg ? `${measurement.weightKg} кг` : "-"}
                      {measurement.waistCm ? ` · ${measurement.waistCm} см` : ""}
                    </span>
                    <span className="coach-data text-xs text-[#c5c9ac]">
                      {measurement.bodyFatPercent
                        ? `${measurement.bodyFatPercent}%`
                        : ""}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </section>

          <form
            className="mt-4 grid gap-3 rounded-2xl border border-[#2c2c2e] bg-[#1e2127] p-3"
            onSubmit={onUpdateClient}
          >
            <Field
              defaultValue={selectedClient.fullName}
              name="fullName"
              placeholder="ФИО клиента"
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <Field
                defaultValue={selectedClient.primaryGoal ?? ""}
                name="primaryGoal"
                placeholder="Цель"
              />
              <Field
                defaultValue={selectedClient.experienceLevel ?? ""}
                name="experienceLevel"
                placeholder="Уровень"
              />
            </div>
            <Field
              defaultValue={selectedClient.currentWeightKg?.toString() ?? ""}
              inputMode="decimal"
              name="currentWeightKg"
              placeholder="Вес"
            />
            <textarea
              className="min-h-20 w-full resize-none rounded-2xl border border-[#353534] bg-[#0e0e0e] px-4 py-3 text-sm text-[#e5e2e1] outline-none placeholder:text-[#8e8e93] focus:border-[#d4ff00]"
              defaultValue={selectedClient.notes ?? ""}
              name="notes"
              placeholder="Заметки"
            />
            <button
              className="h-11 rounded-2xl bg-[#d4ff00] text-sm font-bold text-[#171e00] disabled:bg-[#5f6350]"
              disabled={clientPending}
            >
              {clientPending ? "Сохраняем..." : "Сохранить профиль"}
            </button>
            <button
              className="h-11 rounded-2xl border border-[#5f2724] text-sm font-bold text-[#ffb4ab] disabled:border-[#5f6350] disabled:text-[#5f6350]"
              disabled={clientPending}
              onClick={() => onArchiveClient(selectedClient.id)}
              type="button"
            >
              Архивировать клиента
            </button>
          </form>

          <div className="mt-4 rounded-2xl border border-[#2c2c2e] bg-[#1e2127] p-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold">Последние тренировки</span>
              <span className="text-xs text-[#8e8e93]">
                {completedWorkouts} завершено
              </span>
            </div>
            <div className="mt-3 space-y-2">
              {workoutHistory.length === 0 ? (
                <p className="text-sm text-[#8e8e93]">
                  Истории пока нет. Начните первую тренировку.
                </p>
              ) : (
                workoutHistory.slice(0, 3).map((workout) => (
                  <button
                    key={workout.id}
                    className="flex w-full items-center justify-between gap-3 rounded-md bg-[#131313] px-3 py-2 text-left"
                    type="button"
                    onClick={() => onViewChange("log")}
                  >
                    <span>
                      <span className="block text-sm font-medium">
                        {workout.title ?? "Тренировка"}
                      </span>
                      <span className="text-xs text-[#8e8e93]">
                        {formatWorkoutDate(workout)} ·{" "}
                        {workout.exercises.length} упр.
                      </span>
                    </span>
                    <StatusPill tone={getWorkoutStatusTone(workout.status)}>
                      {formatWorkoutStatus(workout.status)}
                    </StatusPill>
                  </button>
                ))
              )}
            </div>
          </div>
        </section>
      ) : null}

      <section className="mt-5 flex-1">
        {clients.length === 0 ? (
          <div className="rounded-2xl border border-[#e4e2e1] bg-white p-5">
            <h3 className="text-base font-semibold">Первые шаги</h3>
            <ol className="mt-3 space-y-2 text-sm leading-5 text-[#44483d]">
              <li className="flex gap-2">
                <span className="coach-data font-bold">1.</span>
                Добавьте клиента в форме выше — имя, цель, уровень.
              </li>
              <li className="flex gap-2">
                <span className="coach-data font-bold">2.</span>
                Начните тренировку и добавьте пару рабочих подходов.
              </li>
              <li className="flex gap-2">
                <span className="coach-data font-bold">3.</span>
                Откройте AI-генератор и соберите программу за пару тапов.
              </li>
            </ol>
            <p className="mt-3 text-xs text-[#75786b]">
              Нет под рукой клиента? Выйдите и войдите через «Демо вход» — там готовый демо-клиент.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-[#e4e2e1] bg-white px-3">
              <Search className="h-4 w-4 shrink-0 text-[#75786b]" aria-hidden />
              <input
                value={clientQuery}
                onChange={(event) => setClientQuery(event.target.value)}
                placeholder="Поиск клиентов..."
                className="!min-h-0 !border-0 !bg-transparent !px-0 !py-2.5 text-sm"
              />
            </div>
            <h2 className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-[#75786b]">
              Клиенты · {filteredClients.length}
            </h2>
            <div className="space-y-3">
              {filteredClients.length === 0 ? (
                <p className="px-1 text-sm text-[#75786b]">
                  Ничего не найдено по запросу «{clientQuery}».
                </p>
              ) : (
                filteredClients.map((client) => {
                  const active = client.id === selectedClientId;
                  const initials = client.fullName
                    .split(" ")
                    .map((part) => part[0])
                    .filter(Boolean)
                    .slice(0, 2)
                    .join("")
                    .toUpperCase();
                  return (
                    <SwipeToDelete
                      key={client.id}
                      actionLabel="В архив"
                      onDelete={() => onArchiveClient(client.id)}
                    >
                      <article
                        className={`flex items-center gap-3 rounded-xl border bg-white p-3 transition ${
                          active
                            ? "border-l-4 border-l-black border-y-[#e4e2e1] border-r-[#e4e2e1]"
                            : "border-[#e4e2e1]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectClient(client.id)}
                          className="flex min-w-0 flex-1 items-center gap-3 !min-h-0 !border-0 !bg-transparent !p-0 text-left"
                        >
                          <span className="coach-data grid h-11 w-11 flex-none place-items-center rounded-lg bg-[#efedec] text-sm font-bold text-[#1a1c18]">
                            {initials || "•"}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="truncate font-bold text-[#1a1c18]">
                                {client.fullName}
                              </span>
                              {active ? (
                                <span className="rounded bg-black px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                                  Выбран
                                </span>
                              ) : null}
                            </span>
                            <span className="mt-1 flex items-center gap-2">
                              <span className="rounded bg-[#efedec] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#44483d]">
                                {client.primaryGoal ?? "Без цели"}
                              </span>
                              <span className="truncate text-[11px] text-[#75786b]">
                                {client.experienceLevel ?? "уровень не указан"}
                              </span>
                            </span>
                          </span>
                        </button>
                        <button
                          aria-label="Открыть тренировку"
                          className="grid h-9 w-9 flex-none place-items-center rounded-lg !border !border-[#e4e2e1] !bg-transparent text-[#1a1c18]"
                          type="button"
                          onClick={() => {
                            onSelectClient(client.id);
                            onViewChange("log");
                          }}
                        >
                          <ArrowRight className="h-4 w-4" aria-hidden />
                        </button>
                      </article>
                    </SwipeToDelete>
                  );
                })
              )}
            </div>
          </>
        )}
      </section>
    </>
  );
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[#2c2c2e] bg-[#1e2127] p-3">
      <div className="coach-data text-lg font-semibold">{value}</div>
      <div className="mt-1 text-[11px] uppercase tracking-[0.14em] text-[#8e8e93]">
        {label}
      </div>
    </div>
  );
}

function SessionTimer({ startedAt }: { startedAt?: string | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedAt]);

  const elapsedMs = startedAt
    ? Math.max(0, now - new Date(startedAt).getTime())
    : 0;
  const total = Math.floor(elapsedMs / 1000);
  const hh = String(Math.floor(total / 3600)).padStart(2, "0");
  const mm = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const ss = String(total % 60).padStart(2, "0");

  return (
    <div className="text-center">
      <div className="coach-data text-[44px] font-bold leading-none tracking-tight text-[#1a1c18]">
        {hh}:{mm}:{ss}
      </div>
      <div className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#75786b]">
        Длительность сессии
      </div>
    </div>
  );
}

function StatusPill({
  children,
  tone,
}: {
  children: ReactNode;
  tone: "ready" | "partial" | "fatigued" | "muted";
}) {
  const toneClass =
    tone === "ready"
      ? "border-transparent bg-black text-white"
      : tone === "partial"
        ? "border-[#e4e2e1] bg-[#efedec] text-[#5c6052]"
        : tone === "fatigued"
          ? "border-[#f1b0ab] bg-[#ffdad6] text-[#ba1a1a]"
          : "border-[#e4e2e1] bg-white text-[#75786b]";

  return (
    <span
      className={`inline-flex h-7 shrink-0 items-center rounded-full border px-2.5 text-[11px] font-bold uppercase tracking-[0.12em] ${toneClass}`}
    >
      {children}
    </span>
  );
}

function WorkoutPanel({
  activeWorkout,
  clients,
  exerciseResults,
  exerciseHistory,
  parsedWorkout,
  workoutHistory,
  message,
  selectedClientId,
  selectedWorkoutExerciseId,
  workoutPending,
  onAddExercise,
  onAddExerciseTechniqueMedia,
  onAddSet,
  onUpdateSet,
  onDeleteSet,
  onAddSetMedia,
  onCancelWorkout,
  onCompleteWorkout,
  onConfirmParsedWorkout,
  onCreateWorkout,
  onParseWorkoutText,
  onSearchExercises,
  onSelectClient,
  onSelectWorkoutExercise,
  onSelectWorkout,
  onStartWorkout,
}: {
  activeWorkout: WorkoutView | null;
  clients: ClientItem[];
  exerciseResults: ExerciseSearchItem[];
  exerciseHistory: ExerciseHistoryView | null;
  parsedWorkout: ParsedWorkoutView | null;
  workoutHistory: WorkoutView[];
  message: string | null;
  selectedClientId: string;
  selectedWorkoutExerciseId: string;
  workoutPending: boolean;
  onAddExercise: (exerciseId: string) => void;
  onAddExerciseTechniqueMedia: (event: FormEvent<HTMLFormElement>) => void;
  onAddSet: (event: FormEvent<HTMLFormElement>) => void;
  onUpdateSet: (setId: string, patch: SetPatch) => void;
  onDeleteSet: (setId: string) => void;
  onAddSetMedia: (event: FormEvent<HTMLFormElement>) => void;
  onCancelWorkout: (workout: WorkoutView) => void;
  onCompleteWorkout: () => void;
  onConfirmParsedWorkout: () => void;
  onCreateWorkout: (event: FormEvent<HTMLFormElement>) => void;
  onParseWorkoutText: (event: FormEvent<HTMLFormElement>) => void;
  onSearchExercises: (event: FormEvent<HTMLFormElement>) => void;
  onSelectClient: (clientId: string) => void;
  onSelectWorkoutExercise: (workoutExerciseId: string) => void;
  onSelectWorkout: (workout: WorkoutView) => void;
  onStartWorkout: (workout: WorkoutView) => void;
}) {
  const loggedSets = activeWorkout
    ? activeWorkout.exercises.flatMap((item) =>
        item.sets.map((set) => ({
          ...set,
          exerciseName: item.exercise.nameRu,
        })),
      )
    : [];

  return (
    <section className="mt-5 flex-1 space-y-4">
      <form
        className="rounded-2xl border border-[#2c2c2e] bg-[#1e2127] p-4"
        onSubmit={onCreateWorkout}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Новая тренировка</h2>
          <Dumbbell className="h-5 w-5 text-[#d4ff00]" aria-hidden />
        </div>
        <select
          className="h-12 w-full rounded-2xl border border-[#353534] bg-[#0e0e0e] px-4 text-sm text-[#e5e2e1] outline-none focus:border-[#d4ff00]"
          value={selectedClientId}
          onChange={(event) => onSelectClient(event.target.value)}
        >
          <option value="">Выберите клиента</option>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.fullName}
            </option>
          ))}
        </select>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Field name="title" placeholder="Название" />
          <Field name="goal" placeholder="Цель" />
        </div>
        <label className="mt-3 block text-xs text-[#8e8e93]">
          Дата и время
          <span className="mt-1 block">
            <Field name="scheduledAt" placeholder="Дата и время" type="datetime-local" />
          </span>
        </label>
        <textarea
          className="mt-3 min-h-[88px] w-full resize-none rounded-2xl border border-[#353534] bg-[#0e0e0e] px-4 py-3 text-sm text-[#e5e2e1] outline-none placeholder:text-[#8e8e93] focus:border-[#d4ff00]"
          name="workoutNotes"
          placeholder="Заметка (необязательно)"
        />
        {message ? (
          <div className="mt-3 rounded-2xl border border-[#5f2724] bg-[#251615] px-4 py-3 text-sm text-[#ffb4ab]">
            {message}
          </div>
        ) : null}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#d4ff00] text-sm font-bold text-[#171e00] disabled:bg-[#5f6350]"
            disabled={workoutPending}
            name="workoutMode"
            value="start"
          >
            {workoutPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              "Начать сейчас"
            )}
          </button>
          <button
            className="h-12 rounded-xl border border-[#d4ff00] bg-transparent text-sm font-bold text-[#d4ff00] disabled:border-[#5f6350] disabled:text-[#5f6350]"
            disabled={workoutPending}
            name="workoutMode"
            value="plan"
          >
            Запланировать
          </button>
        </div>
      </form>

      {workoutHistory.length > 0 ? (
        <section className="rounded-2xl border border-[#2c2c2e] bg-[#131313] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">История</h2>
            <History className="h-5 w-5 text-[#d4ff00]" aria-hidden />
          </div>
          <div className="space-y-2">
            {workoutHistory.slice(0, 5).map((workout) => {
              const setCount = workout.exercises.reduce(
                (total, exercise) => total + exercise.sets.length,
                0,
              );

              return (
                <button
                  key={workout.id}
                  className={`w-full rounded-2xl border p-3 text-left transition ${
                    activeWorkout?.id === workout.id
                      ? "border-[#d4ff00] bg-[#242817]"
                      : "border-[#2c2c2e] bg-[#1e2127]"
                  }`}
                  onClick={() => onSelectWorkout(workout)}
                  type="button"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold">
                      {workout.title ?? "Тренировка"}
                    </span>
                    <StatusPill tone={getWorkoutStatusTone(workout.status)}>
                      {formatWorkoutStatus(workout.status)}
                    </StatusPill>
                  </div>
                  <p className="mt-1 text-xs text-[#8e8e93]">
                    {workout.exercises.length} упр. · {setCount} подх.
                    {` · ${formatWorkoutDate(workout)}`}
                  </p>
                  {workout.goal ? (
                    <p className="mt-2 text-xs leading-5 text-[#c5c9ac]">
                      {workout.goal}
                    </p>
                  ) : null}
                  {workout.notes ? (
                    <p className="mt-1 text-xs leading-5 text-[#8e8e93]">
                      {workout.notes}
                    </p>
                  ) : null}
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {activeWorkout ? (
        <>
          <section className="rounded-2xl border border-[#e4e2e1] bg-white p-4">
            {activeWorkout.status === "in_progress" ? (
              <div className="mb-4 border-b border-[#e4e2e1] pb-4">
                <SessionTimer startedAt={activeWorkout.startedAt} />
              </div>
            ) : null}
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-black" aria-hidden />
                  <span className="text-xs uppercase tracking-[0.16em] text-[#75786b]">
                    Активная сессия
                  </span>
                </div>
                <h2 className="mt-3 text-2xl font-semibold">
                  {activeWorkout.title ?? "Тренировка"}
                </h2>
                <p className="mt-1 text-sm text-[#c5c9ac]">
                  {activeWorkout.exercises.length} упр. ·{" "}
                  {countWorkoutSets(activeWorkout)} подх.
                </p>
                <p className="mt-2 text-xs text-[#8e8e93]">
                  {formatWorkoutDate(activeWorkout)}
                </p>
                {activeWorkout.goal ? (
                  <p className="mt-2 text-sm leading-5 text-[#c5c9ac]">
                    {activeWorkout.goal}
                  </p>
                ) : null}
                {activeWorkout.notes ? (
                  <p className="mt-1 text-xs leading-5 text-[#8e8e93]">
                    {activeWorkout.notes}
                  </p>
                ) : null}
              </div>
              <StatusPill
                tone={getWorkoutStatusTone(activeWorkout.status)}
              >
                {formatWorkoutStatus(activeWorkout.status)}
              </StatusPill>
            </div>
            {activeWorkout.status === "planned" ? (
              <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
                <button
                  className="h-11 rounded-2xl bg-[#d4ff00] text-sm font-bold text-[#171e00] disabled:bg-[#5f6350]"
                  disabled={workoutPending}
                  onClick={() => onStartWorkout(activeWorkout)}
                  type="button"
                >
                  Начать запланированную
                </button>
                <button
                  className="h-11 rounded-2xl border border-[#ffb4ab] px-4 text-sm font-bold text-[#ffb4ab] disabled:border-[#5f6350] disabled:text-[#5f6350]"
                  disabled={workoutPending}
                  onClick={() => onCancelWorkout(activeWorkout)}
                  type="button"
                >
                  Отменить
                </button>
              </div>
            ) : null}
          </section>

          <form
            className="rounded-2xl border border-[#31484d] bg-[#071417] p-4 shadow-[0_0_0_1px_rgba(92,96,82,0.08)]"
            onSubmit={onParseWorkoutText}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">AI text parse</h2>
              <Sparkles className="h-5 w-5 text-[#00e5ff]" aria-hidden />
            </div>
            <textarea
              className="mt-3 min-h-24 w-full resize-none rounded-2xl border border-[#31484d] bg-[#0e0e0e] px-4 py-3 text-sm text-[#e5e2e1] outline-none placeholder:text-[#8e8e93] focus:border-[#00e5ff]"
              defaultValue="жим 50 на 8 три подхода, тяга верхнего 45 на 12 4 подхода rpe 8"
              name="workoutText"
            />
            <button
              className="mt-3 h-12 w-full rounded-2xl bg-[#00e5ff] text-sm font-bold text-[#001f24]"
              disabled={workoutPending}
            >
              Разобрать текст
            </button>
            {parsedWorkout ? (
              <div className="mt-3 space-y-2">
                {parsedWorkout.exercises.map((exercise, index) => (
                  <div
                    key={`${exercise.exerciseNameRaw}-${index}`}
                    className="rounded-2xl border border-[#2c2c2e] bg-[#1e2127] p-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold">
                        {exercise.exerciseNameRaw}
                      </span>
                      <span className="coach-data text-xs text-[#00e5ff]">
                        {Math.round(exercise.confidence * 100)}%
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#8e8e93]">
                      {exercise.sets.length} x{" "}
                      {exercise.sets[0]?.weightKg ?? "-"} кг /{" "}
                      {exercise.sets[0]?.reps ?? "-"} повт.
                    </p>
                  </div>
                ))}
                {parsedWorkout.warnings.map((warning) => (
                  <p key={warning} className="text-xs text-[#ffb4ab]">
                    {warning}
                  </p>
                ))}
                <button
                  className="h-11 w-full rounded-2xl bg-[#d4ff00] text-sm font-bold text-[#171e00]"
                  disabled={workoutPending}
                  onClick={onConfirmParsedWorkout}
                  type="button"
                >
                  Принять разбор
                </button>
              </div>
            ) : null}
          </form>

          <form
            className="rounded-2xl border border-[#2c2c2e] bg-[#131313] p-4"
            onSubmit={onSearchExercises}
          >
            <h2 className="text-lg font-semibold">Упражнение</h2>
            <div className="mt-3 flex gap-2">
              <Field name="exerciseQuery" placeholder="жим, тяга, румынка" />
              <button
                className="h-12 rounded-2xl bg-[#d4ff00] px-4 text-sm font-bold text-[#171e00]"
                disabled={workoutPending}
              >
                Найти
              </button>
            </div>
            {exerciseResults.length > 0 ? (
              <div className="mt-3 space-y-2">
                {exerciseResults.map((exercise) => {
                  const techniqueMedia = getPrimaryTechniqueMedia(
                    exercise.techniqueMedia,
                  );
                  const techniqueUrl = getTechniqueMediaUrl(techniqueMedia);

                  return (
                    <div
                      key={exercise.id}
                      className="rounded-2xl bg-[#1e2127] shadow-[0_0_0_1px_rgba(255,255,255,0.08)]"
                    >
                      <button
                        className="flex min-h-12 w-full items-center justify-between gap-3 px-3 py-3 text-left transition-[background-color] duration-150 ease-out active:scale-[0.96]"
                        type="button"
                        onClick={() => onAddExercise(exercise.id)}
                      >
                        <span>
                          <span className="block text-sm font-semibold">
                            {exercise.nameRu}
                          </span>
                          <span className="text-xs text-[#8e8e93]">
                            {exercise.primaryMuscles.join(", ") || exercise.nameEn}
                          </span>
                        </span>
                        <Plus className="h-4 w-4 text-[#d4ff00]" aria-hidden />
                      </button>
                      {techniqueUrl ? (
                        <a
                          className="mx-2 mb-2 flex min-h-10 items-center gap-2 rounded-md bg-[#0e0e0e] px-3 text-xs font-semibold text-[#00e5ff] transition-[background-color,scale] duration-150 ease-out active:scale-[0.96]"
                          href={techniqueUrl}
                          rel="noreferrer"
                          target="_blank"
                        >
                          <PlayCircle className="h-4 w-4" aria-hidden />
                          {techniqueMedia?.title ?? "Эталон техники"}
                        </a>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 text-xs leading-5 text-[#8e8e93]">
                Если поиск пустой, запустите seed упражнений: npm run db:seed.
              </p>
            )}
          </form>

          {activeWorkout.exercises.length > 0 ? (
            <form
              className="rounded-2xl bg-[#131313] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.08)]"
              onSubmit={onAddExerciseTechniqueMedia}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">Эталон упражнения</h2>
                  <p className="mt-1 text-pretty text-xs leading-5 text-[#8e8e93]">
                    Ссылка на правильную технику из Telegram-канала или видео.
                  </p>
                </div>
                <PlayCircle className="h-5 w-5 text-[#00e5ff]" aria-hidden />
              </div>
              <select
                className="mt-3 h-12 w-full rounded-2xl border border-[#353534] bg-[#0e0e0e] px-4 text-sm text-[#e5e2e1] outline-none focus:border-[#00e5ff]"
                name="exerciseId"
                defaultValue={activeWorkout.exercises[0]?.exercise.id ?? ""}
              >
                {activeWorkout.exercises.map((item) => (
                  <option key={item.id} value={item.exercise.id}>
                    {item.exercise.nameRu}
                  </option>
                ))}
              </select>
              <div className="mt-3 grid grid-cols-[1fr_0.82fr] gap-2">
                <Field
                  name="techniqueUrl"
                  placeholder="https://t.me/... или видео"
                  type="url"
                />
                <Field name="techniqueTitle" placeholder="Название" />
              </div>
              <button
                className="mt-3 h-12 w-full rounded-2xl bg-[#00e5ff] text-sm font-bold text-[#001f24] transition-[scale,background-color] duration-150 ease-out active:scale-[0.96]"
                disabled={workoutPending}
              >
                Сохранить эталон
              </button>
            </form>
          ) : null}

          {activeWorkout.exercises.length > 0 ? (
            <form
              className="rounded-2xl border border-[#2c2c2e] bg-[#131313] p-4"
              onSubmit={onAddSet}
            >
              <h2 className="text-lg font-semibold">Подход</h2>
              {exerciseHistory ? (
                <div className="mt-3 rounded-2xl border border-[#444932] bg-[#1c1f14] p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">
                        {exerciseHistory.exercise.nameRu}
                      </p>
                      <p className="mt-1 text-xs text-[#8e8e93]">
                        Выполнялось: {exerciseHistory.timesPerformed} · лучший
                        e1RM: {exerciseHistory.bestE1rm ?? "-"} кг
                      </p>
                    </div>
                    <div className="rounded-md bg-[#d4ff00] px-3 py-2 text-xs font-bold text-[#171e00]">
                      {exerciseHistory.recommendation.recommendedWeightKg
                        ? `${exerciseHistory.recommendation.recommendedWeightKg} кг`
                        : "new"}
                    </div>
                  </div>
                  <p className="mt-3 text-xs leading-5 text-[#c5c9ac]">
                    {exerciseHistory.recommendation.reason}
                  </p>
                </div>
              ) : null}
              <select
                className="mt-3 h-12 w-full rounded-2xl border border-[#353534] bg-[#0e0e0e] px-4 text-sm text-[#e5e2e1] outline-none focus:border-[#d4ff00]"
                value={selectedWorkoutExerciseId}
                onChange={(event) => onSelectWorkoutExercise(event.target.value)}
              >
                <option value="">Выберите упражнение</option>
                {activeWorkout.exercises.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.exercise.nameRu}
                  </option>
                ))}
              </select>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Field name="actualWeightKg" placeholder="кг" inputMode="decimal" />
                <Field name="actualReps" placeholder="повт" inputMode="numeric" />
                <Field name="rpe" placeholder="RPE" inputMode="decimal" />
              </div>
              <button
                className="mt-4 h-12 w-full rounded-2xl bg-[#d4ff00] text-sm font-bold text-[#171e00]"
                disabled={workoutPending}
              >
                Добавить подход
              </button>
            </form>
          ) : null}

          {loggedSets.length > 0 ? (
            <form
              className="rounded-2xl border border-[#31484d] bg-[#071417] p-4 shadow-[0_0_0_1px_rgba(92,96,82,0.08)]"
              onSubmit={onAddSetMedia}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">Видео техники</h2>
                  <p className="mt-1 text-xs leading-5 text-[#8e8e93]">
                    Привяжите ролик или кружок к конкретному подходу.
                  </p>
                </div>
                <span className="rounded-md bg-[#00e5ff] px-2 py-1 text-[11px] font-bold text-[#001f24]">
                  beta
                </span>
              </div>
              <select
                className="mt-3 h-12 w-full rounded-2xl border border-[#31484d] bg-[#0e0e0e] px-4 text-sm text-[#e5e2e1] outline-none focus:border-[#00e5ff]"
                name="setId"
                defaultValue={loggedSets[loggedSets.length - 1]?.id ?? ""}
              >
                {loggedSets.map((set) => (
                  <option key={set.id} value={set.id}>
                    {set.exerciseName} · подход #{set.setIndex}
                  </option>
                ))}
              </select>
              <div className="mt-3 grid grid-cols-[1fr_0.85fr] gap-2">
                <Field
                  name="externalUrl"
                  placeholder="Ссылка на видео"
                  type="url"
                />
                <Field name="caption" placeholder="Подпись" />
              </div>
              <textarea
                className="mt-3 min-h-20 w-full resize-none rounded-2xl border border-[#31484d] bg-[#0e0e0e] px-4 py-3 text-sm text-[#e5e2e1] outline-none placeholder:text-[#8e8e93] focus:border-[#00e5ff]"
                name="coachNote"
                placeholder="Заметка по технике"
              />
              <button
                className="mt-3 h-12 w-full rounded-2xl bg-[#00e5ff] text-sm font-bold text-[#001f24]"
                disabled={workoutPending}
              >
                Прикрепить видео
              </button>
            </form>
          ) : null}

          <div className="space-y-3">
            {activeWorkout.exercises.map((item) => {
              const techniqueMedia = getPrimaryTechniqueMedia(
                item.exercise.techniqueMedia,
              );
              const techniqueUrl = getTechniqueMediaUrl(techniqueMedia);

              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-[#2c2c2e] bg-[#131313] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-semibold">
                        {item.exercise.nameRu}
                      </h3>
                      <p className="mt-1 text-xs text-[#8e8e93]">
                        {item.exercise.nameEn}
                      </p>
                    </div>
                    <StatusPill tone={item.sets.length > 0 ? "ready" : "muted"}>
                      {item.sets.length} sets
                    </StatusPill>
                  </div>
                  {techniqueUrl ? (
                    <a
                      className="mt-3 flex min-h-11 items-center gap-2 rounded-2xl bg-[#071417] px-3 text-xs font-semibold text-[#00e5ff] shadow-[0_0_0_1px_rgba(92,96,82,0.16)] transition-[background-color,scale] duration-150 ease-out active:scale-[0.96]"
                      href={techniqueUrl}
                      rel="noreferrer"
                      target="_blank"
                    >
                      <PlayCircle className="h-4 w-4" aria-hidden />
                      {techniqueMedia?.title ?? "Открыть эталон техники"}
                    </a>
                  ) : null}
                <div className="mt-4 space-y-2">
                  {item.sets.length === 0 ? (
                    <p className="text-sm text-[#8e8e93]">Подходов пока нет</p>
                  ) : (
                    item.sets.map((set) => (
                      <SetRow
                        key={set.id}
                        set={set}
                        disabled={workoutPending}
                        onSave={(patch) => onUpdateSet(set.id, patch)}
                        onDelete={() => onDeleteSet(set.id)}
                      />
                    ))
                  )}
                </div>
                </article>
              );
            })}
          </div>

          <button
            className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl !bg-black text-sm font-bold uppercase tracking-wide !text-white disabled:!bg-[#c5c8ba] disabled:!text-white"
            disabled={
              workoutPending ||
              activeWorkout.status === "completed" ||
              activeWorkout.status === "planned"
            }
            type="button"
            onClick={onCompleteWorkout}
          >
            <CheckCircle2 className="h-5 w-5" aria-hidden />
            {activeWorkout.status === "completed"
              ? "Тренировка завершена"
              : activeWorkout.status === "planned"
                ? "Сначала начните тренировку"
                : "Завершить тренировку"}
          </button>
        </>
      ) : null}
    </section>
  );
}

function Field({
  name,
  placeholder,
  defaultValue,
  type = "text",
  inputMode,
  required = false,
}: {
  name: string;
  placeholder: string;
  defaultValue?: string;
  type?: string;
  inputMode?: "decimal" | "numeric" | "text";
  required?: boolean;
}) {
  return (
    <input
      className="h-12 w-full rounded-2xl border border-[#353534] bg-[#0e0e0e] px-4 text-sm text-[#e5e2e1] outline-none placeholder:text-[#8e8e93] focus:border-[#d4ff00]"
      defaultValue={defaultValue}
      inputMode={inputMode}
      name={name}
      placeholder={placeholder}
      required={required}
      type={type}
    />
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatWorkoutDate(workout: WorkoutView) {
  if (workout.scheduledAt) return `План: ${formatDateTime(workout.scheduledAt)}`;
  if (workout.startedAt) return `Старт: ${formatDateTime(workout.startedAt)}`;
  if (workout.completedAt) return `Финиш: ${formatDateTime(workout.completedAt)}`;
  return workout.createdAt ? formatDate(workout.createdAt) : "-";
}

function countWorkoutSets(workout: WorkoutView) {
  return workout.exercises.reduce(
    (total, exercise) => total + exercise.sets.length,
    0,
  );
}

function getPrimaryTechniqueMedia(
  media: ExerciseTechniqueMediaView[] | undefined,
) {
  return media?.find((item) => item.isPrimary) ?? media?.[0] ?? null;
}

function getTechniqueMediaUrl(media: ExerciseTechniqueMediaView | null) {
  return media?.telegramMessageUrl ?? media?.externalUrl ?? null;
}

function isToday(value: string) {
  const date = new Date(value);
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

function formatWorkoutStatus(status: string) {
  if (status === "completed") return "Done";
  if (status === "in_progress") return "Live";
  if (status === "planned") return "Plan";
  if (status === "cancelled") return "Off";
  return status;
}

function getWorkoutStatusTone(status: string) {
  if (status === "completed") return "muted";
  if (status === "planned") return "partial";
  if (status === "cancelled") return "fatigued";
  return "ready";
}
