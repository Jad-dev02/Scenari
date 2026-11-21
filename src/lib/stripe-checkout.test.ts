import { describe, expect, it } from "vitest";
import { paidCheckoutTier } from "./stripe-checkout";

const session = { mode: "subscription", payment_status: "paid", client_reference_id: "owner", metadata: { user_id: "owner", plan_tier: "pro" } };
describe("verified checkout entitlement rules", () => {
  it("does not upgrade unpaid checkout sessions", () => {
    expect(paidCheckoutTier(session)).toBe("pro");
    expect(paidCheckoutTier({ ...session, payment_status: "unpaid" })).toBeNull();
  });
  it("accepts only Pro or Team metadata", () => {
    expect(paidCheckoutTier({ ...session, metadata: { ...session.metadata, plan_tier: "team" } })).toBe("team");
    expect(paidCheckoutTier({ ...session, metadata: { ...session.metadata, plan_tier: "admin" } })).toBeNull();
    expect(paidCheckoutTier({ ...session, metadata: null })).toBeNull();
  });
  it("rejects mismatched owners and non-subscription payments", () => {
    expect(paidCheckoutTier({ ...session, metadata: { ...session.metadata, user_id: "another-owner" } })).toBeNull();
    expect(paidCheckoutTier({ ...session, mode: "payment" })).toBeNull();
  });
});