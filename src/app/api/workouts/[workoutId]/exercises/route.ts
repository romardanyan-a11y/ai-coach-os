import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { prisma } from "@/server/db";
import { workoutWithItemsInclude } from "@/server/workouts/includes";
import { addWorkoutExerciseSchema } from "@/server/workouts/schemas";
import { serializeWorkout } from "@/server/workouts/serializers";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    workoutId: string;
  }>;
};

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const { workoutId } = await context.params;
  const body = await request.json().catch(() => null);
  const result = addWorkoutExerciseSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid workout exercise payload.");
  }

  const workout = await prisma.workout.findFirst({
    where: {
      id: workoutId,
      tenantId: auth.session.tenant.id,
    },
    include: {
      exercises: {
        select: { orderIndex: true },
        orderBy: { orderIndex: "desc" },
        take: 1,
      },
    },
  });

  if (!workout) {
    return fail("NOT_FOUND", "Workout not found.", { status: 404 });
  }

  const exercise = await prisma.exercise.findUnique({
    where: { id: result.data.exerciseId },
  });

  if (!exercise) {
    return fail("NOT_FOUND", "Exercise not found.", { status: 404 });
  }

  const nextOrderIndex = (workout.exercises[0]?.orderIndex ?? 0) + 1;

  await prisma.workoutExercise.create({
    data: {
      tenantId: auth.session.tenant.id,
      workoutId: workout.id,
      exerciseId: exercise.id,
      orderIndex: nextOrderIndex,
      plannedSets: result.data.plannedSets,
      plannedRepsMin: result.data.plannedRepsMin,
      plannedRepsMax: result.data.plannedRepsMax,
      plannedWeightKg: result.data.plannedWeightKg,
      plannedRpe: result.data.plannedRpe,
      restSeconds: result.data.restSeconds,
      notes: result.data.notes,
    },
  });

  const updatedWorkout = await prisma.workout.findUniqueOrThrow({
    where: { id: workout.id },
    include: workoutWithItemsInclude(auth.session.tenant.id),
  });

  return ok({ workout: serializeWorkout(updatedWorkout) }, { status: 201 });
}
