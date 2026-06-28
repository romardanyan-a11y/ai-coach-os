import { z } from "zod";
import { fail, ok } from "@/server/api/responses";
import { env } from "@/server/env";
import { notifyTelegramUser, notifyTenantOwner } from "@/server/telegram/notifications";

export const dynamic = "force-dynamic";

const notifySchema = z
  .object({
    kind: z.enum(["payment_succeeded", "payment_failed", "workout_reminder", "report_ready"]),
    telegramUserId: z.string().trim().min(1).optional(),
    tenantId: z.string().uuid().optional(),
    params: z
      .object({
        planName: z.string().nullish(),
        periodEnd: z.string().nullish(),
        clientName: z.string().nullish(),
        scheduledAt: z.string().nullish(),
      })
      .optional(),
  })
  .refine((value) => value.telegramUserId || value.tenantId, {
    message: "telegramUserId or tenantId is required.",
  });

/**
 * Internal/job-triggered notification sender (TASK 11.3), guarded by the shared
 * cron secret rather than a user session.
 */
export async function POST(request: Request) {
  if (!env.CRON_SECRET) {
    return fail("INTERNAL_ERROR", "Notifications are not configured.", { status: 500 });
  }
  if (request.headers.get("x-cron-secret") !== env.CRON_SECRET) {
    return fail("UNAUTHORIZED", "Invalid cron secret.", { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const result = notifySchema.safeParse(body);
  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid notification payload.");
  }

  const { kind, telegramUserId, tenantId, params } = result.data;
  const delivered = telegramUserId
    ? await notifyTelegramUser(telegramUserId, kind, params ?? {})
    : await notifyTenantOwner(tenantId!, kind, params ?? {});

  return ok({ delivered });
}
