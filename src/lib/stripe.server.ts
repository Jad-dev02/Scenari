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
