import Stripe from "stripe";

export const PRO_PRICE_ID = "price_1UdsqbCEX7Q6EhblZuFBWLp9";

export function getStripe() {
  const key = process.env["STRIPE_SECRET_KEY"];
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  // Fetch client keeps Stripe compatible with the Worker runtime.
  return new Stripe(key, { httpClient: Stripe.createFetchHttpClient() });
}
