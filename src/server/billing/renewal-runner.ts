import { planRenewals, renewalIdempotenceKey, type RenewalCandidate } from "@/domain/billing/renewal";
import type { SubscriptionState } from "@/domain/billing/subscription";
import { prisma } from "@/server/db";
import { planPriceMinor, yookassaFromEnv } from "./service";

const CURRENCY = "RUB";

export type RenewalSummary = {
  due: number;
  charged: number;
  expired: number;
  skipped: number;
  errors: number;
};

/**
 * Processes subscriptions whose paid period has elapsed: initiates auto-charges
 * via the saved payment method (the webhook then confirms and extends the
 * period) and expires subscriptions that cannot or should not renew.
 */
export async function runRenewals(now = new Date()): Promise<RenewalSummary> {
  const dueSubscriptions = await prisma.subscription.findMany({
    where: {
      status: { in: ["active", "past_due"] },
      currentPeriodEnd: { lte: now },
    },
  });

  const summary: RenewalSummary = {
    due: dueSubscriptions.length,
    charged: 0,
    expired: 0,
    skipped: 0,
    errors: 0,
  };

  if (dueSubscriptions.length === 0) return summary;

  const tenantIds = [...new Set(dueSubscriptions.map((s) => s.tenantId))];
  const paymentMethods = await prisma.paymentMethod.findMany({
    where: { tenantId: { in: tenantIds }, status: "active" },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
  const methodByTenant = new Map<string, (typeof paymentMethods)[number]>();
  for (const method of paymentMethods) {
    if (!methodByTenant.has(method.tenantId)) methodByTenant.set(method.tenantId, method);
  }

  const candidates: RenewalCandidate[] = dueSubscriptions.map((subscription) => ({
    subscriptionId: subscription.id,
    tenantId: subscription.tenantId,
    state: {
      status: subscription.status,
      planCode: subscription.planCode,
      currentPeriodStart: subscription.currentPeriodStart,
      currentPeriodEnd: subscription.currentPeriodEnd,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
    } satisfies SubscriptionState,
    hasPaymentMethod: methodByTenant.has(subscription.tenantId),
  }));

  const provider = yookassaFromEnv();
  const actions = planRenewals(candidates, { now });

  for (const action of actions) {
    try {
      if (action.type === "expire") {
        await prisma.subscription.update({
          where: { id: action.subscriptionId },
          data: { status: "expired" },
        });
        summary.expired += 1;
        continue;
      }

      const amountMinor = planPriceMinor(action.planCode, action.interval);
      const method = methodByTenant.get(action.tenantId);
      if (!provider || amountMinor === null || amountMinor <= 0 || !method) {
        summary.skipped += 1;
        continue;
      }

      const payment = await provider.createRecurringPayment({
        tenantId: action.tenantId,
        providerPaymentMethodId: method.providerPaymentMethodId,
        amountMinor,
        currency: CURRENCY,
        description: `AI Coach OS — renewal ${action.planCode} (${action.interval})`,
        idempotenceKey: renewalIdempotenceKey(action.subscriptionId, action.periodEnd),
      });

      // Record the pending charge; the webhook confirms success/failure and
      // extends or downgrades the subscription.
      await prisma.payment.create({
        data: {
          tenantId: action.tenantId,
          subscriptionId: action.subscriptionId,
          provider: "yookassa",
          providerPaymentId: payment.providerPaymentId,
          amountMinor,
          currency: CURRENCY,
          status: payment.status,
          description: `renewal ${action.planCode}`,
        },
      });
      summary.charged += 1;
    } catch (error) {
      console.error("Renewal action failed", action, error);
      summary.errors += 1;
    }
  }

  return summary;
}
