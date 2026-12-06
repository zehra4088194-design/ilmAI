// "Beyond the planets": the view from the heliosphere out to the nearest stars. Pure data and maths (no React).
export const AU_PER_LY = 63241.1;
export const MIN_LOG_AU = 0.9; // ~8 AU
export const MAX_LOG_AU = 6.15; // ~1.4 million AU = 22 ly
const OBLIQUITY = (23.4393 * Math.PI) / 180;

/** Right ascension (hours) + declination (degrees) of a direction -> unit vector in ecliptic coordinates (x toward the March equinox, z toward the ecliptic north pole). */
export function eclipticUnit(raH: number, decDeg: number): { x: number; y: number; z: number } {
  const a = (raH * 15 * Math.PI) / 180, d = (decDeg * Math.PI) / 180;
  const xq = Math.cos(d) * Math.cos(a), yq = Math.cos(d) * Math.sin(a), zq = Math.sin(d);
  return { x: xq, y: yq * Math.cos(OBLIQUITY) + zq * Math.sin(OBLIQUITY), z: -yq * Math.sin(OBLIQUITY) + zq * Math.cos(OBLIQUITY) };
}

export type Neighbour = { id: string; name: string; ra: number; dec: number; ly: number; note: string };
// Positions and distances are rounded catalogue values (about 2 significant figures of distance).
export const NEIGHBOURS: readonly Neighbour[] = [
  { id: "proxima", name: "Proxima Centauri", ra: 14.495, dec: -62.68, ly: 4.25, note: "The nearest known star: a faint red dwarf with at least one planet in its habitable zone." },
  { id: "alpha-cen", name: "Alpha Centauri A/B", ra: 14.66, dec: -60.83, ly: 4.37, note: "A pair of Sun-like stars, orbiting each other every 80 years." },
  { id: "barnard", name: "Barnard's Star", ra: 17.963, dec: 4.69, ly: 5.96, note: "A red dwarf with the largest apparent motion of any star in our sky." },
  { id: "wolf-359", name: "Wolf 359", ra: 10.94, dec: 7.0, ly: 7.86, note: "A very faint, flaring red dwarf." },
  { id: "sirius", name: "Sirius", ra: 6.752, dec: -16.72, ly: 8.6, note: "The brightest star in our night sky, with a white-dwarf companion." },
  { id: "eps-eri", name: "Epsilon Eridani", ra: 3.549, dec: -9.46, ly: 10.5, note: "A young Sun-like star with a debris disc." },
  { id: "tau-ceti", name: "Tau Ceti", ra: 1.734, dec: -15.94, ly: 11.9, note: "A nearby Sun-like star, a favourite of planet hunters." },
];

export const RINGS: readonly { au: number; label: string; kind: "orbit" | "boundary" | "cloud" }[] = [
  { au: 1.0, label: "Earth", kind: "orbit" }, { au: 5.2, label: "Jupiter", kind: "orbit" }, { au: 9.58, label: "Saturn", kind: "orbit" },
  { au: 19.2, label: "Uranus", kind: "orbit" }, { au: 30.1, label: "Neptune", kind: "orbit" },
  { au: 94, label: "Termination shock (Voyager 1 crossed it in 2004)", kind: "boundary" },
  { au: 121, label: "Heliopause (Voyager 1 crossed it in 2012)", kind: "boundary" },
  { au: 2000, label: "Oort cloud begins (inferred, never seen)", kind: "cloud" },
  { au: 50000, label: "Oort cloud, outer part (inferred)", kind: "cloud" },
];

/** Which craft to track: [id suffix, short name]. Positions come from the Craft module (approximate). */
export const TRAVELLERS: readonly [string, string][] = [["voyager-1", "Voyager 1"], ["voyager-2", "Voyager 2"], ["pioneer-10", "Pioneer 10"], ["pioneer-11", "Pioneer 11"], ["new-horizons", "New Horizons"]];

/** View tilt: 90 deg = straight down on the ecliptic, 0 = edge-on. */
export const TILT = (62 * Math.PI) / 180;
export function project(x: number, y: number, z: number, scale: number, cx: number, cy: number): { x: number; y: number } {
  return { x: cx + x * scale, y: cy - (y * Math.sin(TILT) + z * Math.cos(TILT)) * scale };
}

export function niceLength(au: number): { au: number; label: string } {
  if (au >= AU_PER_LY * 0.7) { const ly = Math.max(1, Math.round(au / AU_PER_LY)); return { au: ly * AU_PER_LY, label: `${ly} light-year${ly > 1 ? "s" : ""}` }; }
  const p = Math.pow(10, Math.floor(Math.log10(au)));
  const m = au / p >= 5 ? 5 : au / p >= 2 ? 2 : 1;
  return { au: m * p, label: `${(m * p).toLocaleString("en")} AU` };
}
export const lightHours = (au: number): string => {
  const h = (au * 499.005) / 3600; // 499 s per AU
  return h >= 48 ? `${(h / 24).toFixed(1)} light-days` : `${h.toFixed(h < 10 ? 1 : 0)} light-hours`;
};
