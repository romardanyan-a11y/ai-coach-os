import { ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { getTenantEntitlements, resolveTenantSubscription } from "@/server/billing/service";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const tenantId = auth.session.tenant.id;
  const [resolved, entitlements] = await Promise.all([
    resolveTenantSubscription(tenantId),
    getTenantEntitlements(tenantId),
  ]);

  return ok({
    subscription: {
      planCode: resolved.state.planCode,
      status: resolved.state.status,
      isActive: resolved.isActive,
      currentPeriodStart: resolved.state.currentPeriodStart?.toISOString() ?? null,
      currentPeriodEnd: resolved.state.currentPeriodEnd?.toISOString() ?? null,
      cancelAtPeriodEnd: resolved.state.cancelAtPeriodEnd,
    },
    effectivePlanCode: entitlements.planCode,
    entitlements: entitlements.entitlements,
  });
}
