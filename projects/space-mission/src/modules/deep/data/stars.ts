/** Famous stars and nebulae. Rounded literature values, "as of Nov 2026, approximate". Many giant radii are uncertain by 20-50%. */

export type StarKind = "main-sequence" | "red-dwarf" | "giant" | "supergiant" | "hypergiant" | "white-dwarf" | "variable" | "young" | "binary";

export type FamousStar = {
  id: string;
  name: string;
  spectral: string;
  kind: StarKind;
  teffK: number;
  radiusSolar: number;
  massSolar?: number;
  distanceLy: number;
  blurb: string;
  facts: string[];
  /** Radius is poorly known or changes. */
  uncertain?: boolean;
};

export const STARS: FamousStar[] = [
  { id: "wd1856", name: "WD 1856+534", spectral: "DC white dwarf", kind: "white-dwarf", teffK: 4710, radiusSolar: 0.0131, massSolar: 0.52, distanceLy: 80, blurb: "A cooling white dwarf, about Earth-sized, with a Jupiter-sized planet (WD 1856 b) transiting it every 1.4 days.", facts: ["The planet is about 7× wider than the star, so it blocks most of its light at transit.", "It must have moved in from far away after the star shed its outer layers. JWST (2024) found it very cold, under about 200 K."] },
  { id: "sirius-b", name: "Sirius B", spectral: "DA2 white dwarf", kind: "white-dwarf", teffK: 25200, radiusSolar: 0.0084, massSolar: 1.02, distanceLy: 8.6, blurb: "A Sun-mass white dwarf the size of Earth, orbiting Sirius A every 50 years.", facts: ["First white dwarf ever imaged (1862, by Alvan Clark).", "One teaspoon of its matter would weigh several tonnes."] },
  { id: "proxima", name: "Proxima Centauri", spectral: "M5.5 Ve", kind: "red-dwarf", teffK: 3042, radiusSolar: 0.154, massSolar: 0.122, distanceLy: 4.25, blurb: "The nearest known star to the Sun and a flare star, about 1.5 times Jupiter's width.", facts: ["Too dim to see with the naked eye despite being closest.", "Its flares can brighten it many times in seconds. It will burn for trillions of years."] },
  { id: "sun", name: "Sun", spectral: "G2 V", kind: "main-sequence", teffK: 5772, radiusSolar: 1, massSolar: 1, distanceLy: 0.0000158, blurb: "Our star. Halfway through about 10 billion years of hydrogen fusion.", facts: ["Age about 4.6 billion years.", "99.86% of the Solar System's mass."] },
  { id: "tabby", name: "Tabby's Star (KIC 8462852)", spectral: "F3 V", kind: "variable", teffK: 6750, radiusSolar: 1.58, massSolar: 1.43, distanceLy: 1400, blurb: "Famous for irregular dips of up to ~20% in brightness, far deeper than a planet could cause.", facts: ["Wavelength-dependent dimming points to clouds of dust, not a solid structure. Aliens were proposed in headlines, but no evidence supports that.", "Its cause (broken-up comets or planetesimals, a dusty ring) is still debated."], uncertain: true },
  { id: "tau", name: "T Tauri", spectral: "K0 Ve (T Tau N)", kind: "young", teffK: 5250, radiusSolar: 3.4, massSolar: 2.1, distanceLy: 480, blurb: "Prototype of young, still-contracting stars a few million years old, often wrapped in a disc.", facts: ["It is a triple system. The nebula near it, Hind's Variable Nebula, changes brightness.", "Such stars flare, have strong winds and are where planets form."] },
  { id: "vega", name: "Vega", spectral: "A0 V", kind: "main-sequence", teffK: 9602, radiusSolar: 2.36, massSolar: 2.14, distanceLy: 25, blurb: "A fast-spinning blue-white star, once the Pole Star and the first star (other than the Sun) to be photographed.", facts: ["It spins in about 16.5 hours, so it is flattened and its poles are hotter.", "It has a dusty debris disc, a scaled-up Kuiper belt."] },
  { id: "sirius", name: "Sirius A", spectral: "A1 V", kind: "main-sequence", teffK: 9940, radiusSolar: 1.71, massSolar: 2.06, distanceLy: 8.6, blurb: "The brightest star in Earth's night sky, about 25 times the Sun's luminosity.", facts: ["Part of a binary with white dwarf Sirius B.", "Roughly 200-300 million years old."] },
  { id: "algol", name: "Algol A", spectral: "B8 V", kind: "binary", teffK: 12550, radiusSolar: 2.73, massSolar: 3.2, distanceLy: 90, blurb: "The 'Demon Star': an eclipsing binary that dips in brightness every 2.87 days.", facts: ["The dimmer star is bigger and cooler, so each eclipse of the bright star is deep.", "'Algol paradox': the less massive star is more evolved, because it once donated mass to its partner."] },
  { id: "polaris", name: "Polaris", spectral: "F7 Ib", kind: "variable", teffK: 6015, radiusSolar: 46, massSolar: 5.4, distanceLy: 445, blurb: "The North Star. A Cepheid variable that pulses every ~4 days, with at least two companions.", facts: ["Earth's axis points near it today, closest around the year 2100.", "Cepheids like it are used as cosmic distance markers."], uncertain: true },
  { id: "rigel", name: "Rigel", spectral: "B8 Ia", kind: "supergiant", teffK: 12100, radiusSolar: 79, massSolar: 21, distanceLy: 860, blurb: "A blue supergiant, tens of thousands of times more luminous than the Sun.", facts: ["Its brightness varies slightly.", "It will end as a supernova."], uncertain: true },
  { id: "mira", name: "Mira (o Ceti)", spectral: "M7 IIIe", kind: "variable", teffK: 3000, radiusSolar: 400, massSolar: 1.2, distanceLy: 300, blurb: "A red giant that pulses over about 332 days, swinging from naked-eye bright to nearly invisible.", facts: ["Prototype of Mira variables: Sun-like stars in their last stages.", "It sheds mass and leaves a ~13 light-year comet-like trail as it moves."], uncertain: true },
  { id: "antares", name: "Antares", spectral: "M1.5 Iab", kind: "supergiant", teffK: 3660, radiusSolar: 680, massSolar: 12, distanceLy: 550, blurb: "The red heart of Scorpius. Its name means 'rival of Mars'.", facts: ["If placed at the Sun, its surface would reach beyond Mars's orbit (roughly 3 AU).", "A blue companion star orbits it."], uncertain: true },
  { id: "betelgeuse", name: "Betelgeuse", spectral: "M1-2 Ia-ab", kind: "supergiant", teffK: 3600, radiusSolar: 764, massSolar: 18, distanceLy: 550, blurb: "A red supergiant that will explode as a supernova within about 100,000 years (not 'any day now').", facts: ["Its Great Dimming in 2019-2020 was caused by a dust cloud puffed out after a surface eruption.", "A faint companion, nicknamed Siwarha, was directly imaged in 2025 (Gemini North). It circles in about 6 years, inside the supergiant's extended atmosphere."], uncertain: true },
  { id: "etacar", name: "Eta Carinae A", spectral: "LBV", kind: "hypergiant", teffK: 9400, radiusSolar: 120, massSolar: 100, distanceLy: 7500, blurb: "A massive unstable binary that erupted in the 1840s and threw off the Homunculus Nebula.", facts: ["The Great Eruption made it the second-brightest star in the sky for years.", "Its two stars swing close every 5.5 years. It may explode as a supernova in the astronomical near future."], uncertain: true },
  { id: "r136a1", name: "R136a1", spectral: "WN5h", kind: "hypergiant", teffK: 46000, radiusSolar: 38, massSolar: 200, distanceLy: 163000, blurb: "The most massive star known, in the Tarantula Nebula of the Large Magellanic Cloud.", facts: ["Estimates range from roughly 200 to 260 solar masses today, and it started heavier.", "Millions of times the Sun's luminosity. It lives only about 2 million years so far."], uncertain: true },
  { id: "uyscuti", name: "UY Scuti", spectral: "M4 Ia", kind: "hypergiant", teffK: 3365, radiusSolar: 909, distanceLy: 9500, blurb: "A pulsating red hypergiant once billed as the biggest star known. New distances shrank it.", facts: ["Older estimates gave ~1,700 solar radii, recent ones around 900. Size depends on the assumed distance and where you define the surface.", "These stars are so puffy their outer layers are thinner than a lab vacuum."], uncertain: true },
  { id: "vycma", name: "VY Canis Majoris", spectral: "M3-M4 II", kind: "hypergiant", teffK: 3490, radiusSolar: 1420, massSolar: 17, distanceLy: 3900, blurb: "A red hypergiant surrounded by dusty ejecta, with one of the largest radii measured for a star.", facts: ["Radius estimate ~1,400 solar radii (about 6.6 AU, beyond Jupiter's orbit). Estimates vary.", "It is expected to explode within a few hundred thousand years."], uncertain: true },
];

