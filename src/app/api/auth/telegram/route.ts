import { z } from "zod";
import { fail, ok } from "@/server/api/responses";
import { serializeTenant, serializeUser } from "@/server/auth/serializers";
import { setSessionCookie } from "@/server/auth/session";
import {
  telegramDisplayName,
  verifyTelegramInitData,
  type TelegramUser,
} from "@/server/auth/telegram";
import { prisma } from "@/server/db";
import { databaseUnavailableMessage } from "@/server/db-errors";
import { env } from "@/server/env";

const telegramSchema = z.object({
  initData: z.string().min(1),
});

function telegramProfileData(user: TelegramUser) {
  return {
    telegramUsername: user.username,
    telegramFirstName: user.firstName,
    telegramLastName: user.lastName,
    telegramPhotoUrl: user.photoUrl,
  };
}

export async function POST(request: Request) {
  if (!env.TELEGRAM_BOT_TOKEN) {
    return fail("INTERNAL_ERROR", "Telegram authentication is not configured.", {
      status: 500,
    });
  }

  const body = await request.json().catch(() => null);
  const result = telegramSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid Telegram payload.");
  }

  const verified = verifyTelegramInitData(result.data.initData, env.TELEGRAM_BOT_TOKEN);

  if (!verified.ok) {
    if (verified.reason === "expired") {
      return fail("UNAUTHORIZED", "Telegram session expired, please reopen the app.", {
        status: 401,
      });
    }
    return fail("UNAUTHORIZED", "Telegram authentication failed.", { status: 401 });
  }

  const telegramUser = verified.user;
  const displayName = telegramDisplayName(telegramUser);

  try {
    const existingUser = await prisma.user.findUnique({
      where: { telegramUserId: telegramUser.id },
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
      const user = await prisma.user.update({
        where: { id: existingUser.id },
        data: telegramProfileData(telegramUser),
      });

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
    }

    const created = await prisma.$transaction(async (tx) => {
      const user = existingUser
        ? await tx.user.update({
            where: { id: existingUser.id },
            data: { displayName: existingUser.displayName ?? displayName, ...telegramProfileData(telegramUser) },
          })
        : await tx.user.create({
            data: {
              telegramUserId: telegramUser.id,
              displayName,
              ...telegramProfileData(telegramUser),
            },
          });

      const tenant = await tx.tenant.create({
        data: {
          name: `${displayName} Coach`,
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
          tenantId_userId: { tenantId: tenant.id, userId: user.id },
        },
        update: {},
        create: {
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
    console.error(error);
    const databaseMessage = databaseUnavailableMessage(error);

    if (databaseMessage) {
      return fail("INTERNAL_ERROR", databaseMessage, { status: 500 });
    }

    return fail("INTERNAL_ERROR", "Telegram authentication is temporarily unavailable.", {
      status: 500,
    });
  }
}
