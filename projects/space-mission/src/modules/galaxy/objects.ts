import { R_SUN } from "./constants.ts";

/** Galactic (l, b in degrees, distance in ly) -> model coordinates at t=0. Sun at (0, -R_SUN); +y points to the centre; l=90 points along the direction of rotation (-x). */
export function fromGalactic(l: number, b: number, d: number): { x: number; y: number; z: number } {
  const lr = (l * Math.PI) / 180;
  const br = (b * Math.PI) / 180;
  const h = d * Math.cos(br);
  return { x: -h * Math.sin(lr), y: -R_SUN + h * Math.cos(lr), z: d * Math.sin(br) };
}

export type ObjKind =
  "sun" | "star" | "nebula" | "snr" | "blackhole" | "cluster" | "galaxy" | "hole";
export type GalObject = {
  id: string; // also the codex id
  name: string;
  kind: ObjKind;
  frame: "pattern" | "fixed";
  x: number;
  y: number;
  z: number;
  /** Visible once the zoom (px/ly) reaches this. */
  minScale: number;
  /** Zoom used by "Go there". */
  focusScale: number;
  color: string;
  /** Approx. distance from the Sun in ly (shown in the card). */
  distSun: number;
  /** Glow radius in ly for nebulae / clouds. */
  size?: number;
  note?: string;
};

type Def = Omit<GalObject, "x" | "y" | "z" | "frame" | "distSun"> & {
  l: number;
  b: number;
  d: number;
  frame?: "pattern" | "fixed";
};
const mk = (o: Def): GalObject => {
  const p = fromGalactic(o.l, o.b, o.d);
  const { l: _l, b: _b, d: _d, frame, ...rest } = o;
  return { ...rest, frame: frame ?? "pattern", x: p.x, y: p.y, z: p.z, distSun: o.d };
};

// Positions from published galactic coordinates; distances are approximate and, for several objects, still debated.
export const OBJECTS: GalObject[] = [
  {
    id: "galaxy:sun",
    name: "The Sun",
    kind: "sun",
    frame: "pattern",
    x: 0,
    y: -R_SUN,
    z: 0,
    minScale: 0,
    focusScale: 0.004,
    color: "#ffd45c",
    distSun: 0,
  },
  {
    id: "galaxy:sgr-a-star",
    name: "Sagittarius A*",
    kind: "blackhole",
    frame: "fixed",
    x: 0,
    y: 0,
    z: 0,
    minScale: 0,
    focusScale: 0.0035,
    color: "#ffb35c",
    distSun: 26000,
    size: 0,
  },
  mk({
    id: "galaxy:s2-star",
    name: "S2 orbit",
    kind: "star",
    frame: "fixed",
    l: 0,
    b: 0,
    d: R_SUN,
    minScale: 2500,
    focusScale: 0,
    color: "#8fb8ff",
    note: "orbit",
  }),
  mk({
    id: "galaxy:alpha-centauri",
    name: "Alpha Centauri",
    kind: "star",
    l: 315.73,
    b: -0.68,
    d: 4.37,
    minScale: 12,
    focusScale: 80,
    color: "#ffe9a8",
  }),
  mk({
    id: "galaxy:sirius",
    name: "Sirius",
    kind: "star",
    l: 227.23,
    b: -8.89,
    d: 8.6,
    minScale: 10,
    focusScale: 80,
    color: "#cfe0ff",
  }),
  mk({
    id: "galaxy:vega",
    name: "Vega",
    kind: "star",
    l: 67.45,
    b: 19.24,
    d: 25,
    minScale: 3,
    focusScale: 30,
    color: "#c8dcff",
  }),
  mk({
    id: "galaxy:polaris",
    name: "Polaris",
    kind: "star",
    l: 123.28,
    b: 26.46,
    d: 433,
    minScale: 0.25,
    focusScale: 2,
    color: "#fff2c4",
  }),
  mk({
    id: "galaxy:betelgeuse",
    name: "Betelgeuse",
    kind: "star",
    l: 199.79,
    b: -8.96,
    d: 550,
    minScale: 0.25,
    focusScale: 2,
    color: "#ff8a5c",
  }),
  mk({
    id: "galaxy:pleiades",
    name: "Pleiades",
    kind: "cluster",
    l: 166.57,
    b: -23.5,
    d: 444,
    minScale: 0.25,
    focusScale: 2.5,
    color: "#a8c8ff",
    size: 40,
  }),
  mk({
    id: "galaxy:orion-nebula",
    name: "Orion Nebula",
    kind: "nebula",
    l: 209.0,
    b: -19.4,
    d: 1300,
    minScale: 0.08,
    focusScale: 12,
    color: "#ff8fb0",
    size: 20,
  }),
  mk({
    id: "galaxy:crab-nebula",
    name: "Crab Nebula",
    kind: "snr",
    l: 184.56,
    b: -5.78,
    d: 6500,
    minScale: 0.02,
    focusScale: 0.3,
    color: "#7ac7ff",
    size: 8,
  }),
  mk({
    id: "galaxy:pillars-of-creation",
    name: "Pillars of Creation",
    kind: "nebula",
    l: 17.05,
    b: 0.75,
    d: 7000,
    minScale: 0.02,
    focusScale: 0.3,
    color: "#e08a68",
    size: 30,
  }),
  mk({
    id: "galaxy:eta-carinae",
    name: "Eta Carinae",
    kind: "star",
    l: 287.6,
    b: -0.63,
    d: 7500,
    minScale: 0.02,
    focusScale: 0.3,
    color: "#ffab7a",
    size: 60,
  }),
  mk({
    id: "galaxy:cygnus-x-1",
    name: "Cygnus X-1",
    kind: "hole",
    l: 71.33,
    b: 3.07,
    d: 7200,
    minScale: 0.02,
    focusScale: 0.3,
    color: "#9ad0ff",
  }),
  mk({
    id: "galaxy:omega-centauri",
    name: "Omega Centauri",
    kind: "cluster",
    frame: "fixed",
    l: 309.1,
    b: 15.97,
    d: 17000,
    minScale: 0.005,
    focusScale: 0.15,
    color: "#ffd9a0",
    size: 90,
  }),
  mk({
    id: "galaxy:lmc",
    name: "Large Magellanic Cloud",
    kind: "galaxy",
    frame: "fixed",
    l: 280.5,
    b: -32.9,
    d: 163000,
    minScale: 0,
    focusScale: 0.0025,
    color: "#bcd4ff",
    size: 7000,
  }),
  mk({
    id: "galaxy:smc",
    name: "Small Magellanic Cloud",
    kind: "galaxy",
    frame: "fixed",
    l: 302.8,
    b: -44.3,
    d: 200000,
    minScale: 0,
    focusScale: 0.0025,
    color: "#bcd4ff",
    size: 3500,
  }),
];
export const objectById = (id: string) => OBJECTS.find((o) => o.id === id);