export type NebulaType = "emission" | "reflection" | "dark" | "planetary" | "remnant";

export type Nebula = {
  id: string;
  name: string;
  type: NebulaType;
  constellation: string;
  distanceLy: number;
  sizeLy: number;
  blurb: string;
  facts: string[];
};

export const NEBULA_TYPES: Record<NebulaType, { label: string; text: string }> = {
  emission: { label: "Emission", text: "Hot young stars ionise hydrogen gas, which glows red as electrons recombine." },
  reflection: { label: "Reflection", text: "Dust scatters starlight. It looks blue because short wavelengths scatter best." },
  dark: { label: "Dark", text: "Dense dust and gas blocks the light behind it. Stars form inside." },
  planetary: { label: "Planetary", text: "A dying Sun-like star puffs off its outer layers, lit by the hot white dwarf core. Nothing to do with planets." },
  remnant: { label: "Supernova remnant", text: "The expanding shell of a star that exploded, lit by shock-heated gas and sometimes a pulsar." },
};

export const NEBULAE: Nebula[] = [
  { id: "orion", name: "Orion Nebula (M42)", type: "emission", constellation: "Orion", distanceLy: 1344, sizeLy: 24, blurb: "The nearest large star-forming region, visible to the naked eye as a fuzzy 'star' in Orion's sword.", facts: ["Home to the Trapezium cluster of young hot stars.", "Contains many protoplanetary discs, 'proplyds', imaged by Hubble."] },
  { id: "pillars", name: "Pillars of Creation (M16)", type: "emission", constellation: "Serpens", distanceLy: 6500, sizeLy: 5, blurb: "Columns of cool gas and dust in the Eagle Nebula, eroded by ultraviolet light from nearby stars.", facts: ["Made famous by Hubble in 1995. Webb imaged it in 2022.", "Each pillar is a few light-years long. Stars are forming at the tips."] },
  { id: "horsehead", name: "Horsehead Nebula (Barnard 33)", type: "dark", constellation: "Orion", distanceLy: 1375, sizeLy: 3.5, blurb: "A dark cloud shaped like a horse's head, silhouetted against glowing gas.", facts: ["Found on a photographic plate in 1888 by Williamina Fleming.", "Slowly eroding. Might last only a few million more years."] },
  { id: "crab", name: "Crab Nebula (M1)", type: "remnant", constellation: "Taurus", distanceLy: 6500, sizeLy: 11, blurb: "Remains of the supernova seen in 1054 CE and recorded by astronomers in China and elsewhere.", facts: ["Powered by the Crab Pulsar, a neutron star spinning about 30 times per second.", "Still expanding at roughly 1,500 km/s."] },
  { id: "ring", name: "Ring Nebula (M57)", type: "planetary", constellation: "Lyra", distanceLy: 2300, sizeLy: 1.3, blurb: "A glowing shell around a dying star, shaped more like a barrel seen end-on than a ring.", facts: ["Expanding at about 20-30 km/s.", "Central star: a hot white dwarf, roughly 100,000 K."] },
  { id: "helix", name: "Helix Nebula (NGC 7293)", type: "planetary", constellation: "Aquarius", distanceLy: 650, sizeLy: 2.5, blurb: "One of the nearest planetary nebulae, nicknamed the 'Eye of God'.", facts: ["Studded with tens of thousands of comet-like gas knots.", "Our Sun will make a nebula like this in about 5 billion years."] },
  { id: "cateye", name: "Cat's Eye Nebula (NGC 6543)", type: "planetary", constellation: "Draco", distanceLy: 3300, sizeLy: 0.4, blurb: "Concentric shells, jets and knots: one of the most intricate planetary nebulae.", facts: ["Its spectrum, studied by William Huggins in 1864, showed that nebulae are glowing gas.", "Hubble shows rings that look like they were shed in ~1,500-year pulses."] },
  { id: "merope", name: "Merope Nebula (NGC 1435)", type: "reflection", constellation: "Taurus", distanceLy: 440, sizeLy: 4, blurb: "Blue wisps of dust lit by the Pleiades stars.", facts: ["It is not leftover birth cloud. The cluster is passing through an unrelated dust cloud.", "The Pleiades are about 100 million years old."] },
];
