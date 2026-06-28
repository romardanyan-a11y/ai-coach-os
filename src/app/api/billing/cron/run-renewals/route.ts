import { fail, ok } from "@/server/api/responses";
import { runRenewals } from "@/server/billing/renewal-runner";
import { env } from "@/server/env";

export const dynamic = "force-dynamic";

/**
 * Cron entrypoint for recurring billing (TASK 10.4). Triggered daily by a
 * scheduler. Accepts both the Vercel Cron convention
 * (`Authorization: Bearer <CRON_SECRET>`, GET) and a plain
 * `x-cron-secret: <CRON_SECRET>` header (POST), so it works on Vercel out of
 * the box or with any external cron.
 */
async function handle(request: Request) {
  if (!env.CRON_SECRET) {
    return fail("INTERNAL_ERROR", "Cron is not configured.", { status: 500 });
  }

  const bearer = request.headers.get("authorization");
  const headerSecret = request.headers.get("x-cron-secret");
  const authorized =
    headerSecret === env.CRON_SECRET || bearer === `Bearer ${env.CRON_SECRET}`;

  if (!authorized) {
    return fail("UNAUTHORIZED", "Invalid cron secret.", { status: 401 });
  }

  const summary = await runRenewals();
  return ok({ summary });
}

export const GET = handle;
export const POST = handle;
