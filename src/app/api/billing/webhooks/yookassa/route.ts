import { planDefinition } from "@/domain/billing/entitlements";
import { applySubscriptionTransition } from "@/domain/billing/subscription";
import type { BillingEvent, BillingInterval } from "@/domain/billing/provider";
import { fail, ok } from "@/server/api/responses";
import { resolveTenantSubscription } from "@/server/billing/service";
import { parseYookassaWebhook } from "@/server/billing/yookassa";
import { notifyTenantOwner } from "@/server/telegram/notifications";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

const TERMINAL_STATUS: Record<string, string> = {
  payment_succeeded: "succeeded",
  payment_failed: "failed",
  payment_canceled: "canceled",
  refund_succeeded: "refunded",
};

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const event = parseYookassaWebhook(body);

  // Acknowledge events we cannot act on so the provider stops retrying.
  if (event.type === "unknown" || !event.providerPaymentId) {
    return ok({ received: true, handled: false });
  }

  const tenantId = resolveTenantId(event);
  if (!tenantId) {
    return ok({ received: true, handled: false });
  }

  try {
    const existing = await prisma.payment.findUnique({
      where: {
        provider_providerPaymentId: {
          provider: "yookassa",
          providerPaymentId: event.providerPaymentId,
        },
      },
    });

    const targetStatus = TERMINAL_STATUS[event.type] ?? "pending";

    // Idempotency: a payment already in its terminal status was processed.
    if (existing && existing.status === targetStatus) {
      return ok({ received: true, handled: false, idempotent: true });
    }

    const payment = existing
      ? await prisma.payment.update({
          where: { id: existing.id },
          data: {
            status: targetStatus,
            paidAt: event.type === "payment_succeeded" ? event.paidAt ?? new Date() : existing.paidAt,
          },
        })
      : await prisma.payment.create({
          data: {
            tenantId,
            provider: "yookassa",
            providerPaymentId: event.providerPaymentId,
            amountMinor: event.amountMinor ?? 0,
            currency: event.currency ?? "RUB",
            status: targetStatus,
            paidAt: event.type === "payment_succeeded" ? event.paidAt ?? new Date() : null,
          },
        });

    if (event.type === "payment_succeeded") {
      await activateSubscription(tenantId, event, payment.id);
    } else if (event.type === "payment_failed" || event.type === "refund_succeeded") {
      await applyNonSuccessTransition(tenantId, event);
    }

    return ok({ received: true, handled: true });
  } catch (error) {
    console.error(error);
    // Return 500 so YooKassa retries delivery of a genuinely failed handling.
    return fail("INTERNAL_ERROR", "Webhook processing failed.", { status: 500 });
  }
}

function resolveTenantId(event: BillingEvent): string | null {
  const fromMetadata = event.metadata?.tenantId;
  return typeof fromMetadata === "string" ? fromMetadata : null;
}

function intervalFromEvent(event: BillingEvent): BillingInterval {
  return event.metadata?.interval === "yearly" ? "yearly" : "monthly";
}

async function activateSubscription(tenantId: string, event: BillingEvent, paymentId: string) {
  const resolved = await resolveTenantSubscription(tenantId);
  const planCode =
    typeof event.metadata?.planCode === "string"
      ? event.metadata.planCode
      : resolved.state.planCode;
  const next = applySubscriptionTransition(resolved.state, event, {
    now: event.paidAt ?? new Date(),
    interval: intervalFromEvent(event),
    planCode,
  });

  const subscriptionId = resolved.subscriptionId
    ? (
        await prisma.subscription.update({
          where: { id: resolved.subscriptionId },
          data: {
            planCode: next.planCode,
            status: next.status,
            provider: "yookassa",
            currentPeriodStart: next.currentPeriodStart,
            currentPeriodEnd: next.currentPeriodEnd,
            cancelAtPeriodEnd: next.cancelAtPeriodEnd,
          },
        })
      ).id
    : (
        await prisma.subscription.create({
          data: {
            tenantId,
            planCode: next.planCode,
            status: next.status,
            provider: "yookassa",
            currentPeriodStart: next.currentPeriodStart,
            currentPeriodEnd: next.currentPeriodEnd,
            cancelAtPeriodEnd: next.cancelAtPeriodEnd,
          },
        })
      ).id;

  await prisma.payment.update({
    where: { id: paymentId },
    data: { subscriptionId },
  });

  // Best-effort: notify the coach their subscription is active.
  await notifyTenantOwner(tenantId, "payment_succeeded", {
    planName: planDefinition(next.planCode).name,
    periodEnd: next.currentPeriodEnd?.toISOString() ?? null,
  });

  if (event.providerPaymentMethodId) {
    await prisma.paymentMethod.upsert({
      where: {
        provider_providerPaymentMethodId: {
          provider: "yookassa",
          providerPaymentMethodId: event.providerPaymentMethodId,
        },
      },
      update: { status: "active", isDefault: true },
      create: {
        tenantId,
        provider: "yookassa",
        providerPaymentMethodId: event.providerPaymentMethodId,
        status: "active",
        isDefault: true,
      },
    });
  }
}

async function applyNonSuccessTransition(tenantId: string, event: BillingEvent) {
  const resolved = await resolveTenantSubscription(tenantId);
  if (!resolved.subscriptionId) return;

  const next = applySubscriptionTransition(resolved.state, event, {
    now: new Date(),
    interval: intervalFromEvent(event),
  });

  await prisma.subscription.update({
    where: { id: resolved.subscriptionId },
    data: { status: next.status, cancelAtPeriodEnd: next.cancelAtPeriodEnd },
  });

  if (event.type === "payment_failed") {
    await notifyTenantOwner(tenantId, "payment_failed");
  }
}
