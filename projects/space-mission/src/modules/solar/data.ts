// Real Solar System data. Two layers per body:
//   `real`  : measured values (as of 2026, rounded). Used by the Codex and the info card.
//   sim     : playability scaling (positions, masses, radii). NOT to scale, see SCALE_NOTE.
// Logic-only file: relative imports with .ts so node --experimental-strip-types can run the tests.
import type { PlanetType } from "../../lib/sim/stars.ts";

export const AU_KM = 149_597_870.7;

export const SCALE_NOTE =
  "Scaled for playability: distances are compressed, planets and moons are exaggerated in size and mass so they can hold moons inside the game's softened gravity. Real numbers are in the Codex.";

export type BodyClass = "star" | "planet" | "moon" | "dwarf" | "small" | "comet";

export type Look =
  | "sun" | "mercury" | "venus" | "earth" | "moon" | "mars" | "jupiter" | "saturn" | "uranus" | "neptune"
  | "io" | "europa" | "ganymede" | "callisto" | "titan" | "enceladus" | "triton" | "pluto" | "charon"
  | "ceres" | "haumea" | "makemake" | "eris" | "rock" | "dark" | "comet" | "fragment";

export type Real = {
  massKg: number;
  /** Mean radius in km (volume-equivalent for non-spherical bodies). */
  radiusKm: number;
  /** Semi-major axis about its parent, km. */
  aKm: number;
  /** Orbital period about its parent, days. */
  periodDays: number;
  e: number;
  /** Sidereal rotation period in hours. Negative = retrograde. */
  rotHours: number;
  tiltDeg?: number;
};

export type SimBody = {
  id: string;
  name: string;
  cls: BodyClass;
  parent: string | null;
  /** Sim semi-major axis (world px) about the parent. */
  a: number;
  /** Sim eccentricity. Spawned at periapsis a*(1-e). */
  e: number;
  /** Orbits against the parent's spin direction (Triton, Halley). */
  retro?: boolean;
  /** Start angle (rad) around the parent. */
  phase: number;
  /** Sim mass (Sun = 18000). Exaggerated, see SCALE_NOTE. */
  mass: number;
  /** Collision radius (world px). */
  radius: number;
  /** Drawn radius at zoom 1 (world px). */
  vr: number;
  color: string;
  look: Look;
  planet: PlanetType | null;
  /** Higher = label wins when two labels collide. */
  rank: number;
  real: Real;
  blurb: string;
  facts: string[];
  /** Real solar day / rotation sentence for the codex. */
  day: string;
  moonsText?: string;
  /** Short line for the preset button tooltip. */
  hint: string;
};

const r = (massKg: number, radiusKm: number, aKm: number, periodDays: number, e: number, rotHours: number, tiltDeg?: number): Real => ({
  massKg, radiusKm, aKm, periodDays, e, rotHours, tiltDeg,
});
const au = (x: number) => x * AU_KM;

export const SUN_ID = "sun";

