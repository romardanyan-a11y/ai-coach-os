import { z } from "zod";
import { fail, ok } from "@/server/api/responses";
import { prisma } from "@/server/db";
import {
  techniqueMediaOrderBy,
  techniqueMediaVisibilityWhere,
} from "@/server/exercises/technique-media";

export const dynamic = "force-dynamic";

const searchParamsSchema = z.object({
  q: z.string().trim().optional().default(""),
  equipment: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export async function GET(request: Request) {
  const url = new URL(request.url);
  const result = searchParamsSchema.safeParse({
    q: url.searchParams.get("q") ?? undefined,
    equipment: url.searchParams.get("equipment") ?? undefined,
    limit: url.searchParams.get("limit") ?? undefined,
  });

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid exercise search parameters.");
  }

  const params = result.data;
  const query = params.q.toLowerCase();
  const equipment = params.equipment?.toLowerCase();

  try {
    const exercises = await prisma.exercise.findMany({
      where: {
        ...(query
          ? {
              OR: [
                { nameRu: { contains: query, mode: "insensitive" } },
                { nameEn: { contains: query, mode: "insensitive" } },
                {
                  aliases: {
                    some: { alias: { contains: query, mode: "insensitive" } },
                  },
                },
              ],
            }
          : {}),
        ...(equipment ? { equipment: { has: equipment } } : {}),
      },
      include: {
        aliases: true,
        techniqueMedia: {
          where: techniqueMediaVisibilityWhere(),
          orderBy: techniqueMediaOrderBy,
        },
        muscles: {
          include: {
            muscleGroup: true,
          },
          orderBy: {
            contribution: "desc",
          },
        },
      },
      orderBy: [{ nameRu: "asc" }],
      take: params.limit,
    });

    return ok({
      items: exercises.map((exercise) => ({
        id: exercise.id,
        slug: exercise.slug,
        nameRu: exercise.nameRu,
        nameEn: exercise.nameEn,
        aliases: exercise.aliases.map((alias) => alias.alias),
        movementType: exercise.movementType,
        movementPattern: exercise.movementPattern,
        equipment: exercise.equipment,
        difficulty: exercise.difficulty,
        alternatives: exercise.alternatives,
        riskTags: exercise.riskTags,
        techniqueMedia: exercise.techniqueMedia.map((media) => ({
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
        primaryMuscles: exercise.muscles
          .filter((muscle) => muscle.involvement === "primary")
          .map((muscle) => muscle.muscleGroup.slug),
        muscles: exercise.muscles.map((muscle) => ({
          slug: muscle.muscleGroup.slug,
          nameRu: muscle.muscleGroup.nameRu,
          nameEn: muscle.muscleGroup.nameEn,
          involvement: muscle.involvement,
          contribution: Number(muscle.contribution),
        })),
      })),
    });
  } catch (error) {
    console.error(error);
    return fail(
      "INTERNAL_ERROR",
      "Exercise search is temporarily unavailable.",
      { status: 500 },
    );
  }
}
