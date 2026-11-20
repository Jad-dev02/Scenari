export const FALLBACK_ORIGIN = "https://project--39862737-5dc9-4953-adf7-4a085955af5e-dev.lovable.app";

/** Returns the origin if it is an https lovable.app host or a listed custom domain; otherwise the fallback. */
export function safeOrigin(input: unknown, customDomains: string[] = []): string {
  if (typeof input !== "string") return FALLBACK_ORIGIN;
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || url.origin !== input.replace(/\/$/, "")) return FALLBACK_ORIGIN;
    const host = url.hostname.toLowerCase();
    if (host.endsWith(".lovable.app") || customDomains.includes(host)) return url.origin;
  } catch {}
  return FALLBACK_ORIGIN;
}
