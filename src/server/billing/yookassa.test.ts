import { describe, expect, it } from "vitest";
import { fromAmountValue, parseYookassaWebhook, toAmountValue } from "./yookassa";

describe("amount conversion", () => {
  it("round-trips between minor units and decimal strings", () => {
    expect(toAmountValue(149000)).toBe("1490.00");
    expect(fromAmountValue("1490.00")).toBe(149000);
    expect(fromAmountValue("99.90")).toBe(9990);
  });
});

describe("parseYookassaWebhook", () => {
  it("maps a succeeded payment with a saved method", () => {
    const event = parseYookassaWebhook({
      id: "evt_123",
      event: "payment.succeeded",
      object: {
        id: "pay_abc",
        status: "succeeded",
        paid: true,
        amount: { value: "1490.00", currency: "RUB" },
        captured_at: "2026-06-28T10:00:00.000Z",
        payment_method: { id: "pm_1", saved: true, type: "bank_card" },
        metadata: { tenantId: "t1", planCode: "pro" },
      },
    });

    expect(event.type).toBe("payment_succeeded");
    expect(event.providerPaymentId).toBe("pay_abc");
    expect(event.amountMinor).toBe(149000);
    expect(event.currency).toBe("RUB");
    expect(event.paidAt?.toISOString()).toBe("2026-06-28T10:00:00.000Z");
    expect(event.providerPaymentMethodId).toBe("pm_1");
    expect(event.rawEventId).toBe("evt_123");
  });

  it("does not capture an unsaved payment method", () => {
    const event = parseYookassaWebhook({
      event: "payment.succeeded",
      object: {
        id: "pay_x",
        amount: { value: "1490.00", currency: "RUB" },
        payment_method: { id: "pm_2", saved: false },
      },
    });
    expect(event.providerPaymentMethodId).toBeNull();
  });

  it("maps canceled, refund and waiting events", () => {
    expect(parseYookassaWebhook({ event: "payment.canceled", object: { id: "p" } }).type).toBe(
      "payment_canceled",
    );
    expect(parseYookassaWebhook({ event: "refund.succeeded", object: { id: "r" } }).type).toBe(
      "refund_succeeded",
    );
    expect(
      parseYookassaWebhook({ event: "payment.waiting_for_capture", object: { id: "p" } }).type,
    ).toBe("payment_pending");
  });

  it("returns an unknown event for malformed or unrecognized input", () => {
    expect(parseYookassaWebhook(null).type).toBe("unknown");
    expect(parseYookassaWebhook({ event: "something.else", object: { id: "p" } }).type).toBe(
      "unknown",
    );
  });
});
