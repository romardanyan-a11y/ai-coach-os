/**
 * Provider-agnostic billing contracts (ADR-002). Domain logic depends only on
 * these types; concrete providers (YooKassa, Stripe, Telegram Stars, manual)
 * implement the interface in the server layer.
 */

export type BillingProviderCode = "yookassa" | "stripe" | "telegram_stars" | "manual";

export type BillingInterval = "monthly" | "yearly";

export type CreateCheckoutInput = {
  tenantId: string;
  planCode: string;
  interval: BillingInterval;
  amountMinor: number;
  currency: string;
  description: string;
  returnUrl: string;
  /** Ask the provider to save the payment method for future auto-charges. */
  savePaymentMethod?: boolean;
  /** Caller-provided key to make checkout creation idempotent. */
  idempotenceKey: string;
};

export type CreateCheckoutResult = {
  providerPaymentId: string;
  status: string;
  /** URL the client is redirected to in order to complete the payment. */
  confirmationUrl: string | null;
};

export type RecurringPaymentInput = {
  tenantId: string;
  providerPaymentMethodId: string;
  amountMinor: number;
  currency: string;
  description: string;
  idempotenceKey: string;
};

export type PaymentResult = {
  providerPaymentId: string;
  status: string;
};

export type CancelSubscriptionInput = {
  providerSubscriptionId: string | null;
};

export type BillingEventType =
  | "payment_succeeded"
  | "payment_failed"
  | "payment_canceled"
  | "payment_pending"
  | "refund_succeeded"
  | "unknown";

export type BillingEvent = {
  type: BillingEventType;
  provider: BillingProviderCode;
  providerPaymentId: string | null;
  amountMinor: number | null;
  currency: string | null;
  paidAt: Date | null;
  /** Provider payment-method reference captured on a saved-method payment. */
  providerPaymentMethodId: string | null;
  /** Original event identifier, useful for logging/idempotency. */
  rawEventId: string | null;
  /** Checkout intent echoed back by the provider (planCode, interval, tenantId). */
  metadata: Record<string, unknown> | null;
};

export interface BillingProvider {
  readonly code: BillingProviderCode;
  createCheckout(input: CreateCheckoutInput): Promise<CreateCheckoutResult>;
  createRecurringPayment(input: RecurringPaymentInput): Promise<PaymentResult>;
  cancelSubscription(input: CancelSubscriptionInput): Promise<void>;
  parseWebhook(rawBody: unknown, headers: Record<string, string>): BillingEvent;
}
