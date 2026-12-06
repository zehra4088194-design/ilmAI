import { comovingDistanceGly } from "./cosmology.ts";

export type GalaxyType = "spiral" | "barred" | "elliptical" | "lenticular" | "irregular" | "dwarf" | "ring";
export type ObjKind = "galaxy" | "cluster" | "region" | "void" | "wall" | "marker";

export type CosmosObj = {
  id: string;
  name: string;
  kind: ObjKind;
  gtype?: GalaxyType;
  /** distance from the Milky Way (Mly) and an arbitrary map angle (deg): the 2D map is schematic. */
  d: number;
  ang: number;
  /** real diameter in Mly (galaxies get a minimum on-screen icon size; labelled in the UI) */
  size: number;
  /** half-width (Mly) range of the view in which the object is drawn */
  minR: number;
  maxR: number;
  members?: number;
  tilt?: number;
  rot?: number;
  codex?: string;
  blurb: string;
  /** flagged as disputed / speculative / schematic */
  note?: string;
};

export const polar = (d: number, angDeg: number) => ({ x: d * Math.cos((angDeg * Math.PI) / 180), y: d * Math.sin((angDeg * Math.PI) / 180) });

const g = (o: CosmosObj): CosmosObj => o;

export const OBJECTS: CosmosObj[] = [
  // --- Milky Way neighbourhood / Local Group ---
  g({ id: "mw", name: "Milky Way", kind: "galaxy", gtype: "barred", d: 0, ang: 0, size: 0.1, minR: 0, maxR: 12, tilt: 0.45, rot: 0.3, codex: "cosmos:milky-way", blurb: "Our barred spiral galaxy: 100–400 billion stars in a disc roughly 100,000 ly across. We sit about 26,000 ly from the centre." }),
  g({ id: "lmc", name: "Large Magellanic Cloud", kind: "galaxy", gtype: "irregular", d: 0.163, ang: 200, size: 0.032, minR: 0, maxR: 2.5, codex: "cosmos:magellanic", blurb: "Satellite of the Milky Way, ~160,000 ly away, with about 30 billion stars. Home of the Tarantula Nebula and SN 1987A." }),
  g({ id: "smc", name: "Small Magellanic Cloud", kind: "galaxy", gtype: "dwarf", d: 0.2, ang: 225, size: 0.019, minR: 0, maxR: 2.5, codex: "cosmos:magellanic", blurb: "Dwarf irregular satellite, ~200,000 ly away, tidally stretched by its larger neighbour." }),
  g({ id: "sgr", name: "Sagittarius Dwarf", kind: "galaxy", gtype: "dwarf", d: 0.07, ang: 275, size: 0.01, minR: 0, maxR: 1.2, blurb: "A dwarf galaxy being torn apart by the Milky Way; its stars form a stream wrapping around the Galaxy." }),
  g({ id: "scl", name: "Sculptor Dwarf", kind: "galaxy", gtype: "dwarf", d: 0.29, ang: 120, size: 0.006, minR: 0, maxR: 1.5, blurb: "Faint dwarf spheroidal satellite, ~290,000 ly away, dominated by dark matter." }),
  g({ id: "fnx-dw", name: "Fornax Dwarf", kind: "galaxy", gtype: "dwarf", d: 0.45, ang: 330, size: 0.009, minR: 0, maxR: 2, blurb: "Dwarf spheroidal with its own globular clusters (not the Fornax galaxy cluster)." }),
  g({ id: "m31", name: "Andromeda (M31)", kind: "galaxy", gtype: "spiral", d: 2.54, ang: 40, size: 0.22, minR: 0.01, maxR: 40, tilt: 0.3, rot: 0.9, codex: "cosmos:andromeda", blurb: "The nearest big galaxy: ~1 trillion stars, ~2.5 million ly away, approaching at ~110 km/s. See the Collision tab." }),
  g({ id: "m33", name: "Triangulum (M33)", kind: "galaxy", gtype: "spiral", d: 2.73, ang: 24, size: 0.06, minR: 0.6, maxR: 25, tilt: 0.75, rot: 2.1, codex: "cosmos:triangulum", blurb: "Third-largest Local Group member, ~60,000 ly across, with the vigorous star-forming region NGC 604." }),
  g({ id: "m32", name: "M32", kind: "galaxy", gtype: "elliptical", d: 2.49, ang: 38, size: 0.0066, minR: 0.6, maxR: 6, blurb: "Compact elliptical satellite of Andromeda." }),
  g({ id: "m110", name: "M110", kind: "galaxy", gtype: "dwarf", d: 2.6, ang: 44, size: 0.017, minR: 0.6, maxR: 6, blurb: "Dwarf elliptical satellite of Andromeda." }),
  g({ id: "n6822", name: "Barnard's Galaxy", kind: "galaxy", gtype: "irregular", d: 1.6, ang: 300, size: 0.007, minR: 0.8, maxR: 8, blurb: "Isolated dwarf irregular in the Local Group, ~1.6 million ly away." }),
  g({ id: "ic10", name: "IC 10", kind: "galaxy", gtype: "irregular", d: 2.2, ang: 75, size: 0.007, minR: 0.8, maxR: 8, blurb: "The only known starburst dwarf in the Local Group." }),
  g({ id: "ic1613", name: "IC 1613", kind: "galaxy", gtype: "irregular", d: 2.4, ang: 100, size: 0.016, minR: 0.8, maxR: 8, blurb: "Isolated dwarf irregular." }),
  g({ id: "lgs3", name: "Phoenix Dwarf", kind: "galaxy", gtype: "dwarf", d: 1.4, ang: 250, size: 0.005, minR: 0.8, maxR: 8, blurb: "Transitional dwarf galaxy at the Local Group's edge." }),
  g({ id: "lg", name: "Local Group", kind: "region", d: 0.9, ang: 35, size: 10, minR: 1.5, maxR: 160, codex: "cosmos:local-group", blurb: "~10 million ly across, about 80 known members (mostly dwarfs), dominated by the Milky Way and Andromeda." }),
  // --- Virgo & neighbours ---
  g({ id: "virgo", name: "Virgo Cluster", kind: "cluster", d: 54, ang: 100, size: 12, members: 170, minR: 8, maxR: 1200, codex: "cosmos:virgo", blurb: "~54 million ly away, 1,300–2,000 galaxies, centred on the giant elliptical M87 with its supermassive black hole." }),
  g({ id: "m87", name: "M87", kind: "galaxy", gtype: "elliptical", d: 54, ang: 100, size: 0.12, minR: 8, maxR: 90, tilt: 0.95, codex: "cosmos:m87", blurb: "Giant elliptical at the heart of Virgo, with a 6.5-billion-solar-mass black hole and a 5,000-ly jet." }),
  g({ id: "fornax", name: "Fornax Cluster", kind: "cluster", d: 62, ang: 215, size: 6, members: 80, minR: 8, maxR: 900, blurb: "A compact cluster ~62 million ly away." }),
  g({ id: "centaurus", name: "Centaurus Cluster", kind: "cluster", d: 150, ang: 258, size: 10, members: 110, minR: 40, maxR: 2000, blurb: "Massive cluster on the near side of the Great Attractor flow." }),
  g({ id: "norma", name: "Norma Cluster / Great Attractor", kind: "cluster", d: 220, ang: 250, size: 14, members: 140, minR: 40, maxR: 2500, codex: "cosmos:laniakea", blurb: "Near the centre of the Great Attractor, a gravitational basin that pulls the Local Group (and thousands of other galaxies) toward it." }),
  g({ id: "perseus", name: "Perseus Cluster", kind: "cluster", d: 240, ang: 28, size: 14, members: 140, minR: 40, maxR: 2500, blurb: "Bright X-ray cluster in the Perseus–Pisces supercluster." }),
  g({ id: "coma", name: "Coma Cluster", kind: "cluster", d: 320, ang: 128, size: 18, members: 240, minR: 60, maxR: 4000, codex: "cosmos:coma", blurb: "~320 million ly away, thousands of galaxies. In 1933 Fritz Zwicky used its galaxy motions to infer 'dunkle Materie'." }),
  g({ id: "shapley", name: "Shapley Supercluster", kind: "cluster", d: 650, ang: 232, size: 30, members: 240, minR: 120, maxR: 8000, codex: "cosmos:laniakea", blurb: "One of the most massive concentrations of galaxies in the nearby universe." }),
  g({ id: "laniakea", name: "Laniakea Supercluster", kind: "region", d: 220, ang: 250, size: 520, minR: 120, maxR: 3000, codex: "cosmos:laniakea", blurb: "'Immense heaven' (Hawaiian): ~520 million ly across, ~10^17 solar masses, ~100,000 galaxies, defined by galaxy flows (Tully et al. 2014).", note: "Boundary drawn schematically." }),
  g({ id: "vsc", name: "Virgo Supercluster", kind: "region", d: 54, ang: 100, size: 110, minR: 20, maxR: 400, codex: "cosmos:laniakea", blurb: "The older name for our local supercluster, now understood as an arm of Laniakea." }),
  // --- Cosmic web scale ---
  g({ id: "cfa2", name: "CfA2 Great Wall", kind: "wall", d: 320, ang: 128, size: 500, minR: 250, maxR: 4000, blurb: "A sheet of galaxies ~500 million ly long passing through Coma.", note: "Drawn as a straight line; real structure is a sheet." }),
  g({ id: "sloan", name: "Sloan Great Wall", kind: "wall", d: 1000, ang: 62, size: 1370, minR: 600, maxR: 15000, blurb: "A galaxy wall ~1.4 billion ly long (Gott et al. 2005)." }),
  g({ id: "bootes", name: "Boötes Void", kind: "void", d: 700, ang: 318, size: 330, minR: 400, maxR: 8000, codex: "cosmos:voids", blurb: "A huge, nearly empty region ~330 million ly across; only dozens of galaxies where ~10,000 would be expected." }),
  g({ id: "hcb", name: "Hercules–Corona Borealis Great Wall", kind: "wall", d: 10000, ang: 300, size: 10000, minR: 5000, maxR: 60000, blurb: "Claimed structure ~10 billion ly long, traced by gamma-ray bursts.", note: "DISPUTED: whether it is a real physical structure or a statistical fluke is debated. Strains the cosmological principle if real." }),
  g({ id: "hugelqg", name: "Huge-LQG", kind: "wall", d: 8800, ang: 205, size: 4000, minR: 4000, maxR: 60000, blurb: "A proposed group of ~73 quasars spanning ~4 billion ly.", note: "DISPUTED: many astronomers think it is a chance grouping, not a bound structure." }),
  // --- Edge of the observable universe markers (positions from Planck-like cosmology) ---
  g({ id: "z14", name: "Most distant galaxies (z≈14)", kind: "marker", d: comovingDistanceGly(14.3) * 1000, ang: 150, size: 0, minR: 15000, maxR: 90000, codex: "cosmos:first-galaxies", blurb: "JWST has confirmed galaxies seen as they were ~290–300 million years after the Big Bang (record z≈14.4 as of 2025; approximate; this record keeps being broken).", note: "Comoving distance computed from the model above." }),
  g({ id: "quasar-z7", name: "Quasar J0313−1806 (z=7.64)", kind: "marker", d: comovingDistanceGly(7.64) * 1000, ang: 20, size: 0, minR: 8000, maxR: 90000, blurb: "A quasar powered by a ~1.6-billion-solar-mass black hole, seen ~670 million years after the Big Bang." }),
];

