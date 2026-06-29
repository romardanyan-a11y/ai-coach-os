"use client";

import { BarChart3, Dumbbell, LayoutGrid, Plus, Users } from "lucide-react";

export type NavView = "home" | "clients" | "log" | "stats";

const ITEMS = [
  { id: "home", label: "Главная", Icon: LayoutGrid },
  { id: "clients", label: "Клиенты", Icon: Users },
  { id: "log", label: "Лог", Icon: Dumbbell },
  { id: "stats", label: "Статы", Icon: BarChart3 },
] as const;

/**
 * Stitch "Minimalist" bottom tab bar: a full-width glass bar pinned to the
 * bottom of the phone column with four tabs. The active tab is a solid black
 * pill; a separate black FAB floats above the bar on the right for quick-adds.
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
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[430px]">
      {/* FAB */}
      <button
        type="button"
        aria-label="Быстро добавить"
        onClick={onQuickAdd}
        className="pointer-events-auto absolute -top-16 right-4 grid h-14 w-14 place-items-center rounded-2xl bg-black text-white shadow-lg shadow-black/20 active:scale-90"
      >
        <Plus className="h-7 w-7" strokeWidth={2.5} aria-hidden />
      </button>

      {/* Tab bar */}
      <nav
        className="coach-glass pointer-events-auto flex items-center justify-around border-t border-[#e4e2e1] px-2"
        style={{
          height: "64px",
          paddingBottom: "max(0px, env(safe-area-inset-bottom))",
        }}
      >
        {ITEMS.map(({ id, label, Icon }) => {
          const active = view === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onViewChange(id)}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl px-4 py-1 transition-colors active:scale-90 ${
                active ? "bg-black text-white" : "text-[#75786b]"
              }`}
            >
              <Icon
                className="h-[22px] w-[22px] shrink-0"
                strokeWidth={active ? 2.4 : 2}
                aria-hidden
              />
              <span className="text-[10px] font-bold leading-none tracking-wide">
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
