import { fail, ok } from "@/server/api/responses";
import { hashPassword, normalizeEmail } from "@/server/auth/password";
import { serializeTenant, serializeUser } from "@/server/auth/serializers";
import { setSessionCookie } from "@/server/auth/session";
import { serializeClient } from "@/server/clients/serializers";
import { prisma } from "@/server/db";
import { databaseUnavailableMessage } from "@/server/db-errors";

const demoUser = {
  email: "demo@ai-coach.local",
  password: "demo-password",
  displayName: "Demo Coach",
  tenantName: "Demo Coach OS",
};

const demoClient = {
  fullName: "Иван Петров",
  primaryGoal: "Гипертрофия",
  experienceLevel: "intermediate",
  currentWeightKg: 82,
  notes: "Демо-клиент для проверки сохраняемых клиентов, тренировок и подходов.",
};

async function ensureDemoClient({
  tenantId,
  coachId,
}: {
  tenantId: string;
  coachId: string;
}) {
  const existingClient = await prisma.client.findFirst({
    where: {
      tenantId,
      coachId,
      fullName: demoClient.fullName,
      status: "active",
    },
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
  });

  if (existingClient) {
    return existingClient;
  }

  return prisma.client.create({
    data: {
      tenantId,
      coachId,
      fullName: demoClient.fullName,
      primaryGoal: demoClient.primaryGoal,
      experienceLevel: demoClient.experienceLevel,
      currentWeightKg: demoClient.currentWeightKg,
      notes: demoClient.notes,
    },
  });
}

export async function POST() {
  if (process.env.NODE_ENV === "production") {
    return fail("FORBIDDEN", "Demo login is disabled in production.", {
      status: 403,
    });
  }

  try {
    const email = normalizeEmail(demoUser.email);
    const existingUser = await prisma.user.findUnique({
      where: { email },
      include: {
        memberships: {
          where: { status: "active" },
          include: { tenant: true },
          orderBy: { createdAt: "asc" },
          take: 1,
        },
      },
    });

    if (existingUser?.memberships[0]) {
      const membership = existingUser.memberships[0];
      const client = await ensureDemoClient({
        tenantId: membership.tenant.id,
        coachId: existingUser.id,
      });

      await setSessionCookie({
        userId: existingUser.id,
        tenantId: membership.tenant.id,
        role: membership.role,
      });

      return ok({
        user: serializeUser(existingUser),
        tenant: serializeTenant(membership.tenant),
        role: membership.role,
        clients: [serializeClient(client)],
      });
    }

    const created = await prisma.$transaction(async (tx) => {
      const user =
        existingUser ??
        (await tx.user.create({
          data: {
            email,
            passwordHash: await hashPassword(demoUser.password),
            displayName: demoUser.displayName,
          },
        }));

      const tenant = await tx.tenant.create({
        data: {
          name: demoUser.tenantName,
          type: "solo_coach",
        },
      });
      const membership = await tx.tenantMembership.create({
        data: {
          tenantId: tenant.id,
          userId: user.id,
          role: "owner",
          status: "active",
        },
      });

      await tx.coachProfile.upsert({
        where: {
          tenantId_userId: {
            tenantId: tenant.id,
            userId: user.id,
          },
        },
        update: {},
        create: {
          tenantId: tenant.id,
          userId: user.id,
          specialization: [],
        },
      });

      const client = await tx.client.create({
        data: {
          tenantId: tenant.id,
          coachId: user.id,
          fullName: demoClient.fullName,
          primaryGoal: demoClient.primaryGoal,
          experienceLevel: demoClient.experienceLevel,
          currentWeightKg: demoClient.currentWeightKg,
          notes: demoClient.notes,
        },
      });

      return { user, tenant, membership, client };
    });

    await setSessionCookie({
      userId: created.user.id,
      tenantId: created.tenant.id,
      role: created.membership.role,
    });

    return ok(
      {
        user: serializeUser(created.user),
        tenant: serializeTenant(created.tenant),
        role: created.membership.role,
        clients: [serializeClient(created.client)],
      },
      { status: 201 },
    );
  } catch (error) {
    console.error(error);
    const databaseMessage = databaseUnavailableMessage(error);

    if (databaseMessage) {
      return fail("INTERNAL_ERROR", databaseMessage, { status: 500 });
    }

    return fail("INTERNAL_ERROR", "Demo login is temporarily unavailable.", {
      status: 500,
    });
  }
}