/** Event / exotic-object pins on the map. `exotic` links to a Zoo item. */
export type Pin = { id: string; name: string; d: number; ang: number; exotic: string };
export const PINS: Pin[] = [
  { id: "p-sgra", name: "Sgr A*", d: 0.026, ang: 330, exotic: "smbh" },
  { id: "p-sgr1806", name: "SGR 1806−20", d: 0.05, ang: 310, exotic: "magnetar" },
  { id: "p-crab", name: "Crab pulsar", d: 0.0065, ang: 150, exotic: "pulsar" },
  { id: "p-m87", name: "M87*", d: 54, ang: 96, exotic: "smbh" },
  { id: "p-gw170817", name: "GW170817 kilonova", d: 130, ang: 70, exotic: "kilonova" },
  { id: "p-hoag", name: "Hoag's Object", d: 600, ang: 190, exotic: "hoag" },
  { id: "p-3c273", name: "3C 273", d: 2400, ang: 110, exotic: "quasar" },
  { id: "p-grb221009a", name: "GRB 221009A", d: 2400, ang: 280, exotic: "grb" },
  { id: "p-gw150914", name: "GW150914", d: 1340, ang: 330, exotic: "merger" },
  { id: "p-bullet", name: "Bullet Cluster", d: 3700, ang: 200, exotic: "bullet" },
  { id: "p-txs", name: "TXS 0506+056", d: 4000, ang: 15, exotic: "blazar" },
];

