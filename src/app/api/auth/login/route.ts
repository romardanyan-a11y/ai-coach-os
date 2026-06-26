import { z } from "zod";
import { fail, ok } from "@/server/api/responses";
import { normalizeEmail, verifyPassword } from "@/server/auth/password";
import { serializeTenant, serializeUser } from "@/server/auth/serializers";
import { setSessionCookie } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { databaseUnavailableMessage } from "@/server/db-errors";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(128),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const result = loginSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid login payload.");
  }

  try {
    const email = normalizeEmail(result.data.email);
    const user = await prisma.user.findUnique({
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

    if (!user?.passwordHash) {
      return fail("UNAUTHORIZED", "Invalid email or password.", { status: 401 });
    }

    const isValidPassword = await verifyPassword(
      result.data.password,
      user.passwordHash,
    );

    if (!isValidPassword || !user.memberships[0]) {
      return fail("UNAUTHORIZED", "Invalid email or password.", { status: 401 });
    }

    const membership = user.memberships[0];

    await setSessionCookie({
      userId: user.id,
      tenantId: membership.tenant.id,
      role: membership.role,
    });

    return ok({
      user: serializeUser(user),
      tenant: serializeTenant(membership.tenant),
      role: membership.role,
    });
  } catch (error) {
    console.error(error);
    const databaseMessage = databaseUnavailableMessage(error);

    if (databaseMessage) {
      return fail("INTERNAL_ERROR", databaseMessage, { status: 500 });
    }

    return fail("INTERNAL_ERROR", "Login is temporarily unavailable.", {
      status: 500,
    });
  }
}
