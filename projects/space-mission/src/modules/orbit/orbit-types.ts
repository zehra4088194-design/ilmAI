import { A_MOON, DEG, MU_MOON, MU_EARTH, R_EARTH, SIDEREAL_DAY } from "./constants.ts";
import { collinearLagrange } from "./astro.ts";
import { circularSpeed, orbitalPeriod, semiMajorFromPeriod, sunSyncInclination, visViva } from "./kepler.ts";

export type OrbitTypeId = "leo" | "meo" | "geo" | "polar" | "sso" | "molniya" | "tundra" | "gto";

export type OrbitType = {
  id: OrbitTypeId;
  name: string;
  color: string;
  perigeeAlt: number; // km above equatorial radius
  apogeeAlt: number;
  incDeg: number;
  argpDeg: number;
  /** Derived */
  a: number;
  e: number;
  period: number; // s
  perigeeSpeed: number; // km/s
  apogeeSpeed: number;
  blurb: string;
  uses: string[];
};

function make(
  d: Omit<OrbitType, "a" | "e" | "period" | "perigeeSpeed" | "apogeeSpeed">,
): OrbitType {
  const rp = R_EARTH + d.perigeeAlt;
  const ra = R_EARTH + d.apogeeAlt;
  const a = (rp + ra) / 2;
  return {
    ...d,
    a,
    e: (ra - rp) / (ra + rp),
    period: orbitalPeriod(a),
    perigeeSpeed: visViva(rp, a),
    apogeeSpeed: visViva(ra, a),
  };
}

const SSO_ALT = 700;
export const ORBIT_TYPES: OrbitType[] = [
  make({
    id: "leo",
    name: "LEO · Low Earth Orbit",
    color: "#5cc8ff",
    perigeeAlt: 420,
    apogeeAlt: 420,
    incDeg: 51.64,
    argpDeg: 0,
    blurb:
      "Below ~2,000 km. Fast (7.7 km/s) and close: short signal delay, easy to reach, but each satellite sees a small patch of Earth. The ISS orbits here once every ~93 minutes.",
    uses: ["Crewed stations", "Imaging", "Broadband swarms"],
  }),
  make({
    id: "meo",
    name: "MEO · Medium Earth Orbit",
    color: "#7affb4",
    perigeeAlt: 20180,
    apogeeAlt: 20180,
    incDeg: 55,
    argpDeg: 0,
    blurb:
      "2,000–35,786 km. Navigation satellites live here: high enough to see a big part of the planet, low enough for strong signals. GPS orbits twice per sidereal day.",
    uses: ["GPS", "Galileo", "GLONASS", "BeiDou"],
  }),
  make({
    id: "geo",
    name: "GEO · Geostationary Orbit",
    color: "#c9a7ff",
    perigeeAlt: semiMajorFromPeriod(SIDEREAL_DAY) - R_EARTH,
    apogeeAlt: semiMajorFromPeriod(SIDEREAL_DAY) - R_EARTH,
    incDeg: 0,
    argpDeg: 0,
    blurb:
      "Circular, equatorial, 35,786 km up. The period equals Earth's rotation (23 h 56 min 4 s, a sidereal day), so the satellite hangs over one spot on the equator.",
    uses: ["TV broadcast", "Weather imaging", "Communications"],
  }),
  make({
    id: "polar",
    name: "Polar orbit",
    color: "#ff9e7a",
    perigeeAlt: 800,
    apogeeAlt: 800,
    incDeg: 90,
    argpDeg: 0,
    blurb:
      "Passes over both poles. As Earth turns beneath it, one satellite eventually scans the entire surface, which suits mapping and polar coverage.",
    uses: ["Mapping", "Polar weather", "Iridium-style comms"],
  }),
  make({
    id: "sso",
    name: "Sun-synchronous orbit",
    color: "#ffd86b",
    perigeeAlt: SSO_ALT,
    apogeeAlt: SSO_ALT,
    incDeg: sunSyncInclination(R_EARTH + SSO_ALT),
    argpDeg: 0,
    blurb:
      "A slightly retrograde LEO (~98°) whose plane precesses ~1°/day because Earth is oblate (J2), matching Earth's yearly motion. The satellite crosses each latitude at the same local solar time.",
    uses: ["Earth observation", "Climate monitoring", "Weather polar orbiters"],
  }),
  make({
    id: "molniya",
    name: "Molniya orbit",
    color: "#ff6bd5",
    perigeeAlt: 600,
    apogeeAlt: 39700,
    incDeg: 63.4,
    argpDeg: 270,
    blurb:
      "Highly elliptical, 12-hour orbit at the critical inclination 63.4°, which freezes the apsides. Apogee hangs over the northern hemisphere for ~8 hours, ideal for high-latitude Russia.",
    uses: ["High-latitude comms", "Early warning"],
  }),
  make({
    id: "tundra",
    name: "Tundra orbit",
    color: "#6bffe8",
    perigeeAlt: 24500,
    apogeeAlt: 47000,
    incDeg: 63.4,
    argpDeg: 270,
    blurb:
      "Like Molniya but with a 24-hour period: the satellite traces a figure-8 over one longitude and spends most of its time over the northern hemisphere.",
    uses: ["Regional radio (Sirius XM)", "High-latitude coverage"],
  }),
  make({
    id: "gto",
    name: "GTO · Geostationary Transfer Orbit",
    color: "#ffb347",
    perigeeAlt: 250,
    apogeeAlt: 35786,
    incDeg: 27,
    argpDeg: 180,
    blurb:
      "A Hohmann ellipse from LEO up to GEO height. A burn at apogee circularises it into geostationary orbit. Most GEO satellites are delivered here by the rocket.",
    uses: ["Delivery to GEO"],
  }),
];

// ---------- Lagrange points ----------

export type LagrangePoint = {
  id: "L1" | "L2" | "L3" | "L4" | "L5";
  /** Position in the Moon-aligned frame, km: along = toward the Moon, side = 90 deg ahead in orbit. */
  along: number;
  side: number;
  blurb: string;
};

/** Earth–Moon Lagrange points (distances scale with the actual Moon distance). */
export function earthMoonLagrange(moonDist = A_MOON): LagrangePoint[] {
  const mu = MU_MOON / (MU_EARTH + MU_MOON);
  const L = collinearLagrange(mu);
  const c60 = Math.cos(60 * DEG),
    s60 = Math.sin(60 * DEG);
  return [
    { id: "L1", along: L.L1 * moonDist, side: 0, blurb: "Between Earth and Moon, ~58,000 km from the Moon. Unstable." },
    { id: "L2", along: L.L2 * moonDist, side: 0, blurb: "Beyond the Moon (~64,500 km); used for lunar far-side relay satellites. Unstable." },
    { id: "L3", along: L.L3 * moonDist, side: 0, blurb: "Opposite the Moon, slightly farther than the Moon's orbit. Unstable." },
    { id: "L4", along: c60 * moonDist, side: s60 * moonDist, blurb: "60° ahead of the Moon. Stable: dust and trojans can collect here." },
    { id: "L5", along: c60 * moonDist, side: -s60 * moonDist, blurb: "60° behind the Moon. Stable (the Kordylewski dust clouds are claimed here)." },
  ];
}

/** Sun–Earth Lagrange distances (km from Earth along the Sun line), for the explainer card. */
export function sunEarthLagrangeKm() {
  const AU = 149597870.7;
  const muSE = 3.00348959632e-6; // Earth/(Sun+Earth)
  const L = collinearLagrange(muSE);
  return { L1: (1 - L.L1) * AU, L2: (L.L2 - 1) * AU };
}

export { circularSpeed };
