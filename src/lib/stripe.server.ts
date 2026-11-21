import Stripe from "stripe";

export const PRICE_IDS = {
  pro: "price_1Udv1jCEX7Q6EhblYMxcdFFM",
  team: "price_1UdveZCEX7Q6Ehbl0rwI81jS",
} as const;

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
