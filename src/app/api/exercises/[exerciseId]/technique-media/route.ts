import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { prisma } from "@/server/db";
import { addExerciseTechniqueMediaSchema } from "@/server/exercises/schemas";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    exerciseId: string;
  }>;
};

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const { exerciseId } = await context.params;
  const body = await request.json().catch(() => null);
  const result = addExerciseTechniqueMediaSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid exercise technique media payload.");
  }

  const exercise = await prisma.exercise.findUnique({
    where: { id: exerciseId },
  });

  if (!exercise) {
    return fail("NOT_FOUND", "Exercise not found.", { status: 404 });
  }

  const lastMedia = await prisma.exerciseTechniqueMedia.findFirst({
    where: { exerciseId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });

  const data = result.data;

  if (data.isPrimary) {
    await prisma.exerciseTechniqueMedia.updateMany({
      where: { exerciseId },
      data: { isPrimary: false },
    });
  }

  const media = await prisma.exerciseTechniqueMedia.create({
    data: {
      exerciseId,
      source: data.source,
      status: "published",
      title: data.title,
      description: data.description,
      externalUrl: data.externalUrl,
      telegramMessageUrl: data.telegramMessageUrl,
      telegramChatId: data.telegramChatId,
      telegramMessageId: data.telegramMessageId,
      isPrimary: data.isPrimary,
      sortOrder: (lastMedia?.sortOrder ?? -1) + 1,
    },
  });

  return ok({ media }, { status: 201 });
}
