let done = false;
/** Register the small service worker that caches the app shell and fonts so Apsis works offline after the first load. */
export function registerOffline() {
  if (done || typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  done = true;
  if (!import.meta.env.PROD) return; // dev server assets change constantly
  const base = (import.meta.env.BASE_URL || "/").replace(/\/?$/, "/");
  if (base.startsWith("/project-experiences/")) return; // Study owns the service worker.
  navigator.serviceWorker.register(`${base}classroom-sw.js`, { scope: base }).catch(() => {
    /* offline support is best effort */
  });
}
