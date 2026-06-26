import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { prisma } from "@/server/db";
import { workoutWithItemsInclude } from "@/server/workouts/includes";
import { createWorkoutSchema } from "@/server/workouts/schemas";
import { serializeWorkout } from "@/server/workouts/serializers";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    clientId: string;
  }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const { clientId } = await context.params;
  const workouts = await prisma.workout.findMany({
    where: {
      tenantId: auth.session.tenant.id,
      clientId,
    },
    include: workoutWithItemsInclude(auth.session.tenant.id),
    orderBy: [{ createdAt: "desc" }],
    take: 20,
  });

  return ok({
    items: workouts.map(serializeWorkout),
  });
}

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const { clientId } = await context.params;
  const client = await prisma.client.findFirst({
    where: {
      id: clientId,
      tenantId: auth.session.tenant.id,
      status: "active",
    },
  });

  if (!client) {
    return fail("NOT_FOUND", "Client not found.", { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const result = createWorkoutSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid workout payload.");
  }

  const data = result.data;
  if (data.mode === "plan" && !data.scheduledAt) {
    return fail("BAD_REQUEST", "Scheduled time is required for planned workouts.");
  }

  const workout = await prisma.workout.create({
    data: {
      tenantId: auth.session.tenant.id,
      clientId,
      coachId: auth.session.user.id,
      title: data.title ?? "Тренировка",
      status: data.mode === "plan" ? "planned" : "in_progress",
      startedAt: data.mode === "start" ? new Date() : null,
      scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
      source: "manual",
      goal: data.goal,
      notes: data.notes,
    },
    include: workoutWithItemsInclude(auth.session.tenant.id),
  });

  return ok({ workout: serializeWorkout(workout) }, { status: 201 });
}