export type Tier = { id: string; label: string; r: number; blurb: string };
/** r = half-width of the view in Mly */
export const TIERS: Tier[] = [
  { id: "mw", label: "Milky Way", r: 0.3, blurb: "Our galaxy and its closest satellites." },
  { id: "lg", label: "Local Group", r: 4, blurb: "The Milky Way, Andromeda, Triangulum and ~80 dwarfs in ~10 million ly." },
  { id: "virgo", label: "Virgo & neighbours", r: 90, blurb: "Our first galaxy clusters." },
  { id: "laniakea", label: "Superclusters", r: 700, blurb: "Laniakea, the Great Attractor, Coma and Shapley." },
  { id: "web", label: "Cosmic web", r: 6000, blurb: "Filaments, walls and voids." },
  { id: "edge", label: "Observable universe", r: 52000, blurb: "Out to the edge of what light has had time to reach us from." },
];

// ---- Powers of Ten ladder: metres ----
export type Rung = { exp: number; valueExp: number; name: string; value: string; note?: string };
export const LADDER: Rung[] = [
  { exp: 0, valueExp: 0.23, name: "A person", value: "~1.7 m" },
  { exp: 1, valueExp: 1.4, name: "A blue whale", value: "~25 m" },
  { exp: 2, valueExp: 2.02, name: "A football pitch", value: "~105 m" },
  { exp: 3, valueExp: 2.92, name: "Burj Khalifa", value: "828 m" },
  { exp: 4, valueExp: 3.95, name: "Mount Everest (above sea level)", value: "8.85 km" },
  { exp: 5, valueExp: 5, name: "Kármán line (edge of space)", value: "100 km" },
  { exp: 6, valueExp: 6.08, name: "Length of Italy", value: "~1,200 km" },
  { exp: 7, valueExp: 7.1, name: "Earth's diameter", value: "12,742 km" },
  { exp: 8, valueExp: 8.15, name: "Jupiter's diameter", value: "~140,000 km" },
  { exp: 9, valueExp: 9.14, name: "The Sun's diameter", value: "1.39 million km" },
  { exp: 10, valueExp: 10.09, name: "A giant star such as Pollux (diameter)", value: "~12 billion m" },
  { exp: 11, valueExp: 11.17, name: "Earth to Sun (1 AU)", value: "150 million km" },
  { exp: 12, valueExp: 11.89, name: "Jupiter's orbit (radius)", value: "~5.2 AU" },
  { exp: 13, valueExp: 12.65, name: "Neptune's orbit (radius)", value: "30 AU" },
  { exp: 14, valueExp: 14.15, name: "Sedna's orbit, far point", value: "~940 AU" },
  { exp: 15, valueExp: 15, name: "Inner Oort Cloud region", value: "thousands of AU", note: "Inferred from comet orbits, never imaged." },
  { exp: 16, valueExp: 15.98, name: "One light-year", value: "9.46 trillion km" },
  { exp: 17, valueExp: 16.6, name: "Proxima Centauri, nearest star", value: "4.24 ly" },
  { exp: 18, valueExp: 17.98, name: "Radius of Earth's radio 'bubble'", value: "~100 ly", note: "Rough: first strong broadcasts date from the 1930s." },
  { exp: 19, valueExp: 19.1, name: "The Orion Nebula", value: "~1,350 ly away" },
  { exp: 20, valueExp: 20.4, name: "Sun to the Galactic Centre", value: "~26,000 ly" },
  { exp: 21, valueExp: 20.98, name: "The Milky Way's disc", value: "~100,000 ly" },
  { exp: 22, valueExp: 22.38, name: "Distance to Andromeda", value: "~2.5 million ly" },
  { exp: 23, valueExp: 22.98, name: "The Local Group", value: "~10 million ly" },
  { exp: 24, valueExp: 23.7, name: "Distance to the Virgo Cluster", value: "~54 million ly" },
  { exp: 25, valueExp: 24.69, name: "Laniakea Supercluster", value: "~520 million ly" },
  { exp: 26, valueExp: 25.98, name: "Hercules–Corona Borealis Great Wall (claimed)", value: "~10 billion ly", note: "Disputed structure." },
];
export const LADDER_TOP = { valueExp: 26.64, name: "Observable universe (radius)", value: "46.5 billion ly = 4.4×10²⁶ m" };
/** log10 metres of a half-width given in Mly */
export const log10MetresFromMly = (mly: number) => Math.log10(mly * 1e6 * 9.4607e15);

