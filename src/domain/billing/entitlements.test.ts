import { describe, expect, it } from "vitest";
import {
  checkUsage,
  entitlementValue,
  isFeatureEnabled,
  isPlanCode,
  isWithinLimit,
  planDefinition,
  PLAN_CATALOG,
  UNLIMITED,
} from "./entitlements";

describe("plan catalog", () => {
  it("free is the most limited and enterprise the most open", () => {
    expect(PLAN_CATALOG.free.entitlements.max_clients).toBeLessThan(
      PLAN_CATALOG.pro.entitlements.max_clients as number,
    );
    expect(PLAN_CATALOG.free.entitlements.reports_enabled).toBe(false);
    expect(PLAN_CATALOG.pro.entitlements.reports_enabled).toBe(true);
    expect(PLAN_CATALOG.studio.entitlements.studio_mode_enabled).toBe(true);
    expect(PLAN_CATALOG.enterprise.entitlements.max_clients).toBe(UNLIMITED);
  });

  it("validates plan codes and falls back to free for unknown", () => {
    expect(isPlanCode("pro")).toBe(true);
    expect(isPlanCode("platinum")).toBe(false);
    expect(planDefinition("platinum").code).toBe("free");
  });
});

describe("entitlementValue", () => {
  it("reads from the plan catalog", () => {
    expect(entitlementValue("pro", "max_clients")).toBe(50);
    expect(entitlementValue("free", "ai_workout_generation_monthly_limit")).toBe(0);
  });

  it("prefers per-tenant overrides when present", () => {
    expect(entitlementValue("free", "max_clients", { max_clients: 10 })).toBe(10);
    // Falling back to catalog for keys not overridden.
    expect(entitlementValue("free", "reports_enabled", { max_clients: 10 })).toBe(false);
  });
});

describe("isFeatureEnabled", () => {
  it("gates boolean features", () => {
    expect(isFeatureEnabled("pro", "templates_enabled")).toBe(true);
    expect(isFeatureEnabled("free", "templates_enabled")).toBe(false);
  });
});

describe("isWithinLimit", () => {
  it("treats -1 as unlimited", () => {
    expect(isWithinLimit(UNLIMITED, 9999)).toBe(true);
  });

  it("enforces numeric limits strictly", () => {
    expect(isWithinLimit(2, 1)).toBe(true);
    expect(isWithinLimit(2, 2)).toBe(false);
  });

  it("treats a disabled boolean as not allowed", () => {
    expect(isWithinLimit(false, 0)).toBe(false);
    expect(isWithinLimit(true, 0)).toBe(true);
  });
});

describe("checkUsage", () => {
  it("reports remaining quota for numeric limits", () => {
    const result = checkUsage("free", "ai_text_parse_monthly_limit", 4);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(1);
  });

  it("blocks once the limit is reached", () => {
    const result = checkUsage("free", "ai_text_parse_monthly_limit", 5);
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it("reports null remaining for unlimited entitlements", () => {
    const result = checkUsage("pro", "ai_text_parse_monthly_limit", 1000);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBeNull();
  });
});
