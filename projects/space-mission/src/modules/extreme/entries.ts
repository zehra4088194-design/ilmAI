import type { Status } from "./status.ts";

export type Group = "established" | "dark" | "speculative";
export type ExtremeEntry = { id: string; title: string; group: Group; status: Status; body: string; facts: string[] };

/** Facts are given "as of late 2026, approximate" where numbers are still moving. Every id is prefixed "extreme:". */
export const ENTRIES: ExtremeEntry[] = [
  // ───────────── Established (and exotic) ─────────────
  {
    id: "extreme:hawking-radiation", title: "Hawking radiation", group: "established", status: "strong",
    body: "In 1974 Stephen Hawking showed that quantum fields near an event horizon make a black hole glow as a nearly perfect blackbody. Emission carries mass-energy away, so the hole slowly shrinks and gets hotter as it loses mass.",
    facts: [
      "Temperature T = ħc³ / (8πGMk_B) ≈ 6×10⁻⁸ K × (M☉/M): a solar-mass hole is colder than the 2.7 K CMB, so today it absorbs more than it emits.",
      "Evaporation time ≈ 8.4×10⁻¹⁷ s × (M/kg)³ (photon-only estimate): ~2×10⁶⁷ years for 1 M☉; ~13.8 Gyr for ≈1.7×10¹¹ kg.",
      "Never observed from a real black hole. Supported by robust semiclassical theory and by analogue experiments (e.g. Steinhauer 2016, sound-wave analogue in a Bose–Einstein condensate).",
    ],
  },
  {
    id: "extreme:bh-thermodynamics", title: "Black-hole thermodynamics", group: "established", status: "strong",
    body: "Black holes obey laws that mirror thermodynamics: horizon area behaves like entropy and surface gravity like temperature. Bekenstein and Hawking fixed the entropy at one quarter of the horizon area in Planck units.",
    facts: [
      "S = k_B A / (4 ℓ_P²). A solar-mass hole carries ≈ 10⁷⁷ k_B, far more than the star that made it (~10⁵⁸ k_B).",
      "Area theorem (classical GR): horizon area never decreases; Hawking evaporation is the quantum loophole.",
      "Negative heat capacity: losing mass makes the hole hotter. A microscopic origin of the entropy is partly explained in string theory for special holes (unproven for real ones).",
    ],
  },
  {
    id: "extreme:info-paradox", title: "Information paradox", group: "established", status: "hypothesis",
    body: "If a black hole evaporates into purely thermal radiation, the information about what fell in seems to vanish, violating quantum unitarity. Whether information escapes, and how, is an open question.",
    facts: [
      "Open problem since 1976. Page (1993): if unitary, the radiation entropy must rise then fall (the 'Page curve').",
      "2019–2020: 'island' / replica-wormhole calculations reproduced the Page curve in toy models, widely seen as progress. A full resolution for realistic black holes is not established.",
      "Proposals (all unproven): information in subtle radiation correlations, remnants, firewalls, fuzzballs, or non-unitary evolution.",
    ],
  },
  {
    id: "extreme:penrose-process", title: "Penrose process", group: "established", status: "established",
    body: "Roger Penrose (1969) showed that in a spinning black hole's ergosphere a particle can split so one piece falls in with negative energy and the other escapes with more energy than the original. Net result: rotational energy is mined and the hole spins down.",
    facts: [
      "Rigorous result of general relativity (Kerr metric). Single-split efficiency is limited to ≈20.7% (Wald 1974).",
      "Up to ≈29% of an extremal Kerr hole's mass-energy is rotational and extractable in principle.",
      "Astrophysically, magnetic mechanisms (Blandford–Znajek) are thought to matter more; analogue 'superradiant scattering' has been seen in water-vortex and rotating-cylinder experiments.",
    ],
  },
  {
    id: "extreme:ergosphere", title: "Ergosphere and frame dragging", group: "established", status: "established",
    body: "Around a spinning black hole, spacetime itself is dragged around. Inside the ergosphere nothing can stand still relative to distant stars, though light and matter can still escape. It is bounded by the static limit and touches the horizon at the poles.",
    facts: [
      "Kerr: r_ergo(θ) = (GM/c²)(1 + √(1 − a²cos²θ)); horizon r₊ = (GM/c²)(1 + √(1 − a²)); a = 0 to 1 is the dimensionless spin.",
      "Frame dragging itself is measured near Earth (LAGEOS; Gravity Probe B, 2011).",
      "Spins of astrophysical holes are measured from X-ray reflection and gravitational waves; many are substantial.",
    ],
  },
  {
    id: "extreme:bh-stellar", title: "Stellar-mass black holes", group: "established", status: "established",
    body: "Remnants of massive stars, from roughly 3 to a few tens of solar masses, with a debated 'pair-instability gap' near 50–130 M☉. Found in X-ray binaries and, since 2015, in gravitational-wave mergers.",
    facts: [
      "First merger detected 14 Sep 2015 (GW150914, LIGO). The LIGO–Virgo–KAGRA catalogues now list hundreds of candidate mergers.",
      "Cygnus X-1 holds a ≈21 M☉ hole.",
      "Heaviest merger components are near or inside the predicted mass gap, an active puzzle.",
    ],
  },
  {
    id: "extreme:bh-intermediate", title: "Intermediate-mass black holes", group: "established", status: "strong",
    body: "Holes of roughly 10² to 10⁵ solar masses: the missing link between stellar and supermassive. Hard to find, but real examples now exist at the low end.",
    facts: [
      "GW190521 (2020) produced a ≈140 M☉ remnant, the first clear IMBH from gravitational waves.",
      "Candidates in dense clusters (e.g. ω Centauri, ~10⁴ M☉ claimed from stellar motions in 2024) and ultra-luminous X-ray sources (HLX-1) remain under study.",
      "The 10³–10⁵ M☉ population is still poorly constrained.",
    ],
  },
  {
    id: "extreme:bh-supermassive", title: "Supermassive black holes", group: "established", status: "established",
    body: "Millions to billions of solar masses at the centres of galaxies. Imaged directly by the Event Horizon Telescope; some formed astonishingly early in cosmic history, which is an open problem.",
    facts: [
      "Sagittarius A* ≈ 4.3×10⁶ M☉ (imaged by EHT, 2022); M87* ≈ 6.5×10⁹ M☉ (imaged 2019).",
      "Ultramassive quasars reach ~10¹⁰ M☉ (e.g. TON 618, mass estimates uncertain).",
      "JWST finds luminous black holes already at < 1 Gyr after the Big Bang; how they grew so fast is debated.",
    ],
  },
  {
    id: "extreme:bh-primordial", title: "Primordial black holes", group: "established", status: "hypothesis",
    body: "Black holes that could have formed from extreme density fluctuations in the first second, with any mass from ~10⁻⁸ kg up. No confirmed detection. Holes lighter than about 5×10¹¹ kg would already have evaporated.",
    facts: [
      "Proposed by Zel'dovich & Novikov (1966) and Hawking (1971).",
      "Observational limits (microlensing, CMB, gamma rays, gravitational waves) exclude them as all of dark matter across most masses. An asteroid-mass window (roughly 10¹⁷–10²³ g) remains debated.",
      "Evaporating ones could produce a gamma-ray burst; none has been confirmed.",
    ],
  },
  {
    id: "extreme:antimatter", title: "Antimatter", group: "established", status: "established",
    body: "For every particle there is an antiparticle with the same mass and opposite charges. Matter meeting antimatter annihilates into energy. It is routinely made in accelerators and PET scanners, but only in tiny amounts.",
    facts: [
      "Predicted by Dirac (1928); positron found 1932 (Anderson); antiproton 1955; antihydrogen made at CERN since 1995–2002 and trapped since 2010.",
      "ALPHA-g (2023): antihydrogen falls downward under gravity, like matter, within the experiment's precision.",
      "1 g of antimatter annihilating with 1 g of matter releases ≈1.8×10¹⁴ J (≈43 kilotons of TNT). All antimatter ever made at CERN totals only on the order of nanograms.",
    ],
  },
  {
    id: "extreme:baryogenesis", title: "Matter–antimatter asymmetry", group: "established", status: "hypothesis",
    body: "The early universe made matter and antimatter in almost equal amounts, yet today's cosmos is almost entirely matter. The imbalance is about one extra baryon per ~2 billion photons. What caused it is unknown.",
    facts: [
      "Baryon-to-photon ratio η ≈ 6×10⁻¹⁰ (BBN and CMB agree).",
      "Sakharov (1967) conditions: baryon-number violation, C and CP violation, departure from equilibrium.",
      "Known CP violation (quarks, and in baryon decays reported by LHCb in 2025) is far too small. Leading ideas: leptogenesis, electroweak baryogenesis; none confirmed.",
    ],
  },
  {
    id: "extreme:qgp", title: "Quark–gluon plasma", group: "established", status: "established",
    body: "In the first ~10 microseconds the universe was hotter than ~2×10¹² K, too hot for protons and neutrons: quarks and gluons moved freely. Colliders recreate this state for a fraction of a second.",
    facts: [
      "Created at RHIC (2005) and the LHC in heavy-ion collisions; behaves like a near-perfect liquid, not a gas.",
      "Quark-to-hadron crossover near 155 MeV ≈ 1.8×10¹² K (lattice QCD).",
    ],
  },
  {
    id: "extreme:electroweak", title: "Electroweak transition", group: "established", status: "strong",
    body: "At about 10⁻¹² s (T ≈ 160 GeV ≈ 2×10¹⁵ K) the Higgs field settled into its present value and the weak force separated from electromagnetism. In the Standard Model this is a smooth crossover, but new physics could make it violent and baryogenic.",
    facts: [
      "Higgs boson found 2012 (LHC), mass ≈125 GeV. The symmetry breaking is established; its cosmological dynamics are theory.",
      "A first-order transition would produce a gravitational-wave background, a target for LISA (not yet observed).",
    ],
  },
  {
    id: "extreme:inflation", title: "Cosmic inflation", group: "established", status: "strong",
    body: "A proposed phase of exponential expansion around 10⁻³⁶–10⁻³² s that explains why the universe is so flat, so uniform, and why it carries tiny seed fluctuations. Its predictions fit the CMB well, but the mechanism is unidentified.",
    facts: [
      "Evidence: spatial flatness, horizon-scale uniformity, nearly scale-invariant adiabatic Gaussian fluctuations (spectral index n_s ≈ 0.965 from Planck).",
      "Not yet seen: primordial gravitational-wave B-modes; tensor-to-scalar ratio r < 0.036 (BICEP/Keck, 95%).",
      "Open: which inflaton model (ACT DR6, 2025, reports a slightly higher n_s that pressures some simplest models; still debated). Alternatives such as bouncing cosmologies exist.",
    ],
  },
  {
    id: "extreme:vacuum-energy", title: "Vacuum energy and the cosmological constant problem", group: "established", status: "established",
    body: "Cosmic acceleration (Nobel 2011) requires a dark-energy density of ~6×10⁻¹⁰ J/m³, consistent with a cosmological constant. Naive quantum field theory predicts a vacuum energy up to ~10¹²⁰ times larger. Why the real value is so small is unsolved.",
    facts: [
      "Dark energy ≈ 68% of today's energy budget (Planck 2018); the equation of state is consistent with w = −1.",
      "Casimir effect shows vacuum fluctuations are real, but does not tell us what gravitates.",
      "As of 2025–2026, DESI + other data hint at evolving dark energy (see the Dark sector tab); not yet 5σ.",
    ],
  },
  {
    id: "extreme:seeds", title: "Quantum fluctuations seeding galaxies", group: "established", status: "strong",
    body: "In inflationary models, microscopic quantum fluctuations of fields were stretched to cosmic size and became density differences of about one part in 100,000. Gravity amplified them into galaxies and clusters.",
    facts: [
      "The CMB temperature map shows exactly this pattern (ΔT/T ~ 10⁻⁵) with the predicted acoustic peaks.",
      "Evidence is for the pattern; that it began as quantum fluctuations is inferred from inflation's success, not directly observed.",
    ],
  },
  {
    id: "extreme:wormhole-er", title: "Einstein–Rosen bridge", group: "established", status: "established",
    body: "The 'bridge' (1935) is a feature of the full mathematical Schwarzschild solution linking two exterior regions. It is not a passage: it pinches off faster than anything, even light, can cross, and real holes formed by collapse do not have it.",
    facts: [
      "Status: established mathematics (Fuller & Wheeler 1962 proved it is non-traversable). Not a physical shortcut.",
      "Real black holes that form from collapsing stars have no second exterior region, so no bridge.",
    ],
  },
  // ───────────── Dark sector ─────────────
  {
    id: "extreme:dm-rotation", title: "Rotation curves", group: "dark", status: "established",
    body: "Stars and gas far from galactic centres orbit about as fast as those nearer in, instead of slowing as expected from visible mass. Vera Rubin and Kent Ford made this clear in the 1970s.",
    facts: [
      "Flat curves imply extended halos of unseen mass, or modified gravity. It is observation, not interpretation.",
      "The Milky Way's halo mass is ~10¹² M☉, several times its visible matter.",
    ],
  },
  {
    id: "extreme:dm-lensing", title: "Gravitational lensing", group: "dark", status: "established",
    body: "Mass bends light. Lens maps of galaxy clusters and weak-lensing surveys reveal more mass than stars and gas can supply, with a smooth halo shape. Zwicky's 1933 cluster-speed puzzle pointed the same way.",
    facts: [
      "Dark matter is ≈85% of a cluster's mass; hot gas ≈12%, stars only a few percent.",
      "Lensing weighs mass directly, independent of how fast things orbit.",
    ],
  },
  {
    id: "extreme:dm-bullet", title: "Bullet Cluster", group: "dark", status: "strong",
    body: "In the colliding cluster 1E 0657-56, hot gas (most of the ordinary matter) was slowed by the collision and lags behind, but lensing mass sits with the galaxies, apart from the gas. That is hard for simple modified-gravity theories.",
    facts: [
      "Clowe et al. (2006): offset significant at ~8σ. Similar clusters give consistent but sometimes messier results.",
      "Supports collisionless dark matter; does not identify the particle.",
    ],
  },
  {
    id: "extreme:dm-cmb", title: "Cosmic microwave background", group: "dark", status: "established",
    body: "The pattern of hot and cold spots depends on how much matter is dark. Planck's measurements give a precise budget in which most matter cannot be ordinary atoms.",
    facts: [
      "Planck 2018: ordinary matter ≈ 4.9%, dark matter ≈ 26.5%, dark energy ≈ 68.5% of the total.",
      "Dark matter must be cold, non-baryonic and nearly collisionless to produce the observed structure.",
    ],
  },
  {
    id: "extreme:wimp", title: "WIMPs", group: "dark", status: "hypothesis",
    body: "Weakly interacting massive particles, roughly proton-mass to TeV scale. Their relic abundance naturally matches dark matter (the 'WIMP miracle'), which made them the favourite for decades.",
    facts: [
      "LZ (Dec 2025; 417 live days): no signal; first search for 3–9 GeV, with world-leading limits above 5 GeV. Detection now enters the solar-neutrino 'fog' at low masses.",
      "XENONnT and PandaX-4T have similar null results. LZ continues to ~1000 live days (2028).",
      "Large parts of the simplest WIMP parameter space are excluded; heavier and lighter ranges remain.",
    ],
  },
  {
    id: "extreme:axion", title: "Axions", group: "dark", status: "hypothesis",
    body: "Very light particles proposed (Peccei–Quinn, 1977) to solve the strong-CP problem. If their mass is around micro-electronvolts, they could make up the dark matter as a cold, wave-like field.",
    facts: [
      "Searches use strong magnetic fields to convert axions into radio photons (ADMX, HAYSTAC). A small fraction of the plausible mass range has been covered so far.",
      "Solar-axion searches (CAST, and LZ's expanded analyses) are also ongoing. No detection.",
    ],
  },
  {
    id: "extreme:macho", title: "MACHOs", group: "dark", status: "hypothesis",
    body: "Massive compact halo objects: dim brown dwarfs, white dwarfs, neutron stars or stellar black holes. Microlensing surveys looked for them directly and found far too few.",
    facts: [
      "MACHO, EROS-2 and OGLE surveys limit such objects to a small fraction (≲ 10–20%, depending on mass) of the Milky Way halo.",
      "Anything made of ordinary atoms also conflicts with the baryon budget from nucleosynthesis and the CMB.",
    ],
  },
  {
    id: "extreme:pbh-dm", title: "Primordial black holes as dark matter", group: "dark", status: "hypothesis",
    body: "If black holes formed in the first second, they would behave like cold, collisionless matter. Revived after LIGO's first detections, they are now tightly limited but not completely excluded.",
    facts: [
      "Constraints from microlensing, CMB distortion, evaporation gamma rays, wide-binary heating and gravitational waves cover most mass ranges.",
      "The asteroid-mass window (~10¹⁷–10²³ g) is still debated as the last possible all-dark-matter range.",
    ],
  },
  {
    id: "extreme:mond", title: "MOND (modified gravity)", group: "dark", status: "hypothesis",
    body: "Milgrom (1983) suggested gravity itself changes below a tiny acceleration a₀ ≈ 1.2×10⁻¹⁰ m/s², with no dark matter. It matches galaxy rotation patterns strikingly well but struggles elsewhere.",
    facts: [
      "Successes: baryonic Tully–Fisher relation, radial-acceleration relation (McGaugh et al. 2016).",
      "Problems: galaxy clusters still need extra mass; the CMB peaks and Bullet Cluster lensing are hard without extra unseen components. Relativistic versions exist but are contested.",
      "Wide-binary star tests (2023–2024) gave conflicting claims; the issue remains disputed.",
    ],
  },
  {
    id: "extreme:evolving-de", title: "Evolving dark energy (a hint)", group: "dark", status: "hypothesis",
    body: "DESI's baryon-oscillation map, combined with supernovae and the CMB, mildly prefers dark energy that weakens with time rather than a constant. If it holds up it reshapes the cosmic future.",
    facts: [
      "DESI DR2 (Mar 2025): preference of about 2.8–4.2σ depending on the data combination; not the 5σ discovery threshold. Some reanalyses argue it is sensitive to subsets of the data.",
      "DESI finished its 5-year survey in 2026; full-survey dark-energy results are expected in 2027.",
    ],
  },
  // ───────────── Speculative ─────────────
  {
    id: "extreme:wormhole-traversable", title: "Traversable wormholes", group: "speculative", status: "speculative",
    body: "Morris and Thorne (1988) showed GR allows a throat connecting two regions, but only if it is held open by exotic matter with negative energy density. No such matter is known in the needed amount.",
    facts: [
      "Throat radius b needs a negative-mass scale of order b c²/G (≈1.4×10²⁷ kg per metre of throat) in simple models.",
      "Quantum 'negative energy' (Casimir) is real but minuscule. Gao–Jafferis–Wall (2017) found a quantum-assisted traversable wormhole in an idealised AdS universe, not ours.",
      "The 2022 Google 'wormhole' experiment simulated a toy model on a quantum chip; it is not a physical wormhole, and the interpretation is disputed.",
    ],
  },
  {
    id: "extreme:alcubierre", title: "Alcubierre warp drive", group: "speculative", status: "speculative",
    body: "Alcubierre (1994) found a spacetime that contracts space ahead of a bubble and expands it behind, carrying a ship at any apparent speed while it sits locally at rest. It needs energy conditions that matter as we know it does not satisfy.",
    facts: [
      "Energy: original estimates imply negative energy of order −10⁶⁴ kg for a 100 m bubble at light speed (Pfenning & Ford 1997), about 10¹⁰ times the visible universe's mass. Later designs (Van Den Broeck 1999) cut this to roughly stellar scales, still unachievable.",
      "2021: Bobrick & Martire and Lentz proposed positive-energy solutions. These are subluminal, or rest on disputed assumptions, and still require unrealistic mass-energy.",
      "The bubble interior is causally disconnected from its front wall, so a crew could not start, steer or stop it.",
    ],
  },
  {
    id: "extreme:ctc", title: "Closed timelike curves", group: "speculative", status: "speculative",
    body: "Some solutions of Einstein's equations contain paths that loop back in time (Gödel 1949, Tipler cylinders, wormhole time machines). Whether nature forbids them is unresolved.",
    facts: [
      "Hawking's chronology-protection conjecture (1992) suggests quantum effects prevent their formation; it is unproven.",
      "No observation supports time travel to the past. Self-consistency proposals (Novikov) and quantum models (Deutsch) are theoretical.",
    ],
  },
  {
    id: "extreme:white-hole", title: "White holes", group: "speculative", status: "speculative",
    body: "The time-reverse of a black hole: a region nothing can enter, that ejects matter. It appears in the maximally extended Schwarzschild solution but has no known formation route.",
    facts: [
      "Unstable to the slightest infalling matter (Eardley 1974).",
      "Loop-quantum-gravity 'bounce' models (Rovelli & Haggard) propose a collapsing hole could turn into a white hole; speculative and untested.",
    ],
  },
  {
    id: "extreme:multiverse", title: "Multiverse", group: "speculative", status: "speculative",
    body: "Several different ideas share this name: bubble universes in eternal inflation, the 10⁵⁰⁰-vacua string landscape, and quantum many-worlds. They are motivated by theory and anthropic reasoning but are not testable so far.",
    facts: [
      "Searches for the imprints of colliding bubbles in the CMB have found nothing conclusive.",
      "Whether the multiverse counts as science (falsifiability) is a live dispute among physicists.",
    ],
  },
  {
    id: "extreme:string-m", title: "String theory and M-theory", group: "speculative", status: "speculative",
    body: "A framework in which particles are tiny vibrating strings in ten or eleven dimensions, aiming to unify gravity with quantum mechanics. It is mathematically rich but has made no confirmed experimental prediction.",
    facts: [
      "Typical string length ~10⁻³⁵ m, far beyond any collider. Supersymmetry, often assumed, has not been found at the LHC.",
      "Spin-offs such as AdS/CFT (Maldacena 1997) are valuable mathematical tools whether or not string theory describes our world.",
    ],
  },
  {
    id: "extreme:simulation", title: "Simulation hypothesis", group: "speculative", status: "speculative",
    body: "The proposal (Bostrom 2003) that, if civilisations can run huge ancestor simulations, we may be inside one. It is a philosophical argument, not a physical theory.",
    facts: [
      "Bostrom's argument is a trilemma, not a claim that it is true. There is no empirical evidence for or against.",
      "Proposed tests (e.g. lattice artefacts in cosmic rays) are very model-dependent.",
    ],
  },
  {
    id: "extreme:dyson-sphere", title: "Dyson sphere / swarm", group: "speculative", status: "speculative",
    body: "Freeman Dyson (1960) pointed out that an advanced civilisation could capture most of its star's light with orbiting collectors, and would re-radiate the waste heat in the infrared, a possible technosignature.",
    facts: [
      "A shell at 1 AU around the Sun would settle near 390 K. A rigid shell is mechanically unstable; a swarm is more plausible.",
      "Project Hephaistos (2024) listed 7 M-dwarf candidates with infrared excess, but follow-ups suggest background dusty galaxies or debris may explain them. Boyajian's Star dimming is most likely natural dust.",
    ],
  },
  {
    id: "extreme:kardashev", title: "Kardashev scale", group: "speculative", status: "speculative",
    body: "Nikolai Kardashev (1964) ranked civilisations by energy use: Type I a planet's worth, Type II a star's, Type III a galaxy's. Sagan's smooth version is K = (log₁₀ P − 6)/10.",
    facts: [
      "Humanity uses ≈2×10¹³ W, about K ≈ 0.73. Type I is ≈10¹⁶ W, Type II ≈10²⁶ W, Type III ≈10³⁶ W (Sagan's round numbers).",
      "No civilisation beyond ours is known. The scale is a thought tool, not an observed ladder.",
    ],
  },
  {
    id: "extreme:von-neumann", title: "Von Neumann probes", group: "speculative", status: "speculative",
    body: "Self-replicating spacecraft that build copies from local material and spread outwards. Even slow ones could cross a galaxy in millions of years, which fuels the Fermi paradox.",
    facts: [
      "Concept from von Neumann's self-reproducing automata (1940s); no such machine exists.",
      "At 10% of light speed with hops of 10 ly and 500-year pauses, the frontier moves at ~1.7% of c and crosses the Milky Way in ~6 million years.",
    ],
  },
  {
    id: "extreme:cyclic", title: "Penrose cyclic cosmology (CCC)", group: "speculative", status: "speculative",
    body: "Penrose proposes the far future of one universe, after black holes evaporate, becomes the Big Bang of the next, with no inflation. It is a minority view.",
    facts: [
      "Claimed 'Hawking points' (rings in the CMB) are disputed and not accepted by most cosmologists.",
      "It needs particles to lose mass and conformal rescaling, both unproven.",
    ],
  },
  {
    id: "extreme:fate-heat-death", title: "Heat death (Big Freeze)", group: "speculative", status: "hypothesis",
    body: "If dark energy stays constant, the universe expands forever: stars die by ~10¹⁴ years, then black holes slowly evaporate.",
    facts: [
      "A 1 M☉ black hole lives ≈2×10⁶⁷ yr; the biggest (~10¹¹ M☉) ≈10¹⁰⁰ yr.",
      "Proton decay, if it happens, is unobserved (lifetime > 10³⁴ yr from Super-Kamiokande).",
    ],
  },
  {
    id: "extreme:fate-big-crunch", title: "Big Crunch", group: "speculative", status: "hypothesis",
    body: "Expansion reverses and everything collapses. Current data favour a flat, accelerating universe, so a crunch is not expected, but a weakening dark energy (a DESI hint) keeps the question open.",
    facts: ["Disfavoured by current observations; it would need dark energy to decay or reverse."],
  },
  {
    id: "extreme:fate-big-rip", title: "Big Rip", group: "speculative", status: "speculative",
    body: "If dark energy strengthened (a 'phantom' equation of state w < −1), expansion would diverge in finite time, tearing apart galaxies, stars and atoms. Measurements are consistent with w ≈ −1, not clearly below it.",
    facts: [
      "Caldwell et al. (2003): for w = −1.5 the rip comes ≈22 Gyr from now (H₀ = 70, Ωm = 0.3).",
      "Current data do not require phantom dark energy; this fate is speculative.",
    ],
  },
  {
    id: "extreme:fate-vacuum-decay", title: "Vacuum decay", group: "speculative", status: "speculative",
    body: "Our vacuum could be metastable. A bubble of the true, lower-energy vacuum could nucleate and expand near light speed, rewriting physics inside it. Nothing could warn us.",
    facts: [
      "With the measured Higgs and top masses, the Standard Model sits near the metastable boundary. Estimated lifetimes are astronomically longer than the age of the universe.",
      "The answer is sensitive to new physics and to the top-quark mass. Cosmic-ray collisions imply decay is not imminent.",
    ],
  },
];
