import { G_LY, LY_PER_KMS_MYR } from "./constants.ts";

// Illustrative mass model (not a fit): Hernquist bulge + Miyamoto-Nagai disc + logarithmic dark halo + central black hole.
// Tuned so the circular speed at the Sun's distance is ~220 km/s and the curve is roughly flat, as observed.
export const POT = {
  bhMass: 4.3e6,
  bhSoft: 20,
  bulgeMass: 1.0e10,
  bulgeA: 2300,
  discMass: 5.0e10,
  discA: 9000,
  discB: 900,
  haloVKms: 176,
  haloCore: 16000,
};
const VH2 = (POT.haloVKms * LY_PER_KMS_MYR) ** 2;

/** Writes the acceleration (ly/Myr^2) at (x, y, z) into out[0..2]. `dm` toggles the dark-matter halo. */
export function accel(
  x: number,
  y: number,
  z: number,
  dm: boolean,
  out: ArrayLike<number> & { [i: number]: number },
): void {
  const r2 = x * x + y * y + z * z;
  const r = Math.sqrt(r2) + 1e-9;
  // black hole (softened)
  const s2 = r2 + POT.bhSoft * POT.bhSoft;
  const kBh = (G_LY * POT.bhMass) / (s2 * Math.sqrt(s2));
  // Hernquist bulge: a = -GM / (r+a)^2 * r_hat
  const kBulge = (G_LY * POT.bulgeMass) / ((r + POT.bulgeA) * (r + POT.bulgeA) * r);
  // Miyamoto-Nagai disc
  const B = Math.sqrt(z * z + POT.discB * POT.discB);
  const ab = POT.discA + B;
  const D2 = x * x + y * y + ab * ab;
  const D3 = D2 * Math.sqrt(D2);
  const kDisc = (G_LY * POT.discMass) / D3;
  const kDiscZ = (kDisc * ab) / B;
  // logarithmic halo
  const kHalo = dm ? VH2 / (r2 + POT.haloCore * POT.haloCore) : 0;
  const kxy = kBh + kBulge + kDisc + kHalo;
  out[0] = -kxy * x;
  out[1] = -kxy * y;
  out[2] = -(kBh + kBulge + kHalo) * z - kDiscZ * z;
}

const tmp = [0, 0, 0];
/** Circular speed in the disc plane (ly/Myr). */
export function circularSpeed(R: number, dm: boolean): number {
  if (R < 1) return 0;
  accel(R, 0, 0, dm, tmp);
  return Math.sqrt(R * -tmp[0]);
}
export const circularSpeedKms = (R: number, dm: boolean) => circularSpeed(R, dm) / LY_PER_KMS_MYR;
/** Angular rate (rad/Myr) of a circular orbit at radius R. */
export const omega = (R: number, dm: boolean) => (R < 1 ? 0 : circularSpeed(R, dm) / R);
export const periodMyr = (R: number, dm: boolean) => (2 * Math.PI) / omega(R, dm);

export const LUT_STEP = 100;
export const LUT_MAX = 140000;
/** Angular-rate lookup table (rad/Myr) sampled every LUT_STEP ly. */
export function buildOmegaLUT(dm: boolean): Float32Array {
  const n = Math.floor(LUT_MAX / LUT_STEP) + 2;
  const lut = new Float32Array(n);
  for (let i = 0; i < n; i++) lut[i] = omega(Math.max(i, 0.25) * LUT_STEP, dm);
  return lut;
}
export function lutOmega(lut: Float32Array, R: number): number {
  const f = R / LUT_STEP;
  const i = f | 0;
  if (i >= lut.length - 1) return lut[lut.length - 1];
  const w = f - i;
  return lut[i] * (1 - w) + lut[i + 1] * w;
}
