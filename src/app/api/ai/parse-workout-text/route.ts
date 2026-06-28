import { z } from "zod";
import { fail, ok } from "@/server/api/responses";
import { parseWorkoutTextWithAi } from "@/server/ai/workout-ai-parser";
import { requireSession } from "@/server/auth/require-session";
import {
  checkUsageEntitlement,
  entitlementBlockedResponse,
  startOfMonthUtc,
} from "@/server/billing/guard";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

const parseSchema = z.object({
  clientId: z.string().uuid(),
  workoutId: z.string().uuid().optional().nullable(),
  text: z.string().trim().min(1).max(8000),
});

export async function POST(request: Request) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const body = await request.json().catch(() => null);
  const result = parseSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid parse payload.");
  }

  const client = await prisma.client.findFirst({
    where: {
      id: result.data.clientId,
      tenantId: auth.session.tenant.id,
    },
  });

  if (!client) {
    return fail("NOT_FOUND", "Client not found.", { status: 404 });
  }

  const monthlyParses = await prisma.aiRequest.count({
    where: {
      tenantId: auth.session.tenant.id,
      type: "parse_text",
      createdAt: { gte: startOfMonthUtc() },
    },
  });
  const usage = await checkUsageEntitlement(
    auth.session.tenant.id,
    "ai_text_parse_monthly_limit",
    monthlyParses,
  );
  if (!usage.allowed) {
    return entitlementBlockedResponse(
      `Достигнут месячный лимит разборов текста (${usage.limit}). Обновите тариф для большего объёма.`,
    );
  }

  const exercises = await prisma.exercise.findMany({
    include: {
      aliases: true,
    },
    take: 500,
  });
  const candidates = exercises.map((exercise) => ({
    id: exercise.id,
    nameRu: exercise.nameRu,
    nameEn: exercise.nameEn,
    aliases: exercise.aliases.map((alias) => alias.alias),
  }));
  const aiResult = await parseWorkoutTextWithAi({
    text: result.data.text,
    candidates,
  });
  const parsed = aiResult.parsed;

  await prisma.aiRequest.create({
    data: {
      tenantId: auth.session.tenant.id,
      userId: auth.session.user.id,
      clientId: client.id,
      type: "parse_text",
      promptVersion: aiResult.promptVersion,
      model: aiResult.model,
      status: aiResult.status,
      latencyMs: aiResult.latencyMs,
      tokenUsage: aiResult.tokenUsage ?? undefined,
      errorMessage: aiResult.fallbackReason,
    },
  });

  await prisma.parsedWorkoutInput.create({
    data: {
      tenantId: auth.session.tenant.id,
      workoutId: result.data.workoutId ?? null,
      clientId: client.id,
      rawText: result.data.text,
      parsedJson: parsed,
      confidence: parsed.exercises.length
        ? Math.min(...parsed.exercises.map((exercise) => exercise.confidence))
        : null,
    },
  });

  return ok({
    parsed,
    provider: aiResult.provider,
    model: aiResult.model,
    fallbackReason: aiResult.fallbackReason,
  });
}
