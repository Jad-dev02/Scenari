export function openExternal(url: string) {
  let embedded = true;
  try { embedded = window.self !== window.top; } catch { embedded = true; }
  if (embedded) window.open(url, "_blank", "noopener,noreferrer");
  else window.location.href = url;
}
