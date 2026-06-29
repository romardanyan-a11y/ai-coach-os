"use client";

import { Check, Crown, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { track } from "@/lib/telemetry";

type EntitlementValue = number | boolean;

type PlanView = {
  code: string;
  name: string;
  priceMonthlyRub: number | null;
  priceYearlyRub: number | null;
  entitlements: Record<string, EntitlementValue>;
};

type SubscriptionView = {
  subscription: {
    planCode: string;
    status: string;
    isActive: boolean;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
  };
  effectivePlanCode: string;
};

const FEATURE_ROWS: Array<{ key: string; label: string }> = [
  { key: "max_clients", label: "Клиентов" },
  { key: "ai_text_parse_monthly_limit", label: "AI-разборы текста / мес" },
  { key: "ai_workout_generation_monthly_limit", label: "AI-генерации / мес" },
  { key: "reports_enabled", label: "Отчёты" },
  { key: "templates_enabled", label: "Шаблоны" },
  { key: "studio_mode_enabled", label: "Студийный режим" },
];

function formatPrice(plan: PlanView): string {
  if (plan.priceMonthlyRub === null) return "По запросу";
  if (plan.priceMonthlyRub === 0) return "Бесплатно";
  return `${plan.priceMonthlyRub.toLocaleString("ru-RU")} ₽ / мес`;
}

function formatEntitlement(value: EntitlementValue): string {
  if (typeof value === "boolean") return value ? "да" : "нет";
  return value < 0 ? "∞" : String(value);
}

type BillingData = {
  plans: PlanView[];
  subscription: SubscriptionView | null;
  error: string | null;
};

async function fetchBilling(): Promise<BillingData> {
  try {
    const [plansRes, subRes] = await Promise.all([
      fetch("/api/billing/plans"),
      fetch("/api/billing/subscription"),
    ]);
    const plansJson = await plansRes.json().catch(() => null);
    const subJson = await subRes.json().catch(() => null);
    return {
      plans: plansJson?.data?.plans ?? [],
      subscription: subRes.ok && subJson?.data ? (subJson.data as SubscriptionView) : null,
      error: null,
    };
  } catch {
    return { plans: [], subscription: null, error: "Не удалось загрузить тарифы." };
  }
}

export function BillingScreen() {
  const [plans, setPlans] = useState<PlanView[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const data = await fetchBilling();
      if (!active) return;
      setPlans(data.plans);
      setSubscription(data.subscription);
      if (data.error) setMessage(data.error);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  async function upgrade(planCode: string) {
    setBusyPlan(planCode);
    setMessage(null);
    track("checkout_started", { planCode });
    try {
      const response = await fetch("/api/billing/create-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planCode, interval: "monthly" }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(payload?.error?.message ?? "Не удалось начать оплату.");
        return;
      }
      const checkoutUrl = payload?.data?.checkoutUrl;
      if (checkoutUrl) {
        window.location.assign(checkoutUrl);
      } else {
        setMessage("Оплата создана, но ссылка недоступна.");
      }
    } catch {
      setMessage("Сеть недоступна. Попробуйте ещё раз.");
    } finally {
      setBusyPlan(null);
    }
  }

  async function cancel() {
    setBusyPlan("__cancel__");
    setMessage(null);
    try {
      const response = await fetch("/api/billing/cancel", { method: "POST" });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(payload?.error?.message ?? "Не удалось отменить подписку.");
        return;
      }
      setMessage("Подписка будет отменена в конце оплаченного периода.");
      const data = await fetchBilling();
      setPlans(data.plans);
      setSubscription(data.subscription);
    } catch {
      setMessage("Сеть недоступна.");
    } finally {
      setBusyPlan(null);
    }
  }

  const effective = subscription?.effectivePlanCode ?? "free";
  const periodEnd = subscription?.subscription.currentPeriodEnd;

  return (
    <div className="mt-5 flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-lg bg-[#d4ff00]/12 text-[#d4ff00]">
          <Crown className="h-5 w-5" aria-hidden />
        </div>
        <div>
          <h2 className="text-lg font-semibold">Тариф</h2>
          <p className="text-xs text-[#8e8e93]">
            Текущий план:{" "}
            <span className="font-semibold text-[#e5e2e1]">{effective.toUpperCase()}</span>
            {subscription?.subscription.cancelAtPeriodEnd ? " · отменяется" : ""}
          </p>
        </div>
      </div>

      {periodEnd ? (
        <p className="text-xs text-[#8e8e93]">
          Активен до{" "}
          <span className="coach-data text-[#c5c9ac]">{periodEnd.slice(0, 10)}</span>
        </p>
      ) : null}

      {message ? (
        <div className="rounded-lg border border-[#444932] bg-[#1c1f14] px-3 py-2 text-sm text-[#c5c9ac]">
          {message}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-[#8e8e93]">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Загрузка тарифов…
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {plans.map((plan) => {
            const isCurrent = plan.code === effective;
            const purchasable =
              plan.priceMonthlyRub !== null && plan.priceMonthlyRub > 0 && !isCurrent;
            return (
              <div
                key={plan.code}
                className={`rounded-lg border p-4 coach-surface ${
                  isCurrent
                    ? "border-[#d4ff00] bg-[#d4ff00]/[0.06]"
                    : "border-[#2c2c2e] bg-[#131313]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold">{plan.name}</h3>
                      {isCurrent ? (
                        <span className="rounded-full bg-[#d4ff00] px-2 py-0.5 text-[10px] font-bold text-[#171e00]">
                          ТЕКУЩИЙ
                        </span>
                      ) : null}
                    </div>
                    <div className="coach-data mt-1 text-lg font-semibold">
                      {formatPrice(plan)}
                    </div>
                  </div>
                  {purchasable ? (
                    <button
                      type="button"
                      disabled={busyPlan === plan.code}
                      onClick={() => upgrade(plan.code)}
                      className="shrink-0 !border-0 !bg-[#d4ff00] !text-[#171e00]"
                    >
                      {busyPlan === plan.code ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      ) : (
                        "Перейти"
                      )}
                    </button>
                  ) : null}
                </div>

                <ul className="mt-3 grid gap-1.5">
                  {FEATURE_ROWS.map((row) => {
                    const value = plan.entitlements[row.key];
                    const enabled = typeof value === "boolean" ? value : value !== 0;
                    return (
                      <li
                        key={row.key}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="flex items-center gap-1.5 text-[#8e8e93]">
                          {enabled ? (
                            <Check className="h-3.5 w-3.5 text-[#d4ff00]" aria-hidden />
                          ) : (
                            <X className="h-3.5 w-3.5 text-[#5a5a5e]" aria-hidden />
                          )}
                          {row.label}
                        </span>
                        <span className="coach-data text-[#c5c9ac]">
                          {formatEntitlement(value)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {subscription?.subscription.isActive &&
      effective !== "free" &&
      !subscription.subscription.cancelAtPeriodEnd ? (
        <button
          type="button"
          onClick={cancel}
          disabled={busyPlan === "__cancel__"}
          className="text-sm"
        >
          {busyPlan === "__cancel__" ? "Отмена…" : "Отменить подписку"}
        </button>
      ) : null}
    </div>
  );
}
