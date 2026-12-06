import { estimateRadiusEarth, hzFluxLimits, insolation } from "./physics.ts";

/**
 * A deliberately simple, transparent "habitability score". TOY MODEL.
 * It measures how Earth-like the conditions look on paper. It is NOT a probability of life,
 * and real habitability depends on atmosphere, water, magnetic field, tides, flares and more.
 */

export type HostKind = "main-sequence" | "pulsar" | "white-dwarf" | "none";

export type HabInput = {
  hostKind: HostKind;
  teffK: number;
  lumSolar: number;
  aAU: number;
  radiusEarth?: number;
  massEarth?: number;
};

export type HabBreakdown = {
  flux: number;
  size: number;
  host: number;
  score: number; // 0-100
  fluxS: number;
  radiusUsed: number | null;
  radiusKnown: boolean;
  massKnown: boolean;
  notes: string[];
};

const W_FLUX = 0.4;
const W_SIZE = 0.25;
const W_HOST = 0.35;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * clamp01(t);

/** 1 inside the conservative zone, ~0.55 at the optimistic edges, then falls ~e^(-3) per decade of flux. */
export function fluxFactor(s: number, teffK: number): number {
  const f = hzFluxLimits(teffK);
  if (s <= 0) return 0;
  if (s <= f.hotConservative && s >= f.coldConservative) return 1;
  if (s > f.hotConservative) {
    if (s <= f.hotOptimistic) return lerp(1, 0.55, (s - f.hotConservative) / (f.hotOptimistic - f.hotConservative));
    return 0.55 * Math.exp(-3 * Math.log10(s / f.hotOptimistic));
  }
  if (s >= f.coldOptimistic) return lerp(1, 0.55, (f.coldConservative - s) / (f.coldConservative - f.coldOptimistic));
  return 0.55 * Math.exp(-3 * Math.log10(f.coldOptimistic / s));
}

/** Rocky-planet likelihood from radius: Earth-like 0.8-1.25 R⊕ scores 1; above ~1.6 R⊕ most planets keep thick gas envelopes. */
export function sizeFactor(radiusEarth: number): number {
  const r = radiusEarth;
  if (r < 0.4) return 0.1;
  if (r < 0.8) return lerp(0.1, 1, (r - 0.4) / 0.4);
  if (r <= 1.25) return 1;
  if (r < 1.6) return lerp(1, 0.5, (r - 1.25) / 0.35);
  if (r < 2.0) return lerp(0.5, 0.1, (r - 1.6) / 0.4);
  if (r < 4) return lerp(0.1, 0.02, (r - 2) / 2);
  return 0.01;
}

/** Host-star penalty: flares and tidal locking around red dwarfs, short lifetimes for hot stars, lethal radiation near remnants. */
export function hostFactor(kind: HostKind, teffK: number): number {
  if (kind === "none") return 0.05;
  if (kind === "pulsar") return 0.02;
  if (kind === "white-dwarf") return 0.15;
  if (teffK > 7500) return 0.2;
  if (teffK > 6000) return 0.85;
  if (teffK > 3900) return 1;
  if (teffK > 3000) return 0.55;
  return 0.4;
}

export function habitability(input: HabInput): HabBreakdown {
  const notes: string[] = [];
  const s = input.hostKind === "none" ? 0 : insolation(input.lumSolar, input.aAU);
  const flux = input.hostKind === "none" ? 0 : fluxFactor(s, input.teffK);
  const radiusKnown = input.radiusEarth !== undefined;
  const massKnown = input.massEarth !== undefined;
  let radiusUsed: number | null = null;
  if (radiusKnown) radiusUsed = input.radiusEarth!;
  else if (massKnown) {
    radiusUsed = estimateRadiusEarth(input.massEarth!);
    notes.push("Radius estimated from mass (planet does not transit).");
  }
  const size = radiusUsed === null ? 0.3 : sizeFactor(radiusUsed);
  if (radiusUsed === null) notes.push("No size data: assumed 0.3.");
  const host = hostFactor(input.hostKind, input.teffK);
  if (input.hostKind === "main-sequence" && input.teffK <= 3900) notes.push("Red dwarf: flares, tidal locking, long fiery youth.");
  if (input.hostKind === "pulsar") notes.push("Pulsar: a stream of X-rays and particles.");
  if (input.hostKind === "none") notes.push("No star: no light, only internal heat.");
  const score = 100 * Math.exp(W_FLUX * Math.log(Math.max(flux, 1e-4)) + W_SIZE * Math.log(Math.max(size, 1e-4)) + W_HOST * Math.log(Math.max(host, 1e-4)));
  return { flux, size, host, score: Math.round(score * 10) / 10, fluxS: s, radiusUsed, radiusKnown, massKnown, notes };
}

export const SCORE_EXPLAINER = [
  { key: "flux", label: "Starlight", weight: W_FLUX, text: "How the stellar flux compares with the habitable-zone limits (Kopparapu 2013). Inside the conservative zone = 1." },
  { key: "size", label: "Size", weight: W_SIZE, text: "Planets under ~1.6 R⊕ are mostly rocky. Bigger ones usually keep thick hydrogen envelopes." },
  { key: "host", label: "Host star", weight: W_HOST, text: "Red dwarfs flare and lock planets; hot stars die young; pulsars and rogue planets get little to no usable light." },
] as const;

/** Weighted geometric mean, so any factor near zero drags the whole score down. */
export const SCORE_FORMULA = "score = 100 × flux^0.40 × size^0.25 × host^0.35";
