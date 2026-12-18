import Stripe from "stripe";
import { matchesMonthlyPlanPrice, type PaidPlan } from "@/lib/plans";

export const PRICE_IDS = {
  pro: "price_1Uo1wCCEX7Q6Ehbl4ENs4fYc",
  team: "price_1Uo1x6CEX7Q6Ehbl6LL6TNtd",
} as const;

/** Verify the price in the configured Stripe account/mode before charging. */
export async function getCheckoutPrice(plan: PaidPlan) {
  const price = await getStripe().prices.retrieve(PRICE_IDS[plan]);
  if (!matchesMonthlyPlanPrice(plan, price)) {
    throw new Error("Subscription pricing is not configured yet.");
  }
  return price.id;
}

export function getStripe() {
  const key = process.env["STRIPE_SECRET_KEY"];
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  // Fetch client keeps Stripe compatible with the Worker runtime.
  return new Stripe(key, { httpClient: Stripe.createFetchHttpClient() });
}

/** Only called after the authenticated handler has verified the owner. */
export async function createStripeCustomer(userId: string, email: string | undefined) {
  const customer = await getStripe().customers.create({
    ...(email ? { email } : {}),
    metadata: { user_id: userId },
  });
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const stored = await supabaseAdmin.from("profiles").update({ stripe_customer_id: customer.id }).eq("id", userId);
  if (stored.error) throw new Error("Billing account could not be saved.");
  return customer.id;
}
