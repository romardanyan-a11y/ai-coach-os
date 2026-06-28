import { z } from "zod";
import { normalizeGoal } from "@/domain/training/principles";
import { fail, ok } from "@/server/api/responses";
import { generateWorkout } from "@/server/ai/workout-generator";
import { requireSession } from "@/server/auth/require-session";
import {
  checkUsageEntitlement,
  entitlementBlockedResponse,
  startOfMonthUtc,
} from "@/server/billing/guard";
import { prisma } from "@/server/db";
import { buildClientReadiness, type ReadinessSetInput } from "@/server/progress/readiness";
import {
  extractAvoidRiskTags,
  resolveFocusMuscles,
  toPlanExercise,
} from "@/server/workouts/generation-context";

export const dynamic = "force-dynamic";

const READINESS_WINDOW_DAYS = 14;

const generateSchema = z.object({
  clientId: z.string().uuid(),
  durationMinutes: z.number().int().min(15).max(180).default(60),
  goal: z.string().trim().max(40).optional(),
  focus: z.string().trim().max(40).optional().nullable(),
  equipment: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export async function POST(request: Request) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const body = await request.json().catch(() => null);
  const result = generateSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid workout generation payload.");
  }

  const tenantId = auth.session.tenant.id;

  const client = await prisma.client.findFirst({
    where: { id: result.data.clientId, tenantId },
    include: {
      constraints: { where: { active: true } },
    },
  });

  if (!client) {
    return fail("NOT_FOUND", "Client not found.", { status: 404 });
  }

  const monthlyGenerations = await prisma.aiRequest.count({
    where: {
      tenantId,
      type: "generate_workout",
      createdAt: { gte: startOfMonthUtc() },
    },
  });
  const usage = await checkUsageEntitlement(
    tenantId,
    "ai_workout_generation_monthly_limit",
    monthlyGenerations,
  );
  if (!usage.allowed) {
    return entitlementBlockedResponse(
      usage.limit === 0
        ? "Генерация тренировок ИИ доступна на платных тарифах. Обновите план."
        : `Достигнут месячный лимит генераций тренировок (${usage.limit}). Обновите тариф.`,
    );
  }

  const exercises = await prisma.exercise.findMany({
    include: { muscles: { include: { muscleGroup: true } } },
    take: 500,
  });

  const readiness = await computeReadiness(tenantId, client.id);

  const request_ = {
    goal: normalizeGoal(result.data.goal),
    focusMuscles: resolveFocusMuscles(result.data.focus),
    durationMinutes: result.data.durationMinutes,
    equipment: result.data.equipment ?? null,
    experienceLevel: client.experienceLevel,
    avoidRiskTags: extractAvoidRiskTags(client.constraints),
    readiness,
  };

  const aiResult = await generateWorkout({
    candidates: exercises.map(toPlanExercise),
    request: request_,
    notes: result.data.notes,
  });

  await prisma.aiRequest.create({
    data: {
      tenantId,
      userId: auth.session.user.id,
      clientId: client.id,
      type: "generate_workout",
      promptVersion: aiResult.promptVersion,
      model: aiResult.model,
      status: aiResult.status,
      latencyMs: aiResult.latencyMs,
      tokenUsage: aiResult.tokenUsage ?? undefined,
      errorMessage: aiResult.fallbackReason,
    },
  });

  return ok({
    workout: aiResult.workout,
    warnings: aiResult.workout.warnings,
    coachNotes: aiResult.workout.coachNotes ?? null,
    provider: aiResult.provider,
    model: aiResult.model,
    fallbackReason: aiResult.fallbackReason,
  });
}

async function computeReadiness(tenantId: string, clientId: string) {
  const since = new Date(Date.now() - READINESS_WINDOW_DAYS * 86_400_000);
  const sets = await prisma.workoutSet.findMany({
    where: {
      tenantId,
      completed: true,
      createdAt: { gte: since },
      workoutExercise: { workout: { clientId, tenantId } },
    },
    include: {
      workoutExercise: {
        include: {
          workout: { select: { completedAt: true, createdAt: true } },
          exercise: { include: { muscles: { include: { muscleGroup: true } } } },
        },
      },
    },
  });

  const now = Date.now();
  const readinessSets: ReadinessSetInput[] = sets.map((set) => {
    const workout = set.workoutExercise.workout;
    const performedAt = workout.completedAt ?? workout.createdAt;
    const daysSince = Math.max(0, Math.floor((now - performedAt.getTime()) / 86_400_000));
    return {
      rpe: set.rpe === null ? null : Number(set.rpe),
      setType: set.setType,
      daysSince,
      muscles: set.workoutExercise.exercise.muscles.map((muscle) => ({
        muscleGroup: {
          id: muscle.muscleGroup.id,
          slug: muscle.muscleGroup.slug,
          nameRu: muscle.muscleGroup.nameRu,
          nameEn: muscle.muscleGroup.nameEn,
        },
        contribution: Number(muscle.contribution),
      })),
    };
  });

  return buildClientReadiness(readinessSets).muscles.map((muscle) => ({
    muscleSlug: muscle.muscleGroup.slug,
    score: muscle.score,
  }));
}
