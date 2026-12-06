/** Stellar phenomena: copy for the Phenomena Theatre. Real numbers in `numbers`; what the animation exaggerates is in `exaggerated`. */

export type PhenomenonId = "nova" | "kilonova" | "pulsar" | "magnetar" | "flare" | "cycle" | "wolfrayet" | "xrb" | "merger" | "tde" | "grb";

export type Phenomenon = {
  id: PhenomenonId;
  title: string;
  tagline: string;
  what: string;
  numbers: string[];
  examples: string[];
  exaggerated: string;
  /** Real-world duration or scale of what is shown. */
  scale: string;
};

export const PHENOMENA: Phenomenon[] = [
  {
    id: "nova",
    title: "Nova",
    tagline: "A white dwarf's surface explodes, but the star survives",
    what: "A white dwarf siphons hydrogen from a companion. The layer piles up, heats and ignites in a runaway fusion blast that blows the shell away. The star brightens by thousands of times, then fades over weeks to months. Some repeat.",
    numbers: ["Brightens ~8-15 magnitudes", "Shell leaves at ~1,000-3,000 km/s", "Recurrent novae repeat in 1-100 years"],
    examples: ["T Coronae Borealis (erupted 1866 and 1946; a new eruption has been awaited for years)", "Nova V1500 Cygni (1975)"],
    exaggerated: "The companion and disc are drawn huge. The real orbit is a few solar radii.",
    scale: "weeks to months",
  },
  {
    id: "kilonova",
    title: "Kilonova",
    tagline: "Two neutron stars merge and forge gold",
    what: "Two neutron stars spiral together, emit gravitational waves, and merge. Neutron-rich debris is flung out and makes heavy elements by rapid neutron capture (the r-process). The ejecta glow blue, then fade to red over days.",
    numbers: ["Event GW170817 / AT2017gfo: 17 Aug 2017, ~130 million ly away", "Ejecta ~0.05 solar masses at ~0.1-0.3c", "A short gamma-ray burst arrived ~1.7 s after the waves"],
    examples: ["GW170817 (the only one seen with both gravitational waves and light so far)"],
    exaggerated: "The merger takes milliseconds. The animation stretches it to seconds and shows the afterglow in the same frame.",
    scale: "milliseconds to weeks",
  },
  {
    id: "pulsar",
    title: "Pulsar",
    tagline: "A spinning lighthouse the size of a city",
    what: "A neutron star's magnetic axis is tilted from its spin axis. Beams of radio waves sweep around like a lighthouse, and we see a pulse each time one crosses Earth. Pulses are astonishingly regular.",
    numbers: ["Slow pulsars: ~1 s. Millisecond pulsars: up to ~716 spins/s (record)", "Crab pulsar: ~33 ms", "Field ~10^8 to 10^13 gauss"],
    examples: ["PSR B1919+21 (found 1967 by Jocelyn Bell Burnell)", "Crab Pulsar", "PSR B1257+12 (with planets)"],
    exaggerated: "The beams are drawn as wide glowing cones. Rotation is slowed so you can see it and never flashes.",
    scale: "milliseconds to seconds",
  },
  {
    id: "magnetar",
    title: "Magnetar flare",
    tagline: "The strongest magnets in the Universe crack",
    what: "A magnetar is a neutron star with a field ~1,000× stronger than a normal pulsar. Stresses build in the crust and field lines snap and reconnect, releasing bursts of X-rays and gamma rays.",
    numbers: ["Field ~10^14-10^15 gauss", "SGR 1806-20 giant flare (27 Dec 2004) released in 0.1 s what the Sun emits in ~100,000 years", "SGR 1935+2154 produced a fast radio burst in 2020"],
    examples: ["SGR 1806-20", "SGR 1935+2154 (first Milky Way fast radio burst source)"],
    exaggerated: "Field lines are drawn as loops that are far taller than in reality, and the flare is shown in slow motion.",
    scale: "milliseconds to minutes",
  },
  {
    id: "flare",
    title: "Stellar flare and CME",
    tagline: "A magnetic eruption throws a cloud of plasma into space",
    what: "Twisted magnetic loops above sunspots reconnect and release energy as a flare. Often a coronal mass ejection (CME) hurls billions of tonnes of plasma outward. When aimed at a planet it causes storms and aurorae.",
    numbers: ["Carrington Event 1859: strongest recorded solar storm", "May 2024 storm: the strongest in ~20 years", "Red dwarfs like Proxima flare far more strongly relative to their size"],
    examples: ["The Sun", "Proxima Centauri", "Superflares on other Sun-like stars"],
    exaggerated: "The loop and cloud are scaled up relative to the star. Real CMEs move at ~300-3,000 km/s.",
    scale: "minutes to hours",
  },
  {
    id: "cycle",
    title: "Solar cycle",
    tagline: "Sunspots wax and wane every ~11 years",
    what: "The Sun's magnetic field winds up and reverses roughly every 11 years (a 22-year full cycle). Sunspots appear at mid-latitudes and drift toward the equator, tracing a 'butterfly' pattern.",
    numbers: ["Average ~11 years (varies 9-14)", "Cycle 25 peaked around late 2024", "Maunder Minimum (~1645-1715): almost no sunspots"],
    examples: ["The Sun (Schwabe cycle)"],
    exaggerated: "Spots are enlarged and years pass in seconds. Real spots drift around the Sun's rotation of ~27 days.",
    scale: "decades",
  },
  {
    id: "wolfrayet",
    title: "Wolf-Rayet winds",
    tagline: "A star blasting itself away at thousands of km/s",
    what: "Wolf-Rayet stars are massive, extremely hot stars that have lost their hydrogen. Their dense winds carry a star's worth of mass over a few hundred thousand years. In binaries the winds collide and dust spirals out like a pinwheel.",
    numbers: ["Surface 30,000-200,000 K", "Wind ~1,000-3,000 km/s (some faster)", "Mass loss ~10^-5 solar masses per year"],
    examples: ["WR 124 and its nebula (Webb 2022)", "WR 104 pinwheel", "R136a1"],
    exaggerated: "Wind shells are drawn as discrete rings. The real wind is continuous.",
    scale: "thousands of years",
  },
  {
    id: "xrb",
    title: "X-ray binary",
    tagline: "A black hole drinks from a giant star",
    what: "Gas from a companion star spirals into a black hole or neutron star through an accretion disc, heating to millions of kelvin and shining in X-rays. Jets can shoot out along the poles.",
    numbers: ["Cygnus X-1: black hole ~21 solar masses (2021 measurement)", "Companion: a blue supergiant of ~40 solar masses", "Orbital period 5.6 days; ~7,200 ly away"],
    examples: ["Cygnus X-1 (first strong black hole candidate)", "Scorpius X-1", "SS 433"],
    exaggerated: "The black hole, disc and orbit are scaled up. The accretion stream is simplified.",
    scale: "days (orbit); secs (flicker)",
  },
  {
    id: "merger",
    title: "Black hole merger",
    tagline: "Spacetime ripples as two black holes collide",
    what: "Two black holes spiral together, faster and faster, and merge into one. The last orbits radiate gravitational waves, which stretch and squeeze space by a fraction of a proton's width on Earth. The signal 'chirps' upward in pitch.",
    numbers: ["GW150914 (14 Sep 2015): 36 + 29 → 62 solar masses; ~3 solar masses radiated", "~1.3 billion ly away", "Peak power exceeded the combined light of all stars in the visible Universe, for a fraction of a second"],
    examples: ["GW150914", "GW250114 (clearest signal so far, announced 2025)"],
    exaggerated: "The ripples are drawn ~10^20 times bigger than the true distortion, and slowed down.",
    scale: "tenths of a second",
  },
  {
    id: "tde",
    title: "Tidal disruption event",
    tagline: "A supermassive black hole shreds a passing star",
    what: "A star wanders too close to a supermassive black hole, passes inside its Roche limit and is stretched into a stream. Half the debris falls in, forming a bright disc that flares for months.",
    numbers: ["Rate: about one per 10,000-100,000 years per galaxy", "Flare lasts weeks to years", "A few have launched jets (e.g. Swift J1644+57)"],
    examples: ["ASASSN-14li", "Swift J1644+57", "AT2022cmc"],
    exaggerated: "The orbit is shown as a tight loop. Real orbits are very eccentric and the stream is far longer.",
    scale: "months",
  },
  {
    id: "grb",
    title: "Hypernova and GRB jet",
    tagline: "A dying giant fires a beam of gamma rays across the Universe",
    what: "When a very massive, fast-spinning star's core collapses into a black hole, a narrow jet can punch out of the star at nearly the speed of light. Seen head-on, it is a long gamma-ray burst, the most luminous events known.",
    numbers: ["GRB 221009A (9 Oct 2022): brightest burst recorded, ~2.4 billion ly away", "Jets are only a few degrees wide", "Often accompany broad-lined Type Ic (hypernova) supernovae"],
    examples: ["GRB 221009A", "GRB 080319B (naked-eye visible 'for a minute')", "GRB 980425 / SN 1998bw"],
    exaggerated: "The jet is drawn wider and slower. The star's collapse takes seconds; the burst lasts seconds to minutes.",
    scale: "seconds to minutes",
  },
];

export function phenomenonById(id: PhenomenonId): Phenomenon {
  return PHENOMENA.find((p) => p.id === id) ?? PHENOMENA[0]!;
}
