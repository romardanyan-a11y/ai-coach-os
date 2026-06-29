/**
 * Dependency-free client telemetry (TASK 12.3 / 12.4).
 *
 * Analytics go to PostHog's capture endpoint; errors additionally go to Sentry
 * via the envelope endpoint. Everything is gated on public env vars and is a
 * no-op when they are absent, so the app runs fine without any keys.
 */

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://eu.i.posthog.com";
const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;

const ANON_KEY = "coach_distinct_id";

function distinctId(): string {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return "server";
  let id = localStorage.getItem(ANON_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(ANON_KEY, id);
  }
  return id;
}

export function track(event: string, properties: Record<string, unknown> = {}): void {
  if (!POSTHOG_KEY || typeof window === "undefined") return;
  try {
    fetch(`${POSTHOG_HOST.replace(/\/$/, "")}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        api_key: POSTHOG_KEY,
        event,
        distinct_id: distinctId(),
        properties: { $current_url: window.location.href, ...properties },
      }),
    }).catch(() => {});
  } catch {
    // Telemetry must never break the app.
  }
}

export function identify(userId: string, traits: Record<string, unknown> = {}): void {
  if (typeof localStorage !== "undefined" && userId) {
    localStorage.setItem(ANON_KEY, userId);
  }
  track("$identify", { $set: traits });
}

export function captureError(error: unknown, context: Record<string, unknown> = {}): void {
  const name = error instanceof Error ? error.name : "Error";
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;

  track("$exception", { name, message, ...context });
  sendToSentry(name, message, stack, context);
}

function sendToSentry(
  name: string,
  message: string,
  stack: string | undefined,
  context: Record<string, unknown>,
): void {
  if (!SENTRY_DSN || typeof window === "undefined") return;
  try {
    const dsn = new URL(SENTRY_DSN);
    const publicKey = dsn.username;
    const projectId = dsn.pathname.replace(/^\//, "");
    if (!publicKey || !projectId) return;

    const ingestUrl = `${dsn.protocol}//${dsn.host}/api/${projectId}/envelope/?sentry_key=${publicKey}&sentry_version=7`;
    const eventId = crypto.randomUUID().replace(/-/g, "");
    const sentAt = new Date().toISOString();
    const event = {
      event_id: eventId,
      timestamp: Date.now() / 1000,
      platform: "javascript",
      level: "error",
      exception: { values: [{ type: name, value: message }] },
      extra: { stack, ...context },
    };
    const envelope = `${JSON.stringify({ event_id: eventId, sent_at: sentAt })}\n${JSON.stringify({ type: "event" })}\n${JSON.stringify(event)}\n`;

    fetch(ingestUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-sentry-envelope" },
      keepalive: true,
      body: envelope,
    }).catch(() => {});
  } catch {
    // ignore malformed DSN
  }
}
