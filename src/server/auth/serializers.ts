import type { Tenant, User } from "@prisma/client";

export function serializeUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    telegramUserId: user.telegramUserId,
    telegramUsername: user.telegramUsername,
  };
}

export function serializeTenant(tenant: Tenant) {
  return {
    id: tenant.id,
    name: tenant.name,
    type: tenant.type,
  };
}
