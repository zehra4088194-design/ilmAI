// Gravitational-wave chirp of a compact-binary inspiral (leading-order / quadrupole) plus a crude ringdown.
export const G_MSUN_OVER_C3 = 4.925491e-6; // seconds per solar mass

/** GW150914 (first detection, 14 Sep 2015): about 36 + 29 solar masses merging into about 62, ~410 Mpc (~1.3 Gly) away. */
export const GW150914 = { m1: 36, m2: 29, final: 62, radiated: 3, distanceMly: 1340 };

export const chirpMass = (m1: number, m2: number) => Math.pow(m1 * m2, 0.6) / Math.pow(m1 + m2, 0.2);

/** Gravitational-wave frequency (Hz) a time `tau` seconds before merger, for chirp mass Mc (solar masses). */
export function chirpFrequency(tau: number, mc: number): number {
  return (1 / Math.PI) * Math.pow(5 / (256 * tau), 3 / 8) * Math.pow(G_MSUN_OVER_C3 * mc, -5 / 8);
}

export type Chirp = { t: Float32Array; f: Float32Array; h: Float32Array; mergeIndex: number };

/** Sampled waveform: inspiral up to `fMax`, then a decaying ringdown. h is normalised to roughly [-1, 1]. */
export function makeChirp(m1 = GW150914.m1, m2 = GW150914.m2, seconds = 0.45, n = 900): Chirp {
  const mc = chirpMass(m1, m2);
  const mt = m1 + m2;
  const fRing = 250 * (62 / mt);
  const dt = seconds / n;
  const mergeT = seconds * 0.8;
  const t = new Float32Array(n);
  const f = new Float32Array(n);
  const h = new Float32Array(n);
  let phase = 0;
  let mergeIndex = n - 1;
  for (let i = 0; i < n; i++) {
    const ti = i * dt;
    t[i] = ti;
    if (ti < mergeT) {
      const tau = Math.max(mergeT - ti, 1.5e-3);
      const fi = Math.min(chirpFrequency(tau, mc), fRing);
      f[i] = fi;
      phase += 2 * Math.PI * fi * dt;
      h[i] = Math.pow(fi / fRing, 2 / 3) * Math.sin(phase);
    } else {
      if (mergeIndex === n - 1) mergeIndex = i;
      f[i] = fRing;
      phase += 2 * Math.PI * fRing * dt;
      h[i] = Math.exp(-(ti - mergeT) / 0.012) * Math.sin(phase);
    }
  }
  return { t, f, h, mergeIndex };
}
