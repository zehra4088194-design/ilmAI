// Periodic table coloured by PRIMARY astrophysical origin. Most elements have several sources and the
// r-process sites are still debated, so this is a simplification after Johnson (2019) and Kobayashi et al. (2020).
// As of Dec 2026, approximate.

export type Origin = "bigbang" | "cosmic" | "agb" | "ccsn" | "snia" | "nsm" | "mixed" | "decay" | "synth";

export const ORIGINS: Record<Origin, { label: string; color: string; note: string }> = {
  bigbang: { label: "Big Bang", color: "#7aa2ff", note: "Made in the first three minutes (H, He; a little Li)." },
  cosmic: { label: "Cosmic-ray spallation", color: "#b79cff", note: "Fragile Li, Be, B are chipped off heavier nuclei by cosmic rays: stars destroy them rather than make them." },
  agb: { label: "Low-mass giant stars (AGB, s-process)", color: "#6fcf97", note: "Slow neutron capture (s-process) in dying Sun-like giants, plus their carbon and nitrogen." },
  ccsn: { label: "Massive stars / core-collapse supernovae", color: "#f2994a", note: "Alpha-ladder elements from hydrostatic burning and the explosion; also the weak s-process." },
  snia: { label: "Exploding white dwarfs (Type Ia)", color: "#f2c94c", note: "Type Ia supernovae make roughly half the iron and most manganese and nickel." },
  nsm: { label: "Neutron-star mergers (r-process)", color: "#eb5757", note: "Rapid neutron capture (r-process), seen in the kilonova AT2017gfo after GW170817. Other sites (collapsars, magnetar flares) are debated." },
  mixed: { label: "Several sources, no single winner", color: "#9aa5b1", note: "s- and r-process and other channels all contribute." },
  decay: { label: "Radioactive daughters of U and Th", color: "#56ccf2", note: "Short-lived: replenished by the decay chains of uranium and thorium." },
  synth: { label: "No stable isotope / synthetic", color: "#4f5b66", note: "Technetium and promethium have no stable isotope; elements beyond uranium are made in labs (traces of Np, Pu occur naturally)." },
};

export type Element = { z: number; sym: string; name: string; origin: Origin; period: number; group: number; mass?: string };

const raw: Array<[string, string, Origin]> = [
  ["H", "Hydrogen", "bigbang"], ["He", "Helium", "bigbang"], ["Li", "Lithium", "cosmic"], ["Be", "Beryllium", "cosmic"], ["B", "Boron", "cosmic"],
  ["C", "Carbon", "agb"], ["N", "Nitrogen", "agb"], ["O", "Oxygen", "ccsn"], ["F", "Fluorine", "agb"], ["Ne", "Neon", "ccsn"],
  ["Na", "Sodium", "ccsn"], ["Mg", "Magnesium", "ccsn"], ["Al", "Aluminium", "ccsn"], ["Si", "Silicon", "ccsn"], ["P", "Phosphorus", "ccsn"],
  ["S", "Sulfur", "ccsn"], ["Cl", "Chlorine", "ccsn"], ["Ar", "Argon", "ccsn"], ["K", "Potassium", "ccsn"], ["Ca", "Calcium", "ccsn"],
  ["Sc", "Scandium", "ccsn"], ["Ti", "Titanium", "ccsn"], ["V", "Vanadium", "ccsn"], ["Cr", "Chromium", "ccsn"], ["Mn", "Manganese", "snia"],
  ["Fe", "Iron", "snia"], ["Co", "Cobalt", "ccsn"], ["Ni", "Nickel", "snia"], ["Cu", "Copper", "ccsn"], ["Zn", "Zinc", "ccsn"],
  ["Ga", "Gallium", "ccsn"], ["Ge", "Germanium", "ccsn"], ["As", "Arsenic", "mixed"], ["Se", "Selenium", "mixed"], ["Br", "Bromine", "mixed"],
  ["Kr", "Krypton", "agb"], ["Rb", "Rubidium", "agb"], ["Sr", "Strontium", "agb"], ["Y", "Yttrium", "agb"], ["Zr", "Zirconium", "agb"],
  ["Nb", "Niobium", "mixed"], ["Mo", "Molybdenum", "mixed"], ["Tc", "Technetium", "synth"], ["Ru", "Ruthenium", "nsm"], ["Rh", "Rhodium", "nsm"],
  ["Pd", "Palladium", "nsm"], ["Ag", "Silver", "nsm"], ["Cd", "Cadmium", "mixed"], ["In", "Indium", "mixed"], ["Sn", "Tin", "mixed"],
  ["Sb", "Antimony", "nsm"], ["Te", "Tellurium", "nsm"], ["I", "Iodine", "nsm"], ["Xe", "Xenon", "mixed"], ["Cs", "Caesium", "mixed"],
  ["Ba", "Barium", "agb"], ["La", "Lanthanum", "agb"], ["Ce", "Cerium", "agb"], ["Pr", "Praseodymium", "agb"], ["Nd", "Neodymium", "mixed"],
  ["Pm", "Promethium", "synth"], ["Sm", "Samarium", "mixed"], ["Eu", "Europium", "nsm"], ["Gd", "Gadolinium", "nsm"], ["Tb", "Terbium", "nsm"],
  ["Dy", "Dysprosium", "nsm"], ["Ho", "Holmium", "nsm"], ["Er", "Erbium", "nsm"], ["Tm", "Thulium", "nsm"], ["Yb", "Ytterbium", "nsm"],
  ["Lu", "Lutetium", "nsm"], ["Hf", "Hafnium", "nsm"], ["Ta", "Tantalum", "nsm"], ["W", "Tungsten", "nsm"], ["Re", "Rhenium", "nsm"],
  ["Os", "Osmium", "nsm"], ["Ir", "Iridium", "nsm"], ["Pt", "Platinum", "nsm"], ["Au", "Gold", "nsm"], ["Hg", "Mercury", "nsm"],
  ["Tl", "Thallium", "mixed"], ["Pb", "Lead", "agb"], ["Bi", "Bismuth", "nsm"], ["Po", "Polonium", "decay"], ["At", "Astatine", "decay"],
  ["Rn", "Radon", "decay"], ["Fr", "Francium", "decay"], ["Ra", "Radium", "decay"], ["Ac", "Actinium", "decay"], ["Th", "Thorium", "nsm"],
  ["Pa", "Protactinium", "decay"], ["U", "Uranium", "nsm"], ["Np", "Neptunium", "synth"], ["Pu", "Plutonium", "synth"], ["Am", "Americium", "synth"],
  ["Cm", "Curium", "synth"], ["Bk", "Berkelium", "synth"], ["Cf", "Californium", "synth"], ["Es", "Einsteinium", "synth"], ["Fm", "Fermium", "synth"],
  ["Md", "Mendelevium", "synth"], ["No", "Nobelium", "synth"], ["Lr", "Lawrencium", "synth"], ["Rf", "Rutherfordium", "synth"], ["Db", "Dubnium", "synth"],
  ["Sg", "Seaborgium", "synth"], ["Bh", "Bohrium", "synth"], ["Hs", "Hassium", "synth"], ["Mt", "Meitnerium", "synth"], ["Ds", "Darmstadtium", "synth"],
  ["Rg", "Roentgenium", "synth"], ["Cn", "Copernicium", "synth"], ["Nh", "Nihonium", "synth"], ["Fl", "Flerovium", "synth"], ["Mc", "Moscovium", "synth"],
  ["Lv", "Livermorium", "synth"], ["Ts", "Tennessine", "synth"], ["Og", "Oganesson", "synth"],
];

