import type { CodexEntry } from "../types";
import { CRAFTS } from "./crafts.ts";
import { DESTS } from "./types.ts";

const destName = Object.fromEntries(DESTS.map((d) => [d.id, d.label]));

export const craftCodex: CodexEntry[] = CRAFTS.map((c) => ({
  id: c.id,
  title: c.name,
  category: "Spacecraft",
  body: `${c.goal} ${c.result} ${c.fact}`,
  facts: [
    `Launched: ${c.launch}${c.end ? `; mission ended ${c.end}` : ""}`,
    `Agency: ${c.agency}`,
    `Destination: ${destName[c.dest]}`,
    `Status (as of 30 Nov 2026): ${c.status}${c.crewed ? "; crewed" : "; uncrewed"}`,
    ...(c.approx ? [`Note: ${c.approx}`] : []),
  ],
}));

const concept = (slug: string, title: string, body: string, facts: string[]): CodexEntry => ({ id: `craft:concept-${slug}`, title, category: "Spacecraft", body, facts });

export const conceptCodex: CodexEntry[] = [
  concept("gravity-assist", "Gravity assist", "A spacecraft passing close to a moving planet can steal a little of the planet's orbital momentum, changing its speed and direction without burning fuel. Voyager, Galileo, Cassini and Mariner 10 all depended on it.", ["The planet's change in speed is far too small to measure.", "Voyager 2's 1977 launch used a rare alignment of the outer planets that repeats about every 175 years."]),
  concept("lagrange-points", "Lagrange points", "Five places in a two-body system where a small object can stay in step with the pair. Sun\u2013Earth L1 (about 1.5 million km toward the Sun) hosts SOHO and Aditya-L1; L2 (1.5 million km farther out) hosts JWST and Euclid.", ["L1, L2 and L3 are unstable and need small station-keeping burns.", "Spacecraft near L1/L2 follow halo or Lissajous orbits around the point."]),
  concept("heliopause", "Heliopause", "The boundary where the solar wind is stopped by the interstellar medium. Voyager 1 crossed it in 2012 at about 121 AU, and Voyager 2 in 2018 at about 119 AU.", ["It is not a sharp wall; its distance varies with the solar cycle.", "Crossing it means leaving the heliosphere, not the Solar System: the Oort cloud lies far beyond."]),
  concept("light-time", "Light-time", "Radio signals travel at the speed of light, so distant craft are minutes, hours or days away by message. The Moon is about 1.3 light-seconds away, Mars 3\u201322 light-minutes, and Voyager 1 reached one light-day from Earth on 18 Nov 2026.", ["One AU is about 8.3 light-minutes.", "A round trip to Voyager 1 now takes about two days."]),
  concept("orbit-types", "Orbit types", "Low Earth orbit (about 200\u20132,000 km) hosts stations and Hubble; highly elliptical orbits suit Chandra and TESS; heliocentric orbits carry Earth-trailing telescopes such as Kepler and Spitzer; escape trajectories lead to the far travellers.", ["Orbital period grows with the semi-major axis to the power 3/2 (Kepler's third law).", "The Mission Map draws orbits schematically, not to scale."]),
  concept("atlas-accuracy", "About the Spacecraft Atlas", "The Mission Map uses approximate Keplerian planet positions and schematic cruise paths. Far-traveller positions are anchored to published distances and extrapolated at constant speed; small-body positions are schematic.", ["Data as of 30 Nov 2026; statuses can change.", "Surface sites use published coordinates where known; approximate ones are flagged."]),
];

export const allCraftCodex: CodexEntry[] = [...craftCodex, ...conceptCodex];
