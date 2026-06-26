import type {
  Exercise,
  ExerciseTechniqueMedia,
  Workout,
  WorkoutExercise,
  WorkoutSet,
  WorkoutSetMedia,
} from "@prisma/client";

type WorkoutWithItems = Workout & {
  exercises: Array<
    WorkoutExercise & {
      exercise: Exercise & { techniqueMedia?: ExerciseTechniqueMedia[] };
      sets: Array<WorkoutSet & { media?: WorkoutSetMedia[] }>;
    }
  >;
};

export function serializeWorkout(workout: WorkoutWithItems) {
  return {
    id: workout.id,
    clientId: workout.clientId,
    title: workout.title,
    status: workout.status,
    scheduledAt: workout.scheduledAt?.toISOString() ?? null,
    startedAt: workout.startedAt?.toISOString() ?? null,
    completedAt: workout.completedAt?.toISOString() ?? null,
    goal: workout.goal,
    notes: workout.notes,
    createdAt: workout.createdAt.toISOString(),
    updatedAt: workout.updatedAt.toISOString(),
    exercises: workout.exercises.map((item) => ({
      id: item.id,
      orderIndex: item.orderIndex,
      plannedSets: item.plannedSets,
      plannedRepsMin: item.plannedRepsMin,
      plannedRepsMax: item.plannedRepsMax,
      plannedWeightKg:
        item.plannedWeightKg === null ? null : Number(item.plannedWeightKg),
      plannedRpe: item.plannedRpe === null ? null : Number(item.plannedRpe),
      restSeconds: item.restSeconds,
      notes: item.notes,
      exercise: {
        id: item.exercise.id,
        slug: item.exercise.slug,
        nameRu: item.exercise.nameRu,
        nameEn: item.exercise.nameEn,
        techniqueMedia: (item.exercise.techniqueMedia ?? []).map((media) => ({
          id: media.id,
          source: media.source,
          status: media.status,
          title: media.title,
          description: media.description,
          externalUrl: media.externalUrl,
          telegramMessageUrl: media.telegramMessageUrl,
          telegramChatId: media.telegramChatId,
          telegramMessageId: media.telegramMessageId,
          telegramFileId: media.telegramFileId,
          telegramUniqueFileId: media.telegramUniqueFileId,
          storageProvider: media.storageProvider,
          storageKey: media.storageKey,
          mimeType: media.mimeType,
          durationSeconds: media.durationSeconds,
          isPrimary: media.isPrimary,
          sortOrder: media.sortOrder,
          createdAt: media.createdAt.toISOString(),
          updatedAt: media.updatedAt.toISOString(),
        })),
      },
      sets: item.sets.map((set) => ({
        id: set.id,
        setIndex: set.setIndex,
        setType: set.setType,
        actualWeightKg:
          set.actualWeightKg === null ? null : Number(set.actualWeightKg),
        actualReps: set.actualReps,
        rpe: set.rpe === null ? null : Number(set.rpe),
        rir: set.rir === null ? null : Number(set.rir),
        completed: set.completed,
        notes: set.notes,
        media: (set.media ?? []).map((media) => ({
          id: media.id,
          source: media.source,
          status: media.status,
          authorRole: media.authorRole,
          externalUrl: media.externalUrl,
          telegramFileId: media.telegramFileId,
          telegramUniqueFileId: media.telegramUniqueFileId,
          storageProvider: media.storageProvider,
          storageKey: media.storageKey,
          mimeType: media.mimeType,
          durationSeconds: media.durationSeconds,
          caption: media.caption,
          coachNote: media.coachNote,
          createdAt: media.createdAt.toISOString(),
          attachedAt: media.attachedAt?.toISOString() ?? null,
        })),
      })),
    })),
  };
}
