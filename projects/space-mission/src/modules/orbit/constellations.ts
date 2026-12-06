import { DEG, OMEGA_EARTH, R_EARTH, SIDEREAL_DAY, TAU, ISS, HUBBLE, TIANGONG } from "./constants.ts";
import { orbitalPeriod, semiMajorFromPeriod, sunSyncInclination } from "./kepler.ts";
import { OrbitSet } from "./orbitset.ts";
import { makeRng } from "./rng.ts";

export type ConstellationId =
  | "gps"
  | "galileo"
  | "glonass"
  | "beidou"
  | "geo"
  | "starlink"
  | "iridium"
  | "oneweb"
  | "weather"
  | "recon"
  | "stations";

export type ConstellationInfo = {
  id: ConstellationId;
  name: string;
  color: string;
  /** Real-world satellite count, approximate. */
  realCount: string;
  /** What this layer shows and how it is simplified. */
  blurb: string;
  facts: string[];
  /** Typical orbit, for the legend. */
  orbit: string;
};

export const CONSTELLATIONS: ConstellationInfo[] = [
  {
    id: "gps",
    name: "GPS",
    color: "#7fd0ff",
    realCount: "~31 operational",
    orbit: "20,180 km · 55° · 11 h 58 min",
    blurb:
      "US navigation constellation: six orbital planes of unevenly spaced satellites at ~20,200 km, one orbit per half sidereal day. Slots are drawn evenly spaced.",
    facts: ["Altitude ~20,180 km (a ≈ 26,560 km)", "Inclination 55°, six planes", "Period 11 h 58 min"],
  },
  {
    id: "galileo",
    name: "Galileo",
    color: "#7affb4",
    realCount: "~28 launched (24 + spares)",
    orbit: "23,222 km · 56° · 14 h 05 min",
    blurb: "European system: three planes at 56°, ~23,200 km. Drawn as 3 planes of 9 (24 nominal + spares).",
    facts: ["Altitude 23,222 km", "Inclination 56°, three planes", "Period 14 h 05 min"],
  },
  {
    id: "glonass",
    name: "GLONASS",
    color: "#ff9e7a",
    realCount: "~24 nominal",
    orbit: "19,130 km · 64.8° · 11 h 16 min",
    blurb: "Russian system: three planes of eight at 64.8° so it serves high latitudes well.",
    facts: ["Altitude ~19,130 km", "Inclination 64.8°, three planes", "Period 11 h 16 min"],
  },
  {
    id: "beidou",
    name: "BeiDou",
    color: "#ffd86b",
    realCount: "~45+ (BDS-3 plus older BDS-2)",
    orbit: "MEO 21,528 km · 55° + GEO + IGSO",
    blurb:
      "Chinese system mixing 24 MEO satellites (three planes) with 3 geostationary and 3 inclined geosynchronous (IGSO) satellites that trace a figure-8 over Asia.",
    facts: ["MEO: 21,528 km, 55°, 12 h 53 min", "IGSO: 35,786 km, 55°, 23 h 56 min", "GEO over ~80–144°E"],
  },
  {
    id: "geo",
    name: "Geostationary belt",
    color: "#c9a7ff",
    realCount: "~550+ active (plus retired)",
    orbit: "35,786 km · 0° · 23 h 56 min",
    blurb:
      "Comms and broadcast satellites hovering over one longitude. Positions are statistically plausible (clustered over the Americas, Europe, Asia), not a real catalogue.",
    facts: ["Altitude 35,786 km", "Period = one sidereal day, 23 h 56 min 4 s", "Speed 3.07 km/s"],
  },
  {
    id: "starlink",
    name: "Starlink-style LEO swarm",
    color: "#ffffff",
    realCount: "10,000+ (as of 2026, approximate)",
    orbit: "~480–570 km · 43°–97.6°",
    blurb:
      "Thousands of small broadband satellites in several shells. Drawn as particles from the published shell layout (altitudes, inclinations, plane counts); the density slider thins them for speed.",
    facts: ["Shells at ~53°, 53.2°, 70°, 97.6° and 43°", "Period ~95 min", "Each shell has dozens of evenly spaced planes"],
  },
  {
    id: "iridium",
    name: "Iridium NEXT",
    color: "#ff6bd5",
    realCount: "66 operational + spares",
    orbit: "780 km · 86.4° · 100 min",
    blurb: "Near-polar constellation of 6 planes × 11 satellites, linked by cross-links, covering poles and oceans.",
    facts: ["Altitude 780 km", "Inclination 86.4°", "Six planes ≈31.6° apart"],
  },
  {
    id: "oneweb",
    name: "OneWeb",
    color: "#6bffe8",
    realCount: "~650 launched",
    orbit: "1,200 km · 87.9° · 109 min",
    blurb: "Polar-ish LEO broadband constellation: 12 planes of 49 at 1,200 km (Gen 1).",
    facts: ["Altitude 1,200 km", "Inclination 87.9°", "Period ~109 min"],
  },
  {
    id: "weather",
    name: "Weather satellites",
    color: "#ffb347",
    realCount: "dozens (examples shown)",
    orbit: "Polar SSO ~830 km + GEO",
    blurb:
      "Polar sun-synchronous orbiters (NOAA/MetOp style) scan the whole Earth twice a day; GEO weather satellites (GOES, Meteosat, Himawari style) watch one hemisphere. Examples only.",
    facts: ["Polar SSO: ~830 km, ~98.7°, ~101 min", "GEO: GOES-E 75°W, GOES-W 137°W, Meteosat 0°, Himawari 141°E"],
  },
  {
    id: "recon",
    name: "Earth observation / reconnaissance (illustrative)",
    color: "#ff5f5f",
    realCount: "n/a (illustrative)",
    orbit: "Sun-sync 500–700 km + elliptical 250×1,000 km",
    blurb:
      "Generic imaging satellites. The orbits are typical SSO and low-perigee elliptical shapes, NOT real classified positions.",
    facts: ["Sun-synchronous orbits give constant lighting for repeat imaging", "Low perigee = sharper images, more drag"],
  },
  {
    id: "stations",
    name: "Stations & telescopes",
    color: "#ffe14d",
    realCount: "ISS, Tiangong, Hubble",
    orbit: "390–530 km · 28°–52°",
    blurb: "ISS (51.64°, ~420 km, ~93 min), China's Tiangong (41.5°, ~390 km) and Hubble (28.5°, ~530 km). Phases are illustrative.",
    facts: ["ISS circles Earth ~15.5 times a day", "ISS altitude drifts 400–425 km with reboosts"],
  },
];

