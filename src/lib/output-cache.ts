const KEY = "scenari-output-cache";
const MAX_ENTRIES = 40;

/** Reads persisted conversion outputs; newest entries last. */
export function loadOutputCache(): Map<string, string> {
  try {
    const raw = window.localStorage.getItem(KEY);
    const entries = raw ? (JSON.parse(raw) as [string, string][]) : [];
    return new Map(Array.isArray(entries) ? entries.filter((e) => Array.isArray(e) && typeof e[0] === "string" && typeof e[1] === "string") : []);
  } catch {
    return new Map();
  }
}

export function saveOutputCache(cache: Map<string, string>) {
  const entries = [...cache.entries()].slice(-MAX_ENTRIES);
  for (let keep = entries.length; keep > 0; keep = Math.floor(keep / 2)) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(entries.slice(-keep)));
      return;
    } catch {
      // Storage full: retry with fewer entries.
    }
  }
}
