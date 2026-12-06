import type { AgencyGroup, BodyId, Craft, Dest, Family, Place, Status, Waypoint } from "./types.ts";
import { earthLonDeg, parseDate } from "./ephem.ts";

type Opts = { end?: string; crewed?: boolean; path?: Waypoint[]; approx?: string; aka?: string[] };

/** Compact constructor for catalogue rows. */
export function c(
  slug: string, name: string, agency: string, group: AgencyGroup, dest: Dest, launch: string, status: Status, family: Family,
  goal: string, result: string, fact: string, place: Place, o: Opts = {},
): Craft {
  return {
    id: `craft:${slug}`, name, aliases: o.aka ?? [], agency, group, dest, launch, end: o.end, status, crewed: !!o.crewed,
    family, goal, result, fact, place, path: o.path, approx: o.approx,
  };
}

export const surf = (body: BodyId, lat: number | null, lon: number | null, approx = false): Place => ({ t: "surface", body, lat, lon, approx });
export const earth = (lat: number, lon: number, approx = true): Place => ({ t: "surface", body: "earth", lat, lon, approx });
export const decayed = (): Place => ({ t: "surface", body: "earth", lat: null, lon: null });

/** Heliocentric near-circular orbit that sits `offsetDeg` behind (+) or ahead (-) of Earth on `ep`. */
export function trail(a: number, offsetDeg: number, ep: string): Place {
  return { t: "helio", a, e: 0.01, w: 0, M: earthLonDeg(parseDate(ep)) - offsetDeg, ep };
}
/** Heliocentric orbit whose perihelion lies at Earth's longitude on `ep` (launch-from-Earth-at-perihelion orbits). */
export function periAtEarth(a: number, e: number, ep: string): Place {
  return { t: "helio", a, e, w: earthLonDeg(parseDate(ep)), M: 0, ep };
}