/** Layout: main table rows 1-7 groups 1-18; lanthanides row 9, actinides row 10 (groups 3-17 in the strip). */
function layout(z: number): { period: number; group: number } {
  if (z === 1) return { period: 1, group: 1 };
  if (z === 2) return { period: 1, group: 18 };
  if (z <= 4) return { period: 2, group: z - 2 };
  if (z <= 10) return { period: 2, group: z + 8 };
  if (z <= 12) return { period: 3, group: z - 10 };
  if (z <= 18) return { period: 3, group: z };
  if (z <= 36) return { period: 4, group: z - 18 };
  if (z <= 54) return { period: 5, group: z - 36 };
  if (z <= 56) return { period: 6, group: z - 54 };
  if (z <= 70) return { period: 9, group: z - 54 }; // La..Yb in lanthanide strip (groups 3..16)
  if (z <= 86) return { period: 6, group: z - 68 };
  if (z <= 88) return { period: 7, group: z - 86 };
  if (z <= 102) return { period: 10, group: z - 86 }; // Ac..No actinide strip (groups 3..16)
  return { period: 7, group: z - 100 };
}

export const ELEMENTS: Element[] = raw.map(([sym, name, origin], i) => {
  const z = i + 1;
  const { period, group } = layout(z);
  return { z, sym, name, origin, period, group };
});

export function originCounts(): Record<Origin, number> {
  const out = {} as Record<Origin, number>;
  for (const k of Object.keys(ORIGINS) as Origin[]) out[k] = 0;
  for (const e of ELEMENTS) out[e.origin]++;
  return out;
}

/** A line of context per element, shown when tapped. Only elements with something notable. */
export const ELEMENT_NOTES: Record<string, string> = {
  H: "Hydrogen is ~74% of ordinary matter by mass. Stars burn it via the pp chain and CNO cycle.",
  He: "About a quarter of the Universe's ordinary mass is primordial helium; stars add a little more.",
  Li: "Primordial Li-7 is roughly 3x lower than Big Bang nucleosynthesis predicts: the cosmological lithium problem is still open.",
  C: "Carbon is built by the triple-alpha process, which needs the Hoyle state in C-12 at 7.65 MeV (predicted by Fred Hoyle in 1953).",
  O: "Oxygen is the most abundant element made by stars, mostly in massive stars.",
  Fe: "Iron-56 sits at the top of the binding-energy peak. Fusing or fissioning iron does not release energy, so massive stars' cores stall there.",
  Ni: "Ni-56 (6.1 day half-life) is made in the Si-burning/explosive burning and decays to Co-56 then Fe-56, powering supernova light curves.",
  Tc: "Technetium has no stable isotope, yet its lines appear in some red giants: proof that the s-process runs inside stars today (Merrill 1952).",
  Ba: "Barium is a classic s-process element, enhanced in 'barium stars' that were polluted by a former AGB companion.",
  Eu: "Europium is almost pure r-process: used as the tracer of r-process enrichment in old stars.",
  Au: "Gold: mostly r-process. GW170817's kilonova likely made several to ~10+ Earth masses of gold and platinum (order of magnitude).",
  Pt: "Platinum is r-process dominated, like gold.",
  Pb: "Lead is the end of the s-process path in AGB stars (the neutron-magic 208Pb bottleneck); some also comes from the r-process.",
  U: "Uranium-238 (4.47 Gyr half-life) is a cosmic clock: its decay dates the Earth, meteorites and old stars.",
  Th: "Thorium-232 (14 Gyr half-life) is also used as a nucleo-cosmochronometer.",
  Pu: "Plutonium-244 (80 Myr half-life) has been found in deep-sea crust: evidence of recent nearby r-process events.",
};
