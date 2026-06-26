import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { updateClientSchema } from "@/server/clients/schemas";
import { serializeClient } from "@/server/clients/serializers";
import { prisma } from "@/server/db";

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
  const client = await prisma.client.findFirst({
    where: {
      id: clientId,
      tenantId: auth.session.tenant.id,
    },
  });

  if (!client) {
    return fail("NOT_FOUND", "Client not found.", { status: 404 });
  }

  return ok({ client: serializeClient(client) });
}

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const body = await request.json().catch(() => null);
  const result = updateClientSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid client payload.");
  }

  const { clientId } = await context.params;
  const existingClient = await prisma.client.findFirst({
    where: {
      id: clientId,
      tenantId: auth.session.tenant.id,
    },
  });

  if (!existingClient) {
    return fail("NOT_FOUND", "Client not found.", { status: 404 });
  }

  const data = result.data;
  const client = await prisma.client.update({
    where: { id: existingClient.id },
    data: {
      ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
      ...(data.birthDate !== undefined
        ? { birthDate: data.birthDate ? new Date(data.birthDate) : null }
        : {}),
      ...(data.sex !== undefined ? { sex: data.sex } : {}),
      ...(data.heightCm !== undefined ? { heightCm: data.heightCm } : {}),
      ...(data.currentWeightKg !== undefined
        ? { currentWeightKg: data.currentWeightKg }
        : {}),
      ...(data.experienceLevel !== undefined
        ? { experienceLevel: data.experienceLevel }
        : {}),
      ...(data.primaryGoal !== undefined ? { primaryGoal: data.primaryGoal } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
    },
  });

  return ok({ client: serializeClient(client) });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const { clientId } = await context.params;
  const existingClient = await prisma.client.findFirst({
    where: {
      id: clientId,
      tenantId: auth.session.tenant.id,
    },
  });

  if (!existingClient) {
    return fail("NOT_FOUND", "Client not found.", { status: 404 });
  }

  const client = await prisma.client.update({
    where: { id: existingClient.id },
    data: { status: "archived" },
  });

  return ok({ client: serializeClient(client) });
}
