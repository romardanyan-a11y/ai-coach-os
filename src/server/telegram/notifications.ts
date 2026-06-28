import { prisma } from "@/server/db";
import { sendTelegramMessage } from "./client";
import { notificationText, type NotificationKind, type NotificationParams } from "./messages";

/**
 * Sends a notification to a Telegram user. For private chats the chat id is the
 * user's numeric Telegram id. Best-effort: returns false instead of throwing.
 */
export async function notifyTelegramUser(
  telegramUserId: string | null | undefined,
  kind: NotificationKind,
  params: NotificationParams = {},
): Promise<boolean> {
  if (!telegramUserId) return false;
  const chatId = Number(telegramUserId);
  if (!Number.isFinite(chatId)) return false;
  return sendTelegramMessage({ chatId, text: notificationText(kind, params) });
}

/** Notifies the active owner of a tenant, if they have a linked Telegram account. */
export async function notifyTenantOwner(
  tenantId: string,
  kind: NotificationKind,
  params: NotificationParams = {},
): Promise<boolean> {
  try {
    const membership = await prisma.tenantMembership.findFirst({
      where: { tenantId, role: "owner", status: "active" },
      include: { user: true },
    });
    return notifyTelegramUser(membership?.user.telegramUserId, kind, params);
  } catch (error) {
    console.error("notifyTenantOwner failed", error);
    return false;
  }
}
