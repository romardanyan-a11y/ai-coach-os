/**
 * Provider-agnostic entitlements (ADR-002). Feature access is checked by
 * entitlement key, never by plan string, so providers and pricing can change
 * without touching feature gates.
 *
 * Numeric limits use -1 to mean "unlimited". Boolean entitlements gate features.
 */

export type PlanCode = "free" | "pro" | "studio" | "enterprise";

export type EntitlementKey =
  | "max_clients"
  | "ai_text_parse_monthly_limit"
  | "ai_workout_generation_monthly_limit"
  | "voice_minutes_monthly_limit"
  | "reports_enabled"
  | "templates_enabled"
  | "studio_mode_enabled"
  | "client_portal_enabled";

export type EntitlementValue = number | boolean;

export const UNLIMITED = -1;

export type PlanDefinition = {
  code: PlanCode;
  name: string;
  priceMonthlyRub: number | null;
  priceYearlyRub: number | null;
  active: boolean;
  entitlements: Record<EntitlementKey, EntitlementValue>;
};

export const PLAN_CATALOG: Record<PlanCode, PlanDefinition> = {
  free: {
    code: "free",
    name: "Free",
    priceMonthlyRub: 0,
    priceYearlyRub: 0,
    active: true,
    entitlements: {
      max_clients: 2,
      ai_text_parse_monthly_limit: 5,
      ai_workout_generation_monthly_limit: 0,
      voice_minutes_monthly_limit: 0,
      reports_enabled: false,
      templates_enabled: false,
      studio_mode_enabled: false,
      client_portal_enabled: false,
    },
  },
  pro: {
    code: "pro",
    name: "Pro",
    priceMonthlyRub: 1490,
    priceYearlyRub: 14900,
    active: true,
    entitlements: {
      max_clients: 50,
      ai_text_parse_monthly_limit: UNLIMITED,
      ai_workout_generation_monthly_limit: UNLIMITED,
      voice_minutes_monthly_limit: 60,
      reports_enabled: true,
      templates_enabled: true,
      studio_mode_enabled: false,
      client_portal_enabled: true,
    },
  },
  studio: {
    code: "studio",
    name: "Studio",
    priceMonthlyRub: 4990,
    priceYearlyRub: 49900,
    active: true,
    entitlements: {
      max_clients: 200,
      ai_text_parse_monthly_limit: UNLIMITED,
      ai_workout_generation_monthly_limit: UNLIMITED,
      voice_minutes_monthly_limit: 300,
      reports_enabled: true,
      templates_enabled: true,
      studio_mode_enabled: true,
      client_portal_enabled: true,
    },
  },
  enterprise: {
    code: "enterprise",
    name: "Enterprise",
    priceMonthlyRub: null,
    priceYearlyRub: null,
    active: true,
    entitlements: {
      max_clients: UNLIMITED,
      ai_text_parse_monthly_limit: UNLIMITED,
      ai_workout_generation_monthly_limit: UNLIMITED,
      voice_minutes_monthly_limit: UNLIMITED,
      reports_enabled: true,
      templates_enabled: true,
      studio_mode_enabled: true,
      client_portal_enabled: true,
    },
  },
};

export const DEFAULT_PLAN_CODE: PlanCode = "free";

export function isPlanCode(value: string): value is PlanCode {
  return value === "free" || value === "pro" || value === "studio" || value === "enterprise";
}

export function planDefinition(planCode: string): PlanDefinition {
  return isPlanCode(planCode) ? PLAN_CATALOG[planCode] : PLAN_CATALOG[DEFAULT_PLAN_CODE];
}

/**
 * Resolves an entitlement value, preferring an explicit per-tenant override
 * (e.g. from DB plan_entitlements) and falling back to the plan catalog.
 */
export function entitlementValue(
  planCode: string,
  key: EntitlementKey,
  overrides?: Partial<Record<EntitlementKey, EntitlementValue>>,
): EntitlementValue {
  if (overrides && key in overrides && overrides[key] !== undefined) {
    return overrides[key] as EntitlementValue;
  }
  return planDefinition(planCode).entitlements[key];
}

export function isFeatureEnabled(
  planCode: string,
  key: EntitlementKey,
  overrides?: Partial<Record<EntitlementKey, EntitlementValue>>,
): boolean {
  return entitlementValue(planCode, key, overrides) === true;
}

export function isUnlimited(value: EntitlementValue): boolean {
  return typeof value === "number" && value < 0;
}

/**
 * Whether one more unit of usage is allowed given a numeric limit entitlement.
 * Unlimited (-1) always allows; booleans gate strictly on being enabled.
 */
export function isWithinLimit(limit: EntitlementValue, currentUsage: number): boolean {
  if (typeof limit === "boolean") return limit;
  if (isUnlimited(limit)) return true;
  return currentUsage < limit;
}

export type UsageCheck = {
  allowed: boolean;
  limit: EntitlementValue;
  remaining: number | null;
};

export function checkUsage(
  planCode: string,
  key: EntitlementKey,
  currentUsage: number,
  overrides?: Partial<Record<EntitlementKey, EntitlementValue>>,
): UsageCheck {
  const limit = entitlementValue(planCode, key, overrides);
  const allowed = isWithinLimit(limit, currentUsage);
  let remaining: number | null = null;
  if (typeof limit === "number" && !isUnlimited(limit)) {
    remaining = Math.max(0, limit - currentUsage);
  }
  return { allowed, limit, remaining };
}
