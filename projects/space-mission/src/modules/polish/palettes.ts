// Colour data and contrast maths. Pure.
import type { Palette } from "./settings.ts";

export type RGB = [number, number, number];

export const hex = (h: string): RGB => {
  const n = Number.parseInt(h.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** WCAG 2.x relative luminance and contrast ratio. */
export function luminance([r, g, b]: RGB) {
  const f = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function contrast(a: string, b: string) {
  const la = luminance(hex(a));
  const lb = luminance(hex(b));
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Okabe & Ito (2002) colour-universal palette: distinguishable under the common colour-vision deficiencies. */
export const OKABE_ITO = ["#E69F00", "#56B4E9", "#009E73", "#F0E442", "#0072B2", "#D55E00", "#CC79A7"] as const;

export type NebulaPalette = {
  label: string;
  base: RGB; // sky tint
  clouds: [RGB, RGB, RGB];
  strength: number; // 0..1 overall opacity
};

export const NEBULA: Record<Palette, NebulaPalette> = {
  deep: { label: "Deep blue", base: [6, 10, 22], clouds: [[28, 54, 120], [60, 36, 110], [20, 90, 110]], strength: 0.55 },
  ember: { label: "Ember", base: [16, 8, 8], clouds: [[150, 60, 30], [110, 30, 60], [170, 110, 40]], strength: 0.5 },
  aurora: { label: "Aurora", base: [4, 14, 14], clouds: [[20, 130, 110], [40, 90, 150], [90, 50, 140]], strength: 0.5 },
  violet: { label: "Violet", base: [12, 6, 20], clouds: [[110, 50, 160], [160, 60, 120], [50, 60, 150]], strength: 0.55 },
  mono: { label: "Mono", base: [8, 9, 11], clouds: [[70, 74, 80], [50, 54, 60], [90, 92, 96]], strength: 0.45 },
};

/** Colour-vision-safe nebula: only blue / orange / yellow axes (no red-green or purple-pink pairs). */
export const NEBULA_CVD: NebulaPalette = {
  label: "Colour-safe",
  base: [6, 8, 16],
  clouds: [hex("#0072B2"), hex("#56B4E9"), hex("#E69F00")].map(([r, g, b]) => [r * 0.55, g * 0.55, b * 0.55]) as [RGB, RGB, RGB],
  strength: 0.5,
};

export function nebulaFor(palette: Palette, cvd: boolean): NebulaPalette {
  return cvd ? NEBULA_CVD : NEBULA[palette];
}

// ---- UI themes (CSS variables that override the Tailwind @theme tokens) ----
export type ThemeVars = Record<string, string>;

const DARK: ThemeVars = {
  "--color-bg": "#07090c",
  "--color-surface": "#12171c",
  "--color-surface-2": "#1c242c",
  "--color-fg": "#e7e2d6",
  "--color-muted": "#8d948c",
  "--color-primary": "#e3a445",
  "--color-primary-fg": "#1a1206",
  "--color-danger": "#e36a4a",
  "--color-border": "#2c353d",
};
const LIGHT: ThemeVars = {
  "--color-bg": "#eceff2",
  "--color-surface": "#f7f5ef",
  "--color-surface-2": "#e8e3d7",
  "--color-fg": "#16191d",
  "--color-muted": "#4a514b",
  "--color-primary": "#8a4f00",
  "--color-primary-fg": "#ffffff",
  "--color-danger": "#b23a1c",
  "--color-border": "#b6ae9b",
};
const DARK_HC: ThemeVars = {
  "--color-bg": "#000000",
  "--color-surface": "#000000",
  "--color-surface-2": "#14181c",
  "--color-fg": "#ffffff",
  "--color-muted": "#d4d4d4",
  "--color-primary": "#ffd54a",
  "--color-primary-fg": "#000000",
  "--color-danger": "#ff9a7a",
  "--color-border": "#ffffff",
};
const LIGHT_HC: ThemeVars = {
  "--color-bg": "#ffffff",
  "--color-surface": "#ffffff",
  "--color-surface-2": "#eeeeee",
  "--color-fg": "#000000",
  "--color-muted": "#2b2b2b",
  "--color-primary": "#6b3a00",
  "--color-primary-fg": "#ffffff",
  "--color-danger": "#8f1f00",
  "--color-border": "#000000",
};

export function themeVars(theme: "dark" | "light", highContrast: boolean, cvd: boolean): ThemeVars {
  const base = theme === "dark" ? (highContrast ? DARK_HC : DARK) : highContrast ? LIGHT_HC : LIGHT;
  const out = { ...base };
  if (cvd) {
    // swap the amber/orange-red accent pair for the blue/vermillion pair from Okabe-Ito
    if (theme === "dark") {
      out["--color-primary"] = highContrast ? "#7fd0ff" : "#56B4E9";
      out["--color-primary-fg"] = "#001018";
      out["--color-danger"] = highContrast ? "#ff9a5a" : "#E8742A";
    } else {
      out["--color-primary"] = "#005a94";
      out["--color-primary-fg"] = "#ffffff";
      out["--color-danger"] = "#a84300";
    }
  }
  return out;
}

export function themeCss(vars: ThemeVars, extra = ""): string {
  const body = Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(";");
  return `:root{${body}}${extra}`;
}
