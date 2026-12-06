import type { Status } from "./status.ts";

export type Era = { id: string; when: string; temp: string; title: string; text: string; status: Status };
/** Early-universe timeline. Times/temperatures are standard-model estimates, approximate. */
export const ERAS: Era[] = [
  { id: "planck", when: "< 10⁻⁴³ s", temp: "~10³² K", title: "Planck era", text: "Gravity and quantum effects both strong; no accepted theory describes it.", status: "speculative" },
  { id: "inflation", when: "~10⁻³⁶ – 10⁻³² s", temp: "(reheats to ≲10²⁸ K)", title: "Inflation", text: "Exponential stretching; quantum fluctuations become the seeds of structure.", status: "strong" },
  { id: "ew", when: "~10⁻¹² s", temp: "~2×10¹⁵ K", title: "Electroweak transition", text: "Higgs field settles; W and Z bosons gain mass.", status: "strong" },
  { id: "qgp", when: "~10⁻⁵ s", temp: "~2×10¹² K", title: "Quark–gluon plasma → hadrons", text: "Quarks bind into protons and neutrons. Recreated in heavy-ion colliders.", status: "established" },
  { id: "bbn", when: "~3–20 min", temp: "~10⁹ K", title: "Nucleosynthesis", text: "Hydrogen, helium-4 and traces of lithium form. Matches observation (the lithium problem aside).", status: "established" },
  { id: "cmb", when: "~380,000 yr", temp: "~3000 K", title: "Recombination (CMB)", text: "Atoms form; light travels free. We still see it as the CMB.", status: "established" },
];

export type BhType = { id: string; name: string; lo: number; hi: number; status: Status; formation: string; example: string };
/** Mass in solar masses (log-bar visuals use lo/hi). */
export const BH_TYPES: BhType[] = [
  { id: "primordial", name: "Primordial", lo: 1e-18, hi: 1e-5, status: "hypothesis", formation: "Early-universe density spikes (hypothetical)", example: "None confirmed" },
  { id: "stellar", name: "Stellar", lo: 3, hi: 100, status: "established", formation: "Collapse of massive stars; mergers", example: "Cygnus X-1 (≈21 M☉), GW150914" },
  { id: "intermediate", name: "Intermediate", lo: 1e2, hi: 1e5, status: "strong", formation: "Runaway mergers in dense clusters (proposed)", example: "GW190521 remnant (≈140 M☉); ω Cen (claimed)" },
  { id: "supermassive", name: "Supermassive", lo: 1e5, hi: 5e10, status: "established", formation: "Debated: seeds plus rapid growth/mergers", example: "Sgr A* (4.3×10⁶ M☉), M87* (6.5×10⁹ M☉)" },
];

export type Score = 0 | 1 | 2; // 0 fails, 1 strained/partial, 2 fits
export type DmCandidate = {
  id: string; name: string; status: Status; mass: string; search: string; strength: string; problem: string;
  scores: { rotation: Score; clusters: Score; cmb: Score; searches: Score };
};
export const DM_OBS = [
  { id: "rotation", label: "Galaxy rotation curves" },
  { id: "clusters", label: "Cluster lensing + Bullet Cluster" },
  { id: "cmb", label: "CMB peaks + large-scale structure" },
  { id: "searches", label: "Survives current searches" },
] as const;
/** Qualitative scorecard as of late 2026; coarse by design (0 = fails, 1 = strained, 2 = fits). */
export const DM_CANDIDATES: DmCandidate[] = [
  { id: "wimp", name: "WIMP", status: "hypothesis", mass: "~1 GeV – 100 TeV", search: "Liquid-xenon tanks (LZ, XENONnT), colliders, gamma rays", strength: "Right relic abundance; cold and collisionless", problem: "Simplest versions largely excluded by null results; neutrino fog ahead", scores: { rotation: 2, clusters: 2, cmb: 2, searches: 1 } },
  { id: "axion", name: "Axion", status: "hypothesis", mass: "~10⁻⁶ – 10⁻³ eV (wide range)", search: "Magnetic cavity haloscopes (ADMX), helioscopes", strength: "Also solves the strong-CP problem; behaves as cold wave-like matter", problem: "Most of the mass range still unexplored; no signal yet", scores: { rotation: 2, clusters: 2, cmb: 2, searches: 2 } },
  { id: "macho", name: "MACHO", status: "hypothesis", mass: "10⁻⁷ – 10 M☉", search: "Microlensing surveys (MACHO, EROS-2, OGLE)", strength: "Known objects, no new physics", problem: "Surveys find too few; ordinary-matter versions violate the baryon budget", scores: { rotation: 1, clusters: 1, cmb: 0, searches: 0 } },
  { id: "pbh", name: "Primordial black hole", status: "hypothesis", mass: "~10¹⁷ – 10²³ g window", search: "Microlensing, gamma rays, gravitational waves", strength: "Needs no new particle; acts as cold matter", problem: "Most mass ranges excluded; only a narrow asteroid-mass window remains", scores: { rotation: 2, clusters: 2, cmb: 2, searches: 1 } },
  { id: "mond", name: "MOND (modified gravity)", status: "hypothesis", mass: "none (changes the law)", search: "Galaxy dynamics, wide binaries, lensing", strength: "Predicts galaxy rotation curves with one constant, a₀", problem: "Clusters, Bullet Cluster and CMB peaks need extra unseen mass or added fields", scores: { rotation: 2, clusters: 0, cmb: 1, searches: 1 } },
];
export const dmTotal = (c: DmCandidate) => c.scores.rotation + c.scores.clusters + c.scores.cmb + c.scores.searches;

