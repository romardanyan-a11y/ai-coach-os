import type {
  BillingEvent,
  BillingProvider,
  CreateCheckoutInput,
  CreateCheckoutResult,
  PaymentResult,
  RecurringPaymentInput,
} from "@/domain/billing/provider";

const DEFAULT_API_BASE_URL = "https://api.yookassa.ru/v3";

export type YooKassaConfig = {
  shopId: string;
  secretKey: string;
  apiBaseUrl?: string;
  timeoutMs?: number;
};

/** Converts minor units (kopecks) to YooKassa's decimal string, e.g. "1490.00". */
export function toAmountValue(amountMinor: number): string {
  return (amountMinor / 100).toFixed(2);
}

/** Parses YooKassa's decimal amount string into integer minor units. */
export function fromAmountValue(value: string): number {
  return Math.round(Number(value) * 100);
}

/**
 * Pure mapper from a YooKassa notification body to a normalized BillingEvent.
 * Kept side-effect free so webhook handling is fully unit-testable. The HTTP
 * authenticity check (source IP / signature) is the route's responsibility.
 */
export function parseYookassaWebhook(rawBody: unknown): BillingEvent {
  const base: BillingEvent = {
    type: "unknown",
    provider: "yookassa",
    providerPaymentId: null,
    amountMinor: null,
    currency: null,
    paidAt: null,
    providerPaymentMethodId: null,
    rawEventId: null,
    metadata: null,
  };

  if (!rawBody || typeof rawBody !== "object") return base;
  const body = rawBody as Record<string, unknown>;
  const event = typeof body.event === "string" ? body.event : null;
  const object = (body.object ?? null) as Record<string, unknown> | null;
  if (!object) return { ...base, type: mapEventType(event) };

  const amount = object.amount as Record<string, unknown> | undefined;
  const paymentMethod = object.payment_method as Record<string, unknown> | undefined;
  const capturedAt = typeof object.captured_at === "string" ? object.captured_at : null;
  const paidAt = capturedAt ? new Date(capturedAt) : null;

  return {
    ...base,
    type: mapEventType(event),
    providerPaymentId: typeof object.id === "string" ? object.id : null,
    amountMinor:
      amount && typeof amount.value === "string" ? fromAmountValue(amount.value) : null,
    currency: amount && typeof amount.currency === "string" ? amount.currency : null,
    paidAt: paidAt && !Number.isNaN(paidAt.getTime()) ? paidAt : null,
    providerPaymentMethodId:
      paymentMethod && paymentMethod.saved === true && typeof paymentMethod.id === "string"
        ? paymentMethod.id
        : null,
    rawEventId: typeof body.id === "string" ? body.id : null,
    metadata:
      object.metadata && typeof object.metadata === "object"
        ? (object.metadata as Record<string, unknown>)
        : null,
  };
}

function mapEventType(event: string | null): BillingEvent["type"] {
  switch (event) {
    case "payment.succeeded":
      return "payment_succeeded";
    case "payment.canceled":
      return "payment_canceled";
    case "payment.waiting_for_capture":
      return "payment_pending";
    case "refund.succeeded":
      return "refund_succeeded";
    default:
      return "unknown";
  }
}

export class YooKassaProvider implements BillingProvider {
  readonly code = "yookassa" as const;
  private readonly apiBaseUrl: string;
  private readonly timeoutMs: number;
  private readonly authHeader: string;

  constructor(config: YooKassaConfig) {
    this.apiBaseUrl = (config.apiBaseUrl ?? DEFAULT_API_BASE_URL).replace(/\/$/, "");
    this.timeoutMs = config.timeoutMs ?? 12_000;
    this.authHeader = `Basic ${Buffer.from(`${config.shopId}:${config.secretKey}`).toString("base64")}`;
  }

  async createCheckout(input: CreateCheckoutInput): Promise<CreateCheckoutResult> {
    const payment = await this.post("/payments", input.idempotenceKey, {
      amount: { value: toAmountValue(input.amountMinor), currency: input.currency },
      capture: true,
      confirmation: { type: "redirect", return_url: input.returnUrl },
      description: input.description,
      save_payment_method: Boolean(input.savePaymentMethod),
      metadata: {
        tenantId: input.tenantId,
        planCode: input.planCode,
        interval: input.interval,
      },
    });

    const confirmation = payment.confirmation as Record<string, unknown> | undefined;
    return {
      providerPaymentId: String(payment.id),
      status: String(payment.status),
      confirmationUrl:
        confirmation && typeof confirmation.confirmation_url === "string"
          ? confirmation.confirmation_url
          : null,
    };
  }

  async createRecurringPayment(input: RecurringPaymentInput): Promise<PaymentResult> {
    const payment = await this.post("/payments", input.idempotenceKey, {
      amount: { value: toAmountValue(input.amountMinor), currency: input.currency },
      capture: true,
      payment_method_id: input.providerPaymentMethodId,
      description: input.description,
      metadata: { tenantId: input.tenantId },
    });

    return { providerPaymentId: String(payment.id), status: String(payment.status) };
  }

  async cancelSubscription(): Promise<void> {
    // YooKassa has no subscription object; recurrence is driven by our renewal
    // job, so cancellation just stops future auto-charges (handled in our DB).
  }

  parseWebhook(rawBody: unknown): BillingEvent {
    return parseYookassaWebhook(rawBody);
  }

  private async post(
    path: string,
    idempotenceKey: string,
    body: unknown,
  ): Promise<Record<string, unknown>> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await fetch(`${this.apiBaseUrl}${path}`, {
        method: "POST",
        headers: {
          Authorization: this.authHeader,
          "Idempotence-Key": idempotenceKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const json = (await response.json().catch(() => null)) as Record<string, unknown> | null;
      if (!response.ok) {
        const description =
          json && typeof json.description === "string"
            ? json.description
            : `YooKassa request failed with ${response.status}.`;
        throw new Error(description);
      }
      if (!json) {
        throw new Error("YooKassa returned an empty response.");
      }
      return json;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