// ---- Cosmic timeline epochs ----
export type Epoch = { id: string; name: string; t0: number; t1: number; speculative?: boolean; blurb: string; facts: string[] };
// t in seconds (t0 inclusive start). Notable approximations are flagged in text.
const YR = 3.15576e7;
export const EPOCHS: Epoch[] = [
  { id: "planck", name: "Planck epoch", t0: 1e-44, t1: 1e-43, speculative: true, blurb: "Gravity and quantum physics are both extreme; we have no tested theory of this era.", facts: ["Before ~10⁻⁴³ s our physics breaks down.", "SPECULATIVE: any 'beginning' is a model extrapolation, not an observation."] },
  { id: "gut", name: "Grand unification", t0: 1e-43, t1: 1e-36, speculative: true, blurb: "Hypothetical era where the strong and electroweak forces may have been one force.", facts: ["SPECULATIVE: grand unified theories are untested; proton decay (predicted by many) has not been seen."] },
  { id: "inflation", name: "Inflation", t0: 1e-36, t1: 1e-32, speculative: true, blurb: "A burst of near-exponential expansion (≥ ~60 e-folds) that would flatten space and stretch quantum ripples into the seeds of galaxies.", facts: ["Well motivated by CMB observations but the mechanism is unknown; timing here is illustrative.", "SPECULATIVE in detail."] },
  { id: "electroweak", name: "Electroweak epoch", t0: 1e-32, t1: 1e-12, blurb: "Hot plasma of all particles. Ends when the Higgs field settles and the weak force separates from electromagnetism (~100 GeV, ~10¹⁵ K).", facts: ["Energies here are within reach of the LHC (up to ~10 TeV)."] },
  { id: "quark", name: "Quark epoch", t0: 1e-12, t1: 1e-5, blurb: "A quark–gluon plasma: quarks too hot to bind into protons and neutrons.", facts: ["Recreated in miniature in heavy-ion collisions at RHIC and the LHC."] },
  { id: "hadron", name: "Hadron & lepton epochs", t0: 1e-5, t1: 10, blurb: "Quarks bind into protons and neutrons (~10⁻⁵ s). Neutrinos decouple (~1 s) and electrons and positrons annihilate (~10 s).", facts: ["The tiny excess of matter over antimatter (~1 part in a billion) survives. Its origin is unexplained."] },
  { id: "bbn", name: "Nucleosynthesis", t0: 10, t1: 1200, blurb: "In about 3 minutes protons and neutrons fuse into light nuclei: ~75% hydrogen and ~25% helium-4 by mass, plus traces of deuterium, helium-3 and lithium-7.", facts: ["Predicted abundances match observations (the lithium-7 'problem' remains open)."] },
  { id: "photon", name: "Photon epoch", t0: 1200, t1: 380000 * YR, blurb: "A hot, opaque plasma of nuclei, electrons and light. Matter and radiation densities equalise at ~50,000 years.", facts: ["Sound waves in this plasma left the baryon acoustic oscillation ruler seen in galaxy surveys."] },
  { id: "cmb", name: "Recombination & CMB", t0: 380000 * YR, t1: 420000 * YR, blurb: "At ~3,000 K electrons join nuclei and the universe turns transparent. That first light, stretched ~1,100×, is today's 2.7255 K cosmic microwave background.", facts: ["Seen at z≈1,090, ~380,000 years after the Big Bang.", "Fluctuations of ~1 part in 100,000 seeded all later structure."] },
  { id: "dark", name: "Dark ages", t0: 420000 * YR, t1: 1.5e8 * YR, blurb: "No stars yet. Dark matter clumps and gas slowly falls into its halos.", facts: ["The 21 cm hydrogen line is a planned probe of this era."] },
  { id: "pop3", name: "First stars", t0: 1.5e8 * YR, t1: 3e8 * YR, speculative: true, blurb: "Pop III stars, made only of hydrogen and helium, were likely massive and short-lived.", facts: ["SPECULATIVE: no Pop III star has been confirmed directly; JWST hunts for their signatures."] },
  { id: "reion", name: "Reionization", t0: 3e8 * YR, t1: 1e9 * YR, blurb: "Starlight and early black holes ionise the hydrogen between galaxies; complete by ~1 billion years (z≈6).", facts: ["Timing and the main sources are still being refined with JWST."] },
  { id: "galaxies", name: "Galaxy formation", t0: 1e9 * YR, t1: 9e9 * YR, blurb: "Galaxies assemble, merge and light up. JWST sees surprisingly bright, massive galaxies as early as ~300 Myr. Star formation peaks at ~3.5 Gyr ('cosmic noon').", facts: ["The Sun formed ~4.6 Gyr ago, when the universe was ~9.2 Gyr old."] },
  { id: "de", name: "Dark-energy era", t0: 9e9 * YR, t1: 1e11 * YR, blurb: "Dark energy comes to dominate (~10 Gyr) and expansion has been accelerating since ~7.7 Gyr (z≈0.63).", facts: ["Discovered via distant supernovae in 1998 (Nobel Prize 2011).", "Its nature is unknown; a cosmological constant fits best so far."] },
  { id: "today", name: "Today", t0: 13.7e9 * YR, t1: 13.9e9 * YR, blurb: "13.8 billion years after the Big Bang: ~5% ordinary matter, ~27% dark matter, ~68% dark energy.", facts: ["Age 13.787 ± 0.02 Gyr (Planck 2018)."] },
  { id: "stelliferous", name: "Last stars", t0: 1e11 * YR, t1: 1e14 * YR, speculative: true, blurb: "Star formation fades as gas runs out. Red dwarfs, the longest-lived stars, burn for trillions of years.", facts: ["EXTRAPOLATION: assumes dark energy stays constant and no new physics."] },
  { id: "degenerate", name: "Degenerate era", t0: 1e14 * YR, t1: 1e40 * YR, speculative: true, blurb: "Stellar remnants (white dwarfs, neutron stars, black holes) and brown dwarfs. Galaxies evaporate.", facts: ["SPECULATIVE: proton decay (never observed, lifetime > 10³⁴ yr) would erase white dwarfs."] },
  { id: "bh", name: "Black-hole era", t0: 1e40 * YR, t1: 1e100 * YR, speculative: true, blurb: "Black holes slowly evaporate by Hawking radiation: ~10⁶⁷ yr for a solar-mass hole and ~10¹⁰⁰ yr for the largest.", facts: ["Hawking radiation is predicted but has not been observed."] },
  { id: "heat", name: "Heat death", t0: 1e100 * YR, t1: 1e108 * YR, speculative: true, blurb: "A cold, dilute sea of photons and leptons at maximum entropy, if dark energy is constant.", facts: ["SPECULATIVE: other fates (Big Rip, vacuum decay, a bounce) are not excluded."] },
];

