import { createFileRoute } from "@tanstack/react-router";
import Stripe from "stripe";
import { paidCheckoutTier } from "@/lib/stripe-checkout";

export const Route = createFileRoute("/api/public/stripe-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["STRIPE_WEBHOOK_SECRET"];
        const signature = request.headers.get("stripe-signature");
        if (!secret || !signature) return new Response("Unauthorized", { status: 401 });
        const { getStripe } = await import("@/lib/stripe.server");
        const body = await request.text();
        let event: Stripe.Event;
        try {
          event = await getStripe().webhooks.constructEventAsync(
            body,
            signature,
            secret,
            undefined,
            Stripe.createSubtleCryptoProvider(),
          );
        } catch {
          return new Response("Invalid signature", { status: 400 });
        }
        if (!event.livemode) return new Response("Live events required", { status: 400 });
        if (event.type === "checkout.session.completed") {
          const session = event.data.object;
          const customer = typeof session.customer === "string" ? session.customer : session.customer?.id;
          const tier = paidCheckoutTier(session);
          if (tier && session.client_reference_id && customer) {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            const updated = await supabaseAdmin
              .from("profiles")
              .update({ plan_tier: tier, stripe_customer_id: customer })
              .eq("id", session.client_reference_id);
            if (updated.error) return new Response("Subscription update failed", { status: 500 });
          }
        } else if (event.type === "customer.subscription.deleted") {
          const sub = event.data.object;
          const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const updated = await supabaseAdmin.from("profiles").update({ plan_tier: "free" }).eq("stripe_customer_id", customer);
          if (updated.error) return new Response("Subscription update failed", { status: 500 });
        }
        return new Response("ok");
      },
    },
  },
});
