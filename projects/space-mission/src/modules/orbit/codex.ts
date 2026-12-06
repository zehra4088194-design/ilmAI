import type { CodexEntry } from "../types";
import { CONSTELLATIONS } from "./constellations.ts";
import { ORBIT_TYPES } from "./orbit-types.ts";
import { formatDuration } from "./kepler.ts";

const AS_OF = "approximate, as of late 2026";

const orbitEntries: CodexEntry[] = ORBIT_TYPES.map((o) => ({
  id: `orbit:type-${o.id}`,
  title: o.name,
  category: "Orbits",
  body: o.blurb,
  facts: [
    `Altitude: ${Math.round(o.perigeeAlt).toLocaleString("en-US")}${o.perigeeAlt === o.apogeeAlt ? "" : "–" + Math.round(o.apogeeAlt).toLocaleString("en-US")} km`,
    `Inclination: ${o.incDeg.toFixed(1)}°`,
    `Period: ${formatDuration(o.period)}`,
    `Typical uses: ${o.uses.join(", ")}`,
  ],
}));

const constellationEntries: CodexEntry[] = CONSTELLATIONS.map((c) => ({
  id: `orbit:const-${c.id}`,
  title: c.name,
  category: "Satellites",
  body: `${c.blurb} (Counts ${AS_OF}.)`,
  facts: [`Real size: ${c.realCount}`, `Orbit: ${c.orbit}`, ...c.facts],
}));

