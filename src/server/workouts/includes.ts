import type { Prisma } from "@prisma/client";
import {
  techniqueMediaOrderBy,
  techniqueMediaVisibilityWhere,
} from "@/server/exercises/technique-media";

export function workoutWithItemsInclude(tenantId?: string) {
  return {
    exercises: {
      include: {
        exercise: {
          include: {
            techniqueMedia: {
              where: techniqueMediaVisibilityWhere(tenantId),
              orderBy: techniqueMediaOrderBy,
            },
          },
        },
        sets: {
          include: {
            media: { orderBy: { createdAt: "asc" as const } },
          },
          orderBy: { setIndex: "asc" as const },
        },
      },
      orderBy: { orderIndex: "asc" as const },
    },
  } satisfies Prisma.WorkoutInclude;
}
