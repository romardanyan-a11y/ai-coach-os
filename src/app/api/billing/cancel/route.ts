import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { resolveTenantSubscription } from "@/server/billing/service";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

export async function POST() {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const tenantId = auth.session.tenant.id;
  const resolved = await resolveTenantSubscription(tenantId);

  if (!resolved.subscriptionId || !resolved.isActive) {
    return fail("BAD_REQUEST", "No active subscription to cancel.");
  }

  // Keep access until the paid period ends; the renewal job stops auto-charges.
  const updated = await prisma.subscription.update({
    where: { id: resolved.subscriptionId },
    data: { cancelAtPeriodEnd: true },
  });

  return ok({
    planCode: updated.planCode,
    status: updated.status,
    cancelAtPeriodEnd: updated.cancelAtPeriodEnd,
    currentPeriodEnd: updated.currentPeriodEnd?.toISOString() ?? null,
  });
}
