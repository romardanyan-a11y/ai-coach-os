"use client";

import { useEffect } from "react";

type TelegramWebApp = {
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  initData?: string;
};

/**
 * Telegram Mini App bootstrap (TASK 11.2): signals readiness, expands to full
 * height, aligns the native chrome with our dark theme, and — when opened
 * inside Telegram and not yet authenticated — performs a one-shot silent login
 * with the verified initData. Renders nothing.
 */
export function TelegramInit({ authenticated }: { authenticated: boolean }) {
  useEffect(() => {
    const tg = (window as unknown as { Telegram?: { WebApp?: TelegramWebApp } }).Telegram
      ?.WebApp;
    if (!tg) return;

    try {
      tg.ready?.();
      tg.expand?.();
      tg.setHeaderColor?.("#0e0e0e");
      tg.setBackgroundColor?.("#0e0e0e");
    } catch {
      // Non-fatal: SDK version differences.
    }

    const initData = tg.initData;
    if (
      !authenticated &&
      initData &&
      typeof sessionStorage !== "undefined" &&
      !sessionStorage.getItem("tg_login_tried")
    ) {
      sessionStorage.setItem("tg_login_tried", "1");
      fetch("/api/auth/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ initData }),
      })
        .then((response) => {
          if (response.ok) window.location.reload();
        })
        .catch(() => {});
    }
  }, [authenticated]);

  return null;
}
