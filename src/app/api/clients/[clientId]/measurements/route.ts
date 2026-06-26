import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import {
  createBodyMeasurementSchema,
} from "@/server/clients/schemas";
import { serializeBodyMeasurement } from "@/server/clients/serializers";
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

  const measurements = await prisma.bodyMeasurement.findMany({
    where: {
      tenantId: auth.session.tenant.id,
      clientId,
    },
    orderBy: [{ measuredAt: "desc" }, { id: "desc" }],
    take: 12,
  });

  return ok({
    items: measurements.map(serializeBodyMeasurement),
  });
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
  const result = createBodyMeasurementSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid measurement payload.");
  }

  const data = result.data;
  const measurement = await prisma.$transaction(async (tx) => {
    const created = await tx.bodyMeasurement.create({
      data: {
        tenantId: auth.session.tenant.id,
        clientId,
        measuredAt: data.measuredAt ? new Date(data.measuredAt) : new Date(),
        weightKg: data.weightKg,
        bodyFatPercent: data.bodyFatPercent,
        waistCm: data.waistCm,
        chestCm: data.chestCm,
        hipCm: data.hipCm,
        armCm: data.armCm,
        thighCm: data.thighCm,
        notes: data.notes,
      },
    });

    if (data.weightKg !== undefined && data.weightKg !== null) {
      await tx.client.update({
        where: { id: client.id },
        data: { currentWeightKg: data.weightKg },
      });
    }

    return created;
  });

  return ok(
    {
      measurement: serializeBodyMeasurement(measurement),
    },
    { status: 201 },
  );
}
