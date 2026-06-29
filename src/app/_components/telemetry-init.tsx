"use client";

import { useEffect } from "react";
import { captureError, track } from "@/lib/telemetry";

/** Records a page view and forwards uncaught errors to telemetry. Renders nothing. */
export function TelemetryInit() {
  useEffect(() => {
    track("$pageview");

    const onError = (event: ErrorEvent) => captureError(event.error ?? event.message);
    const onRejection = (event: PromiseRejectionEvent) => captureError(event.reason);

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return null;
}