// ---- Exotic zoo ----
export type Exotic = { id: string; name: string; subtitle: string; blurb: string; facts: string[]; codex: string };
export const EXOTICS: Exotic[] = [
  { id: "quasar", name: "Quasar", subtitle: "3C 273", codex: "cosmos:quasar", blurb: "A supermassive black hole swallowing gas, with an accretion disc that outshines its host galaxy.", facts: ["3C 273 is ~2.4 billion ly away: luminosity ~ trillions of Suns.", "The record-redshift quasars are seen <700 Myr after the Big Bang."] },
  { id: "blazar", name: "Blazar", subtitle: "TXS 0506+056", codex: "cosmos:blazar", blurb: "A quasar whose relativistic jet points almost straight at us, beaming and brightening it.", facts: ["In 2017 IceCube traced a neutrino (IC-170922A) to this blazar (~4 billion ly): first likely neutrino source."] },
  { id: "pulsar", name: "Pulsar", subtitle: "Crab · PSR B1919+21", codex: "cosmos:pulsar", blurb: "A rotating neutron star whose radio beams sweep past Earth like a lighthouse.", facts: ["Jocelyn Bell Burnell found the first (B1919+21, period 1.337 s) in 1967.", "The Crab pulsar spins 30 times per second; the record is ~716 Hz (PSR J1748−2446ad)."] },
  { id: "magnetar", name: "Magnetar", subtitle: "SGR 1806−20", codex: "cosmos:magnetar", blurb: "A neutron star with a field of 10¹⁴–10¹⁵ gauss, the strongest known magnets.", facts: ["SGR 1806−20's giant flare on 27 Dec 2004 briefly outshone the full Moon in gamma rays, ~50,000 ly away.", "In 2020 SGR 1935+2154 produced the first fast radio burst traced to our own galaxy."] },
  { id: "grb", name: "Gamma-ray burst", subtitle: "GRB 221009A", codex: "cosmos:grb", blurb: "The most luminous explosions known: jets from a collapsing massive star (long) or a neutron-star merger (short).", facts: ["Long bursts last >2 s, short <2 s (a rough division).", "GRB 221009A (Oct 2022, ~2.4 billion ly) is the brightest seen so far (nicknamed 'BOAT')."] },
  { id: "kilonova", name: "Kilonova", subtitle: "GW170817 / AT2017gfo", codex: "cosmos:kilonova", blurb: "Two neutron stars collide, creating gold, platinum and other r-process elements.", facts: ["17 Aug 2017, in NGC 4993, ~130 million ly away: gravitational waves, a gamma-ray burst 1.7 s later and a kilonova were all observed."] },
  { id: "merger", name: "Merging black holes", subtitle: "GW150914", codex: "cosmos:gravitational-waves", blurb: "Two black holes spiral together; ripples in spacetime rise in pitch (a chirp) until the merger.", facts: ["~36 + 29 solar masses merged into ~62; ~3 solar masses of energy radiated as gravitational waves in ~0.2 s.", "Detected by LIGO on 14 Sep 2015, ~1.3 billion ly away."] },
  { id: "smbh", name: "Supermassive black holes", subtitle: "Sgr A* · M87*", codex: "cosmos:smbh", blurb: "Giant black holes at the centres of galaxies, imaged for the first time by the Event Horizon Telescope.", facts: ["Sgr A*: ~4.3 million solar masses; M87*: ~6.5 billion.", "EHT images: M87* in 2019, Sgr A* in 2022."] },
  { id: "hoag", name: "Hoag's Object", subtitle: "PGC 54559", codex: "cosmos:hoag", blurb: "A ring galaxy: a yellow ball of old stars encircled by a detached ring of young blue stars.", facts: ["Found by Arthur Hoag in 1950, ~600 million ly away in Serpens.", "How it formed is debated (collision or bar-driven dynamics)."] },
  { id: "bullet", name: "Bullet Cluster", subtitle: "1E 0657−56", codex: "cosmos:bullet-cluster", blurb: "Two galaxy clusters colliding. Hot gas lags behind but most of the mass (via gravitational lensing) passes straight through: direct evidence for dark matter.", facts: ["~3.7 billion ly away; the collision happened ~150 million years ago (Clowe et al. 2006)."] },
];

/** The epoch containing cosmic time t (seconds): of those that contain it, the one that started most recently. */
export function epochAt(tSec: number): Epoch {
  let best: Epoch | null = null;
  for (const e of EPOCHS) if (tSec >= e.t0 && tSec < e.t1 && (!best || e.t0 > best.t0)) best = e;
  if (best) return best;
  return tSec < EPOCHS[0].t0 ? EPOCHS[0] : EPOCHS[EPOCHS.length - 1];
}