export type DmScenario = { id: string; prompt: string; answer: string; why: string };
export const DM_SCENARIOS: DmScenario[] = [
  { id: "s1", prompt: "A chilled cavity inside a strong magnet is tuned like a radio, listening for a faint conversion of a hypothetical ultralight particle into microwave photons. Which candidate is it hunting?", answer: "axion", why: "Haloscopes such as ADMX use the axion–photon coupling in a magnetic field." },
  { id: "s2", prompt: "Ten tonnes of liquid xenon, a mile underground, wait for a rare nuclear recoil from a heavy particle. In late 2025 it reported no signal and the best limits yet. Which candidate?", answer: "wimp", why: "LZ's xenon time-projection chamber is built to catch WIMP-nucleus scattering." },
  { id: "s3", prompt: "Surveys monitored millions of stars in the Magellanic Clouds for brief brightening from unseen dark objects passing in front, and found far too few to make up the halo. Which candidate did they rule out as the dominant component?", answer: "macho", why: "MACHO, EROS-2 and OGLE microlensing limit compact halo objects to a small fraction." },
  { id: "s4", prompt: "In a colliding cluster, lensing shows most of the mass sits apart from the hot gas that holds most of the ordinary matter. Which idea has the hardest time with this without adding unseen mass?", answer: "mond", why: "The Bullet Cluster offset favours collisionless unseen matter; modified gravity alone struggles." },
  { id: "s5", prompt: "A lone idea says dark matter might be black holes from the first second, and only a narrow asteroid-mass range of the allowed masses is still unexcluded. Which candidate is this?", answer: "pbh", why: "Primordial black holes remain viable only in a narrow asteroid-mass window, debated." },
];

export type Claim = { id: string; text: string; speculative: boolean; status: Status; why: string };
/** "Spot the speculation": classify as speculative (true) vs. established/strong evidence. */
export const CLAIMS: Claim[] = [
  { id: "c1", text: "Gravitational waves from merging black holes have been detected.", speculative: false, status: "established", why: "Since 2015 (GW150914); hundreds of events are catalogued." },
  { id: "c2", text: "A warp bubble can carry a ship faster than light if we supply enough exotic energy.", speculative: true, status: "speculative", why: "Alcubierre's metric is a mathematical solution; the needed negative energy is unproven." },
  { id: "c3", text: "The CMB reveals that ordinary atoms make up only about 5% of the cosmic energy budget.", speculative: false, status: "established", why: "Planck measurements, consistent with nucleosynthesis." },
  { id: "c4", text: "Our universe is one bubble in an eternally inflating multiverse.", speculative: true, status: "speculative", why: "Motivated by theory, but no observation distinguishes it." },
  { id: "c5", text: "Spinning black holes have an ergosphere where spacetime is dragged around.", speculative: false, status: "established", why: "A rigorous result of Kerr's solution; frame dragging is measured near Earth." },
  { id: "c6", text: "Hawking radiation has been observed coming from a real black hole.", speculative: true, status: "strong", why: "False: it is a strong theoretical prediction, only mimicked in analogue lab systems." },
  { id: "c7", text: "Quark–gluon plasma, the state of the universe at ~10 microseconds, has been created in colliders.", speculative: false, status: "established", why: "RHIC (2005) and the LHC produce it in heavy-ion collisions." },
  { id: "c8", text: "We live in a computer simulation.", speculative: true, status: "speculative", why: "A philosophical argument (Bostrom 2003), with no evidence either way." },
  { id: "c9", text: "A closed timelike curve lets you visit your own past.", speculative: true, status: "speculative", why: "Allowed by some solutions, but chronology protection may forbid them; never observed." },
  { id: "c10", text: "Galaxies rotate faster at their edges than visible matter explains.", speculative: false, status: "established", why: "Measured since the 1970s (Rubin, Ford); the explanation is debated, the data are not." },
  { id: "c11", text: "A rigid shell of material has been found completely surrounding a nearby star.", speculative: true, status: "speculative", why: "Dyson-sphere candidates exist (Hephaistos 2024) but have plausible natural explanations; none is confirmed." },
  { id: "c12", text: "Matter and antimatter annihilate into energy when they meet.", speculative: false, status: "established", why: "Seen routinely in accelerators and PET scanners." },
  { id: "c13", text: "The vacuum could decay into a lower-energy state and destroy the universe at light speed.", speculative: true, status: "speculative", why: "Our vacuum might be metastable, but estimated lifetimes are far longer than the universe's age and depend on new physics." },
  { id: "c14", text: "The expansion of the universe is accelerating.", speculative: false, status: "established", why: "Supernova observations (1998, Nobel 2011), confirmed by BAO and CMB." },
];
