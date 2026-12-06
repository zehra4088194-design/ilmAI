/** Drake equation toy. SPECULATIVE: most factors are unknown by many orders of magnitude. */

export type DrakeParams = {
  /** New stars formed per year in the galaxy. */
  rStar: number;
  /** Fraction of stars with planets. */
  fp: number;
  /** Habitable planets per planetary system. */
  ne: number;
  /** Fraction of those that develop life. */
  fl: number;
  /** Fraction of those that develop intelligence. */
  fi: number;
  /** Fraction that release detectable signals. */
  fc: number;
  /** Years a civilisation stays detectable. */
  lifetime: number;
};

export const drake = (p: DrakeParams): number => p.rStar * p.fp * p.ne * p.fl * p.fi * p.fc * p.lifetime;

export const DRAKE_PRESETS: ReadonlyArray<{ id: string; label: string; note: string; params: DrakeParams }> = [
  {
    id: "drake1961",
    label: "Drake 1961",
    note: "Roughly the numbers Frank Drake used at the Green Bank meeting. Gives N = 10.",
    params: { rStar: 10, fp: 0.5, ne: 2, fl: 1, fi: 0.01, fc: 0.01, lifetime: 10000 },
  },
  {
    id: "optimist",
    label: "Optimist",
    note: "Life is easy, intelligence is common, civilisations last. Illustrative only.",
    params: { rStar: 3, fp: 1, ne: 0.4, fl: 0.9, fi: 0.5, fc: 0.5, lifetime: 100000 },
  },
  {
    id: "pessimist",
    label: "Rare Earth",
    note: "Complex life is a fluke and civilisations are brief. Illustrative only.",
    params: { rStar: 1.5, fp: 0.5, ne: 0.1, fl: 0.01, fi: 0.0001, fc: 0.1, lifetime: 300 },
  },
];

export type DrakeRange = { min: number; max: number };
export type DrakeRanges = Record<keyof DrakeParams, DrakeRange>;

/** Wide, illustrative ranges (log-uniform). Loosely in the spirit of Sandberg, Drexler & Ord (2018), not their actual priors. */
export const DEFAULT_RANGES: DrakeRanges = {
  rStar: { min: 1, max: 3 },
  fp: { min: 0.1, max: 1 },
  ne: { min: 0.01, max: 1 },
  fl: { min: 1e-10, max: 1 },
  fi: { min: 1e-6, max: 1 },
  fc: { min: 0.01, max: 1 },
  lifetime: { min: 100, max: 1e8 },
};

function mulberry(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export type DrakeMC = { median: number; p10: number; p90: number; probBelowOne: number; samples: number };

/** Monte Carlo over log-uniform ranges. Deterministic for a seed. */
export function drakeMonteCarlo(ranges: DrakeRanges = DEFAULT_RANGES, n = 4000, seed = 1961): DrakeMC {
  const rnd = mulberry(seed);
  const keys = Object.keys(ranges) as Array<keyof DrakeParams>;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const p = {} as DrakeParams;
    for (const k of keys) {
      const { min, max } = ranges[k];
      p[k] = Math.exp(Math.log(min) + rnd() * (Math.log(max) - Math.log(min)));
    }
    out[i] = drake(p);
  }
  out.sort();
  const q = (f: number) => out[Math.min(n - 1, Math.floor(f * n))]!;
  let below = 0;
  while (below < n && out[below]! < 1) below++;
  return { median: q(0.5), p10: q(0.1), p90: q(0.9), probBelowOne: below / n, samples: n };
}
