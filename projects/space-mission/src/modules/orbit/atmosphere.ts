// US Standard Atmosphere 1976 densities (kg/m^3) at selected geometric altitudes (km); log-linear interpolation.
// Above ~150 km real density varies by an order of magnitude with solar activity; these are mean values.
const H = [0, 5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 150, 200, 300, 400];
const RHO = [
  1.225, 0.7364, 0.4135, 0.1948, 0.08891, 0.04008, 0.01841, 0.003996, 0.001027, 0.0003097, 0.00008283,
  0.00001846, 0.000003416, 5.604e-7, 9.708e-8, 2.222e-8, 8.152e-9, 2.076e-9, 2.541e-10, 1.916e-11, 2.803e-12,
];
const LN = RHO.map(Math.log);

/** Air density in kg/m^3 at altitude `altKm` (clamped to the table). */
export function airDensity(altKm: number): number {
  if (altKm <= 0) return RHO[0];
  if (altKm >= 400) return RHO[RHO.length - 1] * Math.exp(-(altKm - 400) / 60);
  let i = 1;
  while (i < H.length - 1 && H[i] < altKm) i++;
  const f = (altKm - H[i - 1]) / (H[i] - H[i - 1]);
  return Math.exp(LN[i - 1] + f * (LN[i] - LN[i - 1]));
}

/** Speed of sound (m/s), coarse 1976-standard profile, enough for Mach display. */
export function speedOfSound(altKm: number): number {
  if (altKm < 11) return 340.3 - 4.1 * altKm;
  if (altKm < 20) return 295;
  if (altKm < 32) return 295 + 3.1 * (altKm - 20);
  if (altKm < 47) return 332;
  if (altKm < 51) return 332;
  if (altKm < 71) return 332 - 5.1 * (altKm - 51);
  if (altKm < 86) return 230 + 4.4 * (altKm - 71);
  return 296;
}
