import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";
import { env } from "@/server/env";
import { prisma } from "@/server/db";

export const SESSION_COOKIE_NAME = "ai_coach_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

const secret = new TextEncoder().encode(env.SESSION_SECRET);

export type SessionPayload = {
  userId: string;
  tenantId: string;
  role: string;
};

export async function createSessionToken(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secret);
}

export async function setSessionCookie(payload: SessionPayload) {
  const token = await createSessionToken(payload);
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function readSessionPayload(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, secret);

    if (
      typeof payload.userId !== "string" ||
      typeof payload.tenantId !== "string" ||
      typeof payload.role !== "string"
    ) {
      return null;
    }

    return {
      userId: payload.userId,
      tenantId: payload.tenantId,
      role: payload.role,
    };
  } catch {
    return null;
  }
}

export async function getCurrentSession() {
  const payload = await readSessionPayload();

  if (!payload) {
    return null;
  }

  const membership = await prisma.tenantMembership.findFirst({
    where: {
      tenantId: payload.tenantId,
      userId: payload.userId,
      status: "active",
    },
    include: {
      tenant: true,
      user: true,
    },
  });

  if (!membership) {
    return null;
  }

  return {
    user: membership.user,
    tenant: membership.tenant,
    role: membership.role,
  };
}
