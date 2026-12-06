import { FONT_URL, initLang, setLang } from "@/modules/classroom/i18n";
import { store } from "@/modules/classroom/store";
import type { Settings } from "@/modules/classroom/types";

const STYLE_ID = "classroom-a11y-style";
const FONT_ID = "classroom-urdu-font";

const CSS = `
html.cr-large { font-size: 125%; }
html.cr-hc { --color-bg:#000; --color-surface:#000; --color-surface-2:#101010; --color-fg:#fff; --color-muted:#e6e6e6; --color-border:#fff; --color-primary:#ffd84a; --color-primary-fg:#000; --color-danger:#ff8a70; }
html.cr-hc button:focus-visible, html.cr-hc input:focus-visible, html.cr-hc select:focus-visible, html.cr-hc textarea:focus-visible, html.cr-hc [tabindex]:focus-visible { outline: 3px solid #ffd84a; outline-offset: 2px; }
html.cr-reduce *, html.cr-reduce *::before, html.cr-reduce *::after { animation-duration: .001ms !important; transition-duration: .001ms !important; }
.cr-ur { font-family: "Noto Nastaliq Urdu","Noto Naskh Arabic","Jameel Noori Nastaleeq","Alvi Nastaleeq","Scheherazade New","Segoe UI",Tahoma,serif; line-height: 2; }
.cr-ur .cr-ltr { direction: ltr; unicode-bidi: isolate; }
.cr-focus-ring:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
`;

/** Idempotent. Applies large text, high contrast, reduce motion, lite mode, and loads the Urdu web font on demand. */
export function applySettings(s: Settings) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (!document.getElementById(STYLE_ID)) {
    const el = document.createElement("style");
    el.id = STYLE_ID;
    el.textContent = CSS;
    document.head.appendChild(el);
  }
  root.classList.toggle("cr-large", s.largeText);
  root.classList.toggle("cr-hc", s.highContrast);
  root.classList.toggle("cr-reduce", s.reduceMotion);
  root.classList.toggle("cr-lite", s.lite);
  root.dataset.apsisLite = s.lite ? "1" : "0";
  if (s.lang === "ur" && !document.getElementById(FONT_ID)) {
    const link = document.createElement("link");
    link.id = FONT_ID;
    link.rel = "stylesheet";
    link.href = FONT_URL;
    document.head.appendChild(link);
  }
  try {
    window.dispatchEvent(new CustomEvent("apsis:settings", { detail: { lite: s.lite, largeText: s.largeText, highContrast: s.highContrast, reduceMotion: s.reduceMotion, lang: s.lang } }));
  } catch {
    /* ignore */
  }
}

let booted = false;
/** Called once on the client: restores saved settings and keeps the DOM in sync. */
export function bootSettings() {
  if (booted || typeof window === "undefined") return;
  booted = true;
  const st = store();
  initLang(st.settings);
  applySettings(st.settings);
  st.subscribe(() => {
    setLang(st.settings.lang);
    applySettings(st.settings);
  });
}
