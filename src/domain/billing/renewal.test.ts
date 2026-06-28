import { describe, expect, it } from "vitest";
import {
  inferInterval,
  planRenewals,
  renewalIdempotenceKey,
  type RenewalCandidate,
} from "./renewal";
import type { SubscriptionState } from "./subscription";

const NOW = new Date("2026-06-28T00:00:00.000Z");

function state(overrides: Partial<SubscriptionState>): SubscriptionState {
  return {
    status: "active",
    planCode: "pro",
    currentPeriodStart: new Date("2026-05-28T00:00:00.000Z"),
    currentPeriodEnd: new Date("2026-06-27T00:00:00.000Z"),
    cancelAtPeriodEnd: false,
    ...overrides,
  };
}

function candidate(overrides: Partial<RenewalCandidate>): RenewalCandidate {
  return {
    subscriptionId: "sub_1",
    tenantId: "t1",
    state: state({}),
    hasPaymentMethod: true,
    ...overrides,
  };
}

describe("inferInterval", () => {
  it("classifies a ~30 day period as monthly and ~365 as yearly", () => {
    expect(
      inferInterval(new Date("2026-05-28T00:00:00Z"), new Date("2026-06-27T00:00:00Z")),
    ).toBe("monthly");
    expect(
      inferInterval(new Date("2025-06-28T00:00:00Z"), new Date("2026-06-28T00:00:00Z")),
    ).toBe("yearly");
  });

  it("defaults to monthly when dates are missing", () => {
    expect(inferInterval(null, null)).toBe("monthly");
  });
});

describe("planRenewals", () => {
  it("charges an active subscription whose period has ended", () => {
    const actions = planRenewals([candidate({})], { now: NOW });
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ type: "charge", planCode: "pro", interval: "monthly" });
  });

  it("does nothing while still inside the paid period", () => {
    const actions = planRenewals(
      [candidate({ state: state({ currentPeriodEnd: new Date("2026-07-28T00:00:00Z") }) })],
      { now: NOW },
    );
    expect(actions).toEqual([]);
  });

  it("expires a cancel-at-period-end subscription instead of charging", () => {
    const actions = planRenewals([candidate({ state: state({ cancelAtPeriodEnd: true }) })], {
      now: NOW,
    });
    expect(actions[0]).toEqual({ type: "expire", subscriptionId: "sub_1", reason: "cancelled" });
  });

  it("expires when there is no saved payment method", () => {
    const actions = planRenewals([candidate({ hasPaymentMethod: false })], { now: NOW });
    expect(actions[0]).toMatchObject({ type: "expire", reason: "no_payment_method" });
  });

  it("retries a past_due subscription within grace, expires it after grace", () => {
    const withinGrace = planRenewals(
      [candidate({ state: state({ status: "past_due", currentPeriodEnd: new Date("2026-06-27T00:00:00Z") }) })],
      { now: NOW, graceDays: 3 },
    );
    expect(withinGrace[0]).toMatchObject({ type: "charge" });

    const afterGrace = planRenewals(
      [candidate({ state: state({ status: "past_due", currentPeriodEnd: new Date("2026-06-20T00:00:00Z") }) })],
      { now: NOW, graceDays: 3 },
    );
    expect(afterGrace[0]).toMatchObject({ type: "expire", reason: "past_due_grace" });
  });
});

describe("renewalIdempotenceKey", () => {
  it("is deterministic per subscription and period", () => {
    const key = renewalIdempotenceKey("sub_1", new Date("2026-06-27T00:00:00.000Z"));
    expect(key).toBe("renewal:sub_1:2026-06-27T00:00:00.000Z");
    expect(renewalIdempotenceKey("sub_1", new Date("2026-06-27T00:00:00.000Z"))).toBe(key);
  });
});
