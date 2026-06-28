"use client";

import { BookOpen, CreditCard, Dumbbell, Plus, Sparkles, Users } from "lucide-react";

export type NavView = "clients" | "workout" | "ai" | "library" | "billing";

const ITEMS = [
  { id: "clients", label: "Клиенты", Icon: Users },
  { id: "workout", label: "Тренировка", Icon: Dumbbell },
  { id: "ai", label: "AI", Icon: Sparkles },
  { id: "library", label: "Техника", Icon: BookOpen },
  { id: "billing", label: "Тариф", Icon: CreditCard },
] as const;

/**
 * iOS-style bottom tab bar: five icon tabs in a floating rounded bar plus a
 * raised "+" action for quickly jumping into a workout. Sticky to the bottom
 * of the phone column.
 */
export function BottomNav({
  view,
  onViewChange,
  onQuickAdd,
}: {
  view: string;
  onViewChange: (view: NavView) => void;
  onQuickAdd: () => void;
}) {
  return (
    <div
      className="sticky bottom-0 z-40 mt-4 pt-2"
      style={{ paddingBottom: "max(6px, env(safe-area-inset-bottom))" }}
    >
      <div className="relative">
        <button
          type="button"
          aria-label="Быстро добавить"
          onClick={onQuickAdd}
          className="absolute -top-7 right-1 grid h-14 w-14 place-items-center rounded-full bg-[#d4ff00] text-[#171e00] shadow-lg shadow-[#d4ff00]/30 active:scale-95"
        >
          <Plus className="h-7 w-7" aria-hidden />
        </button>
        <nav className="coach-glass flex items-stretch justify-between gap-0.5 rounded-3xl border border-[#2c2c2e] px-1.5 py-1.5 shadow-xl shadow-black/40">
          {ITEMS.map(({ id, label, Icon }) => {
            const active = view === id;
            const activeColor = id === "ai" ? "text-[#00e5ff]" : "text-[#d4ff00]";
            return (
              <button
                key={id}
                type="button"
                onClick={() => onViewChange(id)}
                aria-current={active ? "page" : undefined}
                className="flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl py-1.5 active:scale-95"
              >
                <Icon
                  className={`h-[22px] w-[22px] shrink-0 transition-colors ${
                    active ? activeColor : "text-[#8e8e93]"
                  }`}
                  aria-hidden
                />
                <span
                  className={`max-w-full truncate text-[10px] font-semibold leading-none transition-colors ${
                    active ? "text-[#e5e2e1]" : "text-[#8e8e93]"
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
