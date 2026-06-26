import { z } from "zod";
import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { prisma } from "@/server/db";
import { workoutWithItemsInclude } from "@/server/workouts/includes";
import { serializeWorkout } from "@/server/workouts/serializers";

export const dynamic = "force-dynamic";

const parsedWorkoutSchema = z.object({
  exercises: z.array(
    z.object({
      exerciseNameRaw: z.string(),
      matchedExerciseId: z.string().uuid().nullable(),
      confidence: z.number().min(0).max(1),
      sets: z.array(
        z.object({
          weightKg: z.number().min(0).max(1000).optional().nullable(),
          reps: z.number().int().min(0).max(500).optional().nullable(),
          rpe: z.number().min(1).max(10).optional().nullable(),
          notes: z.string().optional(),
        }),
      ),
      notes: z.string().optional(),
    }),
  ),
  warnings: z.array(z.string()),
});

const confirmSchema = z.object({
  clientId: z.string().uuid(),
  workoutId: z.string().uuid().optional().nullable(),
  parsed: parsedWorkoutSchema,
});

export async function POST(request: Request) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const body = await request.json().catch(() => null);
  const result = confirmSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid parsed workout confirmation payload.");
  }

  const client = await prisma.client.findFirst({
    where: {
      id: result.data.clientId,
      tenantId: auth.session.tenant.id,
      status: "active",
    },
  });

  if (!client) {
    return fail("NOT_FOUND", "Client not found.", { status: 404 });
  }

  const matchedExerciseIds = result.data.parsed.exercises
    .map((exercise) => exercise.matchedExerciseId)
    .filter((exerciseId): exerciseId is string => Boolean(exerciseId));

  if (matchedExerciseIds.length === 0) {
    return fail("BAD_REQUEST", "No matched exercises to confirm.");
  }

  const exercises = await prisma.exercise.findMany({
    where: {
      id: { in: matchedExerciseIds },
    },
  });
  const existingExerciseIds = new Set(exercises.map((exercise) => exercise.id));
  const missingExercise = matchedExerciseIds.find(
    (exerciseId) => !existingExerciseIds.has(exerciseId),
  );

  if (missingExercise) {
    return fail("NOT_FOUND", "Matched exercise not found.", { status: 404 });
  }

  try {
    const workout = await prisma.$transaction(async (tx) => {
      const targetWorkout = result.data.workoutId
        ? await tx.workout.findFirst({
            where: {
              id: result.data.workoutId,
              tenantId: auth.session.tenant.id,
              clientId: client.id,
            },
            include: {
              exercises: {
                select: { orderIndex: true },
                orderBy: { orderIndex: "desc" },
                take: 1,
              },
            },
          })
        : await tx.workout.create({
            data: {
              tenantId: auth.session.tenant.id,
              clientId: client.id,
              coachId: auth.session.user.id,
              title: "Тренировка из текста",
              status: "in_progress",
              startedAt: new Date(),
              source: "manual",
            },
            include: {
              exercises: {
                select: { orderIndex: true },
                orderBy: { orderIndex: "desc" },
                take: 1,
              },
            },
          });

      if (!targetWorkout) {
        throw new Error("WORKOUT_NOT_FOUND");
      }

      let orderIndex = targetWorkout.exercises[0]?.orderIndex ?? 0;

      for (const parsedExercise of result.data.parsed.exercises) {
        if (!parsedExercise.matchedExerciseId) continue;

        orderIndex += 1;
        const workoutExercise = await tx.workoutExercise.create({
          data: {
            tenantId: auth.session.tenant.id,
            workoutId: targetWorkout.id,
            exerciseId: parsedExercise.matchedExerciseId,
            orderIndex,
            plannedSets: parsedExercise.sets.length || null,
            notes: parsedExercise.notes,
          },
        });

        for (const [index, parsedSet] of parsedExercise.sets.entries()) {
          await tx.workoutSet.create({
            data: {
              tenantId: auth.session.tenant.id,
              workoutExerciseId: workoutExercise.id,
              setIndex: index + 1,
              actualWeightKg: parsedSet.weightKg,
              actualReps: parsedSet.reps,
              rpe: parsedSet.rpe,
              completed: true,
              notes: parsedSet.notes,
            },
          });
        }
      }

      return tx.workout.findUniqueOrThrow({
        where: { id: targetWorkout.id },
        include: workoutWithItemsInclude(auth.session.tenant.id),
      });
    });

    return ok({ workout: serializeWorkout(workout) });
  } catch (error) {
    if (error instanceof Error && error.message === "WORKOUT_NOT_FOUND") {
      return fail("NOT_FOUND", "Workout not found.", { status: 404 });
    }

    console.error(error);
    return fail("INTERNAL_ERROR", "Parsed workout confirmation failed.", {
      status: 500,
    });
  }
}
