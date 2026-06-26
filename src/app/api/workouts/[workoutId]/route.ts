import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { prisma } from "@/server/db";
import { workoutWithItemsInclude } from "@/server/workouts/includes";
import { updateWorkoutSchema } from "@/server/workouts/schemas";
import { serializeWorkout } from "@/server/workouts/serializers";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    workoutId: string;
  }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const { workoutId } = await context.params;
  const workout = await prisma.workout.findFirst({
    where: {
      id: workoutId,
      tenantId: auth.session.tenant.id,
    },
    include: workoutWithItemsInclude(auth.session.tenant.id),
  });

  if (!workout) {
    return fail("NOT_FOUND", "Workout not found.", { status: 404 });
  }

  return ok({ workout: serializeWorkout(workout) });
}

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const body = await request.json().catch(() => null);
  const result = updateWorkoutSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid workout update payload.");
  }

  const { workoutId } = await context.params;
  const existingWorkout = await prisma.workout.findFirst({
    where: {
      id: workoutId,
      tenantId: auth.session.tenant.id,
    },
  });

  if (!existingWorkout) {
    return fail("NOT_FOUND", "Workout not found.", { status: 404 });
  }

  const { action } = result.data;

  if (existingWorkout.status === "completed") {
    return fail("BAD_REQUEST", "Completed workouts cannot be changed.");
  }

  const workout = await prisma.workout.update({
    where: { id: workoutId },
    data:
      action === "start"
        ? {
            status: "in_progress",
            startedAt: existingWorkout.startedAt ?? new Date(),
          }
        : {
            status: "cancelled",
          },
    include: workoutWithItemsInclude(auth.session.tenant.id),
  });

  return ok({ workout: serializeWorkout(workout) });
}
