import { CLASS_ORDER, SPECTRAL, type SpectralClass } from "../../lib/sim/stars.ts";
import type { CodexItem } from "./types.ts";

// Real-world figures for the Morgan–Keenan classes (Harvard/Wikipedia tables, main-sequence stars).
const REAL: Record<SpectralClass, { mass: string; lum: string; share: string; example: string; line: string; lives: string }> = {
  O: { mass: "16 M☉ or more", lum: "30,000 L☉ or more", share: "about 0.00003%", example: "Zeta Ophiuchi", line: "Ionised helium lines dominate its spectrum.", lives: "a few million years" },
  B: { mass: "2.1–16 M☉", lum: "25–30,000 L☉", share: "about 0.13%", example: "Spica", line: "Neutral helium lines are strongest.", lives: "tens to a few hundred million years" },
  A: { mass: "1.4–2.1 M☉", lum: "5–25 L☉", share: "about 0.6%", example: "Vega", line: "Hydrogen Balmer lines peak here.", lives: "roughly one billion years" },
  F: { mass: "1.04–1.4 M☉", lum: "1.5–5 L☉", share: "about 3%", example: "Procyon A", line: "Calcium and metal lines begin to show.", lives: "a few billion years" },
  G: { mass: "0.8–1.04 M☉", lum: "0.6–1.5 L☉", share: "about 7.6%", example: "the Sun (G2V)", line: "Strong ionised-calcium lines.", lives: "around 10 billion years" },
  K: { mass: "0.45–0.8 M☉", lum: "0.08–0.6 L☉", share: "about 12%", example: "Epsilon Eridani", line: "Neutral metal lines and molecular bands appear.", lives: "tens of billions of years" },
  M: { mass: "0.08–0.45 M☉", lum: "0.08 L☉ or less", share: "about 76%", example: "Proxima Centauri", line: "Titanium oxide bands dominate.", lives: "trillions of years" },
};

const CLASS_BODY: Record<SpectralClass, string> = {
  O: "The hottest, brightest and rarest ordinary stars. They burn fuel at a furious pace, blast out ultraviolet light that carves glowing bubbles in their birth clouds, and end as supernovae.",
  B: "Hot blue-white stars that shine tens of thousands of times brighter than the Sun. Short-lived, they usually die while still near the nursery where they were born.",
  A: "White stars with strong hydrogen lines. Many spin fast and are surrounded by dusty discs, and some of the sky's best-known bright stars belong to this class.",
  F: "Yellow-white stars slightly hotter and larger than the Sun. Their habitable zones are wider, but they live a shorter time, so life would have less time to arrive.",
  G: "Yellow stars like our Sun. Stable for billions of years, they are the classic hosts when people imagine worlds with life.",
  K: "Orange dwarfs: cooler and calmer than the Sun, and long-lived. Some astronomers rate them as especially friendly to life because they are stable and live for tens of billions of years.",
  M: "Red dwarfs. Small, dim and by far the most common stars in the galaxy. They sip fuel so slowly that none born so far has died, but many flare violently.",
};

const classEntries: CodexItem[] = CLASS_ORDER.map((cls) => {
  const s = SPECTRAL[cls];
  const r = REAL[cls];
  return {
    id: `codex:class-${cls}`,
    title: `${cls}-class star (${s.name})`,
    category: "Stars",
    body: CLASS_BODY[cls],
    facts: [
      `Surface temperature: ${s.temp}`,
      `Mass: ${r.mass}`,
      `Luminosity: ${r.lum}`,
      `Share of main-sequence stars: ${r.share}`,
      `Typical main-sequence lifetime: ${r.lives}`,
      `Example: ${r.example}`,
      `Spectrum: ${r.line}`,
      `In Apsis: spawned at ${SPECTRAL[cls].solar} M☉. Colours are slightly more saturated than real ones so they read on a dark screen.`,
    ],
  };
});

