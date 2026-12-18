export const FALLBACK_ORIGIN = "https://pixel-perfect-replay-35098.lovable.app";

// Exact project-owned origins only. Sharing a hosting suffix does not imply trust.
const PROJECT_ORIGINS = new Set([
  FALLBACK_ORIGIN,
  "https://id-preview--39862737-5dc9-4953-adf7-4a085955af5e.lovable.app",
  "https://project--39862737-5dc9-4953-adf7-4a085955af5e-dev.lovable.app",
]);

/** Accepts an exact project origin or a server-listed custom domain; otherwise uses the published app. */
export function safeOrigin(input: unknown, customDomains: string[] = []): string {
  if (typeof input !== "string") return FALLBACK_ORIGIN;
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || url.origin !== input.replace(/\/$/, "")) return FALLBACK_ORIGIN;
    const host = url.hostname.toLowerCase();
    if (PROJECT_ORIGINS.has(url.origin) || (!url.port && customDomains.includes(host))) return url.origin;
  } catch {}
  return FALLBACK_ORIGIN;
}
