import { fail, ok } from "@/server/api/responses";
import { runRenewals } from "@/server/billing/renewal-runner";
import { env } from "@/server/env";

export const dynamic = "force-dynamic";

/**
 * Cron entrypoint for recurring billing (TASK 10.4). Schedule an external
 * scheduler to POST here daily with the shared secret in `x-cron-secret`.
 */
export async function POST(request: Request) {
  if (!env.CRON_SECRET) {
    return fail("INTERNAL_ERROR", "Cron is not configured.", { status: 500 });
  }

  const provided = request.headers.get("x-cron-secret");
  if (provided !== env.CRON_SECRET) {
    return fail("UNAUTHORIZED", "Invalid cron secret.", { status: 401 });
  }

  const summary = await runRenewals();
  return ok({ summary });
}
