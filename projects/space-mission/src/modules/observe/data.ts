// Static reference data. Numbers are approximate and labelled "as of 2025" where they change.

export type Band = {
  id: string;
  name: string;
  /** wavelength range in metres [short, long] */
  range: [number, number];
  color: string;
  atmosphere: "transparent" | "partial" | "opaque";
  reveals: string;
  typicalSources: string;
  telescopes: string[];
};

export const BANDS: Band[] = [
  {
    id: "gamma", name: "Gamma rays", range: [1e-14, 1e-11], color: "#b69cf0", atmosphere: "opaque",
    reveals: "The most violent events: matter annihilating, nuclear decay, particles accelerated near black holes and neutron stars.",
    typicalSources: "Gamma-ray bursts, pulsars, active galactic nuclei, supernova remnants.",
    telescopes: ["Fermi LAT/GBM (space)", "INTEGRAL (space)", "H.E.S.S., MAGIC, VERITAS, CTAO (ground, Cherenkov light)"],
  },
  {
    id: "xray", name: "X-rays", range: [1e-11, 1e-8], color: "#8eb6c6", atmosphere: "opaque",
    reveals: "Gas heated to millions of kelvin: accretion discs, hot cluster gas, stellar coronae, supernova remnants.",
    typicalSources: "Black-hole binaries, galaxy clusters, neutron stars, the Sun's corona.",
    telescopes: ["Chandra", "XMM-Newton", "XRISM", "eROSITA (survey)", "IXPE (polarisation)"],
  },
  {
    id: "uv", name: "Ultraviolet", range: [1e-8, 3.8e-7], color: "#7c6cf0", atmosphere: "opaque",
    reveals: "Hot young stars, the hot gas around galaxies, and the chemistry of planetary atmospheres.",
    typicalSources: "O and B stars, white dwarfs, quasar light passing through gas clouds.",
    telescopes: ["Hubble (STIS, COS)", "GALEX (retired)", "Swift UVOT", "AstroSat UVIT"],
  },
  {
    id: "vis", name: "Visible", range: [3.8e-7, 7.5e-7], color: "#73967a", atmosphere: "transparent",
    reveals: "Stars at about 3000 to 10000 K, ionised nebulae, galaxy shapes. The band our eyes evolved for.",
    typicalSources: "Stars, planets, galaxies, emission nebulae.",
    telescopes: ["Hubble", "Gaia (astrometry; observations ended 2025)", "VLT, Keck, Gran Telescopio Canarias", "Vera C. Rubin Observatory"],
  },
  {
    id: "ir", name: "Infrared", range: [7.5e-7, 1e-3], color: "#e36a4a", atmosphere: "partial",
    reveals: "Cool objects and dust-hidden ones: star-forming clouds, brown dwarfs, planets, and very distant redshifted galaxies.",
    typicalSources: "Protostars, dusty galaxies, exoplanet atmospheres, early galaxies.",
    telescopes: ["JWST", "Spitzer (retired)", "Herschel (retired)", "Euclid (near-IR)", "SOFIA (retired 2022)"],
  },
  {
    id: "mw", name: "Microwave", range: [1e-3, 1e-1], color: "#d08a4c", atmosphere: "partial",
    reveals: "The cosmic microwave background (2.725 K), cold molecular gas and dust.",
    typicalSources: "The CMB, molecular clouds, protoplanetary discs (ALMA).",
    telescopes: ["Planck (retired)", "WMAP (retired)", "ALMA", "South Pole Telescope", "Simons Observatory"],
  },
  {
    id: "radio", name: "Radio", range: [1e-1, 1e3], color: "#e3a445", atmosphere: "transparent",
    reveals: "Magnetised plasma, the 21 cm hydrogen line, pulsars, jets and the structure of our galaxy.",
    typicalSources: "Pulsars, radio galaxies, neutral hydrogen, fast radio bursts.",
    telescopes: ["VLA", "MeerKAT", "FAST (500 m dish)", "ASKAP", "LOFAR", "SKA (under construction)"],
  },
];

export type InstrumentKind = "optical" | "radio" | "xray" | "infrared" | "uv" | "neutrino" | "cosmic" | "gw" | "tool";
export type Instrument = {
  id: string;
  name: string;
  kind: InstrumentKind;
  /** wavelength of operation in metres (for the resolution calculator), if applicable */
  lambda?: number;
  /** aperture or baseline in metres */
  size?: number;
  where: string;
  blurb: string;
  facts: string[];
};

