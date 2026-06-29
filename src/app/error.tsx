"use client";

import { useEffect } from "react";
import { captureError } from "@/lib/telemetry";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    captureError(error, { digest: error.digest });
  }, [error]);

  return (
    <main className="grid min-h-screen place-items-center px-6 text-center text-[#e5e2e1]">
      <div className="max-w-sm">
        <h1 className="text-2xl font-semibold">Что-то пошло не так</h1>
        <p className="mt-2 text-sm text-[#8e8e93]">
          Мы записали ошибку и уже разбираемся. Попробуйте обновить экран.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 h-11 rounded-2xl bg-[#d4ff00] px-6 text-sm font-bold text-[#171e00]"
        >
          Обновить
        </button>
      </div>
    </main>
  );
}
