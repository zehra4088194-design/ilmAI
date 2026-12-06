// Spacecraft Atlas ("craft" module) shared types.

export type Status = "active" | "dormant" | "lost" | "crashed" | "landed" | "burned" | "retired";
export const STATUSES: Status[] = ["active", "dormant", "landed", "lost", "crashed", "burned", "retired"];

export type Dest =
  | "earth" | "moon" | "sun" | "mercury" | "venus" | "mars"
  | "smallbody" | "jupiter" | "saturn" | "outer" | "deep";
export const DESTS: { id: Dest; label: string }[] = [
  { id: "earth", label: "Earth orbit" },
  { id: "moon", label: "Moon" },
  { id: "sun", label: "Sun" },
  { id: "mercury", label: "Mercury" },
  { id: "venus", label: "Venus" },
  { id: "mars", label: "Mars" },
  { id: "smallbody", label: "Asteroids & comets" },
  { id: "jupiter", label: "Jupiter" },
  { id: "saturn", label: "Saturn" },
  { id: "outer", label: "Outer system" },
  { id: "deep", label: "Deep space / L-points" },
];

export type AgencyGroup = "NASA" | "USSR/Russia" | "ESA" | "China" | "India" | "Japan" | "SpaceX" | "Other" | "Multinational";
export const AGENCIES: AgencyGroup[] = ["NASA", "USSR/Russia", "ESA", "China", "India", "Japan", "SpaceX", "Multinational", "Other"];

export type BodyId =
  | "sun" | "mercury" | "venus" | "earth" | "moon" | "mars" | "jupiter" | "saturn" | "uranus" | "neptune"
  | "titan" | "ceres" | "vesta" | "eros" | "itokawa" | "ryugu" | "bennu" | "67p" | "dimorphos" | "kamoo";

/** A waypoint on a cruise path: planet position at a date, a polar point, or a point offset in longitude from a body. */
export type Waypoint =
  | [date: string, body: BodyId]
  | [date: string, rAU: number, lonDeg: number]
  | [date: string, body: BodyId, dLonDeg: number];

export type Place =
  | { t: "surface"; body: BodyId; lat: number | null; lon: number | null; approx?: boolean } // landed, crashed, burned up in atmosphere, museum, wreck...
  | { t: "leo"; alt: number; inc: number }
  | { t: "heo"; peri: number; apo: number; inc: number }
  | { t: "orbit"; body: BodyId; peri: number; apo: number; inc?: number } // km altitude above the surface
  | { t: "helio"; a: number; e: number; w: number; M: number; ep: string } // planar Kepler: a AU, e, longitude of perihelion deg, mean anomaly deg at epoch
  | { t: "lagr"; pt: "L1" | "L2" }
  | { t: "escape"; ep: string; r: number; lon: number; lat: number; v: number }; // r AU from Sun at ep, ecliptic lon/lat, radial speed AU/yr

export type Craft = {
  id: string; // "craft:voyager-1"
  name: string;
  aliases: string[];
  agency: string;
  group: AgencyGroup;
  dest: Dest;
  launch: string; // ISO date
  end?: string; // ISO date mission/flight ended
  status: Status;
  crewed: boolean;
  family: Family;
  goal: string;
  result: string;
  fact: string;
  place: Place;
  path?: Waypoint[]; // cruise path, first waypoint = launch; the craft sits on `place` once the last waypoint date has passed
  approx?: string; // note shown in UI when position or value is schematic
};

export type Family =
  | "sputnik" | "explorer" | "vostok" | "capsule" | "apollo" | "skylab" | "salyut" | "mir" | "iss" | "tiangong" | "shuttle"
  | "soyuz" | "shenzhou" | "dragon" | "starship" | "orion"
  | "luna" | "surveyor" | "lunokhod" | "change" | "lander" | "slim"
  | "mariner" | "messenger" | "venera" | "magellan" | "orbiter" | "bepi" | "akatsuki"
  | "viking" | "pathfinder" | "rover" | "curiosity" | "zhurong" | "ingenuity" | "insight"
  | "pioneer" | "voyager" | "galileo" | "cassini" | "juno" | "ulysses" | "horizons" | "clipper" | "juice" | "lucy" | "psyche" | "huygens"
  | "near" | "hayabusa" | "osiris" | "rosetta" | "giotto" | "impactor" | "stardust" | "dart" | "dawn"
  | "hubble" | "jwst" | "chandra" | "spitzer" | "kepler" | "tess" | "gaia" | "planck" | "fermi" | "euclid"
  | "parker" | "solo" | "soho" | "roadster";

export type Filters = {
  agencies: AgencyGroup[];
  dests: Dest[];
  decades: number[]; // 1950, 1960, ...
  statuses: Status[];
  crew: "all" | "crewed" | "uncrewed";
  query: string;
};
export const EMPTY_FILTERS: Filters = { agencies: [], dests: [], decades: [], statuses: [], crew: "all", query: "" };
