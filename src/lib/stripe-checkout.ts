import { isPaidPlan } from "@/lib/plans";

export function paidCheckoutTier(session: {
  mode: string | null;
  payment_status: string;
  client_reference_id: string | null;
  metadata: Record<string, string> | null;
}) {
  const tier = session.metadata?.["plan_tier"];
  const userId = session.client_reference_id;
  if (session.mode !== "subscription" || !userId || session.metadata?.["user_id"] !== userId || !isPaidPlan(tier)) return null;
  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") return null;
  return tier;
}