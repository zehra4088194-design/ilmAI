// Codex entries (facts as of 2026, rounded). Everything is generated from the data table plus a few concept entries.
import type { CodexEntry } from "../types.ts";
import { BODIES, AU_KM, SCALE_NOTE, type SimBody, type BodyClass } from "./data.ts";

const EARTH_MASS = 5.9722e24;
const EARTH_RADIUS = 6371;
const SUPER = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sup = (n: number) => String(n).split("").map((c) => (c === "-" ? "⁻" : SUPER[+c] ?? c)).join("");

export function sci(x: number, digits = 3): string {
  if (!isFinite(x) || x === 0) return "0";
  const exp = Math.floor(Math.log10(Math.abs(x)));
  if (exp >= -2 && exp <= 5) return Number(x.toPrecision(digits)).toLocaleString("en-US", { maximumFractionDigits: 6 });
  const m = x / 10 ** exp;
  return `${m.toFixed(digits - 1)} × 10${sup(exp)}`;
}

export function fmtPeriod(days: number): string {
  if (days < 3) return `${(days * 24).toFixed(1)} hours (${days.toFixed(3)} days)`;
  if (days < 800) return `${days.toFixed(days < 100 ? 2 : 1)} days${days > 300 ? ` (${(days / 365.25).toFixed(2)} years)` : ""}`;
  const years = days / 365.25;
  return `${years < 100 ? years.toFixed(2) : Math.round(years).toLocaleString("en-US")} years`;
}

function massLine(b: SimBody): string {
  const earths = b.real.massKg / EARTH_MASS;
  const rel = b.id === "sun" ? ` (${Math.round(b.real.massKg / EARTH_MASS).toLocaleString("en-US")} Earths)`
    : earths >= 0.001 ? ` (${earths >= 10 ? earths.toFixed(1) : earths.toPrecision(3)} Earths)`
    : ` (${(b.real.massKg / 7.342e22).toExponential(1)} Moons)`;
  return `Mass: ${sci(b.real.massKg)} kg${rel}`;
}

function radiusLine(b: SimBody): string {
  const km = b.real.radiusKm;
  const earths = km / EARTH_RADIUS;
  const kmText = km >= 10 ? Math.round(km).toLocaleString("en-US") : String(km);
  const unit = km < 1 ? `${Math.round(km * 1000)} m` : `${kmText} km`;
  return `Mean radius: ${unit}${km >= 100 ? ` (${earths.toPrecision(2)} Earths)` : ""}`;
}

function orbitLines(b: SimBody): string[] {
  const out: string[] = [];
  if (b.real.aKm > 0) {
    if (b.parent === "sun") {
      const au = b.real.aKm / AU_KM;
      out.push(`Orbit: ${au >= 10 ? au.toFixed(1) : au.toFixed(3)} AU from the Sun (${(b.real.aKm / 1e6).toLocaleString("en-US", { maximumFractionDigits: 0 })} million km), eccentricity ${b.real.e}`);
    } else if (b.parent) {
      const parent = BODIES.find((p) => p.id === b.parent)!;
      out.push(`Orbit: ${Math.round(b.real.aKm).toLocaleString("en-US")} km from ${parent.name}, eccentricity ${b.real.e}`);
    }
  }
  if (b.real.periodDays > 0) out.push(`Orbital period: ${fmtPeriod(b.real.periodDays)}`);
  return out;
}

const CATEGORY: Record<BodyClass, string> = {
  star: "Stars", planet: "Planets", moon: "Moons", dwarf: "Dwarf planets", small: "Small bodies", comet: "Comets",
};

export function bodyEntry(b: SimBody): CodexEntry {
  const facts = [massLine(b), radiusLine(b), ...orbitLines(b), `Day: ${b.day}`];
  if (b.moonsText) facts.push(`Moons: ${b.moonsText}`);
  if (b.real.tiltDeg !== undefined && b.cls === "planet") facts.push(`Axial tilt: ${b.real.tiltDeg}°`);
  facts.push(...b.facts);
  if (b.id === "oumuamua") facts.splice(2, 0, "Orbit: hyperbolic, eccentricity about 1.2, never to return");
  if (b.id === "sl9") facts.splice(2, 0, "Orbit: circled Jupiter about every 2 years before the 1994 impacts");
  return { id: `solar:${b.id}`, title: b.name, category: CATEGORY[b.cls], body: b.blurb, facts };
}

