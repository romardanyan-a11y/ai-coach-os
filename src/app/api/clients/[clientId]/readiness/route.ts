import { z } from "zod";
import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { prisma } from "@/server/db";
import { buildClientReadiness, type ReadinessSetInput } from "@/server/progress/readiness";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    clientId: string;
  }>;
};

// Fatigue decays with k=0.45/day, so contributions older than ~14 days are
// negligible. Keep a small, bounded lookback window by default.
const DEFAULT_WINDOW_DAYS = 14;
const MAX_WINDOW_DAYS = 60;

const querySchema = z.object({
  days: z.coerce.number().int().min(1).max(MAX_WINDOW_DAYS).default(DEFAULT_WINDOW_DAYS),
});

export async function GET(request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const { clientId } = await context.params;
  const url = new URL(request.url);
  const parsedQuery = querySchema.safeParse({
    days: url.searchParams.get("days") ?? undefined,
  });

  if (!parsedQuery.success) {
    return fail("BAD_REQUEST", "Invalid days parameter.");
  }

  const windowDays = parsedQuery.data.days;

  const client = await prisma.client.findFirst({
    where: {
      id: clientId,
      tenantId: auth.session.tenant.id,
    },
  });

  if (!client) {
    return fail("NOT_FOUND", "Client not found.", { status: 404 });
  }

  const since = new Date(Date.now() - windowDays * 86_400_000);

  const sets = await prisma.workoutSet.findMany({
    where: {
      tenantId: auth.session.tenant.id,
      completed: true,
      workoutExercise: {
        workout: {
          clientId: client.id,
          tenantId: auth.session.tenant.id,
        },
      },
      createdAt: { gte: since },
    },
    include: {
      workoutExercise: {
        include: {
          workout: { select: { completedAt: true, createdAt: true } },
          exercise: {
            include: {
              muscles: { include: { muscleGroup: true } },
            },
          },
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

  const readiness = buildClientReadiness(readinessSets);

  return ok({
    clientId: client.id,
    windowDays,
    ...readiness,
  });
}
