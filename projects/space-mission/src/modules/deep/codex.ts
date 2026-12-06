import type { CodexEntry } from "../types";
import { SYSTEMS, planetA, systemLum, type ExoPlanet, type ExoSystem } from "./data/systems.ts";
import { STARS, NEBULAE, NEBULA_TYPES } from "./data/stars.ts";
import { PHENOMENA } from "./data/phenomena.ts";
import { classifyPlanet, equilibriumTempK, estimateRadiusEarth, fmt, habitableZone, hzStatus, HZ_STATUS_TEXT } from "./physics.ts";

/**
 * Codex entries for the deep module. Object entries are generated from the same data the scenes use,
 * so the numbers cannot drift apart. Concept entries are written by hand.
 * Values: "as of Nov 2026, approximate".
 */

const ly = (n: number) => `${Math.round(n).toLocaleString("en-US")} light-years`;

function planetEntry(sys: ExoSystem, p: ExoPlanet): CodexEntry {
  const a = planetA(sys, p);
  const facts: string[] = [];
  const rUsed = p.radiusEarth ?? (p.massEarth ? estimateRadiusEarth(p.massEarth) : undefined);
  if (p.massEarth !== undefined) facts.push(`${p.minMass ? "Minimum mass" : "Mass"}: ${p.massEarth > 100 ? `${fmt(p.massEarth / 317.8)} Jupiter masses` : `${fmt(p.massEarth)} Earth masses`}.`);
  if (rUsed !== undefined) facts.push(`Radius: ${fmt(rUsed)} Earth radii${p.radiusEarth === undefined ? " (estimated from mass, not measured)" : ""}.`);
  if (p.periodDays > 0) facts.push(`Orbit: ${fmt(p.periodDays)} days at ${fmt(a)} AU from ${sys.host?.name ?? "its star"}.`);
  if (a > 0 && sys.hostKind !== "pulsar") facts.push(`Equilibrium temperature about ${Math.round(equilibriumTempK(systemLum(sys), a, p.albedo ?? 0.3))} K (albedo ${p.albedo ?? 0.3}, no greenhouse effect).`);
  if (sys.hostKind === "main-sequence" && sys.host && a > 0) facts.push(HZ_STATUS_TEXT[hzStatus(systemLum(sys), sys.host.teffK, a)] + ".");
  facts.push(`Distance from Earth: about ${ly(sys.distanceLy)}.`);
  return {
    id: `deep:planet-${p.id}`,
    title: p.name,
    category: "Exoplanets",
    body: `${p.note} A ${classifyPlanet(rUsed ?? 1, p.massEarth)} in the ${sys.name} system. Discovered: ${sys.discovered}.`,
    facts,
  };
}

function systemEntry(sys: ExoSystem): CodexEntry {
  const facts = [...sys.facts, `${sys.planets.length} planet${sys.planets.length === 1 ? "" : "s"} listed here. Distance about ${ly(sys.distanceLy)}.`];
  if (sys.hostKind === "main-sequence" && sys.host) {
    const hz = habitableZone(systemLum(sys), sys.host.teffK);
    facts.push(`Conservative habitable zone: ${fmt(hz.conservativeInner)} to ${fmt(hz.conservativeOuter)} AU (Kopparapu 2013 model).`);
  }
  if (sys.caveat) facts.push(`Caveat: ${sys.caveat}`);
  return { id: `deep:system-${sys.id}`, title: sys.name, category: "Exoplanets", body: `${sys.tagline}. Discovered: ${sys.discovered}.`, facts };
}

