export const PAID_PLANS = ["pro", "team"] as const;
export type PaidPlan = (typeof PAID_PLANS)[number];
export const MONTHLY_PLAN_CENTS = { pro: 900, team: 3200 } as const;

/** Only active USD monthly prices matching the displayed plan may be charged. */
export function matchesMonthlyPlanPrice(plan: PaidPlan, price: {
  active: boolean;
  currency: string;
  unit_amount: number | null;
  recurring: { interval: string; interval_count: number; usage_type: string } | null;
  billing_scheme: string;
}): boolean {
  return price.active && price.currency === "usd" && price.unit_amount === MONTHLY_PLAN_CENTS[plan]
    && price.billing_scheme === "per_unit" && price.recurring?.interval === "month"
    && price.recurring.interval_count === 1 && price.recurring.usage_type === "licensed";
}
export const isPaidPlan = (plan: unknown): plan is PaidPlan =>
  typeof plan === "string" && (PAID_PLANS as readonly string[]).includes(plan);
