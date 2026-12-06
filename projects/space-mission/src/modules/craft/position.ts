// Where is each craft on a given date? Positions are approximate and drawn schematically (see Craft.approx).
import { BODIES, hostOf, isSmallBody } from "./bodies.ts";
import {
  AU_KM, DAY_MS, dist3, fmtAU, fmtKm, keplerPos, len3, lightTime, moonOffset, parseDate, periodSec, planetPos, sph, type PlanetId, type V3,
} from "./ephem.ts";
import type { BodyId, Craft, Place, Status, Waypoint } from "./types.ts";

export type PosState = "cruise" | "orbit" | "surface" | "free" | "lagr" | "escape" | "decay";
export type Pos = { x: number; y: number; z: number; host: BodyId | null; state: PosState; hidden: boolean };
export const newPos = (): Pos => ({ x: 0, y: 0, z: 0, host: null, state: "free", hidden: false });

const tmpA: V3 = { x: 0, y: 0, z: 0 }, tmpB: V3 = { x: 0, y: 0, z: 0 }, tmpC: V3 = { x: 0, y: 0, z: 0 };

/** Heliocentric position of any body (moons ride with their host; small bodies use schematic Kepler orbits). */
export function bodyPos(id: BodyId, ms: number, out: V3): V3 {
  if (id === "sun") { out.x = out.y = out.z = 0; return out; }
  const b = BODIES[id];
  if (b.helio) return keplerPos(b.helio.a, b.helio.e, b.helio.w, b.helio.M, parseDate(b.helio.ep), ms, out);
  return planetPos(hostOf(id) as PlanetId, ms, out);
}

type Resolved = { ms: number; wp: Waypoint };
const pathCache = new WeakMap<Craft, Resolved[]>();
function resolvedPath(c: Craft): Resolved[] {
  let r = pathCache.get(c);
  if (!r) { r = (c.path ?? []).map((wp) => ({ ms: parseDate(wp[0]), wp })); pathCache.set(c, r); }
  return r;
}
function wpPos(wp: Waypoint, ms: number, out: V3): V3 {
  if (typeof wp[1] === "string") {
    bodyPos(wp[1] as BodyId, ms, out);
    if (typeof wp[2] === "number") { // same radius, shifted longitude
      const r = Math.hypot(out.x, out.y), l = Math.atan2(out.y, out.x) + (wp[2] * Math.PI) / 180;
      out.x = r * Math.cos(l); out.y = r * Math.sin(l);
    }
    return out;
  }
  return sph(wp[1] as number, wp[2] as number, 0, out);
}
export const pathEndMs = (c: Craft) => { const r = resolvedPath(c); return r.length ? r[r.length - 1].ms : 0; };
export const launchMs = (c: Craft) => parseDate(c.launch);
export const endMs = (c: Craft) => (c.end ? parseDate(c.end) : Infinity);

/** Status of a craft on a date (null before launch). A craft is "active" between launch and the end of its mission. */
export function statusAt(c: Craft, ms: number): Status | null {
  if (ms < launchMs(c)) return null;
  if (c.end && ms < endMs(c)) return "active";
  if (!c.end && c.path && ms < pathEndMs(c)) return "active";
  return c.status;
}
export const inTransit = (c: Craft, ms: number) => !!c.path && ms >= launchMs(c) && ms < pathEndMs(c);

function hostFor(place: Place): BodyId | null {
  switch (place.t) {
    case "surface": case "orbit": return place.body;
    case "leo": case "heo": return "earth";
    default: return null;
  }
}

export function craftPos(c: Craft, ms: number, out: Pos): Pos {
  out.hidden = ms < launchMs(c);
  out.host = null; out.state = "free";
  if (out.hidden) { out.x = out.y = out.z = 0; return out; }
  const path = c.path ? resolvedPath(c) : null;
  const place = c.place;
  // Cruise phase
  if (path && path.length > 1 && ms < path[path.length - 1].ms) {
    let i = 0;
    while (i < path.length - 2 && ms >= path[i + 1].ms) i++;
    const a = path[i], b = path[i + 1];
    const f = b.ms > a.ms ? Math.min(1, Math.max(0, (ms - a.ms) / (b.ms - a.ms))) : 1;
    wpPos(a.wp, a.ms, tmpA); wpPos(b.wp, b.ms, tmpB);
    out.x = tmpA.x + (tmpB.x - tmpA.x) * f; out.y = tmpA.y + (tmpB.y - tmpA.y) * f; out.z = tmpA.z + (tmpB.z - tmpA.z) * f;
    out.state = "cruise";
    return out;
  }
  const host = hostFor(place);
  if (host) {
    bodyPos(host, ms, tmpA);
    out.x = tmpA.x; out.y = tmpA.y; out.z = tmpA.z; out.host = host;
    out.state = place.t === "surface" ? (place.lat === null ? "decay" : "surface") : "orbit";
    return out;
  }
  switch (place.t) {
    case "helio": {
      keplerPos(place.a, place.e, place.w, place.M, parseDate(place.ep), ms, tmpA);
      out.x = tmpA.x; out.y = tmpA.y; out.z = 0; out.state = "free"; break;
    }
    case "lagr": {
      planetPos("earth", ms, tmpA);
      const k = place.pt === "L1" ? 0.99 : 1.01;
      out.x = tmpA.x * k; out.y = tmpA.y * k; out.z = tmpA.z * k; out.state = "lagr"; break;
    }
    case "escape": {
      sph(place.r, place.lon, place.lat, tmpB);
      const tEp = parseDate(place.ep), rr = len3(tmpB) || 1;
      if (ms >= tEp) {
        const d = (place.v * (ms - tEp)) / (365.25 * DAY_MS) / rr;
        out.x = tmpB.x * (1 + d); out.y = tmpB.y * (1 + d); out.z = tmpB.z * (1 + d);
      } else if (path && path.length) {
        const last = path[path.length - 1];
        wpPos(last.wp, last.ms, tmpA);
        const f = Math.min(1, Math.max(0, (ms - last.ms) / (tEp - last.ms)));
        out.x = tmpA.x + (tmpB.x - tmpA.x) * f; out.y = tmpA.y + (tmpB.y - tmpA.y) * f; out.z = tmpA.z + (tmpB.z - tmpA.z) * f;
      } else { out.x = tmpB.x; out.y = tmpB.y; out.z = tmpB.z; }
      out.state = "escape"; break;
    }
  }
  return out;
}

