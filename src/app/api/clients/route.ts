import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { checkUsageEntitlement, entitlementBlockedResponse } from "@/server/billing/guard";
import {
  createClientSchema,
  listClientsQuerySchema,
} from "@/server/clients/schemas";
import { serializeClient } from "@/server/clients/serializers";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const url = new URL(request.url);
  const result = listClientsQuerySchema.safeParse({
    status: url.searchParams.get("status") ?? undefined,
    search: url.searchParams.get("search") ?? undefined,
    limit: url.searchParams.get("limit") ?? undefined,
  });

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid clients query parameters.");
  }

  const { status, search, limit } = result.data;

  const clients = await prisma.client.findMany({
    where: {
      tenantId: auth.session.tenant.id,
      status,
      ...(search
        ? {
            fullName: {
              contains: search,
              mode: "insensitive",
            },
          }
        : {}),
    },
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
    take: limit,
  });

  return ok({
    items: clients.map(serializeClient),
  });
}

export async function POST(request: Request) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const body = await request.json().catch(() => null);
  const result = createClientSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid client payload.");
  }

  const tenantId = auth.session.tenant.id;
  const activeClients = await prisma.client.count({
    where: { tenantId, status: "active" },
  });
  const usage = await checkUsageEntitlement(tenantId, "max_clients", activeClients);
  if (!usage.allowed) {
    return entitlementBlockedResponse(
      `Достигнут лимит клиентов для плана (${usage.limit}). Обновите тариф, чтобы добавить больше.`,
    );
  }

  const data = result.data;
  const client = await prisma.client.create({
    data: {
      tenantId: auth.session.tenant.id,
      coachId: auth.session.user.id,
      fullName: data.fullName,
      birthDate: data.birthDate ? new Date(data.birthDate) : null,
      sex: data.sex,
      heightCm: data.heightCm,
      currentWeightKg: data.currentWeightKg,
      experienceLevel: data.experienceLevel,
      primaryGoal: data.primaryGoal,
      notes: data.notes,
    },
  });

  return ok({ client: serializeClient(client) }, { status: 201 });
}
