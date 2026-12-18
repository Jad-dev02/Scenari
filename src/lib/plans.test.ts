import { describe, expect, it } from "vitest";
import { isPaidPlan, MONTHLY_PLAN_CENTS, matchesMonthlyPlanPrice } from "./plans";
describe("paid plans", () => {
  it("pro is unlimited", () => expect(isPaidPlan("pro")).toBe(true));
  it("team is unlimited", () => expect(isPaidPlan("team")).toBe(true));
  it("free is limited", () => expect(isPaidPlan("free")).toBe(false));
  const monthlyPrice = { active: true, currency: "usd", unit_amount: 900, billing_scheme: "per_unit", recurring: { interval: "month", interval_count: 1, usage_type: "licensed" } };
  it("Pro is $9 per month and rejects the old $19 price", () => {
    expect(MONTHLY_PLAN_CENTS.pro).toBe(900);
    expect(matchesMonthlyPlanPrice("pro", monthlyPrice)).toBe(true);
    expect(matchesMonthlyPlanPrice("pro", { ...monthlyPrice, unit_amount: 1900 })).toBe(false);
  });
  it("Team is $32 per month and rejects the old $79 price", () => {
    expect(MONTHLY_PLAN_CENTS.team).toBe(3200);
    expect(matchesMonthlyPlanPrice("team", { ...monthlyPrice, unit_amount: 3200 })).toBe(true);
    expect(matchesMonthlyPlanPrice("team", { ...monthlyPrice, unit_amount: 7900 })).toBe(false);
  });
  it("rejects inactive, non-monthly, and non-USD prices", () => {
    expect(matchesMonthlyPlanPrice("pro", { ...monthlyPrice, active: false })).toBe(false);
    expect(matchesMonthlyPlanPrice("pro", { ...monthlyPrice, currency: "eur" })).toBe(false);
    expect(matchesMonthlyPlanPrice("pro", { ...monthlyPrice, recurring: null })).toBe(false);
    expect(matchesMonthlyPlanPrice("pro", { ...monthlyPrice, recurring: { ...monthlyPrice.recurring, interval: "year" } })).toBe(false);
    expect(matchesMonthlyPlanPrice("pro", { ...monthlyPrice, recurring: { ...monthlyPrice.recurring, interval_count: 2 } })).toBe(false);
    expect(matchesMonthlyPlanPrice("pro", { ...monthlyPrice, recurring: { ...monthlyPrice.recurring, usage_type: "metered" } })).toBe(false);
    expect(matchesMonthlyPlanPrice("pro", { ...monthlyPrice, billing_scheme: "tiered" })).toBe(false);
  });
});