export const ORBIT_CODEX: CodexEntry[] = [
  ...orbitEntries,
  ...constellationEntries,
  {
    id: "orbit:lagrange",
    title: "Lagrange points",
    category: "Physics",
    body: "In a two-body system like Earth–Moon or Sun–Earth there are five spots where gravity and the rotating frame's inertial force balance, so a small object can keep pace with the secondary body. L1, L2 and L3 lie on the line through both bodies and are unstable (spacecraft need small station-keeping burns). L4 and L5 sit 60° ahead of and behind the secondary and are stable when the mass ratio exceeds ~25.",
    facts: [
      "Sun–Earth L1 ≈ 1.5 million km sunward (solar observatories such as SOHO); L2 ≈ 1.5 million km anti-sunward (JWST, Gaia).",
      "Earth–Moon L1 ≈ 326,000 km from Earth, L2 ≈ 449,000 km (lunar far-side relays).",
      "Trojan asteroids cluster at Jupiter's L4/L5.",
    ],
  },
  {
    id: "orbit:kessler",
    title: "Kessler syndrome",
    category: "Hazards",
    body: "In 1978 NASA's Donald Kessler and Burton Cour-Palais showed that once orbital debris is dense enough, collisions create fragments that cause more collisions: a self-sustaining cascade that could make some altitudes unusable for generations. Collision speeds in LEO average ~10 km/s, so a bolt carries the energy of a hand grenade.",
    facts: [
      "ESA's Space Environment Report (2025): roughly 40,000 tracked objects, and about 1.2 million fragments larger than 1 cm (estimated), of which only a fraction are tracked.",
      "Notable events: the 2007 Chinese anti-satellite test (~850 km) and the 2009 Iridium 33 / Cosmos 2251 collision (~790 km).",
      "In this module the collision radius is exaggerated by orders of magnitude so a cascade unfolds in about a minute.",
    ],
  },
  {
    id: "orbit:hohmann",
    title: "Hohmann transfer",
    category: "Physics",
    body: "The most fuel-efficient two-burn transfer between two circular coplanar orbits: one tangential burn puts you on an ellipse touching both orbits, a second burn at the far end circularises. It takes half the transfer ellipse's period.",
    facts: [
      "LEO (300 km) → GEO: ≈2.43 + 1.47 = 3.9 km/s, coast ≈ 5.3 h.",
      "LEO (300 km) → lunar distance: ≈3.1 km/s for the first burn, coast ≈ 5 days.",
      "Going to a HIGHER orbit makes you SLOWER: you burn prograde to climb, but circular speed decreases with radius.",
    ],
  },
  {
    id: "orbit:delta-v",
    title: "Delta-v and the rocket equation",
    category: "Physics",
    body: "Delta-v is the total change in velocity a spacecraft can produce. Tsiolkovsky's equation, Δv = v_e ln(m0/m1), says each extra km/s costs exponentially more propellant. In the game your fuel gauge is a Δv budget; real missions are planned in Δv, not litres.",
    facts: ["Reaching LEO needs ≈ 9.3–10 km/s of Δv including gravity and drag losses.", "Exhaust speed v_e = Isp × g0 (kerolox vacuum Isp ≈ 340–350 s → ≈ 3.4 km/s)."],
  },
  {
    id: "orbit:gravity-assist",
    title: "Gravity assist (slingshot)",
    category: "Physics",
    body: "Flying past a moving planet or moon can add or remove speed relative to the Sun (or Earth). In the Moon's frame your speed in and out is the same, but the direction rotates; because the Moon moves, the change shows up as a speed gain when you pass behind it and a loss when you pass in front. Voyager, Cassini and Juno all used assists.",
    facts: ["The Moon moves at 1.02 km/s, which caps a single lunar assist at roughly twice that.", "No fuel is used: momentum is exchanged with the Moon (its orbit changes by an immeasurable amount)."],
  },
  {
    id: "orbit:docking-cw",
    title: "Rendezvous and docking",
    category: "Spacecraft",
    body: "Up close, spacecraft move by the Clohessy–Wiltshire equations. Thrusting forward raises your orbit, which slows you relative to the station, so you drift UP and BACK; a lower orbit is faster, so an object below the station slides forward. Real approaches use slow, planned burns along the V-bar or R-bar, with capture speeds of a few cm/s.",
    facts: ["ISS soft-capture closing speeds are on the order of 5–10 cm/s.", "The mini-game uses the real linear equations, with exaggerated thruster strength."],
  },
  {
    id: "orbit:iss",
    title: "International Space Station",
    category: "Spacecraft",
    body: "A crewed laboratory in LEO, inclination 51.64° so it can be reached from many launch sites. Altitude drifts between about 400 and 425 km because of drag and periodic reboosts; the orbital period is about 93 minutes, ~15.5 orbits a day.",
    facts: ["Speed ≈ 7.66 km/s", "Mass ≈ 420 tonnes", `Values ${AS_OF}`],
  },
  {
    id: "orbit:launch",
    title: "Launch: staging and the gravity turn",
    category: "Spacecraft",
    body: "Rockets climb vertically to clear the thickest air, tip over slightly (the pitch kick) and then let gravity bend the path while the nose follows the velocity vector (zero angle of attack, so aerodynamic loads stay small). Most of the work is gaining ~7.8 km/s sideways, not altitude. Staging discards empty tanks so the rest accelerates more efficiently.",
    facts: ["Max-Q: the point of peak dynamic pressure, typically ~30–35 kPa about a minute after liftoff; boosters throttle down through it.", "Gravity and drag losses add ~1.5–2 km/s to the ~7.8 km/s orbital speed.", "The game rocket is a generic Falcon-9-class vehicle, not a specific design."],
  },
  {
    id: "orbit:reentry",
    title: "Re-entry heating",
    category: "Physics",
    body: "A capsule hits the upper atmosphere at ~7.8 km/s. The air cannot move aside fast enough, so it is compressed into a shock layer hotter than 5,000 K; an ablative heat shield carries the heat away by charring and vaporising. Hot ionised gas also blocks radio signals (blackout) for a few minutes.",
    facts: ["Heating rate scales roughly as √ρ·v³ (Sutton–Graves)", "A ballistic entry from LEO peaks at ~8–9 g; lifting entries cut that", "Too shallow: skip out. Too steep: overheat and overload."],
  },
  {
    id: "orbit:geo-belt",
    title: "The geostationary belt",
    category: "Orbits",
    body: "Satellites at 35,786 km above the equator take exactly one sidereal day (23 h 56 min 4 s) to circle Earth, so they hover over a fixed longitude. Arthur C. Clarke described the idea in 1945. Slots are regulated internationally; dead satellites are boosted ~300 km higher into a graveyard orbit.",
    facts: ["Speed 3.07 km/s", "About 550+ active satellites share the belt (approximate)"],
  },
  {
    id: "orbit:starlink",
    title: "Mega-constellations",
    category: "Satellites",
    body: "Thousands of small satellites in LEO give low-latency broadband worldwide. Each shell has dozens of evenly spaced orbital planes. Their sheer number raises questions about debris, astronomy and collision avoidance; operators manoeuvre automatically to dodge tracked objects.",
    facts: [`Starlink: 10,000+ satellites ${AS_OF}`, "The scene draws a stylised swarm from the published shell layout."],
  },
];