const objectEntries: CodexEntry[] = [
  ...SYSTEMS.map(systemEntry),
  ...SYSTEMS.flatMap((s) => s.planets.map((p) => planetEntry(s, p))),
  ...STARS.map((s): CodexEntry => ({
    id: `deep:star-${s.id}`,
    title: s.name,
    category: "Stars",
    body: `${s.blurb} Spectral type ${s.spectral}.`,
    facts: [
      `Radius ~${fmt(s.radiusSolar)} solar radii${s.uncertain ? " (uncertain)" : ""}.`,
      `Surface temperature ~${Math.round(s.teffK).toLocaleString("en-US")} K.`,
      ...(s.massSolar !== undefined ? [`Mass ~${fmt(s.massSolar)} solar masses.`] : []),
      s.distanceLy < 0.01 ? "Distance: 8.3 light-minutes." : `Distance ~${ly(s.distanceLy)}.`,
      ...s.facts,
    ],
  })),
  ...NEBULAE.map((n): CodexEntry => ({
    id: `deep:nebula-${n.id}`,
    title: n.name,
    category: "Nebulae",
    body: `${n.blurb} ${NEBULA_TYPES[n.type].label} nebula in ${n.constellation}.`,
    facts: [`Distance ~${ly(n.distanceLy)}; about ${n.sizeLy} light-years across.`, ...n.facts],
  })),
  ...PHENOMENA.map((p): CodexEntry => ({
    id: `deep:phenomenon-${p.id}`,
    title: p.title,
    category: "Stellar phenomena",
    body: `${p.tagline}. ${p.what}`,
    facts: [...p.numbers, `Real examples: ${p.examples.join("; ")}.`, `Typical timescale: ${p.scale}.`],
  })),
];

const concept = (id: string, title: string, category: string, body: string, facts: string[] = []): CodexEntry => ({ id: `deep:${id}`, title, category, body, facts });

