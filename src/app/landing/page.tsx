import type { Metadata } from "next";
import Link from "next/link";
import { Activity, BookOpen, Gauge, Sparkles } from "lucide-react";
import {
  PLAN_CATALOG,
  UNLIMITED,
  type EntitlementValue,
  type PlanCode,
} from "@/domain/billing/entitlements";

export const metadata: Metadata = {
  title: "AI Coach OS — операционка для тренера",
  description:
    "AI-генерация тренировок по доказательной методике, разбор записей в лог, карта восстановления и прогресс клиентов — в одном приложении.",
};

const FEATURES = [
  {
    Icon: Sparkles,
    title: "AI-генератор тренировок",
    text: "Программа под цель, готовность мышц и ограничения — на основе доказательной методики, а не памяти модели.",
  },
  {
    Icon: Activity,
    title: "Разбор записей в лог",
    text: "Запишите тренировку словами — AI разложит по упражнениям, подходам, весам и RPE. Вы подтверждаете.",
  },
  {
    Icon: Gauge,
    title: "Карта восстановления",
    text: "Видно, какие мышцы готовы к нагрузке, а какие стоит поберечь. Детерминированная модель, без догадок.",
  },
  {
    Icon: BookOpen,
    title: "Прогресс и эталоны",
    text: "История, рекорды, e1RM и рекомендации по весу. Эталонные видео техники — прямо в карточке упражнения.",
  },
];

const PRICING_ORDER: PlanCode[] = ["free", "pro", "studio", "enterprise"];

function price(plan: (typeof PLAN_CATALOG)[PlanCode]): string {
  if (plan.priceMonthlyRub === null) return "По запросу";
  if (plan.priceMonthlyRub === 0) return "0 ₽";
  return `${plan.priceMonthlyRub.toLocaleString("ru-RU")} ₽`;
}

function clientsLine(value: EntitlementValue): string {
  if (typeof value !== "number") return "—";
  return value === UNLIMITED ? "Клиенты без лимита" : `До ${value} клиентов`;
}

export default function LandingPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-14 text-[#e5e2e1] sm:px-8">
      <header className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#d4ff00] text-[#171e00]">
          <Activity className="h-5 w-5" aria-hidden />
        </div>
        <div>
          <div className="text-lg font-black tracking-wide">AI COACH</div>
          <div className="text-xs text-[#8e8e93]">OS for trainers</div>
        </div>
      </header>

      <section className="mt-14">
        <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[#d4ff00]">
          Операционка тренера
        </p>
        <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-[1.08] sm:text-5xl">
          Клиент, нагрузка и AI-подсказки — на одном экране.
        </h1>
        <p className="mt-5 max-w-xl text-base leading-7 text-[#8e8e93]">
          AI Coach OS помогает тренеру вести клиентов, логировать тренировки голосом и текстом и
          собирать программы по современной методике. AI — ассистент, последнее слово за вами.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/"
            className="flex h-12 items-center justify-center rounded-2xl bg-[#d4ff00] px-6 text-sm font-bold text-[#171e00]"
          >
            Открыть приложение
          </Link>
          <Link
            href="/"
            className="flex h-12 items-center justify-center rounded-2xl border border-[#444932] px-6 text-sm font-bold text-[#e5e2e1]"
          >
            Войти через Telegram
          </Link>
        </div>
      </section>

      <section className="mt-16 grid gap-3 sm:grid-cols-2">
        {FEATURES.map(({ Icon, title, text }) => (
          <div key={title} className="rounded-2xl border border-[#2c2c2e] bg-[#131313] p-5">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#1e2127] text-[#d4ff00]">
              <Icon className="h-5 w-5" aria-hidden />
            </div>
            <h3 className="mt-4 text-lg font-semibold">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-[#8e8e93]">{text}</p>
          </div>
        ))}
      </section>

      <section className="mt-16">
        <h2 className="text-2xl font-semibold">Тарифы</h2>
        <p className="mt-2 text-sm text-[#8e8e93]">Цена за месяц. Можно начать бесплатно.</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PRICING_ORDER.map((code) => {
            const plan = PLAN_CATALOG[code];
            const highlight = code === "pro";
            return (
              <div
                key={code}
                className={`flex flex-col rounded-2xl border p-5 ${
                  highlight ? "border-[#d4ff00] bg-[#d4ff00]/[0.06]" : "border-[#2c2c2e] bg-[#131313]"
                }`}
              >
                <div className="text-sm font-semibold uppercase tracking-[0.16em] text-[#8e8e93]">
                  {plan.name}
                </div>
                <div className="mt-3 text-3xl font-semibold">{price(plan)}</div>
                <ul className="mt-4 flex flex-col gap-1.5 text-sm text-[#c5c9ac]">
                  <li>{clientsLine(plan.entitlements.max_clients)}</li>
                  <li>
                    {plan.entitlements.ai_workout_generation_monthly_limit === 0
                      ? "Без AI-генерации"
                      : "AI-генерация тренировок"}
                  </li>
                  <li>{plan.entitlements.reports_enabled ? "Отчёты и аналитика" : "Базовая история"}</li>
                  {plan.entitlements.studio_mode_enabled ? <li>Студийный режим</li> : null}
                </ul>
                <Link
                  href="/"
                  className={`mt-6 flex h-11 items-center justify-center rounded-2xl text-sm font-bold ${
                    highlight
                      ? "bg-[#d4ff00] text-[#171e00]"
                      : "border border-[#444932] text-[#e5e2e1]"
                  }`}
                >
                  {code === "free" ? "Начать бесплатно" : code === "enterprise" ? "Связаться" : "Выбрать"}
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="mt-20 border-t border-[#2c2c2e] pt-6 text-xs text-[#8e8e93]">
        AI Coach OS · ассистент тренера, а не автопилот.
      </footer>
    </div>
  );
}
