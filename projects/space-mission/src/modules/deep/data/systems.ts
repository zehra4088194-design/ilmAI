import type { HostKind } from "../habitability.ts";
import { M_JUP_EARTH, R_JUP_EARTH, keplerA } from "../physics.ts";

/**
 * Famous exoplanet systems. Values are rounded literature values, "as of Nov 2026, approximate".
 * Semi-major axes are DERIVED from period + stellar mass (Kepler's third law), so they are
 * self-consistent. Missing mass or radius = not measured. `estimated` marks values inferred, not measured.
 */

export type PlanetKind = "rocky" | "super-earth" | "mini-neptune" | "neptune" | "hot-jupiter" | "gas-giant" | "lava" | "ice" | "rogue-giant";

export type ExoPlanet = {
  id: string;
  name: string;
  letter: string;
  periodDays: number;
  massEarth?: number;
  radiusEarth?: number;
  /** Mass is a minimum (M sin i). */
  minMass?: boolean;
  kind: PlanetKind;
  albedo?: number;
  candidate?: boolean;
  note: string;
};

export type StarSpec = {
  name: string;
  spectral: string;
  massSolar: number;
  radiusSolar: number;
  teffK: number;
  lumSolar: number;
};

export type ExoSystem = {
  id: string;
  name: string;
  tagline: string;
  hostKind: HostKind;
  host: StarSpec | null;
  /** Circumbinary systems: second star + binary orbit (AU, days, eccentricity). */
  companion?: StarSpec & { binaryPeriodDays: number; binarySepAU: number; ecc: number };
  distanceLy: number;
  discovered: string;
  planets: ExoPlanet[];
  facts: string[];
  caveat?: string;
};

const M = (mj: number) => mj * M_JUP_EARTH;
const R = (rj: number) => rj * R_JUP_EARTH;

