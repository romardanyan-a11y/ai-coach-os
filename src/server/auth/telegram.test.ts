import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { telegramDisplayName, verifyTelegramInitData } from "./telegram";

const BOT_TOKEN = "123456:test-bot-token";

function signInitData(fields: Record<string, string>, botToken = BOT_TOKEN): string {
  const dataCheckString = Object.keys(fields)
    .sort()
    .map((key) => `${key}=${fields[key]}`)
    .join("\n");
  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

  const params = new URLSearchParams(fields);
  params.set("hash", hash);
  return params.toString();
}

const userJson = JSON.stringify({
  id: 9876543,
  first_name: "Иван",
  last_name: "Петров",
  username: "ivan_coach",
  language_code: "ru",
});

describe("verifyTelegramInitData", () => {
  it("accepts a correctly signed payload and parses the user", () => {
    const initData = signInitData({
      user: userJson,
      auth_date: String(Math.floor(Date.now() / 1000)),
      query_id: "AAH",
    });

    const result = verifyTelegramInitData(initData, BOT_TOKEN);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.user.id).toBe("9876543");
    expect(result.user.firstName).toBe("Иван");
    expect(result.user.username).toBe("ivan_coach");
    expect(result.user.languageCode).toBe("ru");
  });

  it("rejects a tampered payload", () => {
    const initData = signInitData({
      user: userJson,
      auth_date: String(Math.floor(Date.now() / 1000)),
    });
    // Swap the user for a different one while keeping the original signature.
    const params = new URLSearchParams(initData);
    params.set("user", JSON.stringify({ id: 1, first_name: "Hacker" }));
    const tampered = params.toString();

    const result = verifyTelegramInitData(tampered, BOT_TOKEN);
    expect(result).toEqual({ ok: false, reason: "invalid_hash" });
  });

  it("rejects a payload signed with a different bot token", () => {
    const initData = signInitData(
      { user: userJson, auth_date: String(Math.floor(Date.now() / 1000)) },
      "999:other-token",
    );

    const result = verifyTelegramInitData(initData, BOT_TOKEN);
    expect(result).toEqual({ ok: false, reason: "invalid_hash" });
  });

  it("reports a missing hash", () => {
    const params = new URLSearchParams({ user: userJson, auth_date: "1700000000" });
    const result = verifyTelegramInitData(params.toString(), BOT_TOKEN);
    expect(result).toEqual({ ok: false, reason: "missing_hash" });
  });

  it("rejects a stale auth_date", () => {
    const oldAuthDate = String(Math.floor(Date.now() / 1000) - 60 * 60 * 48);
    const initData = signInitData({ user: userJson, auth_date: oldAuthDate });

    const result = verifyTelegramInitData(initData, BOT_TOKEN, { maxAgeSeconds: 3600 });
    expect(result).toEqual({ ok: false, reason: "expired" });
  });

  it("reports a missing user field even when correctly signed", () => {
    const initData = signInitData({ auth_date: String(Math.floor(Date.now() / 1000)) });
    const result = verifyTelegramInitData(initData, BOT_TOKEN);
    expect(result).toEqual({ ok: false, reason: "missing_user" });
  });
});

describe("telegramDisplayName", () => {
  const base = {
    id: "1",
    firstName: null,
    lastName: null,
    username: null,
    photoUrl: null,
    languageCode: null,
  };

  it("prefers first + last name", () => {
    expect(telegramDisplayName({ ...base, firstName: "Иван", lastName: "Петров" })).toBe(
      "Иван Петров",
    );
  });

  it("falls back to username, then to id", () => {
    expect(telegramDisplayName({ ...base, username: "ivan_coach" })).toBe("ivan_coach");
    expect(telegramDisplayName(base)).toBe("Coach 1");
  });
});
