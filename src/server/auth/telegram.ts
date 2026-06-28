import { createHmac, timingSafeEqual } from "node:crypto";

export type TelegramUser = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  photoUrl: string | null;
  languageCode: string | null;
};

export type TelegramVerifyFailure =
  | "malformed"
  | "missing_hash"
  | "invalid_hash"
  | "missing_user"
  | "expired";

export type TelegramVerifyResult =
  | { ok: true; user: TelegramUser; authDate: Date }
  | { ok: false; reason: TelegramVerifyFailure };

const DEFAULT_MAX_AGE_SECONDS = 60 * 60 * 24; // 24h

/**
 * Validates Telegram Mini App `initData` per
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 *
 * Pure and dependency-free so it can be unit tested with a fixed bot token.
 */
export function verifyTelegramInitData(
  initData: string,
  botToken: string,
  options: { maxAgeSeconds?: number; now?: Date } = {},
): TelegramVerifyResult {
  const maxAgeSeconds = options.maxAgeSeconds ?? DEFAULT_MAX_AGE_SECONDS;
  const now = options.now ?? new Date();

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(initData);
  } catch {
    return { ok: false, reason: "malformed" };
  }

  const hash = params.get("hash");
  if (!hash) {
    return { ok: false, reason: "missing_hash" };
  }

  // data_check_string: every field except `hash`, sorted by key, joined with \n.
  const dataCheckString = [...params.entries()]
    .filter(([key]) => key !== "hash")
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join("\n");

  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const computedHash = createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest("hex");

  if (!safeHexEqual(computedHash, hash)) {
    return { ok: false, reason: "invalid_hash" };
  }

  const authDateRaw = params.get("auth_date");
  const authDateSeconds = authDateRaw ? Number(authDateRaw) : NaN;
  if (Number.isFinite(authDateSeconds)) {
    const ageSeconds = now.getTime() / 1000 - authDateSeconds;
    if (ageSeconds > maxAgeSeconds) {
      return { ok: false, reason: "expired" };
    }
  }

  const userRaw = params.get("user");
  if (!userRaw) {
    return { ok: false, reason: "missing_user" };
  }

  const user = parseTelegramUser(userRaw);
  if (!user) {
    return { ok: false, reason: "missing_user" };
  }

  return {
    ok: true,
    user,
    authDate: Number.isFinite(authDateSeconds)
      ? new Date(authDateSeconds * 1000)
      : now,
  };
}

export function telegramDisplayName(user: TelegramUser): string {
  const fromName = [user.firstName, user.lastName]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ")
    .trim();

  if (fromName) return fromName;
  if (user.username) return user.username;
  return `Coach ${user.id}`;
}

function parseTelegramUser(raw: string): TelegramUser | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (typeof parsed !== "object" || parsed === null) {
    return null;
  }

  const record = parsed as Record<string, unknown>;
  const id = record.id;
  if (typeof id !== "number" && typeof id !== "string") {
    return null;
  }

  return {
    id: String(id),
    firstName: asString(record.first_name),
    lastName: asString(record.last_name),
    username: asString(record.username),
    photoUrl: asString(record.photo_url),
    languageCode: asString(record.language_code),
  };
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function safeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  try {
    return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}
