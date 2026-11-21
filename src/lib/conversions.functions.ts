import { createServerFn } from "@tanstack/react-start";
import { getCookie, setCookie, getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { BATCH_NOTE, TARGET_FORMATS, countStories, currentMonthlyUsage, validateInput } from "@/lib/scenari";

const conversionInput = z.object({
  input: z.string().max(15_000),
  format: z.enum(TARGET_FORMATS),
  includeEdgeCases: z.boolean().optional(),
  baseUrl: z.string().max(500).optional(),
  domContext: z.string().max(4000).optional(),
});
type ConversionInput = z.infer<typeof conversionInput>;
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
  .inputValidator((input: ConversionInput) => conversionInput.parse(input))
  .handler(async ({ data, context }): Promise<ReadableStream<ConvertEvent>> => {
    const invalid = validateInput(data.input);
    if (invalid) return single({ type: "error", error: invalid });
    // Multi-story batches are a Team feature; check the plan before reserving quota.
    if (countStories(data.input) > 1) {
      const tier = await context.supabase.from("profiles").select("plan_tier").eq("id", context.userId).maybeSingle();
      if (tier.data?.plan_tier !== "team") return single({ type: "error", error: BATCH_NOTE, limit: "team" });
    }
    // Quota reservation, plan lookup and module load run in parallel before AI work.
    const [reservation, profile, { streamAndSave }] = await Promise.all([
      context.supabase.rpc("reserve_conversion", { p_input: data.input, p_format: data.format }),
      context.supabase.from("profiles").select("plan_tier").eq("id", context.userId).maybeSingle(),
      import("@/lib/generate-tests.server"),
    ]);
    if (reservation.error || !reservation.data) return quotaError(reservation.error?.message ?? "");
    // Page context is a paid feature; ignore it for free accounts.
    const paid = Boolean(profile.data?.plan_tier && profile.data.plan_tier !== "free");
    const page = paid ? { baseUrl: data.baseUrl ?? "", domContext: data.domContext ?? "" } : undefined;
    return streamAndSave(reservation.data, data.input, data.format, undefined, data.includeEdgeCases ?? false, page);
  });

export const convertGuest = createServerFn({ method: "POST" })
  .inputValidator((input: ConversionInput) => conversionInput.parse(input))
  .handler(async ({ data }): Promise<ReadableStream<ConvertEvent>> => {
    const invalid = validateInput(data.input);
    if (invalid) return single({ type: "error", error: invalid });
    if (countStories(data.input) > 1) return single({ type: "error", error: BATCH_NOTE, limit: "team" });
    let guestId = getCookie("scenari_guest");
    if (!guestId || !/^[a-f0-9-]{36}$/.test(guestId)) {
      guestId = crypto.randomUUID();
      setCookie("scenari_guest", guestId, {
        httpOnly: true,
        sameSite: "strict",
        secure: new URL(getRequest().url).protocol === "https:",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    // Cloudflare supplies this trusted header. Cookie identity is the local-development fallback.
    const address = getRequest().headers.get("cf-connecting-ip");
    const identity = address ? `scenari:ip:${address}` : `scenari:guest:${guestId}`;
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(identity));
    const fingerprint = Array.from(new Uint8Array(digest), (value) =>
      value.toString(16).padStart(2, "0"),
    ).join("");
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
