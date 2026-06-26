import { z } from "zod";
import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { prisma } from "@/server/db";
import { buildExerciseHistory } from "@/server/progress/exercise-history";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    exerciseId: string;
  }>;
};

const querySchema = z.object({
  clientId: z.string().uuid(),
});

export async function GET(request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const { exerciseId } = await context.params;
  const url = new URL(request.url);
  const result = querySchema.safeParse({
    clientId: url.searchParams.get("clientId"),
  });

  if (!result.success) {
    return fail("BAD_REQUEST", "clientId is required.");
  }

  const client = await prisma.client.findFirst({
    where: {
      id: result.data.clientId,
      tenantId: auth.session.tenant.id,
    },
  });

  if (!client) {
    return fail("NOT_FOUND", "Client not found.", { status: 404 });
  }

  const exercise = await prisma.exercise.findUnique({
    where: { id: exerciseId },
  });

  if (!exercise) {
    return fail("NOT_FOUND", "Exercise not found.", { status: 404 });
  }

  const sets = await prisma.workoutSet.findMany({
    where: {
      tenantId: auth.session.tenant.id,
      completed: true,
      actualWeightKg: { not: null },
      actualReps: { not: null },
      workoutExercise: {
        exerciseId,
        workout: {
          clientId: client.id,
          tenantId: auth.session.tenant.id,
        },
      },
    },
    include: {
      workoutExercise: {
        include: {
          workout: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const history = buildExerciseHistory(
    sets.map((set) => ({
      workoutId: set.workoutExercise.workoutId,
      workoutCompletedAt: set.workoutExercise.workout.completedAt,
      workoutCreatedAt: set.workoutExercise.workout.createdAt,
      weightKg: Number(set.actualWeightKg),
      reps: set.actualReps ?? 0,
      rpe: set.rpe === null ? null : Number(set.rpe),
    })),
    client.experienceLevel,
  );

  return ok({
    exercise: {
      id: exercise.id,
      slug: exercise.slug,
      nameRu: exercise.nameRu,
      nameEn: exercise.nameEn,
    },
    ...history,
  });
}
