export const PAID_PLANS = ["pro", "team"] as const;
export type PaidPlan = (typeof PAID_PLANS)[number];
export const isPaidPlan = (plan: unknown): plan is PaidPlan =>
  typeof plan === "string" && (PAID_PLANS as readonly string[]).includes(plan);
