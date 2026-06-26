import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { createClientConstraintSchema } from "@/server/clients/schemas";
import { serializeClientConstraint } from "@/server/clients/serializers";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    clientId: string;
  }>;
};

async function findClient(clientId: string, tenantId: string) {
  return prisma.client.findFirst({
    where: {
      id: clientId,
      tenantId,
      status: "active",
    },
  });
}

export async function GET(_request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const { clientId } = await context.params;
  const client = await findClient(clientId, auth.session.tenant.id);

  if (!client) {
    return fail("NOT_FOUND", "Client not found.", { status: 404 });
  }

  const constraints = await prisma.clientConstraint.findMany({
    where: {
      tenantId: auth.session.tenant.id,
      clientId,
      active: true,
    },
    orderBy: [{ createdAt: "desc" }],
    take: 20,
  });

  return ok({ items: constraints.map(serializeClientConstraint) });
}

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const { clientId } = await context.params;
  const client = await findClient(clientId, auth.session.tenant.id);

  if (!client) {
    return fail("NOT_FOUND", "Client not found.", { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const result = createClientConstraintSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid constraint payload.");
  }

  const constraint = await prisma.clientConstraint.create({
    data: {
      tenantId: auth.session.tenant.id,
      clientId,
      type: result.data.type,
      bodyPart: result.data.bodyPart,
      description: result.data.description,
      severity: result.data.severity,
    },
  });

  return ok(
    { constraint: serializeClientConstraint(constraint) },
    { status: 201 },
  );
}
