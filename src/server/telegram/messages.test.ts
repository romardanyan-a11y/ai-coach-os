import { describe, expect, it } from "vitest";
import {
  notificationText,
  parseTelegramUpdate,
  startMessageText,
  webAppKeyboard,
} from "./messages";

describe("parseTelegramUpdate", () => {
  it("recognizes /start with a deep-link param", () => {
    const parsed = parseTelegramUpdate({
      message: {
        chat: { id: 555 },
        from: { id: 42, language_code: "ru" },
        text: "/start invite_abc",
      },
    });
    expect(parsed).toEqual({
      type: "start",
      chatId: 555,
      telegramUserId: "42",
      startParam: "invite_abc",
      languageCode: "ru",
    });
  });

  it("treats a bare /start as start with no param", () => {
    const parsed = parseTelegramUpdate({
      message: { chat: { id: 1 }, from: { id: 2 }, text: "/start" },
    });
    expect(parsed.type).toBe("start");
    if (parsed.type === "start") expect(parsed.startParam).toBeNull();
  });

  it("parses plain messages and callback queries", () => {
    expect(
      parseTelegramUpdate({ message: { chat: { id: 7 }, from: { id: 9 }, text: "привет" } }).type,
    ).toBe("message");
    const cb = parseTelegramUpdate({
      callback_query: { from: { id: 9 }, message: { chat: { id: 7 } }, data: "open" },
    });
    expect(cb).toMatchObject({ type: "callback", chatId: 7, data: "open" });
  });

  it("returns other for unknown payloads", () => {
    expect(parseTelegramUpdate(null).type).toBe("other");
    expect(parseTelegramUpdate({ edited_message: {} }).type).toBe("other");
  });
});

describe("startMessageText and webAppKeyboard", () => {
  it("greets by name when provided", () => {
    expect(startMessageText("Иван")).toContain("Иван");
    expect(startMessageText()).toContain("Привет");
  });

  it("builds a web_app inline button with the app url", () => {
    const keyboard = webAppKeyboard("https://app.example.com");
    expect(keyboard.inline_keyboard[0][0]).toMatchObject({
      web_app: { url: "https://app.example.com" },
    });
  });
});

describe("notificationText", () => {
  it("includes plan and period for a successful payment", () => {
    const text = notificationText("payment_succeeded", {
      planName: "Pro",
      periodEnd: "2026-07-28T00:00:00.000Z",
    });
    expect(text).toContain("Pro");
    expect(text).toContain("2026-07-28");
  });

  it("warns on payment failure", () => {
    expect(notificationText("payment_failed")).toContain("⚠️");
  });

  it("builds workout reminder and report ready text", () => {
    expect(notificationText("workout_reminder", { clientName: "Пётр" })).toContain("Пётр");
    expect(notificationText("report_ready", { clientName: "Пётр" })).toContain("Отчёт");
  });
});
