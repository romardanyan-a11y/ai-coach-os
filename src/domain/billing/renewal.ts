import type { BillingInterval } from "./provider";
import type { SubscriptionState } from "./subscription";

/**
 * Subscription renewal planning (TASK 10.4). Pure: given the subscriptions due
 * for processing it decides whether to charge a renewal or expire them. The
 * actual provider charge and DB writes happen in the server runner; webhooks
 * then confirm the charge and extend the period.
 */

const DAY_MS = 86_400_000;
const DEFAULT_GRACE_DAYS = 3;

/** Infers monthly vs yearly from the length of the current paid period. */
export function inferInterval(
  start: Date | null,
  end: Date | null,
): BillingInterval {
  if (!start || !end) return "monthly";
  const days = (end.getTime() - start.getTime()) / DAY_MS;
  return days > 300 ? "yearly" : "monthly";
}

export type RenewalCandidate = {
  subscriptionId: string;
  tenantId: string;
  state: SubscriptionState;
  hasPaymentMethod: boolean;
};

export type RenewalAction =
  | {
      type: "charge";
      subscriptionId: string;
      tenantId: string;
      planCode: string;
      interval: BillingInterval;
      periodEnd: Date;
    }
  | {
      type: "expire";
      subscriptionId: string;
      reason: "cancelled" | "no_payment_method" | "past_due_grace";
    };

export type PlanRenewalsOptions = {
  now: Date;
  graceDays?: number;
};

export function planRenewals(
  candidates: RenewalCandidate[],
  options: PlanRenewalsOptions,
): RenewalAction[] {
  const { now } = options;
  const graceMs = (options.graceDays ?? DEFAULT_GRACE_DAYS) * DAY_MS;
  const actions: RenewalAction[] = [];

  for (const candidate of candidates) {
    const { state } = candidate;
    const periodEnd = state.currentPeriodEnd;

    // Nothing to do until the paid period has actually elapsed.
    if (!periodEnd || periodEnd.getTime() > now.getTime()) continue;

    // Coach asked to cancel: let it expire at period end, never recharge.
    if (state.cancelAtPeriodEnd) {
      actions.push({ type: "expire", subscriptionId: candidate.subscriptionId, reason: "cancelled" });
      continue;
    }

    // Past the grace window after a failed charge: give up and expire.
    if (state.status === "past_due" && periodEnd.getTime() + graceMs <= now.getTime()) {
      actions.push({
        type: "expire",
        subscriptionId: candidate.subscriptionId,
        reason: "past_due_grace",
      });
      continue;
    }

    if (state.status !== "active" && state.status !== "past_due") continue;

    // Can't auto-renew without a saved payment method.
    if (!candidate.hasPaymentMethod) {
      actions.push({
        type: "expire",
        subscriptionId: candidate.subscriptionId,
        reason: "no_payment_method",
      });
      continue;
    }

    actions.push({
      type: "charge",
      subscriptionId: candidate.subscriptionId,
      tenantId: candidate.tenantId,
      planCode: state.planCode,
      interval: inferInterval(state.currentPeriodStart, periodEnd),
      periodEnd,
    });
  }

  return actions;
}

/** Deterministic idempotence key so re-running the cron never double-charges. */
export function renewalIdempotenceKey(subscriptionId: string, periodEnd: Date): string {
  return `renewal:${subscriptionId}:${periodEnd.toISOString()}`;
}
