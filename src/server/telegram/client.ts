import { env } from "@/server/env";
import type { TelegramInlineKeyboard } from "./messages";

const TELEGRAM_API_BASE = "https://api.telegram.org";

export type SendMessageInput = {
  chatId: number | string;
  text: string;
  replyMarkup?: TelegramInlineKeyboard;
  token?: string;
  timeoutMs?: number;
};

/**
 * Best-effort Telegram Bot API sendMessage. Returns whether the message was
 * accepted; never throws, so notifications can't break the calling flow.
 */
export async function sendTelegramMessage({
  chatId,
  text,
  replyMarkup,
  token = env.TELEGRAM_BOT_TOKEN,
  timeoutMs = 8_000,
}: SendMessageInput): Promise<boolean> {
  if (!token) return false;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${TELEGRAM_API_BASE}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      }),
      signal: controller.signal,
    });
    return response.ok;
  } catch (error) {
    console.error("Telegram sendMessage failed", error);
    return false;
  } finally {
    clearTimeout(timeoutId);
  }
}
