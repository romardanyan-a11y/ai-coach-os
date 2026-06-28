import {
  checkUsage,
  isFeatureEnabled,
  type EntitlementKey,
  type UsageCheck,
} from "@/domain/billing/entitlements";
import { fail } from "@/server/api/responses";
import { getTenantEntitlements } from "./service";

/**
 * Checks a numeric usage entitlement (e.g. max_clients, monthly AI limits)
 * against the tenant's current usage, using the effective entitlement map
 * (plan catalog + DB overrides).
 */
export async function checkUsageEntitlement(
  tenantId: string,
  key: EntitlementKey,
  currentUsage: number,
): Promise<UsageCheck & { planCode: string }> {
  const { planCode, entitlements } = await getTenantEntitlements(tenantId);
  const result = checkUsage(planCode, key, currentUsage, entitlements);
  return { ...result, planCode };
}

/** Whether a boolean feature is enabled for the tenant's effective plan. */
export async function hasFeature(
  tenantId: string,
  key: EntitlementKey,
): Promise<boolean> {
  const { planCode, entitlements } = await getTenantEntitlements(tenantId);
  return isFeatureEnabled(planCode, key, entitlements);
}

/** Standard 403 response when an entitlement limit is reached. */
export function entitlementBlockedResponse(message: string) {
  return fail("FORBIDDEN", message, { status: 403 });
}

/** UTC start of the current calendar month — the window for monthly limits. */
export function startOfMonthUtc(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}
