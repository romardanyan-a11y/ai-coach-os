import { ok } from "@/server/api/responses";
import { sendTelegramMessage } from "@/server/telegram/client";
import { parseTelegramUpdate, startMessageText, webAppKeyboard } from "@/server/telegram/messages";
import { env } from "@/server/env";

export const dynamic = "force-dynamic";

/**
 * Telegram bot webhook (TASK 11.1). Handles /start by sending a welcome with a
 * Mini App launch button. Always returns 200 so Telegram stops retrying.
 */
export async function POST(request: Request) {
  const update = await request.json().catch(() => null);
  const parsed = parseTelegramUpdate(update);

  if (parsed.type === "start") {
    const replyMarkup = env.APP_URL ? webAppKeyboard(env.APP_URL) : undefined;
    await sendTelegramMessage({
      chatId: parsed.chatId,
      text: startMessageText(),
      replyMarkup,
    });
  }

  return ok({ handled: parsed.type === "start" });
}
