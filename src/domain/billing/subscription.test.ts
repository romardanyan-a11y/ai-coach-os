import { describe, expect, it } from "vitest";
import type { BillingEvent } from "./provider";
import {
  addInterval,
  applySubscriptionTransition,
  expireIfPeriodEnded,
  isActiveAt,
  requestCancelAtPeriodEnd,
  type SubscriptionState,
} from "./subscription";

const NOW = new Date("2026-06-28T00:00:00.000Z");

function event(overrides: Partial<BillingEvent>): BillingEvent {
  return {
    type: "payment_succeeded",
    provider: "yookassa",
    providerPaymentId: "pay_1",
    amountMinor: 149000,
    currency: "RUB",
    paidAt: NOW,
    providerPaymentMethodId: null,
    rawEventId: "evt_1",
    metadata: null,
    ...overrides,
  };
}

const freshFree: SubscriptionState = {
  status: "expired",
  planCode: "free",
  currentPeriodStart: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
};

describe("addInterval", () => {
  it("advances by a month or a year", () => {
    expect(addInterval(NOW, "monthly").toISOString()).toBe("2026-07-28T00:00:00.000Z");
    expect(addInterval(NOW, "yearly").toISOString()).toBe("2027-06-28T00:00:00.000Z");
  });
});

describe("applySubscriptionTransition", () => {
  it("activates a new subscription on successful payment", () => {
    const next = applySubscriptionTransition(freshFree, event({}), {
      now: NOW,
      interval: "monthly",
      planCode: "pro",
    });
    expect(next.status).toBe("active");
    expect(next.planCode).toBe("pro");
    expect(next.currentPeriodStart).toEqual(NOW);
    expect(next.currentPeriodEnd).toEqual(addInterval(NOW, "monthly"));
  });

  it("extends the period from the existing end when renewing while active", () => {
    const periodEnd = new Date("2026-07-28T00:00:00.000Z");
    const active: SubscriptionState = {
      status: "active",
      planCode: "pro",
      currentPeriodStart: NOW,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: false,
    };
    const next = applySubscriptionTransition(active, event({}), {
      now: NOW,
      interval: "monthly",
      planCode: "pro",
    });
    expect(next.currentPeriodStart).toEqual(NOW);
    expect(next.currentPeriodEnd).toEqual(addInterval(periodEnd, "monthly"));
  });

  it("marks an active subscription past_due on payment failure", () => {
    const active: SubscriptionState = { ...freshFree, status: "active", planCode: "pro" };
    const next = applySubscriptionTransition(active, event({ type: "payment_failed" }), {
      now: NOW,
      interval: "monthly",
    });
    expect(next.status).toBe("past_due");
  });

  it("cancels on refund and ignores pending/canceled events", () => {
    const active: SubscriptionState = { ...freshFree, status: "active", planCode: "pro" };
    expect(
      applySubscriptionTransition(active, event({ type: "refund_succeeded" }), {
        now: NOW,
        interval: "monthly",
      }).status,
    ).toBe("cancelled");
    expect(
      applySubscriptionTransition(active, event({ type: "payment_pending" }), {
        now: NOW,
        interval: "monthly",
      }),
    ).toEqual(active);
  });
});

describe("isActiveAt", () => {
  it("is active within the paid period and inactive after", () => {
    const state: SubscriptionState = {
      status: "active",
      planCode: "pro",
      currentPeriodStart: NOW,
      currentPeriodEnd: addInterval(NOW, "monthly"),
      cancelAtPeriodEnd: false,
    };
    expect(isActiveAt(state, NOW)).toBe(true);
    expect(isActiveAt(state, new Date("2026-08-01T00:00:00.000Z"))).toBe(false);
  });

  it("keeps past_due active only until period end", () => {
    const state: SubscriptionState = {
      status: "past_due",
      planCode: "pro",
      currentPeriodStart: NOW,
      currentPeriodEnd: addInterval(NOW, "monthly"),
      cancelAtPeriodEnd: false,
    };
    expect(isActiveAt(state, NOW)).toBe(true);
    expect(isActiveAt(state, new Date("2026-09-01T00:00:00.000Z"))).toBe(false);
  });
});

describe("cancellation and expiry", () => {
  it("requestCancelAtPeriodEnd keeps access flag-only", () => {
    const state: SubscriptionState = { ...freshFree, status: "active" };
    const next = requestCancelAtPeriodEnd(state);
    expect(next.cancelAtPeriodEnd).toBe(true);
    expect(next.status).toBe("active");
  });

  it("expireIfPeriodEnded expires a cancelled-at-period-end subscription after the end", () => {
    const ended: SubscriptionState = {
      status: "active",
      planCode: "pro",
      currentPeriodStart: new Date("2026-05-28T00:00:00.000Z"),
      currentPeriodEnd: new Date("2026-06-27T00:00:00.000Z"),
      cancelAtPeriodEnd: true,
    };
    expect(expireIfPeriodEnded(ended, NOW).status).toBe("expired");
  });

  it("does not expire while still within the period", () => {
    const active: SubscriptionState = {
      status: "active",
      planCode: "pro",
      currentPeriodStart: NOW,
      currentPeriodEnd: addInterval(NOW, "monthly"),
      cancelAtPeriodEnd: true,
    };
    expect(expireIfPeriodEnded(active, NOW).status).toBe("active");
  });
});
