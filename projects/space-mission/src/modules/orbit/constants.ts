// Physical constants for the Earth-orbit module. Units: km, s, rad unless noted.
// Sources: IAU/IERS nominal values; rounded as in standard astrodynamics texts.

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export const MU_EARTH = 398600.4418; // km^3/s^2
export const R_EARTH = 6378.137; // equatorial radius, km
export const MU_MOON = 4902.8001; // km^3/s^2
export const R_MOON = 1737.4; // km
export const A_MOON = 384400; // mean Earth-Moon distance, km
export const T_MOON = 27.321661 * 86400; // sidereal month, s
export const N_MOON = TAU / T_MOON; // rad/s
export const SIDEREAL_DAY = 86164.0905; // s
export const OMEGA_EARTH = TAU / SIDEREAL_DAY; // rad/s
export const J2 = 1.08263e-3;
export const OBLIQUITY = 23.4393 * DEG;
export const AU = 149597870.7; // km
export const MU_SUN = 1.32712440018e11;
export const SECONDS_PER_YEAR = 365.2422 * 86400;
export const G0 = 9.80665; // m/s^2
export const KARMAN = 100; // km, conventional edge of space
export const ATMO_TOP = 120; // km, entry interface used by the re-entry sim

/** Mass ratio Moon / (Earth + Moon). */
export const MOON_MASS_RATIO = MU_MOON / (MU_EARTH + MU_MOON);

/** Reference objects (approximate, as of late 2026). The ISS altitude drifts 400-425 km with reboosts. */
export const ISS = { altKm: 420, incDeg: 51.64, name: "ISS" } as const;
export const HUBBLE = { altKm: 530, incDeg: 28.47, name: "Hubble" } as const;
export const TIANGONG = { altKm: 390, incDeg: 41.47, name: "Tiangong" } as const;