/** Index of each group in OrbitSet.group. */
export const GROUP_INDEX: Record<ConstellationId, number> = {
  gps: 0,
  galileo: 1,
  glonass: 2,
  beidou: 3,
  geo: 4,
  starlink: 5,
  iridium: 6,
  oneweb: 7,
  weather: 8,
  recon: 9,
  stations: 10,
};

export type NamedObject = { name: string; index: number; color: string };

export type Catalog = {
  set: OrbitSet;
  /** [start, end) index range per constellation (groups are contiguous). */
  range: Record<ConstellationId, [number, number]>;
  named: NamedObject[];
  starlinkTotal: number;
};

type Walker = {
  group: ConstellationId;
  planes: number;
  perPlane: number;
  a: number;
  e?: number;
  incDeg: number;
  raan0Deg?: number;
  raanSpanDeg?: number;
  phasing?: number;
  argpDeg?: number;
  /** Keep every `stride`-th satellite (for density control). */
  stride?: number;
};

function walker(set: OrbitSet, w: Walker): number {
  const total = w.planes * w.perPlane;
  const stride = Math.max(1, w.stride ?? 1);
  const span = w.raanSpanDeg ?? 360;
  let added = 0;
  let k = 0;
  for (let p = 0; p < w.planes; p++) {
    for (let s = 0; s < w.perPlane; s++, k++) {
      if (stride > 1 && k % stride !== 0) continue;
      const raan = ((w.raan0Deg ?? 0) + (span * p) / w.planes) * DEG;
      const M = TAU * (s / w.perPlane + ((w.phasing ?? 1) * p) / total);
      if (
        set.add(w.a, w.e ?? 0, w.incDeg * DEG, raan, (w.argpDeg ?? 0) * DEG, M, GROUP_INDEX[w.group]) >= 0
      )
        added++;
    }
  }
  return added;
}

