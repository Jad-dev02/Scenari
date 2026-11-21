import { createServerFn } from "@tanstack/react-start";
import { setResponseStatus } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { BATCH_NOTE, countStories, currentMonthlyUsage } from "@/lib/scenari";
import { parseConversionInput, type ConversionInput } from "@/lib/conversion-input";

function validateRequest(input: unknown): ConversionInput {
  try {
    return parseConversionInput(input);
  } catch (error) {
    setResponseStatus(400);
    throw error;
  }
}
import type { ConvertEvent } from "@/lib/generate-tests.server";

function single(event: ConvertEvent): ReadableStream<ConvertEvent> {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(event);
      controller.close();
    },
  });
}

function quotaError(message: string): ReadableStream<ConvertEvent> {
  if (message.includes("GUEST_LIMIT"))
    return single({ type: "error", error: "Sign in to continue converting.", limit: "guest" });
  if (message.includes("MONTHLY_LIMIT"))
    return single({
      type: "error",
      error: "You’ve used your 5 conversions this month.",
      limit: "monthly",
    });
  return single({ type: "error", error: "Could not start this conversion. Try again." });
}

export const getAccountData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [profile, history] = await Promise.all([
      context.supabase
        .from("profiles")
        .select("plan_tier, conversions_used, usage_month")
        .eq("id", context.userId)
        .single(),
      context.supabase
        .from("conversions")
        .select("id, input_text, target_format, output_code, created_at")
        .eq("user_id", context.userId)
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    if (profile.error || history.error) throw new Error("Your account could not be loaded.");
    return {
      used: currentMonthlyUsage(profile.data.conversions_used, profile.data.usage_month),
      plan: profile.data.plan_tier,
      history: history.data,
    };
  });

export const convertAuthenticated = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: ConversionInput) => input)
  .handler(async ({ data, context }): Promise<ReadableStream<ConvertEvent>> => {
    data = validateRequest(data);
    const { enforceConversionBurst } = await import("@/lib/conversion-guard.server");
    await enforceConversionBurst(context.userId);
    const [profile, { supabaseAdmin }, { streamAndSave }] = await Promise.all([
      context.supabase.from("profiles").select("plan_tier").eq("id", context.userId).maybeSingle(),
      import("@/integrations/supabase/client.server"),
      import("@/lib/generate-tests.server"),
    ]);
    if (profile.error || !profile.data) {
      setResponseStatus(503);
      throw Object.assign(new Error("Your account could not be verified. Try again."), { statusCode: 503 });
    }
    if (countStories(data.input) > 1 && profile.data.plan_tier !== "team") return single({ type: "error", error: BATCH_NOTE, limit: "team" });
    // Service-only reservation prevents direct client RPC calls bypassing Team and burst gates.
    const reservation = await supabaseAdmin.rpc("reserve_conversion_for_user", { p_user_id: context.userId, p_input: data.input, p_format: data.format });
    if (reservation.error || !reservation.data) return quotaError(reservation.error?.message ?? "");
    // Page context is a paid feature; ignore it for free accounts.
    const paid = Boolean(profile.data?.plan_tier && profile.data.plan_tier !== "free");
    const page = paid ? { baseUrl: data.baseUrl ?? "", domContext: data.domContext ?? "" } : undefined;
    return streamAndSave(reservation.data, data.input, data.format, undefined, data.includeEdgeCases ?? false, page);
  });

export const convertGuest = createServerFn({ method: "POST" })
  .inputValidator((input: ConversionInput) => input)
  .handler(async ({ data }): Promise<ReadableStream<ConvertEvent>> => {
    data = validateRequest(data);
    const { enforceConversionBurst } = await import("@/lib/conversion-guard.server");
    const fingerprint = await enforceConversionBurst();
    if (countStories(data.input) > 1) return single({ type: "error", error: BATCH_NOTE, limit: "team" });
    // Guest AI is intentionally public, but a server-held guest quota gates privileged writes.
    const [{ supabaseAdmin }, { streamAndSave }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("@/lib/generate-tests.server"),
    ]);
    const reservation = await supabaseAdmin.rpc("reserve_guest_conversion", {
      p_fingerprint: fingerprint,
      p_input: data.input,
      p_format: data.format,
    });
    if (reservation.error || !reservation.data) return quotaError(reservation.error?.message ?? "");
    return streamAndSave(reservation.data, data.input, data.format, fingerprint, data.includeEdgeCases ?? false);
  });

/** Lightweight warm-up so the server and generation module are loaded before the first Convert. */
export const warmConversion = createServerFn({ method: "GET" }).handler(async () => {
  await import("@/lib/generate-tests.server");
  return { ok: true };
});
