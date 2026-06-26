import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { prisma } from "@/server/db";
import { workoutWithItemsInclude } from "@/server/workouts/includes";
import { addWorkoutSetMediaSchema } from "@/server/workouts/schemas";
import { serializeWorkout } from "@/server/workouts/serializers";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    setId: string;
  }>;
};

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const { setId } = await context.params;
  const body = await request.json().catch(() => null);
  const result = addWorkoutSetMediaSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid workout set media payload.");
  }

  const workoutSet = await prisma.workoutSet.findFirst({
    where: {
      id: setId,
      tenantId: auth.session.tenant.id,
    },
    include: {
      workoutExercise: true,
    },
  });

  if (!workoutSet) {
    return fail("NOT_FOUND", "Workout set not found.", { status: 404 });
  }

  const data = result.data;
  await prisma.workoutSetMedia.create({
    data: {
      tenantId: auth.session.tenant.id,
      workoutSetId: workoutSet.id,
      source: data.source,
      status: "attached",
      authorRole: "coach",
      externalUrl: data.externalUrl,
      caption: data.caption,
      coachNote: data.coachNote,
      attachedAt: new Date(),
    },
  });

  const workout = await prisma.workout.findUniqueOrThrow({
    where: { id: workoutSet.workoutExercise.workoutId },
    include: workoutWithItemsInclude(auth.session.tenant.id),
  });

  return ok({ workout: serializeWorkout(workout) }, { status: 201 });
}
