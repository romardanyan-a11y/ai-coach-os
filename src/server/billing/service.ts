import {
  DEFAULT_PLAN_CODE,
  PLAN_CATALOG,
  planDefinition,
  type EntitlementKey,
  type EntitlementValue,
} from "@/domain/billing/entitlements";
import { isActiveAt, type SubscriptionState } from "@/domain/billing/subscription";
import { prisma } from "@/server/db";
import { env } from "@/server/env";
import { YooKassaProvider } from "./yookassa";

export type ResolvedSubscription = {
  subscriptionId: string | null;
  state: SubscriptionState;
  isActive: boolean;
  /** Effective plan after considering whether the subscription is active. */
  effectivePlanCode: string;
};

const ACTIVE_STATUSES = new Set(["trialing", "active", "past_due", "manual"]);

/**
 * Resolves the tenant's current subscription into a domain SubscriptionState
 * and the effective plan (falls back to Free when nothing is active).
 */
export async function resolveTenantSubscription(
  tenantId: string,
  now = new Date(),
): Promise<ResolvedSubscription> {
  const subscription = await prisma.subscription.findFirst({
    where: { tenantId },
    orderBy: { createdAt: "desc" },
  });

  if (!subscription) {
    return {
      subscriptionId: null,
      state: {
        status: "expired",
        planCode: DEFAULT_PLAN_CODE,
        currentPeriodStart: null,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
      },
      isActive: false,
      effectivePlanCode: DEFAULT_PLAN_CODE,
    };
  }

  const state: SubscriptionState = {
    status: subscription.status,
    planCode: subscription.planCode,
    currentPeriodStart: subscription.currentPeriodStart,
    currentPeriodEnd: subscription.currentPeriodEnd,
    cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
  };

  const isActive = ACTIVE_STATUSES.has(subscription.status) && isActiveAt(state, now);

  return {
    subscriptionId: subscription.id,
    state,
    isActive,
    effectivePlanCode: isActive ? subscription.planCode : DEFAULT_PLAN_CODE,
  };
}

/**
 * Computes the effective entitlement map for a tenant: the plan catalog values
 * overlaid with any per-plan overrides stored in plan_entitlements.
 */
export async function getTenantEntitlements(tenantId: string, now = new Date()) {
  const resolved = await resolveTenantSubscription(tenantId, now);
  const base = planDefinition(resolved.effectivePlanCode).entitlements;
  const entitlements: Record<string, EntitlementValue> = { ...base };

  const plan = await prisma.plan.findUnique({
    where: { code: resolved.effectivePlanCode },
    include: { planEntitlements: true },
  });

  if (plan) {
    for (const entitlement of plan.planEntitlements) {
      entitlements[entitlement.key] = entitlement.value as EntitlementValue;
    }
  }

  return {
    planCode: resolved.effectivePlanCode,
    status: resolved.state.status,
    isActive: resolved.isActive,
    entitlements,
  };
}

export function entitlementOverridesFromMap(
  entitlements: Record<string, EntitlementValue>,
): Partial<Record<EntitlementKey, EntitlementValue>> {
  return entitlements as Partial<Record<EntitlementKey, EntitlementValue>>;
}

/** Builds a YooKassa provider from env, or null when billing is not configured. */
export function yookassaFromEnv(): YooKassaProvider | null {
  if (!env.YOOKASSA_SHOP_ID || !env.YOOKASSA_SECRET_KEY) {
    return null;
  }
  return new YooKassaProvider({
    shopId: env.YOOKASSA_SHOP_ID,
    secretKey: env.YOOKASSA_SECRET_KEY,
  });
}

export function planPriceMinor(
  planCode: string,
  interval: "monthly" | "yearly",
): number | null {
  const plan = PLAN_CATALOG[planDefinition(planCode).code];
  const rub = interval === "yearly" ? plan.priceYearlyRub : plan.priceMonthlyRub;
  return rub === null ? null : rub * 100;
}
