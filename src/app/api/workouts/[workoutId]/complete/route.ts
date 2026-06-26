import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { prisma } from "@/server/db";
import { workoutWithItemsInclude } from "@/server/workouts/includes";
import { serializeWorkout } from "@/server/workouts/serializers";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    workoutId: string;
  }>;
};

export async function POST(_request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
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

  const workout = await prisma.workout.update({
    where: { id: existingWorkout.id },
    data: {
      status: "completed",
      completedAt: new Date(),
    },
    include: workoutWithItemsInclude(auth.session.tenant.id),
  });

  return ok({ workout: serializeWorkout(workout) });
}
