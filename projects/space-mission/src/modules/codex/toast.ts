// Tiny imperative toast so discoveries are announced even when the Codex panel is closed.
// No animation, so it is safe for prefers-reduced-motion.
let host: HTMLElement | null = null;

export function showToast(text: string, ms = 3200) {
  if (typeof document === "undefined") return;
  if (!host || !host.isConnected) {
    host = document.createElement("div");
    host.setAttribute("role", "status");
    host.setAttribute("aria-live", "polite");
    host.className = "pointer-events-none fixed bottom-16 left-1/2 z-[60] flex w-[min(92vw,360px)] -translate-x-1/2 flex-col items-center gap-1.5";
    document.body.appendChild(host);
  }
  const el = document.createElement("div");
  el.className = "rounded-xl border border-primary/50 bg-surface/95 px-3 py-2 text-center text-sm text-fg shadow-lg backdrop-blur";
  el.textContent = text;
  host.appendChild(el);
  while (host.childElementCount > 3) host.firstElementChild?.remove();
  window.setTimeout(() => el.remove(), ms);
}