/** Distances and light-time for the detail card. */
export type Dists = {
  sunAU: number; earthAU: number; earthKm: number; sunKm: number; light: string; earthText: string; sunText: string; approxEarth: boolean;
};
export function distances(c: Craft, ms: number): Dists | null {
  craftPos(c, ms, P1);
  if (P1.hidden) return null;
  const p: V3 = { x: P1.x, y: P1.y, z: P1.z };
  planetPos("earth", ms, tmpC);
  const sunAU = len3(p);
  let earthAU = dist3(p, tmpC), approx = false;
  const pl = c.place;
  if (P1.host === "earth" && P1.state !== "cruise") {
    // Earth orbit / Earth surface: report altitude rather than a meaningless 0 AU.
    const km = pl.t === "leo" ? pl.alt : pl.t === "heo" ? (pl.peri + pl.apo) / 2 : 0;
    return { sunAU, earthAU: km / AU_KM, earthKm: km, sunKm: sunAU * AU_KM, light: lightTime(km + 1).text, earthText: pl.t === "surface" ? "on Earth" : `~${fmtKm(km)} altitude`, sunText: fmtAU(sunAU), approxEarth: false };
  }
  if (P1.host === "moon" || (pl.t === "surface" && pl.body === "moon") || (pl.t === "orbit" && pl.body === "moon") || (P1.state === "cruise" && c.dest === "moon" && earthAU < 0.01)) {
    earthAU = 384400 / AU_KM; approx = true;
  }
  if (isSmallBody((P1.host ?? "earth") as BodyId)) approx = true;
  const earthKm = earthAU * AU_KM;
  return { sunAU, earthAU, earthKm, sunKm: sunAU * AU_KM, light: lightTime(earthKm).text, earthText: `${approx ? "~" : ""}${fmtKm(earthKm)} (${fmtAU(earthAU)})`, sunText: `${fmtAU(sunAU)} (${fmtKm(sunAU * AU_KM)})`, approxEarth: approx };
}
const P1 = newPos();

export const fmtLat = (lat: number) => `${Math.abs(lat).toFixed(2)}\u00B0${lat >= 0 ? "N" : "S"}`;
export const fmtLon = (lon: number) => { const l = ((lon + 540) % 360) - 180; return `${Math.abs(l).toFixed(2)}\u00B0${l >= 0 ? "E" : "W"}`; };

/** Short plain-English description of where the craft is on this date. */
export function describePlace(c: Craft, ms: number): string {
  const s = statusAt(c, ms);
  if (!s) return `Not yet launched (${c.launch})`;
  if (inTransit(c, ms)) return "In transit";
  const p = c.place;
  switch (p.t) {
    case "surface": {
      const b = BODIES[p.body].name;
      if (p.lat === null || p.lon === null) return c.status === "burned" ? `Ended in ${b === "Earth" ? "Earth's" : b + "'s"} atmosphere` : `On ${b}`;
      const verb = c.status === "crashed" ? "Crashed on" : c.status === "burned" ? "Burned up over" : c.status === "lost" ? "Lost at" : c.status === "retired" && p.body === "earth" ? "Recovered at" : p.body === "earth" ? "At" : "Landed on";
      return `${verb} ${b}: ${fmtLat(p.lat)}, ${fmtLon(p.lon)}`;
    }
    case "leo": return `Low Earth orbit, ${p.alt} km, ${p.inc}\u00B0 inclination`;
    case "heo": return `High Earth orbit, ${p.peri.toLocaleString("en-US")} \u00D7 ${p.apo.toLocaleString("en-US")} km`;
    case "orbit": return `Orbiting ${BODIES[p.body].name} (${p.peri.toLocaleString("en-US")} \u00D7 ${p.apo.toLocaleString("en-US")} km)`;
    case "helio": return "Heliocentric orbit";
    case "lagr": return `Sun\u2013Earth ${p.pt} point`;
    case "escape": return "Leaving the Solar System";
  }
}

/** Orbit angle (rad) for animated markers around a host body. */
export function orbitAngle(c: Craft, ms: number, phase0 = 0): number {
  const p = c.place;
  if (p.t === "orbit") {
    const b = BODIES[p.body];
    const T = periodSec(b.GM, b.radius, p.peri, p.apo);
    return phase0 + (2 * Math.PI * (ms / 1000)) / T;
  }
  if (p.t === "leo") { const T = periodSec(398600, 6371, p.alt, p.alt); return phase0 + (2 * Math.PI * (ms / 1000)) / T; }
  if (p.t === "heo") { const T = periodSec(398600, 6371, p.peri, p.apo); return phase0 + (2 * Math.PI * (ms / 1000)) / T; }
  return 0;
}

export function moonAround(ms: number, out: V3) { return moonOffset(ms, out); }
