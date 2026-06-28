/**
 * Pure Telegram message helpers: update parsing, the /start welcome and
 * Mini App launch button, and notification text builders (TASK 11.1 / 11.3).
 * Kept side-effect free so they are fully unit testable; the HTTP send lives
 * in client.ts.
 */

export type TelegramInlineKeyboard = {
  inline_keyboard: Array<Array<Record<string, unknown>>>;
};

export type ParsedTelegramUpdate =
  | { type: "start"; chatId: number; telegramUserId: string; startParam: string | null; languageCode: string | null }
  | { type: "message"; chatId: number; telegramUserId: string; text: string }
  | { type: "callback"; chatId: number | null; telegramUserId: string; data: string }
  | { type: "other" };

export function parseTelegramUpdate(update: unknown): ParsedTelegramUpdate {
  if (!update || typeof update !== "object") return { type: "other" };
  const body = update as Record<string, unknown>;

  const callback = body.callback_query as Record<string, unknown> | undefined;
  if (callback) {
    const from = callback.from as Record<string, unknown> | undefined;
    const message = callback.message as Record<string, unknown> | undefined;
    const chat = message?.chat as Record<string, unknown> | undefined;
    return {
      type: "callback",
      chatId: typeof chat?.id === "number" ? chat.id : null,
      telegramUserId: from && from.id !== undefined ? String(from.id) : "",
      data: typeof callback.data === "string" ? callback.data : "",
    };
  }

  const message = body.message as Record<string, unknown> | undefined;
  if (message) {
    const chat = message.chat as Record<string, unknown> | undefined;
    const from = message.from as Record<string, unknown> | undefined;
    const text = typeof message.text === "string" ? message.text : "";
    const chatId = typeof chat?.id === "number" ? chat.id : null;
    const telegramUserId = from && from.id !== undefined ? String(from.id) : "";

    if (chatId !== null && text.startsWith("/start")) {
      const startParam = text.slice("/start".length).trim();
      return {
        type: "start",
        chatId,
        telegramUserId,
        startParam: startParam.length > 0 ? startParam : null,
        languageCode: typeof from?.language_code === "string" ? from.language_code : null,
      };
    }

    if (chatId !== null) {
      return { type: "message", chatId, telegramUserId, text };
    }
  }

  return { type: "other" };
}

export function webAppKeyboard(appUrl: string, label = "Открыть AI Coach"): TelegramInlineKeyboard {
  return {
    inline_keyboard: [[{ text: label, web_app: { url: appUrl } }]],
  };
}

export function startMessageText(firstName?: string | null): string {
  const greeting = firstName ? `Привет, ${firstName}!` : "Привет!";
  return [
    greeting,
    "",
    "Это AI Coach OS — помощник тренера: клиенты, тренировки, разбор записей и генерация программ.",
    "Нажмите кнопку ниже, чтобы открыть приложение.",
  ].join("\n");
}

export type NotificationKind =
  | "payment_succeeded"
  | "payment_failed"
  | "workout_reminder"
  | "report_ready";

export type NotificationParams = {
  planName?: string | null;
  periodEnd?: string | null;
  clientName?: string | null;
  scheduledAt?: string | null;
};

export function notificationText(kind: NotificationKind, params: NotificationParams = {}): string {
  switch (kind) {
    case "payment_succeeded": {
      const plan = params.planName ? ` «${params.planName}»` : "";
      const until = params.periodEnd ? ` Действует до ${formatDate(params.periodEnd)}.` : "";
      return `✅ Оплата прошла. Подписка${plan} активна.${until}`;
    }
    case "payment_failed":
      return "⚠️ Не удалось списать оплату по подписке. Проверьте способ оплаты — мы повторим попытку.";
    case "workout_reminder": {
      const who = params.clientName ? ` с клиентом ${params.clientName}` : "";
      const when = params.scheduledAt ? ` в ${formatTime(params.scheduledAt)}` : "";
      return `🏋️ Напоминание о тренировке${who}${when}.`;
    }
    case "report_ready": {
      const who = params.clientName ? ` по клиенту ${params.clientName}` : "";
      return `📊 Отчёт${who} готов. Откройте приложение, чтобы посмотреть.`;
    }
    default:
      return "Уведомление от AI Coach OS.";
  }
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().slice(0, 10);
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().slice(0, 16).replace("T", " ");
}
