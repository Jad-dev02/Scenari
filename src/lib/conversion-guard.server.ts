import { getCookie, getRequest, setCookie, setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** Trusted edge IP only; guest cookie fallback is for local development. */
export async function enforceConversionBurst(userId?: string): Promise<string> {
  let guestId = getCookie("scenari_guest");
  if (!guestId || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(guestId)) {
    guestId = crypto.randomUUID();
    setCookie("scenari_guest", guestId, {
      httpOnly: true,
      sameSite: "strict",
      secure: new URL(getRequest().url).protocol === "https:",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  const address = getRequest().headers.get("cf-connecting-ip");
  const identity = address ? `scenari:ip:${address}` : `scenari:guest:${guestId}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(identity));
  const fingerprint = Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join("");
  const result = await supabaseAdmin.rpc("check_conversion_burst", {
    p_ip_hash: fingerprint,
    ...(userId ? { p_user_id: userId } : {}),
  });
  if (result.error) {
    const limited = result.error.message.includes("BURST_LIMIT");
    setResponseStatus(limited ? 429 : 503);
    if (limited) setResponseHeader("Retry-After", "60");
    throw Object.assign(new Error(limited ? "Too many conversion requests. Wait a minute and try again." : "Conversion safeguards are unavailable. Try again shortly."), { statusCode: limited ? 429 : 503 });
  }
  return fingerprint;
}