export const BODIES: readonly SimBody[] = [
  {
    id: "sun", name: "Sun", cls: "star", parent: null, a: 0, e: 0, phase: 0,
    mass: 18000, radius: 24, vr: 24, color: "#ffc857", look: "sun", planet: null, rank: 100,
    real: r(1.9885e30, 695_700, 0, 0, 0, 609.12, 7.25),
    blurb: "A G2V main-sequence star holding 99.86% of the Solar System's mass. It fuses about 600 million tonnes of hydrogen into helium every second and is roughly halfway through its 10-billion-year main-sequence life.",
    facts: ["Surface about 5,772 K; core about 15 million K", "Age about 4.6 billion years", "Light takes about 8 min 20 s to reach Earth", "Orbits the Milky Way's centre every 225-250 million years, about 26,000 light-years out"],
    day: "Rotates once in about 25 days at the equator and about 35 days at the poles (it is not solid).",
    hint: "The Sun, 1 solar mass",
  },
  {
    id: "mercury", name: "Mercury", cls: "planet", parent: "sun", a: 62, e: 0.05, phase: 0.6,
    mass: 5, radius: 1.4, vr: 3.4, color: "#a79f95", look: "mercury", planet: "rocky", rank: 60,
    real: r(3.3011e23, 2439.7, au(0.387098), 87.969, 0.2056, 1407.6, 0.03),
    blurb: "The smallest planet and the closest to the Sun, a cratered iron-rich world with almost no atmosphere. Days are scorching (up to about 430 C) and nights fall to about -180 C.",
    facts: ["Mass 0.055 Earths, radius 0.38 Earths", "Its core is about 85% of the planet's radius", "No moons, no rings", "Caloris Basin is about 1,550 km wide"],
    day: "Spins once in 58.6 Earth days, but one sunrise-to-sunrise day lasts 176 Earth days (a 3:2 spin-orbit resonance).",
    moonsText: "None",
    hint: "Smallest planet, 0.39 AU",
  },
  {
    id: "venus", name: "Venus", cls: "planet", parent: "sun", a: 132, e: 0.02, phase: 2.5,
    mass: 18, radius: 2.2, vr: 5.2, color: "#e6c98f", look: "venus", planet: "rocky", rank: 70,
    real: r(4.8675e24, 6051.8, au(0.723332), 224.701, 0.0068, -5832.5, 177.4),
    blurb: "Earth's near-twin in size, wrapped in sulfuric-acid clouds and a crushing carbon-dioxide atmosphere. A runaway greenhouse makes it the hottest planet, hotter than Mercury.",
    facts: ["Mass 0.815 Earths, radius 0.95 Earths", "Surface about 464 C (737 K) at about 92 bar", "Spins backwards (retrograde)", "Brightest planet in Earth's sky"],
    day: "One rotation takes 243 Earth days, backwards. That is longer than its 224.7-day year; a sunrise-to-sunrise day is about 117 Earth days.",
    moonsText: "None",
    hint: "Cloud-shrouded greenhouse, 0.72 AU",
  },
  {
    id: "earth", name: "Earth", cls: "planet", parent: "sun", a: 245, e: 0.02, phase: 4.2,
    mass: 280, radius: 2.4, vr: 5.6, color: "#4f93d6", look: "earth", planet: "ocean", rank: 90,
    real: r(5.9722e24, 6371.0, au(1), 365.256, 0.0167, 23.934, 23.44),
    blurb: "The only world known to harbour life: about 71% of its surface is liquid water, wrapped in a nitrogen-oxygen atmosphere and shielded by a magnetic field. Sits in the middle of the Sun's habitable zone.",
    facts: ["Mass 5.972 x 10^24 kg, radius 6,371 km", "Orbital speed about 29.8 km/s", "Axial tilt 23.44 degrees gives the seasons", "Densest planet in the Solar System"],
    day: "Rotates in 23 h 56 min (sidereal); a sunrise-to-sunrise day is 24 h.",
    moonsText: "1 (the Moon)",
    hint: "Our home world, 1 AU",
  },
  {
    id: "moon", name: "Moon", cls: "moon", parent: "earth", a: 9.5, e: 0, phase: 1.1,
    mass: 1.2, radius: 0.9, vr: 1.7, color: "#b7b5b0", look: "moon", planet: "moon", rank: 55,
    real: r(7.342e22, 1737.4, 384_400, 27.3217, 0.0549, 655.7, 6.68),
    blurb: "Earth's only natural satellite, likely formed when a Mars-sized body struck the young Earth about 4.5 billion years ago. Tidally locked, it always shows the same face to us.",
    facts: ["Mass 0.0123 Earths, radius 0.273 Earths", "Mean distance 384,400 km (about 30 Earth diameters)", "Drifts away from Earth about 3.8 cm per year", "Apollo 11 landed July 20, 1969"],
    day: "Rotates once per orbit (27.3 days). Phases repeat every 29.5 days.",
    hint: "Earth's Moon",
  },
  {
    id: "mars", name: "Mars", cls: "planet", parent: "sun", a: 430, e: 0.06, phase: 5.6,
    mass: 100, radius: 1.8, vr: 4.2, color: "#c8643c", look: "mars", planet: "rocky", rank: 70,
    real: r(6.4171e23, 3389.5, au(1.523679), 686.98, 0.0934, 24.623, 25.19),
    blurb: "The cold red desert planet, rusty with iron oxide, with the Solar System's tallest volcano (Olympus Mons, about 22 km) and a canyon system, Valles Marineris, about 4,000 km long. Rovers are searching for signs of ancient life.",
    facts: ["Mass 0.107 Earths, radius 0.53 Earths", "Atmosphere is thin carbon dioxide, about 0.6% of Earth's surface pressure", "Polar caps of water ice and dry ice", "Surface gravity 3.7 m/s^2"],
    day: "A sol (sunrise to sunrise) lasts 24 h 39 min 35 s; sidereal rotation is 24 h 37 min.",
    moonsText: "2 (Phobos, Deimos)",
    hint: "The red planet, 1.52 AU",
  },
  {
    id: "phobos", name: "Phobos", cls: "moon", parent: "mars", a: 5.5, e: 0, phase: 0.3,
    mass: 0.02, radius: 0.5, vr: 1.2, color: "#8c7f74", look: "rock", planet: "debris", rank: 20,
    real: r(1.0659e16, 11.267, 9_376, 0.31891, 0.0151, 7.65),
    blurb: "The larger of Mars's two small, lumpy moons (27 x 22 x 18 km). It orbits closer to its planet than any other moon in the Solar System and is slowly spiralling inward.",
    facts: ["Mean radius 11.3 km", "Orbits 9,376 km from Mars's centre", "Circles Mars three times a Martian day", "Expected to break up or crash in roughly 30-50 million years"],
    day: "Tidally locked: rotates once per 7 h 39 min orbit.",
    hint: "Mars's inner moon",
  },
  {
    id: "deimos", name: "Deimos", cls: "moon", parent: "mars", a: 8, e: 0, phase: 3.4,
    mass: 0.02, radius: 0.5, vr: 1.1, color: "#9a8d80", look: "rock", planet: "debris", rank: 20,
    real: r(1.4762e15, 6.2, 23_463, 1.263, 0.0002, 30.3),
    blurb: "Mars's smaller, outer moon (about 15 x 12 x 10 km), smoother than Phobos because loose dust fills its craters. Both Martian moons may be captured asteroids.",
    facts: ["Mean radius 6.2 km", "Orbits 23,463 km from Mars's centre", "Orbital period 30.3 hours"],
    day: "Tidally locked: rotates once per 30.3 h orbit.",
    hint: "Mars's outer moon",
  },
  {
    id: "ceres", name: "Ceres", cls: "dwarf", parent: "sun", a: 550, e: 0.05, phase: 1.9,
    mass: 2, radius: 1.2, vr: 3, color: "#9b948b", look: "ceres", planet: "dwarf", rank: 50,
    real: r(9.3835e20, 469.7, au(2.7675), 1681.6, 0.0786, 9.074, 4),
    blurb: "The largest object in the asteroid belt and the only dwarf planet in the inner Solar System. It holds about a third of the belt's mass and its bright Occator Crater spots are carbonate salts from briny water.",
    facts: ["Discovered January 1, 1801 by Giuseppe Piazzi", "Mean diameter about 939 km", "Explored by NASA's Dawn (orbit 2015-2018)", "Likely has water-ice under its crust"],
    day: "Rotates every 9 h 4 min.",
    moonsText: "None",
    hint: "Dwarf planet in the belt",
  },
  {
    id: "jupiter", name: "Jupiter", cls: "planet", parent: "sun", a: 770, e: 0.03, phase: 0.2,
    mass: 70, radius: 4.5, vr: 12.5, color: "#d2a779", look: "jupiter", planet: "gas", rank: 85,
    real: r(1.8982e27, 69_911, au(5.2038), 4332.59, 0.0489, 9.925, 3.13),
    blurb: "The king of planets, a gas giant with 2.5 times the mass of all the other planets combined. Its banded clouds are stretched by 9.9-hour spin, and the Great Red Spot is a storm wider than Earth that has raged for at least 190 years.",
    facts: ["Mass 317.8 Earths, mean radius 11.2 Earths", "Great Red Spot: roughly 1.3 Earth-diameters wide (2017), and shrinking", "Strongest magnetic field of any planet", "Faint ring system; Juno has orbited since 2016", "Gravity assists from Jupiter sped up Voyager, Galileo, Ulysses and New Horizons"],
    day: "Rotates in 9 h 55 min, the fastest of any planet.",
    moonsText: "About 115 known as of April 2026 (the count keeps rising); four large Galilean moons",
    hint: "Gas giant with the Great Red Spot, 5.2 AU",
  },
  {
    id: "io", name: "Io", cls: "moon", parent: "jupiter", a: 12, e: 0, phase: 0.5,
    mass: 0.08, radius: 0.8, vr: 1.8, color: "#e4c35a", look: "io", planet: "moon", rank: 40,
    real: r(8.9319e22, 1821.6, 421_700, 1.769, 0.0041, 42.46),
    blurb: "The most volcanically active world in the Solar System, with 400+ active volcanoes. Jupiter's tides flex it, and the Laplace resonance with Europa and Ganymede keeps it heated.",
    facts: ["Slightly larger than Earth's Moon", "Orbits 421,700 km from Jupiter", "Sulfur and sulfur dioxide give its yellow-orange colours"],
    day: "Tidally locked: rotates once per 1.77-day orbit.",
    hint: "Volcanic Galilean moon",
  },
  {
    id: "europa", name: "Europa", cls: "moon", parent: "jupiter", a: 17.5, e: 0, phase: 2.6,
    mass: 0.05, radius: 0.7, vr: 1.7, color: "#d9d2c3", look: "europa", planet: "moon", rank: 40,
    real: r(4.7998e22, 1560.8, 671_100, 3.551, 0.009, 85.2),
    blurb: "A cracked ice shell hides a global salty ocean holding roughly twice the water of all Earth's oceans, making Europa a top place to look for life. NASA's Europa Clipper (launched October 2024) arrives in 2030.",
    facts: ["Smoothest surface of any known solid body", "Orbits 671,100 km from Jupiter", "ESA's JUICE (launched 2023) will also visit the Jovian system"],
    day: "Tidally locked: rotates once per 3.55-day orbit.",
    hint: "Ice-covered ocean world",
  },
  {
    id: "ganymede", name: "Ganymede", cls: "moon", parent: "jupiter", a: 23, e: 0, phase: 4.7,
    mass: 0.1, radius: 1, vr: 2.4, color: "#a39a8d", look: "ganymede", planet: "moon", rank: 45,
    real: r(1.4819e23, 2634.1, 1_070_400, 7.155, 0.0013, 171.7),
    blurb: "The largest moon in the Solar System, bigger than Mercury (but only about half as massive) and the only moon known to generate its own magnetic field. It likely hides a deep saltwater ocean.",
    facts: ["Radius 2,634 km vs Mercury's 2,440 km", "Orbits 1,070,400 km from Jupiter", "Mass 0.025 Earths", "Takes part in the 1:2:4 Laplace resonance with Europa and Io"],
    day: "Tidally locked: rotates once per 7.16-day orbit.",
    hint: "Largest moon in the Solar System",
  },
  {
    id: "callisto", name: "Callisto", cls: "moon", parent: "jupiter", a: 29.5, e: 0, phase: 5.9,
    mass: 0.08, radius: 0.9, vr: 2.2, color: "#6f665c", look: "callisto", planet: "moon", rank: 40,
    real: r(1.0759e23, 2410.3, 1_882_700, 16.689, 0.0074, 400.5),
    blurb: "The most heavily cratered surface known, ancient and geologically quiet, about 4 billion years old. It orbits outside Jupiter's worst radiation and may hide a deep ocean.",
    facts: ["Third-largest moon in the Solar System", "Orbits 1,882,700 km from Jupiter", "Orbital period 16.7 days"],
    day: "Tidally locked: rotates once per 16.7-day orbit.",
    hint: "Ancient cratered moon",
  },
  {
    id: "saturn", name: "Saturn", cls: "planet", parent: "sun", a: 1040, e: 0.03, phase: 3.3,
    mass: 18, radius: 4, vr: 11.2, color: "#dcc58d", look: "saturn", planet: "gas", rank: 85,
    real: r(5.6834e26, 58_232, au(9.5826), 10_759.2, 0.0565, 10.56, 26.73),
    blurb: "The ringed planet. Its bright rings span about 282,000 km yet are typically only about 10 metres thick, made of countless chunks of water ice. Saturn is so light for its size (0.69 g/cm^3) that it would float in water.",
    facts: ["Mass 95.2 Earths, mean radius 9.1 Earths", "A hexagonal jet stream circles its north pole", "NASA's Cassini orbited 2004-2017 and ended in Saturn's atmosphere on September 15, 2017", "Axial tilt 26.7 degrees (shown stylised here)"],
    day: "Rotates in about 10 h 33 min.",
    moonsText: "About 293 known as of June 2026 (the count keeps rising); Titan is by far the largest",
    hint: "The ringed planet, 9.6 AU",
  },
  {
    id: "titan", name: "Titan", cls: "moon", parent: "saturn", a: 23, e: 0, phase: 1.4,
    mass: 0.08, radius: 1, vr: 2.4, color: "#d6a35a", look: "titan", planet: "moon", rank: 45,
    real: r(1.3452e23, 2574.7, 1_221_870, 15.945, 0.0288, 382.7),
    blurb: "Saturn's giant moon and the only moon with a thick atmosphere: nitrogen with methane, at 1.45 times Earth's surface pressure. Methane and ethane rain fills lakes and seas. NASA's Dragonfly rotorcraft is due to launch in 2028.",
    facts: ["Larger than Mercury by radius", "Surface about -179 C (94 K)", "Orbits 1,221,870 km from Saturn", "ESA's Huygens probe landed on January 14, 2005"],
    day: "Tidally locked: rotates once per 15.9-day orbit.",
    hint: "Hazy moon with methane seas",
  },
  {
    id: "enceladus", name: "Enceladus", cls: "moon", parent: "saturn", a: 13, e: 0, phase: 4.1,
    mass: 0.02, radius: 0.5, vr: 1.3, color: "#f2f6f8", look: "enceladus", planet: "moon", rank: 35,
    real: r(1.08e20, 252.1, 237_948, 1.370, 0.0047, 32.9),
    blurb: "A small, brilliantly white ice moon (about 504 km across) that shoots geysers of salty water from cracks near its south pole, feeding Saturn's E ring. Cassini tasted organic molecules in the plumes.",
    facts: ["Reflects almost all the sunlight that hits it", "Orbits 237,948 km from Saturn", "Global subsurface ocean"],
    day: "Tidally locked: rotates once per 1.37-day orbit.",
    hint: "Geyser moon",
  },
  {
    id: "uranus", name: "Uranus", cls: "planet", parent: "sun", a: 1280, e: 0.03, phase: 5.0,
    mass: 6, radius: 3, vr: 8, color: "#9fe1e8", look: "uranus", planet: "ice", rank: 80,
    real: r(8.681e25, 25_362, au(19.2184), 30_688.5, 0.0457, -17.24, 97.77),
    blurb: "An ice giant that rolls around the Sun on its side: its axis is tilted 98 degrees, so each pole gets 42 years of sunlight, then 42 of darkness. Methane gives it a pale cyan tint. Discovered by William Herschel on March 13, 1781.",
    facts: ["Mass 14.5 Earths, mean radius 4.0 Earths", "Coldest planetary atmosphere recorded: about 49 K (-224 C)", "13 known rings", "Only Voyager 2 has visited (January 24, 1986)"],
    day: "Rotates in 17 h 14 min, retrograde.",
    moonsText: "28-29 known (the count is still being revised); named for Shakespeare and Pope characters",
    hint: "Ice giant on its side, 19.2 AU",
  },
  {
    id: "neptune", name: "Neptune", cls: "planet", parent: "sun", a: 1490, e: 0.02, phase: 0.9,
    mass: 7, radius: 3, vr: 7.8, color: "#4a6fe0", look: "neptune", planet: "ice", rank: 80,
    real: r(1.02409e26, 24_622, au(30.0699), 60_182, 0.0113, 16.11, 28.32),
    blurb: "The windiest world: its supersonic winds reach about 2,000 km/h. Its existence was predicted from Uranus's orbital wobbles and it was found on September 23, 1846. It completed its first full orbit since discovery in 2011.",
    facts: ["Mass 17.1 Earths, mean radius 3.9 Earths", "Voyager 2 flew past on August 25, 1989", "Faint rings of dust and ice", "The Great Dark Spot seen in 1989 later vanished"],
    day: "Rotates in 16 h 6 min.",
    moonsText: "16 known; Triton is by far the largest",
    hint: "Distant ice giant, 30.1 AU",
  },
  {
    id: "triton", name: "Triton", cls: "moon", parent: "neptune", a: 19, e: 0, retro: true, phase: 2.2,
    mass: 0.06, radius: 0.8, vr: 2, color: "#dcc9c4", look: "triton", planet: "moon", rank: 45,
    real: r(2.14e22, 1353.4, 354_759, 5.877, 0.00002, 141.0),
    blurb: "Neptune's giant moon orbits backwards, a clue that it is a captured Kuiper-belt object. Nitrogen geysers erupt across its icy surface at about -235 C. Tides are slowly dragging it inward.",
    facts: ["Only large moon with a retrograde orbit", "Orbits 354,759 km from Neptune", "Similar in size to Pluto"],
    day: "Tidally locked: rotates once per 5.88-day backward orbit.",
    hint: "Captured moon, retrograde orbit",
  },
  {
    id: "pluto", name: "Pluto", cls: "dwarf", parent: "sun", a: 1650, e: 0.12, phase: 3.9,
    mass: 1.6, radius: 1.4, vr: 3.4, color: "#cdb59a", look: "pluto", planet: "dwarf", rank: 65,
    real: r(1.303e22, 1188.3, au(39.482), 90_560, 0.2488, -153.3, 122.5),
    blurb: "The best-known dwarf planet, with a heart-shaped nitrogen-ice plain (Tombaugh Regio) and a thin nitrogen atmosphere. Discovered by Clyde Tombaugh on February 18, 1930; reclassified a dwarf planet by the IAU on August 24, 2006. New Horizons flew past on July 14, 2015.",
    facts: ["Mass 0.22 Moons, mean radius 1,188 km", "Five moons: Charon, Styx, Nix, Kerberos, Hydra", "Locked in a 3:2 resonance with Neptune, so they never collide", "Surface about -230 C"],
    day: "Rotates every 6.39 days, retrograde, and Charon always shows it the same face.",
    moonsText: "5 (Charon, Styx, Nix, Kerberos, Hydra)",
    hint: "Dwarf planet with a heart",
  },
  {
    id: "charon", name: "Charon", cls: "moon", parent: "pluto", a: 8.6, e: 0, phase: 0.8,
    mass: 0.2, radius: 0.7, vr: 1.8, color: "#9b948f", look: "charon", planet: "moon", rank: 50,
    real: r(1.586e21, 606, 19_591, 6.387, 0.0002, 153.3),
    blurb: "Pluto's giant moon, about half its diameter, so big that the pair's centre of mass lies in space between them: a true double system. Its reddish north pole (Mordor Macula) is stained by Pluto's escaping gases.",
    facts: ["Mass about 12% of Pluto's", "Orbits 19,591 km from Pluto", "Both worlds are tidally locked to each other"],
    day: "Tidally locked: rotates once per 6.39-day orbit.",
    hint: "Pluto's double-planet partner",
  },
  {
    id: "haumea", name: "Haumea", cls: "dwarf", parent: "sun", a: 1740, e: 0.1, phase: 5.3,
    mass: 1.2, radius: 1.2, vr: 3.2, color: "#e9e5df", look: "haumea", planet: "dwarf", rank: 55,
    real: r(4.006e21, 800, au(43.13), 103_410, 0.195, 3.9155, 126),
    blurb: "A fast-spinning, egg-shaped dwarf planet (about 2,320 x 1,700 x 1,140 km). It spins once every 3.9 hours, the fastest of any large known body, which stretched it into an ellipsoid. A ring was found in 2017 and it has two moons, Hi'iaka and Namaka.",
    facts: ["Named for the Hawaiian goddess of childbirth", "Part of the Kuiper belt", "Covered in crystalline water ice"],
    day: "Rotates in 3.92 hours.",
    moonsText: "2 (Hi'iaka, Namaka)",
    hint: "Fast-spinning egg-shaped dwarf planet",
  },
  {
    id: "makemake", name: "Makemake", cls: "dwarf", parent: "sun", a: 1830, e: 0.09, phase: 1.3,
    mass: 1.2, radius: 1.2, vr: 3.1, color: "#c98a63", look: "makemake", planet: "dwarf", rank: 55,
    real: r(3.1e21, 715, au(45.79), 111_800, 0.159, 22.83, 29),
    blurb: "A bright, reddish dwarf planet in the classical Kuiper belt, coated in methane, ethane and nitrogen ices. Discovered in March 2005, it is named for the creator god of the Rapa Nui people of Easter Island. One small moon (MK 2) was found in 2016.",
    facts: ["Mean diameter about 1,430 km", "Mass is approximate (about 3 x 10^21 kg)", "Second brightest Kuiper-belt object after Pluto"],
    day: "Rotates in about 22.8 hours.",
    moonsText: "1 (MK 2)",
    hint: "Reddish Kuiper-belt dwarf planet",
  },
  {
    id: "eris", name: "Eris", cls: "dwarf", parent: "sun", a: 2040, e: 0.2, phase: 2.9,
    mass: 1.8, radius: 1.4, vr: 3.4, color: "#efeff2", look: "eris", planet: "dwarf", rank: 60,
    real: r(1.66e22, 1163, au(67.67), 203_830, 0.4407, 379, 78),
    blurb: "The most massive known dwarf planet (about 27% more massive than Pluto, though very slightly smaller). Its discovery, announced in July 2005, was a major reason the IAU defined 'dwarf planet' in 2006. Its orbit is steep (44 degrees) and elongated, taking about 559 years.",
    facts: ["Reaches about 97 AU at its farthest", "Moon Dysnomia", "Very reflective, nearly white surface of frozen methane and nitrogen", "Rotation period is uncertain (about 15.8 days is a recent estimate)"],
    day: "Rotation period uncertain; about 15.8 days is the latest estimate.",
    moonsText: "1 (Dysnomia)",
    hint: "Massive scattered-disc dwarf planet",
  },
  {
    id: "halley", name: "Halley's Comet", cls: "comet", parent: "sun", a: 800, e: 0.88, retro: true, phase: 2.9,
    mass: 0.05, radius: 0.5, vr: 1.4, color: "#cfe8ff", look: "comet", planet: "comet", rank: 60,
    real: r(2.2e14, 5.5, au(17.834), 27_510, 0.9671, 52.8, 0),
    blurb: "The most famous periodic comet: a peanut-shaped nucleus about 15 x 8 km that returns roughly every 75-76 years. It orbits backwards compared with the planets. Last at perihelion on February 9, 1986; next return July 28, 2061.",
    facts: ["Perihelion 0.586 AU, aphelion about 35 AU", "Recorded since at least 240 BCE; Edmond Halley predicted its 1758 return", "ESA's Giotto flew within about 600 km on March 14, 1986", "Source of the Orionid and Eta Aquariid meteor showers"],
    day: "Nucleus rotates about once every 2.2 days (it tumbles).",
    hint: "Retrograde periodic comet, 75-year orbit",
  },
  {
    id: "halebopp", name: "Hale-Bopp", cls: "comet", parent: "sun", a: 1150, e: 0.9, phase: 1.0,
    mass: 0.4, radius: 0.6, vr: 1.6, color: "#bfe0ff", look: "comet", planet: "comet", rank: 45,
    real: r(1.3e16, 30, au(186), 913_000, 0.995, 11.4, 0),
    blurb: "The Great Comet of 1997: discovered on July 23, 1995 by Alan Hale and Thomas Bopp, it was visible to the naked eye for a record 18 months. Its nucleus is huge for a comet, about 60 km across. Perihelion was April 1, 1997 at 0.91 AU.",
    facts: ["Orbital period roughly 2,500 years", "Closest to Earth on March 22, 1997 (1.32 AU)", "Won't return until around the year 4,400", "Nucleus size and mass shown are approximate"],
    day: "Nucleus rotates about every 11.4 hours.",
    hint: "The Great Comet of 1997",
  },
  {
    id: "vesta", name: "Vesta", cls: "small", parent: "sun", a: 520, e: 0.06, phase: 4.9,
    mass: 1.2, radius: 1, vr: 2.3, color: "#a69b8c", look: "rock", planet: "debris", rank: 40,
    real: r(2.59e20, 262.7, au(2.3615), 1325.5, 0.0887, 5.342, 29),
    blurb: "The second most massive body in the asteroid belt after Ceres, a differentiated protoplanet with a metal core. A giant impact crater, Rheasilvia (about 500 km wide), ejected the material that falls to Earth as HED meteorites. NASA's Dawn orbited it in 2011-2012.",
    facts: ["Mean diameter about 525 km", "Brightest asteroid; sometimes visible to the naked eye", "Rotates every 5.3 hours"],
    day: "Rotates every 5 h 20 min.",
    hint: "Protoplanet asteroid, Dawn target",
  },
  {
    id: "bennu", name: "Bennu", cls: "small", parent: "sun", a: 188, e: 0.2, phase: 0.1,
    mass: 0.02, radius: 0.4, vr: 1.1, color: "#6e6a66", look: "dark", planet: "debris", rank: 25,
    real: r(7.3e10, 0.245, au(1.1264), 436.6, 0.2037, 4.296, 178),
    blurb: "A spinning-top shaped carbon-rich near-Earth asteroid about 490 m across, and a potential Earth impactor. NASA's OSIRIS-REx collected a 121.6 g sample on October 20, 2020 and returned it on September 24, 2023.",
    facts: ["Mean diameter about 490 m", "Impact odds on September 24, 2182 are about 1 in 2,700 (NASA estimate)", "The sample contained carbon, water-bearing clays and organic molecules"],
    day: "Rotates every 4.3 hours.",
    hint: "OSIRIS-REx sample asteroid",
  },
  {
    id: "ryugu", name: "Ryugu", cls: "small", parent: "sun", a: 198, e: 0.19, phase: 3.0,
    mass: 0.03, radius: 0.4, vr: 1.2, color: "#716c68", look: "dark", planet: "debris", rank: 25,
    real: r(4.5e11, 0.448, au(1.1896), 474.2, 0.1902, 7.63, 171.6),
    blurb: "A dark, diamond-shaped, rubble-pile asteroid about 900 m across. Japan's Hayabusa2 arrived in June 2018, fired an impactor to dig below the surface, and returned 5.4 g of sample on December 6, 2020. The sample held amino acids.",
    facts: ["Mean diameter about 900 m", "Orbital period 1.3 years", "Its sample returned from two touchdown sites"],
    day: "Rotates every 7.6 hours.",
    hint: "Hayabusa2 sample asteroid",
  },
  {
    id: "oumuamua", name: "'Oumuamua", cls: "small", parent: "sun", a: 1700, e: 1.2, phase: 5.1,
    mass: 0.02, radius: 0.4, vr: 1.2, color: "#b8856a", look: "dark", planet: "debris", rank: 40,
    real: r(1e9, 0.1, 0, 0, 1.2, 8.1, 0),
    blurb: "The first known interstellar visitor (1I/2017 U1), spotted on October 19, 2017 by Robert Weryk with Pan-STARRS. It came in on a hyperbolic path (eccentricity about 1.2) at about 26 km/s and is a dark, reddish, elongated or flat object a few hundred metres long. It also showed a small unexplained non-gravitational push.",
    facts: ["Closest approach to the Sun September 9, 2017 (0.26 AU)", "Name is Hawaiian for 'a messenger from afar arriving first'", "Mass and size are estimates and still debated", "In the game it flies in on an unbound path"],
    day: "Tumbles with a period of about 8 hours.",
    hint: "First interstellar object, unbound",
  },
  {
    id: "sl9", name: "Shoemaker-Levy 9", cls: "comet", parent: "jupiter", a: 33, e: 0.84, phase: 3.5,
    mass: 0.15, radius: 0.4, vr: 1.2, color: "#d8d2c6", look: "fragment", planet: "comet", rank: 35,
    real: r(1e13, 1, 0, 730, 0.99, 0, 0),
    blurb: "A comet that was captured by Jupiter, probably decades earlier. It was torn into at least 21 fragments (A to W) by tides on July 7-8, 1992, within about 1.4 Jupiter radii of the planet's centre. It was found in March 1993 by Carolyn and Gene Shoemaker and David Levy. The fragments hit Jupiter from July 16 to 22, 1994, the first impacts ever watched in the Solar System.",
    facts: ["Orbited Jupiter about every 2 years", "Fragments up to a few km across", "Dark impact scars were visible for months", "In the game five fragments are shown, orbiting low enough to hit Jupiter"],
    day: "Fragment spin is unknown.",
    hint: "Comet fragments about to hit Jupiter",
  },
];