export const GEO_A = semiMajorFromPeriod(SIDEREAL_DAY);

export type CatalogOptions = {
  /** GMST (rad) at the scene epoch t = 0, so GEO satellites sit over sensible longitudes. */
  gmst0: number;
  /** 0..1 fraction of the Starlink-style swarm to draw. */
  starlinkDensity: number;
  seed?: number;
};

/** Starlink shell layout (altitude km, inclination deg, planes, satellites per plane). Approximate. */
export const STARLINK_SHELLS = [
  { alt: 550, inc: 53.0, planes: 72, per: 22 },
  { alt: 540, inc: 53.2, planes: 72, per: 22 },
  { alt: 570, inc: 70.0, planes: 36, per: 20 },
  { alt: 560, inc: 97.6, planes: 6, per: 58 },
  { alt: 530, inc: 43.0, planes: 28, per: 40 },
] as const;
export const STARLINK_FULL = STARLINK_SHELLS.reduce((s, x) => s + x.planes * x.per, 0);

export function buildCatalog(opts: CatalogOptions): Catalog {
  const rng = makeRng(opts.seed ?? 7);
  const set = new OrbitSet(12000);
  const range = {} as Record<ConstellationId, [number, number]>;
  const named: NamedObject[] = [];
  const open = (id: ConstellationId) => {
    range[id] = [set.count, set.count];
  };
  const close = (id: ConstellationId) => {
    range[id][1] = set.count;
  };

  // Navigation (MEO)
  open("gps");
  // 6 planes, 31 satellites: five planes of 5 and one of 6.
  for (let p = 0; p < 6; p++) {
    const n = p === 5 ? 6 : 5;
    for (let s = 0; s < n; s++) {
      set.add(
        26560,
        0.005,
        55 * DEG,
        (60 * p + 10) * DEG,
        (s * 11) * DEG,
        TAU * (s / n) + p * 0.9,
        GROUP_INDEX.gps,
      );
    }
  }
  close("gps");
  open("galileo");
  walker(set, { group: "galileo", planes: 3, perPlane: 9, a: 29600, incDeg: 56, raan0Deg: 20, phasing: 1 });
  close("galileo");
  open("glonass");
  walker(set, { group: "glonass", planes: 3, perPlane: 8, a: 25508, incDeg: 64.8, raan0Deg: 40, phasing: 1 });
  close("glonass");
  open("beidou");
  walker(set, { group: "beidou", planes: 3, perPlane: 8, a: 27906, incDeg: 55, raan0Deg: 80, phasing: 1 });
  // 3 IGSO: same ground-track longitude (118E), inclination 55, RAAN spread to separate them
  for (let k = 0; k < 3; k++) {
    const lonDeg = 118;
    // Equator crossing at 118E: RAAN = lon + GMST0 for the ascending node.
    set.add(GEO_A, 0, 55 * DEG, lonDeg * DEG + opts.gmst0, 0, (k * TAU) / 3, GROUP_INDEX.beidou);
  }
  for (const lon of [58.75, 80, 110.5]) {
    set.add(GEO_A, 0, 0, 0, 0, lon * DEG + opts.gmst0, GROUP_INDEX.beidou);
  }
  close("beidou");

  // Geostationary belt: clustered longitudes, a few inclined (old satellites drifting)
  open("geo");
  const hotspots = [-100, -75, -60, -30, 0, 12, 40, 66, 90, 105, 120, 140, 160, 180, -140];
  for (let k = 0; k < 540; k++) {
    const h = hotspots[Math.floor(rng() * hotspots.length)];
    const lon = (rng() < 0.55 ? h + (rng() - 0.5) * 14 : rng() * 360 - 180) * DEG;
    const inc = rng() < 0.15 ? rng() * 6 * DEG : rng() * 0.2 * DEG;
    set.add(GEO_A, 0.0003, inc, rng() * TAU, 0, lon + opts.gmst0, GROUP_INDEX.geo);
  }
  close("geo");

  // LEO swarm
  open("starlink");
  const stride = Math.max(1, Math.round(1 / Math.max(0.05, Math.min(1, opts.starlinkDensity))));
  let sl = 0;
  for (const sh of STARLINK_SHELLS) {
    sl += walker(set, {
      group: "starlink",
      planes: sh.planes,
      perPlane: sh.per,
      a: R_EARTH + sh.alt,
      incDeg: sh.inc,
      phasing: 3,
      stride,
    });
  }
  close("starlink");

  open("iridium");
  walker(set, {
    group: "iridium",
    planes: 6,
    perPlane: 11,
    a: R_EARTH + 780,
    incDeg: 86.4,
    raanSpanDeg: 6 * 31.6,
    phasing: 0,
  });
  close("iridium");
  open("oneweb");
  walker(set, {
    group: "oneweb",
    planes: 12,
    perPlane: 49,
    a: R_EARTH + 1200,
    incDeg: 87.9,
    raanSpanDeg: 180,
    phasing: 0,
    stride: Math.max(1, Math.round(stride / 1.5)),
  });
  close("oneweb");

  open("weather");
  const ssoInc = sunSyncInclination(R_EARTH + 830);
  for (let k = 0; k < 6; k++) {
    set.add(R_EARTH + 830, 0.001, ssoInc * DEG, k * 0.52 + 0.4, 0, rng() * TAU, GROUP_INDEX.weather);
  }
  for (const lon of [-75.2, -137, 0, 141, 105, 77]) {
    set.add(GEO_A, 0, 0, 0, 0, lon * DEG + opts.gmst0, GROUP_INDEX.weather);
  }
  close("weather");

  open("recon");
  for (let k = 0; k < 18; k++) {
    const alt = 500 + rng() * 200;
    set.add(R_EARTH + alt, 0.001, sunSyncInclination(R_EARTH + alt) * DEG, rng() * TAU, 0, rng() * TAU, GROUP_INDEX.recon);
  }
  for (let k = 0; k < 10; k++) {
    // 250 x 1000 km elliptical, inclination ~97 deg
    const rp = R_EARTH + 250,
      ra = R_EARTH + 1000;
    set.add((rp + ra) / 2, (ra - rp) / (ra + rp), (96 + rng() * 3) * DEG, rng() * TAU, rng() * TAU, rng() * TAU, GROUP_INDEX.recon);
  }
  close("recon");

  open("stations");
  const addNamed = (o: { name: string; altKm: number; incDeg: number }, raan: number, M: number, color: string) => {
    const i = set.add(R_EARTH + o.altKm, 0.0005, o.incDeg * DEG, raan * DEG, 0, M * DEG, GROUP_INDEX.stations);
    named.push({ name: o.name, index: i, color });
  };
  addNamed(ISS, 120, 40, "#ffe14d");
  addNamed(TIANGONG, 250, 200, "#ff7a59");
  addNamed(HUBBLE, 20, 300, "#9fd1ff");
  close("stations");

  return { set, range, named, starlinkTotal: sl };
}

export function constellationPeriod(id: ConstellationId, cat: Catalog): number {
  const [s, e] = cat.range[id];
  return s < e ? orbitalPeriod(cat.set.a[s]) : 0;
}

export { OMEGA_EARTH };
