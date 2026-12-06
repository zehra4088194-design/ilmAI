import type { CodexEntry } from "../types";

/** Concepts the campaign and its achievements lean on. Time-varying numbers say "as of" and are approximate. */
export const CODEX: CodexEntry[] = [
  {
    id: "campaign:bound-orbit",
    title: "Bound orbits",
    category: "Physics",
    body: "A body is gravitationally bound to a star when its total energy per unit mass, kinetic minus potential, is negative: E = v²/2 − GM/r < 0. A bound path is an ellipse (a circle is the special case). If E is zero or positive the path is a parabola or hyperbola and the body leaves. Apsis missions use exactly this test, with a distance window so grazing paths do not count.",
    facts: ["E < 0: bound, E ≥ 0: unbound", "Apsis counts a world as in orbit when it is bound and between 45 and 600 units from the star"],
  },
  {
    id: "campaign:escape-velocity",
    title: "Escape velocity",
    category: "Physics",
    body: "Escape velocity is the speed at which kinetic energy equals the gravitational binding energy at a given distance: v = √(2GM/r). It does not depend on the escaping object's mass, and it is √2 times the circular orbital speed at the same radius. It is a speed needed at one moment with no further thrust; a rocket under power can leave at any speed.",
    facts: ["From Earth's surface: about 11.2 km/s", "From the Sun at Earth's distance (1 AU): about 42 km/s", "Escape speed = √2 × circular speed"],
  },
  {
    id: "campaign:kessler-syndrome",
    title: "Kessler syndrome",
    category: "Spacecraft",
    body: "In 1978 Donald Kessler and Burton Cour-Palais described a runaway in low Earth orbit: collisions make debris, debris causes more collisions, and a region could become too cluttered to use safely. It is a risk that grows with the amount of debris and traffic, not a switch that has flipped. The 2007 Chinese anti-satellite test and the 2009 collision of Iridium 33 and Cosmos 2251 each added thousands of tracked fragments. In Apsis the Kessler trophy rewards a fast chain of collisions; real orbital debris is far sparser than the sandbox.",
    facts: ["Proposed 1978", "Collisions between catalogued satellites are rare but have happened (2009)"],
  },
  {
    id: "campaign:binary-star",
    title: "Binary stars",
    category: "Stars",
    body: "Two stars bound to each other circle their common centre of mass. Roughly half of Sun-like stars have at least one stellar companion, and the fraction is higher for more massive stars. Close pairs can exchange mass and change each other's fate. In Apsis a binary counts when two stars have negative mutual energy and are not touching.",
    facts: ["The nearest star system, Alpha Centauri, is a triple", "Both stars orbit the barycentre, not one around the other"],
  },
  {
    id: "campaign:stellar-death",
    title: "How stars end",
    category: "Stars",
    body: "Stars below roughly 8 solar masses shed their outer layers and leave a white dwarf. More massive stars end in core-collapse supernovae, leaving a neutron star or a black hole. The boundary masses are uncertain and depend on composition and rotation. Apsis simplifies it: under 8 M☉ white dwarf, 8 to 20 neutron star, above 20 black hole. Lifetimes scale roughly as mass to the power −2.5 here, so a 9 M☉ star lives about 40 million years against the Sun's 10 billion.",
    facts: ["Apsis thresholds are simplified", "A massive star's lifetime is millions, not billions, of years"],
  },
  {
    id: "campaign:voyager",
    title: "Voyager 1 and 2",
    category: "Spacecraft",
    body: "Voyager 2 launched on 20 August 1977 and Voyager 1 on 5 September 1977, using a rare alignment of the outer planets for gravity assists. Voyager 1 crossed the heliopause in August 2012 and Voyager 2 in November 2018, the first spacecraft to enter interstellar space. Both still send data. Voyager 1 moves at roughly 17 km/s relative to the Sun and, as of late 2026, is about one light-day from Earth (approximate; check NASA for the live figure).",
    facts: ["Launched 1977", "Interstellar space: 2012 (Voyager 1), 2018 (Voyager 2)", "Speed ≈ 17 km/s (Voyager 1), approximate"],
  },
  {
    id: "campaign:galaxy-merger",
    title: "Galaxy mergers",
    category: "Galaxies",
    body: "Galaxies attract each other and sometimes merge over hundreds of millions to billions of years. Stars rarely collide because they are so far apart; gas does, which triggers bursts of star formation. The Milky Way and Andromeda approach at roughly 110 km/s. Older estimates put a merger in 4 to 5 billion years; a 2025 reanalysis using newer Hubble and Gaia data found about even odds of a merger within 10 billion years (approximate, still debated).",
    facts: ["Andromeda approach speed ≈ 110 km/s", "Merger timing is uncertain"],
  },
  {
    id: "campaign:sun-in-galaxy",
    title: "Where the Sun is",
    category: "Galaxies",
    body: "The Sun sits about 26,000 light-years from the centre of the Milky Way, in a minor spiral feature called the Orion Spur, between two major arms. It circles the galaxy once every 220 to 240 million years at roughly 230 km/s. Because we look from inside the disc, we see the galaxy edge-on as the band of the Milky Way.",
    facts: ["≈ 26,000 light-years from the centre (approximate)", "One galactic orbit ≈ 230 million years"],
  },
  {
    id: "campaign:heat-death",
    title: "Heat death",
    category: "Cosmology",
    body: "If the universe keeps expanding, as current measurements suggest, stars will eventually run out of gas to form from (star formation fades over about 10^14 years), stellar remnants cool, and black holes slowly evaporate by Hawking radiation over timescales of 10^67 to 10^100 years and beyond. The end state is a cold, dilute, high-entropy universe in which nothing much can happen. This is a projection from current physics, not a certainty.",
    facts: ["Star formation fades by ≈ 10^14 years", "Black hole evaporation: 10^67 years and up", "A projection, not an observation"],
  },
];