export const BODY_BY_ID: ReadonlyMap<string, SimBody> = new Map(BODIES.map((b) => [b.id, b]));

/** The one-click system. Order matters: parents before children. */
export const REAL_SYSTEM_IDS: readonly string[] = [
  "sun", "mercury", "venus", "earth", "moon", "mars", "phobos", "deimos", "ceres", "jupiter", "io", "europa",
  "ganymede", "callisto", "saturn", "titan", "enceladus", "uranus", "neptune", "triton", "pluto", "charon",
  "haumea", "makemake", "eris", "halley",
];

export const PLANET_IDS = ["mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune"] as const;

/** Where the cosmetic belts sit (world px around the Sun). */
export const BELT_LAYOUT = {
  asteroid: { inner: 490, outer: 650, count: 1500 },
  kuiper: { inner: 1580, outer: 2000, count: 1800 },
  /** The Oort cloud is only a hint: a faint shell far outside everything. */
  oort: { radius: 3900 },
} as const;

/** Sim px for an AU value, interpolated through the planets (for the habitable zone band etc). */
const AU_TABLE: ReadonlyArray<[number, number]> = [
  [0, 0], [0.387, 62], [0.723, 132], [1, 245], [1.524, 430], [2.77, 550], [5.204, 770], [9.583, 1040],
  [19.218, 1280], [30.07, 1490], [39.48, 1650], [67.67, 2040],
];
export function auToSim(auValue: number): number {
  const t = AU_TABLE;
  if (auValue <= 0) return 0;
  for (let i = 1; i < t.length; i++) {
    const [a1, s1] = t[i]!;
    const [a0, s0] = t[i - 1]!;
    if (auValue <= a1) return s0 + ((auValue - a0) / (a1 - a0)) * (s1 - s0);
  }
  const [aL, sL] = t[t.length - 1]!;
  return sL + (auValue - aL) * 6;
}

/** Conservative-to-optimistic habitable zone of the Sun, in AU (Kasting 1993 style, 0.95 to 1.37 AU; newer models run 0.99 to 1.7 AU). */
export const HABITABLE_ZONE_AU = { inner: 0.95, outer: 1.37 } as const;
