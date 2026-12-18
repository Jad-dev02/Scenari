import { createServerFn } from "@tanstack/react-start";
import { safeOrigin } from "@/lib/redirect-origin";
import { isPaidPlan, type PaidPlan } from "@/lib/plans";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const CUSTOM_DOMAINS: string[] = [];
const originInput = (data: unknown) =>
  ({ origin: typeof (data as { origin?: unknown } | null)?.origin === "string" ? (data as { origin: string }).origin : "" });

const checkoutInput = (data: unknown) => {
  const plan = (data as { plan?: unknown } | null)?.plan;
  return { ...originInput(data), plan: (isPaidPlan(plan) ? plan : "pro") as PaidPlan };
};

export const createCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(checkoutInput)
  .handler(async ({ context, data }) => {
    const { getStripe, getCheckoutPrice, createStripeCustomer } = await import("@/lib/stripe.server");
    const email = typeof context.claims["email"] === "string" ? context.claims["email"] : undefined;
    try {
      const price = await getCheckoutPrice(data.plan);
      const profile = await context.supabase.from("profiles").select("stripe_customer_id").eq("id", context.userId).single();
      if (profile.error) throw new Error("Billing account could not be loaded.");
      const customer = profile.data.stripe_customer_id ?? await createStripeCustomer(context.userId, email);
      const base = safeOrigin(data.origin, CUSTOM_DOMAINS);
      const session = await getStripe().checkout.sessions.create({
        mode: "subscription",
        customer,
        client_reference_id: context.userId,
        line_items: [{ price, quantity: 1 }],
        metadata: { plan_tier: data.plan, user_id: context.userId },
        subscription_data: { metadata: { user_id: context.userId, plan_tier: data.plan } },
        success_url: `${base}/?checkout=success`,
        cancel_url: `${base}/`,
      });
      return { url: session.url };
    } catch (error) {
      console.error("[create-checkout]", { failed: true });
      return { url: null, error: "Checkout could not start. Try again." };
    }
  });

const NO_SUBSCRIPTION_MESSAGE = "No active live Stripe subscription found for this account.";

export const createPortal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(originInput)
  .handler(async ({ context, data }) => {
    const { getStripe } = await import("@/lib/stripe.server");
    try {
      const { data: profile, error: profileError } = await context.supabase
        .from("profiles")
        .select("stripe_customer_id")
        .eq("id", context.userId)
        .single();
      if (profileError) throw new Error("Billing account could not be loaded.");
      const customerId = profile?.stripe_customer_id;
      if (!customerId) return { url: null, status: 404, error: NO_SUBSCRIPTION_MESSAGE };
      // A stored customer from test mode does not exist in live mode; retrieving it throws.
      const customer = await getStripe().customers.retrieve(customerId);
      if (customer.deleted) return { url: null, status: 404, error: NO_SUBSCRIPTION_MESSAGE };
      const session = await getStripe().billingPortal.sessions.create({
        customer: customerId,
        return_url: `${safeOrigin(data.origin, CUSTOM_DOMAINS)}/`,
      });
      return { url: session.url };
    } catch (error) {
      console.error("[customer-portal]", { failed: true });
      const message = error instanceof Error ? error.message : "Billing could not open. Try again.";
      const missing = /no such customer/i.test(message);
      return {
        url: null,
        status: missing ? 404 : 500,
        error: missing ? NO_SUBSCRIPTION_MESSAGE : message,
      };
    }
  });
