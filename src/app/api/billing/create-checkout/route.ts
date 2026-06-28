import { randomUUID } from "node:crypto";
import { z } from "zod";
import { isPlanCode } from "@/domain/billing/entitlements";
import { fail, ok } from "@/server/api/responses";
import { requireSession } from "@/server/auth/require-session";
import { planPriceMinor, yookassaFromEnv } from "@/server/billing/service";
import { prisma } from "@/server/db";
import { databaseUnavailableMessage } from "@/server/db-errors";

export const dynamic = "force-dynamic";

const CURRENCY = "RUB";

const checkoutSchema = z.object({
  planCode: z.string().trim().min(1),
  interval: z.enum(["monthly", "yearly"]).default("monthly"),
  provider: z.enum(["yookassa"]).default("yookassa"),
});

export async function POST(request: Request) {
  const auth = await requireSession();

  if (!auth.session) {
    return auth.response;
  }

  const body = await request.json().catch(() => null);
  const result = checkoutSchema.safeParse(body);

  if (!result.success) {
    return fail("BAD_REQUEST", "Invalid checkout payload.");
  }

  const { planCode, interval } = result.data;

  if (!isPlanCode(planCode) || planCode === "free") {
    return fail("BAD_REQUEST", "Plan is not purchasable.");
  }

  const amountMinor = planPriceMinor(planCode, interval);
  if (amountMinor === null || amountMinor <= 0) {
    return fail("BAD_REQUEST", "This plan requires contacting sales.");
  }

  const provider = yookassaFromEnv();
  if (!provider) {
    return fail("INTERNAL_ERROR", "Billing is not configured.", { status: 500 });
  }

  const tenantId = auth.session.tenant.id;
  const returnUrl = `${new URL(request.url).origin}/billing`;
  const description = `AI Coach OS — ${planCode} (${interval})`;

  try {
    const existing = await prisma.subscription.findFirst({
      where: { tenantId },
      orderBy: { createdAt: "desc" },
    });

    const checkout = await provider.createCheckout({
      tenantId,
      planCode,
      interval,
      amountMinor,
      currency: CURRENCY,
      description,
      returnUrl,
      savePaymentMethod: true,
      idempotenceKey: randomUUID(),
    });

    const payment = await prisma.payment.create({
      data: {
        tenantId,
        subscriptionId: existing?.id ?? null,
        provider: "yookassa",
        providerPaymentId: checkout.providerPaymentId,
        amountMinor,
        currency: CURRENCY,
        status: checkout.status,
        description,
      },
    });

    return ok({
      checkoutUrl: checkout.confirmationUrl,
      paymentId: payment.id,
      providerPaymentId: checkout.providerPaymentId,
    });
  } catch (error) {
    console.error(error);
    const databaseMessage = databaseUnavailableMessage(error);
    if (databaseMessage) {
      return fail("INTERNAL_ERROR", databaseMessage, { status: 500 });
    }
    return fail("INTERNAL_ERROR", "Could not start checkout.", { status: 500 });
  }
}