const conceptEntries: CodexEntry[] = [
  concept("habitable-zone", "Habitable zone", "Astrobiology", "The range of orbits where a rocky planet with a suitable atmosphere could keep liquid water on its surface. It moves outward around brighter stars and inward around dimmer ones.", [
    "Apsis uses the Kopparapu et al. (2013) model for a 1 Earth-mass planet. Conservative edges: runaway greenhouse (inner) and maximum greenhouse (outer). Optimistic edges: 'Recent Venus' and 'Early Mars'.",
    "For the Sun the conservative zone is roughly 0.95 to 1.7 AU, and the optimistic one 0.75 to 1.77 AU.",
    "Being inside the zone does not mean a planet is habitable or inhabited. Atmosphere, water and magnetic field matter and are mostly unknown for exoplanets.",
  ]),
  concept("habitability-score", "Habitability score (Apsis toy)", "Astrobiology", "A simple Earth-likeness number from 0 to 100 used in the Exoplanet Atlas. It is a teaching toy, not a probability of life.", [
    "score = 100 × flux^0.40 × size^0.25 × host^0.35 (a weighted geometric mean, so any bad factor drags it down).",
    "Starlight: where the planet sits relative to the habitable-zone limits. Size: planets under ~1.6 Earth radii are mostly rocky. Host star: red dwarfs flare and lock planets, hot stars live briefly, pulsars and rogue planets get little usable light.",
    "It ignores atmosphere, water, magnetic field and orbit shape. Scientists use more careful metrics, such as the Earth Similarity Index, and even those are rough guides.",
  ]),
  concept("snow-line", "Snow line", "Planet formation", "The distance from a young star beyond which water freezes into ice in the disc. Solid material is more plentiful there, so giant-planet cores can grow quickly.", [
    "For the young Sun it lay at roughly 2.7 AU; it scales with the square root of the star's luminosity in simple models.",
    "Jupiter, Saturn, Uranus and Neptune all formed beyond it, while the rocky planets formed inside.",
  ]),
  concept("protoplanetary-disc", "Protoplanetary disc", "Planet formation", "A rotating disc of gas and dust around a young star, from which planets form over a few million years.", [
    "ALMA's 2014 image of HL Tau showed bright rings and dark gaps, interpreted as young planets clearing paths. PDS 70 b and c were caught forming inside a gap.",
    "Most discs lose their gas within about 3 to 10 million years, which limits how long planets can migrate through them.",
  ]),
  concept("planet-migration", "Planet migration", "Planet formation", "Planets can change orbit while the gas disc is still present, exchanging angular momentum with it. It explains how hot Jupiters can end up very close to their stars.", [
    "Type I: small planets feel a net torque and drift, typically inward, over ~10^4 to 10^5 years. Type II: a planet massive enough to open a gap moves with the disc's slow viscous flow.",
    "51 Pegasi b, found in 1995, shattered the idea that giant planets form where we see them in the Solar System.",
    "Migration is not the only route: scattering with other planets followed by tidal circularisation can also make hot Jupiters. The Apsis lab is a toy single-planet model.",
  ]),
  concept("hot-jupiter", "Hot Jupiter", "Exoplanets", "A giant planet orbiting its star in less than about 10 days. They are easy to detect, so they were the first exoplanets found, but they are rare: only around 1% of Sun-like stars have one.", [
    "Examples: 51 Pegasi b, HD 209458 b, WASP-12 b.",
    "Many are 'inflated': larger than Jupiter for their mass because of heating from their star.",
  ]),
  concept("super-earth", "Super-Earths and mini-Neptunes", "Exoplanets", "Planets between Earth and Neptune in size, which do not exist in our Solar System. They are the most common type found around other stars.", [
    "Planets below about 1.6 Earth radii tend to be rocky. Above that most keep thick gas envelopes (mini-Neptunes). The 'radius valley' near 1.5 to 2 Earth radii separates the two groups.",
  ]),
  concept("circumbinary", "Circumbinary planets", "Exoplanets", "Planets that orbit two stars. Kepler-16 b (2011) was the first confirmed, nicknamed 'Tatooine'.", [
    "A stability gap exists: planets must orbit well outside the stars, at roughly 2 to 4 times the binary separation.",
    "Their skies have two suns, and stable orbits lie farther out than the binary.",
  ]),
  concept("rogue-planets", "Rogue planets", "Exoplanets", "Planets that drift between the stars with no host. They can be flung out of their systems or form on their own like tiny stars.", [
    "Found by infrared imaging when young and warm (for example PSO J318.5-22) and by gravitational microlensing when dark.",
    "NASA's Nancy Grace Roman Space Telescope launched on 30 Aug 2026 and is expected to find many by microlensing.",
  ]),
  concept("roche-limit", "Roche limit", "Physics", "The distance from a planet inside which tides pull a moon apart faster than its own gravity holds it together.", [
    "d ≈ 2.44 R × (ρ_planet / ρ_moon)^(1/3) for a fluid body, and 1.26 R × (ρ_planet / ρ_moon)^(1/3) for a rigid one. R is the planet's radius.",
    "Earth's fluid Roche limit for the Moon is about 18,000 km. The Moon is 384,000 km away.",
    "Saturn's main rings lie mostly inside its Roche limit. Small, strong moons can survive inside it. Comet Shoemaker-Levy 9 was torn apart by Jupiter's tides in 1992 before hitting it in 1994.",
  ]),
  concept("tidal-locking", "Tidal locking", "Physics", "When tides slow a body's spin until it shows the same face to its partner, like the Moon to Earth.", [
    "The timescale rises steeply with distance (as the 6th power), so close-in planets around dim stars lock quickly.",
    "Planets in the habitable zones of red dwarfs are likely tidally locked. Their climates may be stabilised or made extreme by the permanent day and night sides.",
    "Mercury is not locked 1:1. It spins 3 times for every 2 orbits.",
  ]),
  concept("ring-formation", "How rings form", "Planet formation", "Rings can come from a moon or comet torn apart by tides inside the Roche limit, or from debris of impacts on small moons.", [
    "Saturn's rings are almost pure water ice. Their age is debated: measurements by Cassini suggested a young age, while other work argues they could be old.",
    "One proposal (Wisdom et al. 2022) is that a lost moon nicknamed 'Chrysalis' was disrupted. This is a hypothesis.",
  ]),
  concept("transit-method", "Transit method", "Exoplanets", "Detecting a planet by the tiny dip in starlight when it crosses the star's face.", [
    "Kepler (2009-2018) and TESS (since 2018) found most known planets this way. A transit also gives the planet's size, and with radial velocity, its density.",
    "Transmission spectra, starlight filtered through the planet's atmosphere, are how JWST studies exoplanet atmospheres.",
  ]),
  concept("radial-velocity", "Radial velocity method", "Exoplanets", "Detecting a planet by the wobble it causes in its star, seen as a Doppler shift in the star's light.", [
    "It found 51 Pegasi b and Proxima b. It gives a minimum mass (M sin i) because the tilt of the orbit is unknown.",
  ]),
  concept("microlensing", "Gravitational microlensing", "Exoplanets", "A foreground star and its planet briefly magnify a background star. It can find planets, including rogue ones, that give off no light.", [
    "Events happen once and never repeat, so follow-up is hard.",
    "The Nancy Grace Roman Space Telescope, launched 30 Aug 2026, is designed to survey the Galactic bulge for them.",
  ]),
  concept("exoplanet-count", "How many exoplanets?", "Exoplanets", "The NASA Exoplanet Archive passed 6,000 confirmed planets in September 2025 and listed roughly 6,400 by autumn 2026. The number keeps climbing.", [
    "The Milky Way likely holds hundreds of billions of planets. Most stars seem to have at least one.",
  ]),
  concept("pulsar-planets", "Pulsar planets", "Exoplanets", "The first confirmed exoplanets, found in 1992 around the millisecond pulsar PSR B1257+12 by timing its pulses.", [
    "Planets there probably formed after the supernova from a disc. Such systems are rare and hostile to life as we know it.",
  ]),
  concept("drake-equation", "Drake equation", "Astrobiology", "N = R* × fp × ne × fl × fi × fc × L. Frank Drake wrote it in 1961 to organise discussion of how many detectable civilisations might exist in the Milky Way.", [
    "Speculative: astronomers now know fp and ne reasonably well, but fl, fi, fc and L are unknown by many orders of magnitude. The result can be less than 1 or more than millions.",
    "Drake's own 1961 numbers gave N = 10.",
  ]),
  concept("fermi-paradox", "Fermi paradox", "Astrobiology", "If intelligent life is common, why have we seen no sign of it? Often credited to a 1950 lunch conversation with physicist Enrico Fermi.", [
    "Proposed answers include rare life, a Great Filter, distance, silence, and that we are early. None is established. This is speculation.",
    "A 2018 paper argued that, with honest uncertainty in the Drake factors, a quiet Galaxy is not paradoxical.",
  ]),
  concept("wow-signal", "Wow! signal", "Astrobiology", "A strong, narrow-band radio burst recorded on 15 August 1977 by the Big Ear telescope in Ohio, near the 1420 MHz hydrogen line, from the direction of Sagittarius.", [
    "It lasted about 72 seconds, the time the source took to cross the telescope's beam, and has never been detected again. Jerry Ehman circled the printout and wrote 'Wow!'.",
    "Its origin is unknown. Explanations proposed since (for example hydrogen clouds around comets) are debated. It is not evidence of extraterrestrial intelligence.",
  ]),
  concept("seti", "SETI", "Astrobiology", "The Search for Extraterrestrial Intelligence. It listens for radio and optical signals, and looks for other technosignatures.", [
    "Project Ozma (1960) was the first radio search. Breakthrough Listen (from 2015) is a major modern programme.",
    "Candidates such as BLC1 (2019) turned out to be human interference. No confirmed signal has been found.",
  ]),
  concept("nebula-types", "Types of nebula", "Nebulae", "Emission, reflection, dark, planetary and supernova-remnant nebulae differ in how they glow or hide light.", Object.values(NEBULA_TYPES).map((t) => `${t.label}: ${t.text}`)),
];

export const DEEP_CODEX: CodexEntry[] = [...conceptEntries, ...objectEntries];