export const SYSTEMS: ExoSystem[] = [
  {
    id: "51peg",
    name: "51 Pegasi",
    tagline: "The first hot Jupiter, found in 1995",
    hostKind: "main-sequence",
    host: { name: "51 Pegasi", spectral: "G2-5 IV-V", massSolar: 1.1, radiusSolar: 1.15, teffK: 5790, lumSolar: 1.36 },
    distanceLy: 50,
    discovered: "1995 (Mayor & Queloz, radial velocity)",
    planets: [
      {
        id: "51peg-b",
        name: "51 Pegasi b",
        letter: "b",
        periodDays: 4.2308,
        massEarth: M(0.47),
        minMass: true,
        kind: "hot-jupiter",
        albedo: 0.05,
        note: "Roughly half Jupiter's mass, orbiting in 4.2 days. Nicknamed Dimidium. It does not transit, so its radius is unknown.",
      },
    ],
    facts: [
      "First exoplanet found around a Sun-like star. Mayor and Queloz shared the 2019 Nobel Prize in Physics (with James Peebles) partly for it.",
      "A Jupiter-like world 8× closer to its star than Mercury is to the Sun broke every formation theory of the time and led to the migration idea.",
    ],
    caveat: "Radius shown is estimated from mass (Forecaster relation), not measured.",
  },
  {
    id: "trappist1",
    name: "TRAPPIST-1",
    tagline: "Seven Earth-sized worlds around an ultracool dwarf",
    hostKind: "main-sequence",
    host: { name: "TRAPPIST-1", spectral: "M8 V", massSolar: 0.0898, radiusSolar: 0.1192, teffK: 2566, lumSolar: 0.000553 },
    distanceLy: 40.7,
    discovered: "2016-2017 (TRAPPIST, Spitzer; announced Feb 2017)",
    planets: [
      { id: "t1-b", name: "TRAPPIST-1 b", letter: "b", periodDays: 1.510826, massEarth: 1.374, radiusEarth: 1.116, kind: "rocky", note: "Hottest. JWST found no thick atmosphere (2023)." },
      { id: "t1-c", name: "TRAPPIST-1 c", letter: "c", periodDays: 2.421937, massEarth: 1.308, radiusEarth: 1.097, kind: "rocky", note: "JWST: probably no thick CO2 atmosphere (2023)." },
      { id: "t1-d", name: "TRAPPIST-1 d", letter: "d", periodDays: 4.049219, massEarth: 0.388, radiusEarth: 0.788, kind: "rocky", note: "Lightest. Near the hot edge of the zone." },
      { id: "t1-e", name: "TRAPPIST-1 e", letter: "e", periodDays: 6.101013, massEarth: 0.692, radiusEarth: 0.92, kind: "rocky", note: "Often called the most Earth-like of the seven in size, density and light." },
      { id: "t1-f", name: "TRAPPIST-1 f", letter: "f", periodDays: 9.20754, massEarth: 1.039, radiusEarth: 1.045, kind: "rocky", note: "Density hints at a lot of water or other volatiles." },
      { id: "t1-g", name: "TRAPPIST-1 g", letter: "g", periodDays: 12.352446, massEarth: 1.321, radiusEarth: 1.129, kind: "rocky", note: "Largest of the seven." },
      { id: "t1-h", name: "TRAPPIST-1 h", letter: "h", periodDays: 18.772866, massEarth: 0.326, radiusEarth: 0.755, kind: "ice", note: "Outermost and coldest, orbit still well inside Mercury's." },
    ],
    facts: [
      "All seven orbits fit inside Mercury's orbit around the Sun. Planet periods form a resonant chain (8:5, 5:3, 3:2, 3:2, 4:3, 3:2).",
      "Planet masses and radii from Agol et al. (2021). The star is only slightly bigger than Jupiter.",
    ],
  },
  {
    id: "proxima",
    name: "Proxima Centauri",
    tagline: "The nearest star has a planet in its habitable zone",
    hostKind: "main-sequence",
    host: { name: "Proxima Centauri", spectral: "M5.5 Ve", massSolar: 0.122, radiusSolar: 0.154, teffK: 3042, lumSolar: 0.00155 },
    distanceLy: 4.25,
    discovered: "2016 (Pale Red Dot, radial velocity)",
    planets: [
      {
        id: "proxima-b",
        name: "Proxima b",
        letter: "b",
        periodDays: 11.1868,
        massEarth: 1.07,
        minMass: true,
        kind: "rocky",
        note: "At least 1.07 Earth masses, 11-day year. Probably tidally locked, and its star flares violently.",
      },
    ],
    facts: [
      "Proxima's flares have been observed to brighten it by tens of times in seconds. Whether b keeps an atmosphere is unknown.",
      "Other signals (a candidate 'c' and 'd') have been proposed and are not all confirmed. Only b is shown here.",
    ],
    caveat: "Proxima b does not transit, so its radius and true mass are unmeasured. Radius is estimated.",
  },
  {
    id: "kepler452",
    name: "Kepler-452",
    tagline: "An older Sun, and a planet near an Earth-like orbit",
    hostKind: "main-sequence",
    host: { name: "Kepler-452", spectral: "G2 V", massSolar: 1.037, radiusSolar: 1.11, teffK: 5757, lumSolar: 1.2 },
    distanceLy: 1400,
    discovered: "2015 (Kepler, announced July 2015)",
    planets: [
      {
        id: "k452-b",
        name: "Kepler-452 b",
        letter: "b",
        periodDays: 384.84,
        radiusEarth: 1.63,
        kind: "super-earth",
        note: "A 385-day year around a slightly older, brighter Sun twin. Nicknamed 'Earth's cousin'.",
      },
    ],
    facts: [
      "Its mass was never measured. At 1.6 R⊕ it is right at the edge where planets turn from rocky to gassy, so it may be a mini-Neptune.",
      "The star is about 6 billion years old, some 1.5 billion years older than the Sun.",
    ],
    caveat: "Radius from the discovery paper; later reanalyses revised it. Treat as approximate.",
  },
  {
    id: "kepler186",
    name: "Kepler-186",
    tagline: "First Earth-sized planet found in a habitable zone",
    hostKind: "main-sequence",
    host: { name: "Kepler-186", spectral: "M1 V", massSolar: 0.478, radiusSolar: 0.472, teffK: 3788, lumSolar: 0.0412 },
    distanceLy: 580,
    discovered: "2014 (Kepler; Quintana et al.)",
    planets: [
      { id: "k186-b", name: "Kepler-186 b", letter: "b", periodDays: 3.8867, radiusEarth: 1.07, kind: "rocky", note: "Scorched inner world." },
      { id: "k186-c", name: "Kepler-186 c", letter: "c", periodDays: 7.267, radiusEarth: 1.25, kind: "rocky", note: "Hot." },
      { id: "k186-d", name: "Kepler-186 d", letter: "d", periodDays: 13.342, radiusEarth: 1.4, kind: "super-earth", note: "Warm." },
      { id: "k186-e", name: "Kepler-186 e", letter: "e", periodDays: 22.408, radiusEarth: 1.27, kind: "rocky", note: "Warm, at the hot edge of the zone." },
      { id: "k186-f", name: "Kepler-186 f", letter: "f", periodDays: 129.94, radiusEarth: 1.17, kind: "rocky", note: "Earth-sized, near the cold edge of the habitable zone. Gets about a third of Earth's sunlight." },
    ],
    facts: ["Masses are unmeasured. Kepler-186 f is about 580 light-years away, too far for current atmosphere studies."],
    caveat: "Only radii are measured. Planet masses are not known.",
  },
  {
    id: "hd209458",
    name: "HD 209458",
    tagline: "Osiris: the first transiting planet, and the first seen evaporating",
    hostKind: "main-sequence",
    host: { name: "HD 209458", spectral: "G0 V", massSolar: 1.12, radiusSolar: 1.16, teffK: 6065, lumSolar: 1.65 },
    distanceLy: 159,
    discovered: "1999 (radial velocity; first transit seen the same year)",
    planets: [
      {
        id: "hd209-b",
        name: "HD 209458 b",
        letter: "b",
        periodDays: 3.52475,
        massEarth: M(0.714),
        radiusEarth: R(1.36),
        kind: "hot-jupiter",
        albedo: 0.05,
        note: "Puffy hot Jupiter: 0.7 Jupiter masses but 1.4 Jupiter radii. Its hydrogen envelope streams away in a comet-like tail.",
      },
    ],
    facts: [
      "First planet seen to transit its star, first with a detected atmosphere (sodium, 2001-2002) and first caught losing gas to space.",
      "Mass-loss estimates vary widely (at least ~10^10 g/s). It will not vanish within the star's lifetime.",
    ],
  },
  {
    id: "wasp12",
    name: "WASP-12",
    tagline: "The egg-shaped planet that is being eaten",
    hostKind: "main-sequence",
    host: { name: "WASP-12", spectral: "F6 V", massSolar: 1.43, radiusSolar: 1.66, teffK: 6360, lumSolar: 4.05 },
    distanceLy: 1400,
    discovered: "2008 (WASP, transits)",
    planets: [
      {
        id: "wasp12-b",
        name: "WASP-12 b",
        letter: "b",
        periodDays: 1.09142,
        massEarth: M(1.47),
        radiusEarth: R(1.9),
        kind: "hot-jupiter",
        albedo: 0.05,
        note: "Orbits in 26 hours, so close that the star's gravity stretches it toward an egg shape. Its orbit is shrinking.",
      },
    ],
    facts: [
      "Its period shortens by about 29 milliseconds per year (Yee et al. 2020), so it may be torn apart in a few million years.",
      "It is one of the darkest known planets and fills much of its Roche lobe. The 'egg' is exaggerated in the drawing.",
    ],
  },
  {
    id: "55cnc",
    name: "55 Cancri",
    tagline: "Janssen: a lava world with a 17-hour year",
    hostKind: "main-sequence",
    host: { name: "55 Cancri A (Copernicus)", spectral: "G8 V / K0 IV-V", massSolar: 0.905, radiusSolar: 0.94, teffK: 5196, lumSolar: 0.58 },
    distanceLy: 41,
    discovered: "e: 2004 (RV), transits 2011",
    planets: [
      { id: "55cnc-e", name: "55 Cancri e", letter: "e", periodDays: 0.7365, massEarth: 8.0, radiusEarth: 1.88, kind: "lava", albedo: 0.1, note: "Super-Earth, 17.7-hour year. Dayside is hot enough to melt rock. JWST (2024) hints at a gassy atmosphere." },
      { id: "55cnc-b", name: "55 Cancri b", letter: "b", periodDays: 14.651, massEarth: M(0.83), minMass: true, kind: "gas-giant", note: "Warm giant (approximate minimum mass)." },
      { id: "55cnc-c", name: "55 Cancri c", letter: "c", periodDays: 44.36, massEarth: M(0.17), minMass: true, kind: "neptune", note: "Saturn-mass world (approximate)." },
      { id: "55cnc-f", name: "55 Cancri f", letter: "f", periodDays: 260.9, massEarth: M(0.15), minMass: true, kind: "neptune", note: "Sits in or near the habitable zone, but it is a gas world (approximate)." },
      { id: "55cnc-d", name: "55 Cancri d", letter: "d", periodDays: 5574, massEarth: M(3.8), minMass: true, kind: "gas-giant", note: "A Jupiter-like giant on a long orbit (approximate)." },
    ],
    facts: [
      "Density about 6.6 g/cm³, a bit above Earth's. Early claims of a 'diamond planet' are now disfavoured.",
      "Its dayside brightness changes from year to year, which may be volcanic activity or a changing atmosphere.",
    ],
    caveat: "Planets b, c, f and d are approximate minimum masses from radial velocity.",
  },
  {
    id: "toi700",
    name: "TOI-700",
    tagline: "TESS's first Earth-sized planets in a habitable zone",
    hostKind: "main-sequence",
    host: { name: "TOI-700", spectral: "M2 V", massSolar: 0.416, radiusSolar: 0.42, teffK: 3480, lumSolar: 0.0233 },
    distanceLy: 101,
    discovered: "2020 (TESS; planet e added 2023)",
    planets: [
      { id: "toi700-b", name: "TOI-700 b", letter: "b", periodDays: 9.977, radiusEarth: 1.07, kind: "rocky", note: "Too hot for liquid water." },
      { id: "toi700-c", name: "TOI-700 c", letter: "c", periodDays: 16.051, radiusEarth: 2.63, kind: "mini-neptune", note: "A mini-Neptune." },
      { id: "toi700-d", name: "TOI-700 d", letter: "d", periodDays: 37.426, radiusEarth: 1.07, kind: "rocky", note: "Earth-sized and in the habitable zone. Probably tidally locked." },
      { id: "toi700-e", name: "TOI-700 e", letter: "e", periodDays: 27.81, radiusEarth: 0.95, kind: "rocky", note: "Smaller than Earth, found in 2023, also in the zone." },
    ],
    facts: ["Planets d and e both lie in the habitable zone. Masses are unmeasured."],
    caveat: "Planet masses not measured.",
  },
  {
    id: "psr1257",
    name: "PSR B1257+12",
    tagline: "Planets around a dead star: the first confirmed exoplanets (1992)",
    hostKind: "pulsar",
    host: { name: "PSR B1257+12 (pulsar)", spectral: "neutron star, 6.2 ms spin", massSolar: 1.4, radiusSolar: 0.00001, teffK: 28000, lumSolar: 0.0001 },
    distanceLy: 2300,
    discovered: "1992 (Wolszczan & Frail, pulsar timing)",
    planets: [
      { id: "psr-a", name: "Draugr (A)", letter: "A", periodDays: 25.262, massEarth: 0.02, kind: "rocky", albedo: 0.1, note: "About twice the Moon's mass, the least massive known exoplanet for decades." },
      { id: "psr-b", name: "Poltergeist (B)", letter: "B", periodDays: 66.5419, massEarth: 4.3, kind: "super-earth", albedo: 0.1, note: "A super-Earth around a stellar corpse." },
      { id: "psr-c", name: "Phobetor (C)", letter: "C", periodDays: 98.2114, massEarth: 3.9, kind: "super-earth", albedo: 0.1, note: "Near 3:2 resonance with Poltergeist." },
    ],
    facts: [
      "Likely formed from a disc left after the supernova or a stellar merger. The pulsar's radiation would make the surfaces hostile.",
      "A fourth, much smaller candidate has been proposed further out. Not shown.",
    ],
  },
  {
    id: "kepler16",
    name: "Kepler-16",
    tagline: "Tatooine: a planet circling two stars",
    hostKind: "main-sequence",
    host: { name: "Kepler-16 A", spectral: "K7 V", massSolar: 0.6897, radiusSolar: 0.6489, teffK: 4450, lumSolar: 0.148 },
    companion: { name: "Kepler-16 B", spectral: "M3 V", massSolar: 0.20255, radiusSolar: 0.22623, teffK: 3311, lumSolar: 0.0036, binaryPeriodDays: 41.0793, binarySepAU: 0.2243, ecc: 0.1597 },
    distanceLy: 245,
    discovered: "2011 (Kepler, eclipses of the stars and the planet)",
    planets: [
      { id: "k16-b", name: "Kepler-16 b", letter: "b", periodDays: 228.776, massEarth: M(0.333), radiusEarth: R(0.7538), kind: "gas-giant", note: "Saturn-like and cold. First confirmed planet orbiting two stars, the first 'Tatooine'." },
    ],
    facts: [
      "The planet's sky has two suns of different brightness that swap places every 41 days.",
      "Circumbinary planets orbit outside a stability gap of about 2-4 times the binary separation.",
    ],
    caveat: "The planet sits right at the outer edge of the binary's habitable zone, and it is a gas giant.",
  },
  {
    id: "rogue",
    name: "Rogue planets",
    tagline: "Worlds with no star at all",
    hostKind: "none",
    host: null,
    distanceLy: 80,
    discovered: "2012+ (infrared imaging, microlensing)",
    planets: [
      { id: "rogue-pso", name: "PSO J318.5-22", letter: "", periodDays: 0, massEarth: M(6.5), kind: "rogue-giant", note: "About 6.5 Jupiter masses, free-floating, 80 light-years away. Young (~23 Myr) and still glowing with leftover heat." },
      { id: "rogue-cha", name: "Cha 1107-7626", letter: "", periodDays: 0, massEarth: M(7), kind: "rogue-giant", note: "A young free-floating giant (roughly 5-10 Jupiter masses) that was caught still gathering material from a disc." },
    ],
    facts: [
      "Rogue planets can be ejected from systems or form like tiny stars. Gravitational microlensing finds them even when they are dark.",
      "NASA's Nancy Grace Roman Space Telescope launched 30 Aug 2026 and is expected to find many more by microlensing.",
    ],
    caveat: "These planets have no orbit. They drift. Masses are approximate and some are debated (brown dwarf vs planet).",
  },
];

export function systemById(id: string): ExoSystem {
  return SYSTEMS.find((s) => s.id === id) ?? SYSTEMS[0]!;
}

/** Total mass the planets orbit (M☉). Circumbinary systems use both stars. */
export function orbitedMass(sys: ExoSystem): number {
  if (!sys.host) return 0;
  return sys.host.massSolar + (sys.companion?.massSolar ?? 0);
}

/** Semi-major axis in AU from period and the orbited mass. */
export function planetA(sys: ExoSystem, p: ExoPlanet): number {
  const m = orbitedMass(sys);
  return m > 0 && p.periodDays > 0 ? keplerA(m, p.periodDays) : 0;
}

/** Combined luminosity (L☉). */
export const systemLum = (sys: ExoSystem): number => (sys.host?.lumSolar ?? 0) + (sys.companion?.lumSolar ?? 0);
