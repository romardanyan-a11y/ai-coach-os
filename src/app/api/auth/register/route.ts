import { Prisma } from "@prisma/client";
import { z } from "zod";
import { fail, ok } from "@/server/api/responses";
import { hashPassword, normalizeEmail } from "@/server/auth/password";
import { serializeTenant, serializeUser } from "@/server/auth/serializers";
import { setSessionCookie } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { databaseUnavailableMessage } from "@/server/db-errors";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  displayName: z.string().trim().min(1).max(120),
  tenantName: z.string().trim().min(1).max(120).optional(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const result = registerSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid registration payload.");
  }

  const email = normalizeEmail(result.data.email);
  const passwordHash = await hashPassword(result.data.password);

  try {
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          displayName: result.data.displayName,
        },
      });
      const tenant = await tx.tenant.create({
        data: {
          name: result.data.tenantName ?? `${result.data.displayName} Coach`,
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

      await tx.coachProfile.create({
        data: {
          tenantId: tenant.id,
          userId: user.id,
          specialization: [],
        },
      });

      return { user, tenant, membership };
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
      },
      { status: 201 },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return fail("CONFLICT", "User with this email already exists.", {
        status: 409,
      });
    }

    console.error(error);
    const databaseMessage = databaseUnavailableMessage(error);

    if (databaseMessage) {
      return fail("INTERNAL_ERROR", databaseMessage, { status: 500 });
    }

    return fail("INTERNAL_ERROR", "Registration is temporarily unavailable.", {
      status: 500,
    });
  }
}