export const INSTRUMENTS: Instrument[] = [
  { id: "hubble", name: "Hubble Space Telescope", kind: "optical", lambda: 5.5e-7, size: 2.4, where: "Low Earth orbit",
    blurb: "A 2.4 m mirror above the atmosphere gives sharp optical and ultraviolet images with no twinkling.", facts: ["Launched 1990", "Diffraction limit near 0.06 arcsec at 550 nm", "Helped pin down the Hubble constant with Cepheids"] },
  { id: "jwst", name: "James Webb Space Telescope", kind: "infrared", lambda: 2e-6, size: 6.5, where: "Sun-Earth L2, 1.5 million km away",
    blurb: "A 6.5 m segmented mirror kept near 40 K to see the infrared sky: early galaxies and exoplanet atmospheres.", facts: ["Launched December 2021", "Sunshield the size of a tennis court", "Spectrographs read molecules in transiting-planet atmospheres"] },
  { id: "keck", name: "Keck I and II", kind: "optical", lambda: 2.2e-6, size: 10, where: "Mauna Kea, Hawaii",
    blurb: "Two 10 m segmented mirrors. With adaptive optics they approach the diffraction limit in the near-infrared.", facts: ["Laser guide stars measure the atmosphere's blur", "Tracked stars orbiting Sgr A*"] },
  { id: "elt", name: "Extremely Large Telescope", kind: "optical", lambda: 2.2e-6, size: 39, where: "Cerro Armazones, Chile (under construction)",
    blurb: "A 39 m mirror planned for the late 2020s, built around adaptive optics.", facts: ["First light planned around 2029 to 2030 (as of 2025); dates have slipped before"] },
  { id: "fast", name: "FAST", kind: "radio", lambda: 0.21, size: 500, where: "Guizhou, China",
    blurb: "The largest single-dish radio telescope: hundreds of new pulsars and the 21 cm hydrogen line.", facts: ["500 m dish (about 300 m illuminated at a time)", "Fixed in a karst sinkhole; tilts its surface to point"] },
  { id: "alma", name: "ALMA", kind: "radio", lambda: 1.3e-3, size: 16000, where: "Atacama Desert, Chile",
    blurb: "66 dishes working as one interferometer at millimetre wavelengths, imaging planet-forming discs.", facts: ["Longest baselines about 16 km", "5000 m altitude for dry air"] },
  { id: "eht", name: "Event Horizon Telescope", kind: "radio", lambda: 1.3e-3, size: 1.07e7, where: "Telescopes across Earth",
    blurb: "Very-long-baseline interferometry with a planet-sized baseline. Imaged the shadow of M87*'s black hole (2019) and Sgr A* (2022).", facts: ["1.3 mm wavelength, baselines up to about 10,700 km", "About 20 microarcseconds resolution", "Hard drives were flown to correlators; data are recorded with atomic clocks"] },
  { id: "chandra", name: "Chandra X-ray Observatory", kind: "xray", lambda: 1e-9, size: 1.2, where: "High elliptical Earth orbit",
    blurb: "Grazing-incidence mirrors focus X-rays that would pass straight through a normal mirror, at about 0.5 arcsec resolution.", facts: ["Launched 1999", "Sees hot cluster gas and black-hole jets"] },
  { id: "galex", name: "GALEX (retired 2013)", kind: "uv", lambda: 2.3e-7, size: 0.5, where: "Low Earth orbit",
    blurb: "An ultraviolet all-sky survey that mapped star formation across galaxies.", facts: ["Ultraviolet light is absorbed by Earth's ozone layer, so it must be observed from space"] },
  { id: "icecube", name: "IceCube", kind: "neutrino", where: "South Pole",
    blurb: "A cubic kilometre of Antarctic ice instrumented with 5160 sensors. It sees the flash of blue light when a neutrino interacts.", facts: ["Found high-energy astrophysical neutrinos (2013)", "Linked a neutrino to the blazar TXS 0506+056 (2017)"] },
  { id: "superk", name: "Super-Kamiokande", kind: "neutrino", where: "Mozumi mine, Japan",
    blurb: "50,000 tonnes of ultra-pure water watched by photomultipliers. It detects Cherenkov rings from neutrino hits, including from the Sun.", facts: ["Showed neutrinos oscillate (1998)", "Kamiokande saw neutrinos from SN 1987A in the Large Magellanic Cloud"] },
  { id: "auger", name: "Pierre Auger Observatory", kind: "cosmic", where: "Pampa Amarilla, Argentina",
    blurb: "3000 km² of detectors catching the air showers made by ultra-high-energy cosmic rays.", facts: ["Cosmic rays are charged particles, so magnetic fields scramble their arrival direction", "Reported a dipole anisotropy above 8 EeV (2017)"] },
  { id: "ligo", name: "LIGO, Virgo, KAGRA", kind: "gw", where: "USA (Hanford, Livingston), Italy, Japan",
    blurb: "Laser interferometers with arms of 4 km (LIGO), 3 km (Virgo, KAGRA). They measure stretches smaller than a proton's width.", facts: ["First detection GW150914, 14 Sept 2015: about 36 + 29 solar-mass black holes", "GW170817 (2017): neutron-star merger seen in gravitational waves and light", "Strain sensitivity near 1e-23"] },
  { id: "lisa", name: "LISA (planned)", kind: "gw", where: "Three spacecraft in solar orbit, 2.5 million km apart",
    blurb: "A space interferometer approved by ESA for the 2030s, aimed at millihertz waves from supermassive black-hole mergers.", facts: ["Launch planned for mid-2030s", "Pulsar-timing arrays hear even lower frequencies (nanohertz), with background evidence reported in 2023"] },
  { id: "spectro", name: "Spectrograph", kind: "tool", where: "Behind almost every telescope",
    blurb: "A prism or grating splits light into a spectrum. Lines give composition, temperature, speed and magnetic fields.", facts: ["Resolving power R = λ/Δλ", "High-resolution spectrographs measure radial velocity to about 1 m/s"] },
  { id: "ao", name: "Adaptive optics", kind: "tool", where: "Keck, VLT, Gemini, ELT",
    blurb: "A deformable mirror re-shapes thousands of times a second to cancel atmospheric turbulence.", facts: ["Uses a bright star or laser guide star as a reference", "Seeing is about 1 arcsec; AO can reach the diffraction limit in the infrared"] },
];

