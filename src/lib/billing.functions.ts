import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function origin() {
  const request = getRequest();
  return request.headers.get("origin") ?? new URL(request.url).origin;
}

async function customerFor(userId: string, email: string | undefined) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { getStripe } = await import("@/lib/stripe.server");
  const { data } = await supabaseAdmin
    .from("profiles")
    .select("stripe_customer_id")
    .eq("id", userId)
    .single();
  if (data?.stripe_customer_id) return data.stripe_customer_id;
  const customer = await getStripe().customers.create({
    ...(email ? { email } : {}),
    metadata: { user_id: userId },
  });
  await supabaseAdmin.from("profiles").update({ stripe_customer_id: customer.id }).eq("id", userId);
  return customer.id;
}

export const createCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { getStripe, PRO_PRICE_ID } = await import("@/lib/stripe.server");
    const email = typeof context.claims["email"] === "string" ? context.claims["email"] : undefined;
    try {
      const customer = await customerFor(context.userId, email);
      const base = origin();
      const session = await getStripe().checkout.sessions.create({
        mode: "subscription",
        customer,
        client_reference_id: context.userId,
        line_items: [{ price: PRO_PRICE_ID, quantity: 1 }],
        subscription_data: { metadata: { user_id: context.userId } },
        success_url: `${base}/?checkout=success`,
        cancel_url: `${base}/`,
      });
      return { url: session.url };
    } catch (error) {
      console.error("[create-checkout]", error);
      return { url: null, error: "Checkout could not start. Try again." };
    }
  });

export const createPortal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { getStripe } = await import("@/lib/stripe.server");
    const email = typeof context.claims["email"] === "string" ? context.claims["email"] : undefined;
    try {
      const customer = await customerFor(context.userId, email);
      const session = await getStripe().billingPortal.sessions.create({
        customer,
        return_url: `${origin()}/`,
      });
      return { url: session.url };
    } catch (error) {
      console.error("[customer-portal]", error);
      return { url: null, error: "Billing could not open. Try again." };
    }
  });
