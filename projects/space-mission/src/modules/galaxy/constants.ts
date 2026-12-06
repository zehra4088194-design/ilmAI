// Shared constants for the Milky Way scene. All lengths in light-years (ly), times in Myr,
// speeds in ly/Myr unless a name ends in Kms. Mass in solar masses.
export const TAU = Math.PI * 2;
/** 1 km/s expressed in ly/Myr. */
export const LY_PER_KMS_MYR = 3.33565;
/** Gravitational constant in ly^3 / (Msun Myr^2). */
export const G_LY = 0.156082;
/** Sun-Galactic-centre distance used by the model (measurements range ~26,000-27,000 ly). */
export const R_SUN = 26000;
/** Nominal galactic year (published estimates 220-250 Myr). */
export const GALACTIC_YEAR_MYR = 225;
export const ARM_PITCH_DEG = 12;
export const ARM_B = Math.tan((ARM_PITCH_DEG * Math.PI) / 180);
export const SGRA_MASS = 4.3e6;
export const AU_PER_LY = 63241.077;
export const LY_PER_AU = 1 / AU_PER_LY;
export const DAYS_PER_YEAR = 365.25;
/** Bar axis angle (math convention, x right, y up). Sun sits at angle -90deg, centre direction is +y; the bar leads the Sun-centre line by ~27 deg. */
export const BAR_ANGLE = ((90 + 27) * Math.PI) / 180;
export const BAR_HALF_LENGTH = 10500;
export const DISC_RADIUS = 52000;
export const HALO_RADIUS = 100000;
export const wrapPi = (a: number) => {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
};
export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
