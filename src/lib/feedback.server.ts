import { getRequestHeader, getRequest } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { FEEDBACK_LIMIT_MESSAGE, type FeedbackInput } from "./feedback-input";

export async function receiveFeedback(data: FeedbackInput) {
  let userId: string | null = null;
  let email: string | null = null;
  const authorization = getRequestHeader("Authorization");
  if (authorization) {
    const match = /^Bearer (\S+)$/i.exec(authorization);
    if (!match?.[1]) return { ok: false as const, status: 401, error: "Sign in again before sending feedback." };
    const { data: identity, error } = await supabaseAdmin.auth.getUser(match[1]);
    if (error || !identity.user) return { ok: false as const, status: 401, error: "Sign in again before sending feedback." };
    userId = identity.user.id;
    email = identity.user.email ?? null;
  }
  // Only the hosting edge's client-IP header is trusted, never X-Forwarded-For.
  // Local development shares one stable IP bucket; cookies cannot reset the limit.
  const request = getRequest();
  const hostname = new URL(request.url).hostname;
  const address = getRequestHeader("cf-connecting-ip") ||
    (["localhost", "127.0.0.1"].includes(hostname) ? "local-development" : null);
  if (!address) return { ok: false as const, status: 503, error: "Feedback is temporarily unavailable. Try again later." };
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`scenari:feedback:ip:${address}`));
  const ipHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const { error } = await supabaseAdmin.rpc("submit_feedback", {
    ...(userId ? { p_user_id: userId } : {}),
    ...(email ? { p_user_email: email } : {}),
    p_category: data.category,
    p_message: data.message,
    p_output_format: data.outputFormat,
    p_ip_hash: ipHash,
  });
  if (error) {
    const limited = error.message.includes("FEEDBACK_LIMIT");
    return { ok: false as const, status: limited ? 429 : 503, error: limited ? FEEDBACK_LIMIT_MESSAGE : "Feedback could not be received. Try again later." };
  }
  return { ok: true as const, status: 200 };
}