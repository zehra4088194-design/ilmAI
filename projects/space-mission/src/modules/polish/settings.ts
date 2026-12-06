// Polish module settings: typed, sanitised, persisted, observable. Pure (no DOM at import time) so it can be unit tested.

export type QualitySetting = "auto" | "low" | "med" | "high";
export type QualityTier = "low" | "med" | "high";
export type Palette = "deep" | "ember" | "aurora" | "violet" | "mono";
export type TrailStyle = "classic" | "glow" | "comet" | "dotted" | "speed";
export type UiTheme = "dark" | "light";
export type ColorMode = "default" | "cvd";

export type PolishSettings = {
  // sky
  nebula: boolean;
  palette: Palette;
  parallax: boolean;
  twinkle: boolean;
  bloom: boolean;
  grain: boolean;
  vignette: boolean;
  trailStyle: TrailStyle;
  // access
  theme: UiTheme;
  colorMode: ColorMode;
  fontScale: number; // 0.85 .. 1.4
  reducedMotion: boolean;
  highContrast: boolean;
  // audio
  volume: number; // 0..1
  muted: boolean;
  // controls
  haptics: boolean;
  gamepad: boolean;
  gestureHints: boolean;
  // perf
  quality: QualitySetting;
  showFps: boolean;
  // tutorial
  tutorialDone: boolean;
};

export const DEFAULTS: PolishSettings = {
  nebula: true,
  palette: "deep",
  parallax: true,
  twinkle: true,
  bloom: true,
  grain: false,
  vignette: false,
  trailStyle: "classic",
  theme: "dark",
  colorMode: "default",
  fontScale: 1,
  reducedMotion: false,
  highContrast: false,
  volume: 0.5,
  muted: false,
  haptics: true,
  gamepad: false,
  gestureHints: true,
  quality: "auto",
  showFps: false,
  tutorialDone: false,
};

export const STORAGE_KEY = "apsis-polish-v1";
export const PALETTES: Palette[] = ["deep", "ember", "aurora", "violet", "mono"];
export const TRAIL_STYLES: TrailStyle[] = ["classic", "glow", "comet", "dotted", "speed"];
export const QUALITY_SETTINGS: QualitySetting[] = ["auto", "low", "med", "high"];
export const FONT_SCALE_MIN = 0.85;
export const FONT_SCALE_MAX = 1.4;

const oneOf = <T extends string>(value: unknown, list: readonly T[], fallback: T): T =>
  typeof value === "string" && (list as readonly string[]).includes(value) ? (value as T) : fallback;
const bool = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);
const num = (value: unknown, lo: number, hi: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(hi, Math.max(lo, value)) : fallback;

/** Turn untrusted JSON (localStorage) into a complete, valid settings object. */
export function sanitize(raw: unknown): PolishSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULTS;
  return {
    nebula: bool(r.nebula, d.nebula),
    palette: oneOf(r.palette, PALETTES, d.palette),
    parallax: bool(r.parallax, d.parallax),
    twinkle: bool(r.twinkle, d.twinkle),
    bloom: bool(r.bloom, d.bloom),
    grain: bool(r.grain, d.grain),
    vignette: bool(r.vignette, d.vignette),
    trailStyle: oneOf(r.trailStyle, TRAIL_STYLES, d.trailStyle),
    theme: oneOf(r.theme, ["dark", "light"] as const, d.theme),
    colorMode: oneOf(r.colorMode, ["default", "cvd"] as const, d.colorMode),
    fontScale: num(r.fontScale, FONT_SCALE_MIN, FONT_SCALE_MAX, d.fontScale),
    reducedMotion: bool(r.reducedMotion, d.reducedMotion),
    highContrast: bool(r.highContrast, d.highContrast),
    volume: num(r.volume, 0, 1, d.volume),
    muted: bool(r.muted, d.muted),
    haptics: bool(r.haptics, d.haptics),
    gamepad: bool(r.gamepad, d.gamepad),
    gestureHints: bool(r.gestureHints, d.gestureHints),
    quality: oneOf(r.quality, QUALITY_SETTINGS, d.quality),
    showFps: bool(r.showFps, d.showFps),
    tutorialDone: bool(r.tutorialDone, d.tutorialDone),
  };
}

type Storage = Pick<globalThis.Storage, "getItem" | "setItem">;

export function loadSettings(storage?: Storage | null): PolishSettings {
  try {
    const s = storage ?? (typeof localStorage !== "undefined" ? localStorage : null);
    const raw = s?.getItem(STORAGE_KEY);
    return sanitize(raw ? JSON.parse(raw) : null);
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(settings: PolishSettings, storage?: Storage | null) {
  try {
    const s = storage ?? (typeof localStorage !== "undefined" ? localStorage : null);
    s?.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* private mode / quota */
  }
}

// ---- tiny external store (works with useSyncExternalStore) ----
type Listener = () => void;
let current: PolishSettings | null = null;
const listeners = new Set<Listener>();

export function getSettings(): PolishSettings {
  if (!current) current = loadSettings();
  return current;
}

export function updateSettings(patch: Partial<PolishSettings>) {
  const next = sanitize({ ...getSettings(), ...patch });
  current = next;
  saveSettings(next);
  for (const l of [...listeners]) l();
}

export function resetSettings() {
  updateSettings({ ...DEFAULTS, tutorialDone: getSettings().tutorialDone });
}

export function subscribeSettings(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Test helper: drop the cached copy so the next getSettings() re-reads storage. */
export function __resetSettingsCache() {
  current = null;
  listeners.clear();
}
