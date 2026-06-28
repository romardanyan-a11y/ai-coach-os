import { PLAN_CATALOG } from "@/domain/billing/entitlements";
import { ok } from "@/server/api/responses";

export const dynamic = "force-dynamic";

export async function GET() {
  const plans = Object.values(PLAN_CATALOG)
    .filter((plan) => plan.active)
    .map((plan) => ({
      code: plan.code,
      name: plan.name,
      priceMonthlyRub: plan.priceMonthlyRub,
      priceYearlyRub: plan.priceYearlyRub,
      entitlements: plan.entitlements,
    }));

  return ok({ plans });
}
