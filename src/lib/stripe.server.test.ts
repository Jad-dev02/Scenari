import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCheckoutPrice } from "./stripe.server";

const { retrieve } = vi.hoisted(() => ({ retrieve: vi.fn() }));
vi.mock("stripe", () => ({
  default: class {
    static createFetchHttpClient() { return {}; }
    prices = { retrieve };
  },
}));

describe("replacement checkout prices", () => {
  beforeEach(() => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
    retrieve.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["pro", "price_1Uo1wCCEX7Q6Ehbl4ENs4fYc", 900],
    ["team", "price_1Uo1x6CEX7Q6Ehbl6LL6TNtd", 3200],
  ] as const)("passes the supplied %s price to checkout", async (plan, id, amount) => {
    retrieve.mockResolvedValue({
      id, active: true, currency: "usd", unit_amount: amount,
      billing_scheme: "per_unit",
      recurring: { interval: "month", interval_count: 1, usage_type: "licensed" },
    });
    await expect(getCheckoutPrice(plan)).resolves.toBe(id);
    expect(retrieve).toHaveBeenCalledWith(id);
  });

  it("does not pass an outdated price to checkout", async () => {
    retrieve.mockResolvedValue({
      id: "price_test_outdated", active: true, currency: "usd", unit_amount: 1900,
      billing_scheme: "per_unit",
      recurring: { interval: "month", interval_count: 1, usage_type: "licensed" },
    });
    await expect(getCheckoutPrice("pro")).rejects.toThrow("Subscription pricing is not configured yet.");
  });

  it("does not proceed when the price cannot be retrieved in the configured mode", async () => {
    retrieve.mockRejectedValue(new Error("No such price"));
    await expect(getCheckoutPrice("pro")).rejects.toThrow("No such price");
  });
});