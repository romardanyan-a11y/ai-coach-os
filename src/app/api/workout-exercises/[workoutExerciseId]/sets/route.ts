import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { prisma } from "@/server/db";
import { workoutWithItemsInclude } from "@/server/workouts/includes";
import { addWorkoutSetSchema } from "@/server/workouts/schemas";
import { serializeWorkout } from "@/server/workouts/serializers";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    workoutExerciseId: string;
  }>;
};

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const { workoutExerciseId } = await context.params;
  const body = await request.json().catch(() => null);
  const result = addWorkoutSetSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid workout set payload.");
  }

  const workoutExercise = await prisma.workoutExercise.findFirst({
    where: {
      id: workoutExerciseId,
      tenantId: auth.session.tenant.id,
    },
    include: {
      workout: true,
      sets: {
        select: { setIndex: true },
        orderBy: { setIndex: "desc" },
        take: 1,
      },
    },
  });

  if (!workoutExercise) {
    return fail("NOT_FOUND", "Workout exercise not found.", { status: 404 });
  }

  const nextSetIndex = (workoutExercise.sets[0]?.setIndex ?? 0) + 1;

  await prisma.workoutSet.create({
    data: {
      tenantId: auth.session.tenant.id,
      workoutExerciseId: workoutExercise.id,
      setIndex: nextSetIndex,
      actualWeightKg: result.data.actualWeightKg,
      actualReps: result.data.actualReps,
      rpe: result.data.rpe,
      rir: result.data.rir,
      completed: true,
      notes: result.data.notes,
    },
  });

  const workout = await prisma.workout.findUniqueOrThrow({
    where: { id: workoutExercise.workoutId },
    include: workoutWithItemsInclude(auth.session.tenant.id),
  });

  return ok({ workout: serializeWorkout(workout) }, { status: 201 });
}
