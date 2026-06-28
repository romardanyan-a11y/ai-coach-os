import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { prisma } from "@/server/db";
import { workoutWithItemsInclude } from "@/server/workouts/includes";
import { updateWorkoutSetSchema } from "@/server/workouts/schemas";
import { serializeWorkout } from "@/server/workouts/serializers";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    setId: string;
  }>;
};

async function findTenantSet(setId: string, tenantId: string) {
  return prisma.workoutSet.findFirst({
    where: { id: setId, tenantId },
    include: { workoutExercise: { select: { workoutId: true } } },
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const { setId } = await context.params;
  const body = await request.json().catch(() => null);
  const result = updateWorkoutSetSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid workout set payload.");
  }

  const set = await findTenantSet(setId, auth.session.tenant.id);
  if (!set) {
    return fail("NOT_FOUND", "Workout set not found.", { status: 404 });
  }

  await prisma.workoutSet.update({
    where: { id: set.id },
    data: result.data,
  });

  const workout = await prisma.workout.findUniqueOrThrow({
    where: { id: set.workoutExercise.workoutId },
    include: workoutWithItemsInclude(auth.session.tenant.id),
  });

  return ok({ workout: serializeWorkout(workout) });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const { setId } = await context.params;
  const set = await findTenantSet(setId, auth.session.tenant.id);
  if (!set) {
    return fail("NOT_FOUND", "Workout set not found.", { status: 404 });
  }

  await prisma.workoutSet.delete({ where: { id: set.id } });

  const workout = await prisma.workout.findUniqueOrThrow({
    where: { id: set.workoutExercise.workoutId },
    include: workoutWithItemsInclude(auth.session.tenant.id),
  });

  return ok({ workout: serializeWorkout(workout) });
}