const CONCEPTS: CodexEntry[] = [
  {
    id: "solar:scale-note", title: "How the model is scaled", category: "Solar System",
    body: SCALE_NOTE + " Planet masses are far above real values (an Earth that is 1.5% of the Sun's mass instead of 0.0003%) because the game's gravity is softened over about 10 px and would otherwise let moons drift away. Mass numbers shown in the info card are the real ones.",
    facts: ["Real: Sun 1.99 × 10³⁰ kg, Earth 5.97 × 10²⁴ kg (ratio 333,000 to 1)", "Distances are compressed: Neptune sits about 30 times farther out than Earth, here about 6 times", "Drawn sizes of planets and moons are exaggerated for visibility", "Orbits are close to circular except Halley's Comet; real eccentricities are in each entry"],
  },
  {
    id: "solar:asteroid-belt", title: "Asteroid belt", category: "Solar System",
    body: "A broad ring of rocky debris between Mars and Jupiter, about 2.1 to 3.3 AU from the Sun. Jupiter's gravity stopped a planet from forming there. Despite the movies, it is mostly empty space: probes cross it without special care.",
    facts: ["Total mass about 3% of the Moon's", "Ceres holds roughly a third of that mass", "Millions of asteroids over 1 km", "Kirkwood gaps appear where Jupiter's orbital resonances clear out rocks", "Shown here as about 1,500 non-interacting dots"],
  },
  {
    id: "solar:kuiper-belt", title: "Kuiper belt", category: "Solar System",
    body: "A doughnut of icy bodies beyond Neptune, from about 30 to 50 AU. It is the home of Pluto, Haumea and Makemake and the source of short-period comets. New Horizons flew through it after Pluto and visited Arrokoth in January 2019.",
    facts: ["Contains hundreds of thousands of bodies over 100 km", "Pluto and Neptune are locked in a 3:2 resonance", "Shown here as about 1,800 non-interacting dots"],
  },
  {
    id: "solar:oort-cloud", title: "Oort cloud (a hint)", category: "Solar System",
    body: "A vast, spherical shell of icy bodies thought to surround the Sun from roughly 2,000-5,000 AU out to 50,000 AU or more, perhaps a light-year or more away. No one has seen it directly: it is inferred from long-period comets. Voyager 1 will not reach its inner edge for about 300 years. It is shown here only as a faint dotted ring far outside everything.",
    facts: ["Possibly trillions of comet nuclei", "Their orbits last thousands to millions of years", "Passing stars can nudge them inward", "To scale it would be about 60 times farther than the game's Eris"],
  },
  {
    id: "solar:gravity-assist", title: "Gravity assist", category: "Physics",
    body: "A spacecraft can steal a little of a planet's orbital energy by flying past it. Seen from the Sun, the probe leaves faster; seen from the planet, its speed in and out is equal. Voyager 2 used Jupiter, Saturn and Uranus to reach Neptune in 12 years; New Horizons gained about 4 km/s from Jupiter in 2007.",
    facts: ["The planet slows by a vanishingly small amount", "Pass behind the planet (trailing side) to speed up, in front to slow down", "Jupiter's strong gravity and speed make it the favourite slingshot"],
  },
  {
    id: "solar:hill-sphere", title: "Hill sphere", category: "Physics",
    body: "The region around a planet where its gravity beats the Sun's tidal pull, so moons can stay put. Earth's Hill radius is about 1.5 million km, about 4 times the Moon's distance. Moons orbiting beyond roughly half to a third of that radius are unstable.",
    facts: ["Hill radius ≈ a × (m / 3M)^(1/3)", "Jupiter's is about 53 million km", "That is why the game gives planets exaggerated masses: moons need a Hill sphere"],
  },
  {
    id: "solar:habitable-zone", title: "Habitable zone", category: "Solar System",
    body: "The band around a star where a rocky planet with air could keep liquid water on its surface. For the Sun, classical estimates put it at about 0.95 to 1.37 AU; newer climate models stretch it to about 0.99 to 1.7 AU. Earth is near the middle, Venus just inside the hot edge, Mars near the cold edge.",
    facts: ["Not a guarantee of life: atmosphere and geology matter", "Moons of giants like Europa or Enceladus can host water outside it", "The zone drifts outward as the Sun brightens about 1% every 100 million years"],
  },
  {
    id: "solar:trojans", title: "Lagrange points and Trojans", category: "Physics",
    body: "Five spots where a planet's and the Sun's gravity balance. Two of them (L4 and L5) hold clouds of 'Trojan' asteroids ahead of and behind Jupiter, over 10,000 known. NASA's Lucy (launched October 2021) is visiting several of them.",
    facts: ["L4 and L5 sit 60 degrees ahead and behind the planet", "L1 and L2 host the Sun-Earth observatories SOHO and JWST", "Earth and Neptune have Trojans too"],
  },
];

export const CODEX: CodexEntry[] = [...BODIES.map(bodyEntry), ...CONCEPTS];