export type DetectMethod = {
  id: string; name: string; signal: string; best: string; limit: string; found: string;
};
export const DETECT: DetectMethod[] = [
  { id: "transit", name: "Transit", signal: "Star dims by (Rp/Rs)² when a planet crosses it.", best: "Planets with short periods whose orbits line up edge-on to us.", limit: "Needs a lucky alignment (probability Rs/a). False positives from eclipsing binaries.", found: "Kepler and TESS: thousands of planets." },
  { id: "rv", name: "Radial velocity", signal: "Star's line-of-sight speed wobbles with semi-amplitude K.", best: "Massive planets close to bright, quiet stars.", limit: "Gives only M sin i. Starspots mimic planets.", found: "51 Pegasi b (1995), first planet around a Sun-like star." },
  { id: "astrometry", name: "Astrometric wobble", signal: "The star traces a tiny ellipse on the sky.", best: "Massive planets on wide orbits around nearby stars.", limit: "Milliarcsecond-or-smaller signals. Gaia is now delivering many candidates.", found: "Gaia astrometric candidates are being confirmed." },
  { id: "microlensing", name: "Microlensing", signal: "A foreground star's gravity briefly magnifies a background star. A planet adds a short bump.", best: "Cold planets, even free-floating ones, thousands of parsecs away.", limit: "One-off events that never repeat.", found: "OGLE and KMTNet planets toward the galactic bulge." },
  { id: "imaging", name: "Direct imaging", signal: "Light from the planet itself, with starlight blocked by a coronagraph.", best: "Young, hot, massive planets far from their star.", limit: "Planets are about 1e-4 to 1e-10 as bright as their star.", found: "HR 8799 system, Beta Pictoris b, 51 Eridani b." },
  { id: "timing", name: "Pulsar timing", signal: "Radio pulses arrive early or late as the pulsar moves around the barycentre.", best: "Planets around pulsars, which are very precise clocks.", limit: "Only works for the rare planets around pulsars.", found: "PSR B1257+12 (1992): first confirmed exoplanets." },
];

export const CEPHEID_NOTE =
  "Henrietta Leavitt found in 1912 that brighter Cepheids pulse more slowly. That period-luminosity law turns pulsation period into absolute brightness.";

export const HUBBLE_TENSION = {
  asOf: "2024-25 values, approximate",
  points: [
    { label: "Planck CMB (ΛCDM)", H0: 67.4, err: 0.5, color: "#8eb6c6" },
    { label: "CCHP TRGB + SN Ia", H0: 69.8, err: 1.9, color: "#73967a" },
    { label: "SH0ES Cepheids + SN Ia", H0: 73.0, err: 1.0, color: "#e3a445" },
  ],
  note: "The 'early universe' prediction and the 'late universe' ladder measurements disagree by about 4 to 5 sigma if you pair Planck with SH0ES. Some analyses (JWST TRGB, JAGB) land in between. It could be unknown systematics, or new physics.",
};