const lifecycle: CodexItem[] = [
  {
    id: "codex:protostar",
    title: "Protostar",
    category: "Life cycle",
    body: "A star still being assembled. A collapsing knot in a molecular cloud heats up as it contracts, glowing from gravity alone before hydrogen fusion switches on.",
    facts: [
      "Stage length: roughly 100,000 years to a few tens of millions of years, depending on mass",
      "Ignition: hydrogen fusion begins near 10 million K in the core",
      "Hidden: surrounding dust usually hides it from visible light, so infrared telescopes see it best",
      "In Apsis: protostars shrink and cool to colour as the Epoch dial advances.",
    ],
  },
  {
    id: "codex:main-sequence",
    title: "Main sequence",
    category: "Life cycle",
    body: "The long, stable adulthood of a star, when the core fuses hydrogen into helium and the outward push of heat balances the inward pull of gravity.",
    facts: [
      "Share of life: about 90% of a star's lifetime",
      "Fuel: hydrogen fusing to helium in the core",
      "Sun's age: about 4.6 billion years, roughly halfway through its main sequence",
      "Rule of thumb: lifetime scales steeply with mass, close to mass to the power -2.5 for many stars",
    ],
  },
  {
    id: "codex:stellar-lifetime",
    title: "Stellar lifetime",
    category: "Life cycle",
    body: "Heavy stars are bright, but they burn through their fuel so fast that they die young. Light stars are dim misers that outlast everything else.",
    facts: [
      "Sun: about 10 billion years on the main sequence",
      "25 M☉ star: only a few million years",
      "0.3 M☉ red dwarf: far longer than the present age of the universe (13.8 billion years)",
      "In Apsis: lifetime = 10 Gyr × M^-2.5, used for every star. It is an approximation.",
    ],
    via: ["codex:red-giant", "codex:red-supergiant", "codex:white-dwarf", "codex:class-M", "codex:class-O"],
  },
  {
    id: "codex:red-giant",
    title: "Red giant",
    category: "Life cycle",
    body: "When the core runs out of hydrogen, a Sun-like star's outer layers swell and cool to a ruddy glow. It becomes tens to hundreds of times wider than before.",
    facts: [
      "Sun's future: expected to swell in about 5 billion years",
      "Size: the Sun will grow to roughly 100+ times its present radius at the tip of the giant branch",
      "Surface temperature: roughly 3,000–5,000 K, cooler than the main sequence but far larger",
      "Planets: inner worlds may be engulfed or scorched",
      "In Apsis: giants swell and swallow close planets through normal merges.",
    ],
  },
  {
    id: "codex:red-supergiant",
    title: "Red supergiant",
    category: "Life cycle",
    body: "The swollen last phase of a massive star. Such stars are among the largest stars known by radius, shining brilliantly while their core builds up iron.",
    facts: [
      "Example: Betelgeuse in Orion",
      "Size: hundreds to over a thousand times the Sun's radius",
      "End: the iron core collapses, triggering a core-collapse supernova",
      "Mass: starts above about 8 M☉",
    ],
  },
  {
    id: "codex:planetary-nebula",
    title: "Planetary nebula",
    category: "Life cycle",
    body: "A glowing shell of gas puffed off by a dying Sun-like star. The name is historical: early telescopes made them look like planets, but they have nothing to do with planets.",
    facts: [
      "Duration: visible for only about 10,000–20,000 years",
      "Engine: ultraviolet light from the exposed hot core makes the shell glow",
      "Examples: the Ring Nebula and the Helix Nebula",
      "Leaves behind: a white dwarf",
      "In Apsis: the shell appears when a star under 8 M☉ finishes its giant phase.",
    ],
  },
  {
    id: "codex:white-dwarf",
    title: "White dwarf",
    category: "Remnants",
    body: "The dense ember left behind by stars under about 8 M☉. It is roughly Earth-sized yet has about the mass of the Sun, held up not by fusion but by electron degeneracy pressure.",
    facts: [
      "Size: about the size of the Earth",
      "Density: a teaspoon would weigh several tonnes",
      "Limit: cannot exceed about 1.4 M☉ (the Chandrasekhar limit)",
      "Fate: cools over trillions of years",
      "Fraction of stars: most stars in the galaxy will end up as white dwarfs",
    ],
  },
  {
    id: "codex:nova",
    title: "Nova",
    category: "Life cycle",
    body: "A white dwarf in a close binary can pull hydrogen from its partner. When enough builds up, the surface ignites in a thermonuclear flash that brightens the system by thousands of times, yet the star survives.",
    facts: [
      "Brightening: by a factor of roughly 1,000 to a million",
      "Survivor: the white dwarf is not destroyed, unlike in a Type Ia supernova",
      "Repeat: recurrent novae such as T Coronae Borealis erupt again and again",
      "In Apsis: the \"nova\" effect marks the white-dwarf birth, a simplified stand-in for the planetary-nebula transition.",
    ],
    via: ["codex:white-dwarf", "codex:binary-star"],
  },
  {
    id: "codex:supernova",
    title: "Supernova",
    category: "Life cycle",
    body: "The explosive death of a massive star, or of a white dwarf pushed past its limit. For weeks it can outshine an entire galaxy, and it forges and scatters the heavy elements that later form planets and people.",
    facts: [
      "Energy: roughly 10^44 joules, with most carried off by neutrinos",
      "Rate: about 1–3 per century in a galaxy like the Milky Way",
      "Last seen in the Milky Way: Kepler's supernova of 1604",
      "Types: core collapse (massive stars) and Type Ia (white dwarfs)",
      "In Apsis: a shock wave kicks nearby bodies; stars above 8 M☉ explode.",
    ],
  },
  {
    id: "codex:neutron-star",
    title: "Neutron star",
    category: "Remnants",
    body: "The crushed core of a supernova, packing more than the Sun's mass into a ball about 20 km across. A teaspoon of it would weigh billions of tonnes.",
    facts: [
      "Typical mass: about 1.4–2.2 M☉",
      "Typical radius: roughly 10–12 km",
      "Spin: some rotate hundreds of times per second",
      "Predicted: 1934 by Baade and Zwicky, two years after the neutron was discovered",
      "In Apsis: stars of about 8–20 M☉ leave a neutron star.",
    ],
  },
  {
    id: "codex:pulsar",
    title: "Pulsar",
    category: "Remnants",
    body: "A spinning neutron star that sweeps beams of radio waves across space like a lighthouse. The pulses are so regular that the first one was nicknamed \"LGM-1\", for little green men, before a natural explanation emerged.",
    facts: [
      "Discovered: 1967 by Jocelyn Bell Burnell and Antony Hewish",
      "First pulsar: PSR B1919+21, pulse period 1.337 s",
      "Fastest known: spins more than 700 times per second",
      "Use: precise cosmic clocks",
    ],
    via: ["codex:neutron-star"],
  },
  {
    id: "codex:black-hole",
    title: "Black hole",
    category: "Remnants",
    body: "A region where gravity is so strong that nothing, not even light, can escape beyond its event horizon. Stellar-mass black holes form when the heaviest stars collapse.",
    facts: [
      "Stellar mass: from a few to a few tens of M☉; supermassive ones reach millions to billions of M☉",
      "Horizon size: about 2.95 km per solar mass",
      "Nearest known: Gaia BH1, about 1,560 light-years away",
      "Milky Way centre: Sagittarius A*, about 4.3 million M☉",
      "In Apsis: stars of 20 M☉ or more end as black holes. The threshold is a simplification.",
    ],
  },
  {
    id: "codex:brown-dwarf",
    title: "Brown dwarf",
    category: "Stars",
    body: "A failed star: too heavy to be a planet, too light to sustain hydrogen fusion. It glows with leftover heat and fades over time, getting colder and darker.",
    facts: [
      "Mass range: about 13–80 Jupiter masses",
      "Size: roughly Jupiter-sized, whatever the mass",
      "Confirmed: 1995 (Teide 1 and Gliese 229B)",
      "Spectral types: classed as L, T and Y, the coldest near room temperature",
      "In Apsis: shown at about 60 Jupiters; add mass past the threshold and it ignites as an M star.",
    ],
  },
];

export const STAR_ENTRIES: CodexItem[] = [...classEntries, ...lifecycle];
