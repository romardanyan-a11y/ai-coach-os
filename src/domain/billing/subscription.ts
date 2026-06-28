import type { BillingEvent, BillingInterval } from "./provider";

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "cancelled"
  | "expired"
  | "manual";

export type SubscriptionState = {
  status: SubscriptionStatus;
  planCode: string;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
};

export function addInterval(from: Date, interval: BillingInterval): Date {
  const next = new Date(from.getTime());
  if (interval === "yearly") {
    next.setUTCFullYear(next.getUTCFullYear() + 1);
  } else {
    next.setUTCMonth(next.getUTCMonth() + 1);
  }
  return next;
}

export function isActiveAt(state: SubscriptionState, at: Date): boolean {
  if (state.status === "active" || state.status === "trialing" || state.status === "manual") {
    return !state.currentPeriodEnd || state.currentPeriodEnd.getTime() > at.getTime();
  }
  // past_due keeps access until the paid period actually ends.
  if (state.status === "past_due") {
    return Boolean(state.currentPeriodEnd && state.currentPeriodEnd.getTime() > at.getTime());
  }
  return false;
}

export type TransitionOptions = {
  now: Date;
  interval: BillingInterval;
  /** Plan code purchased; applied on successful payment. */
  planCode?: string;
};

/**
 * Pure subscription state machine. Maps a normalized BillingEvent onto the
 * next subscription state. Idempotency (not processing the same event twice)
 * is enforced at the persistence layer via the payment unique constraint;
 * this function is safe to apply but must not be relied on for dedup.
 */
export function applySubscriptionTransition(
  current: SubscriptionState,
  event: BillingEvent,
  options: TransitionOptions,
): SubscriptionState {
  const { now, interval } = options;

  switch (event.type) {
    case "payment_succeeded": {
      const renewing =
        current.status === "active" &&
        current.currentPeriodEnd !== null &&
        current.currentPeriodEnd.getTime() > now.getTime();
      const periodStart = renewing ? current.currentPeriodStart ?? now : now;
      const base = renewing ? current.currentPeriodEnd! : now;
      return {
        status: "active",
        planCode: options.planCode ?? current.planCode,
        currentPeriodStart: periodStart,
        currentPeriodEnd: addInterval(base, interval),
        cancelAtPeriodEnd: current.cancelAtPeriodEnd,
      };
    }
    case "payment_failed":
      // Keep paid access until the period ends; a renewal job retries.
      return { ...current, status: current.status === "active" ? "past_due" : current.status };
    case "refund_succeeded":
      return { ...current, status: "cancelled" };
    case "payment_canceled":
    case "payment_pending":
    case "unknown":
    default:
      return current;
  }
}

/** Coach requests cancellation: keep access until the current period ends. */
export function requestCancelAtPeriodEnd(current: SubscriptionState): SubscriptionState {
  return { ...current, cancelAtPeriodEnd: true };
}

/** Renewal/expiry job: expire a subscription whose paid period has elapsed. */
export function expireIfPeriodEnded(current: SubscriptionState, now: Date): SubscriptionState {
  if (!current.currentPeriodEnd) return current;
  if (current.currentPeriodEnd.getTime() > now.getTime()) return current;
  if (current.cancelAtPeriodEnd && current.status !== "expired") {
    return { ...current, status: "expired" };
  }
  if (current.status === "past_due") {
    return { ...current, status: "expired" };
  }
  return current;
}
