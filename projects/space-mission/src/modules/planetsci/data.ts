// planetsci: reference data. Values are rounded NASA/ESA fact-sheet numbers, "as of 2024, approximate".
// Internal-structure boundaries are schematic fractions of the radius and are uncertain for most bodies.
import { escapeVelocity, surfaceGravity } from "./physics.ts";

export type Layer = { name: string; to: number; color: string; note?: string }; // `to` = outer edge as fraction of radius
export type Gas = { name: string; pct: number; color: string };
export type World = {
  id: string;
  name: string;
  radiusKm: number;
  massKg: number;
  rotationH: number; // sidereal rotation period, hours; negative = retrograde
  tiltDeg: number;
  surface: string; // atmosphere / surface line
  color: string;
  layers: Layer[];
  gases: Gas[];
  field: "dipole" | "offset" | "weak" | "induced" | "none";
  fieldNote: string;
  atmNote: string;
  uncertain?: string;
  fluid?: boolean; // gas / ice giant (radius = 1-bar level)
};

const c = { core: "#e8b04a", core2: "#f3d38a", mantle: "#c4623a", crust: "#7b6a58", ice: "#cfe7f0", ocean: "#2f6fb3", rock: "#8a7968", h2: "#d9b98a", met: "#8f7bd1" };

export const WORLDS: World[] = [
  { id: "earth", name: "Earth", radiusKm: 6371, massKg: 5.972e24, rotationH: 23.934, tiltDeg: 23.44, color: "#3f7fcf", surface: "1 bar, 288 K mean", field: "dipole",
    fieldNote: "Self-sustaining dynamo in the liquid outer core. Dipole, ~25-65 microtesla at the surface; reverses every few 100 kyr on average.",
    atmNote: "Oxygen is biogenic; without life it would vanish in a few million years.",
    layers: [{ name: "Inner core (solid Fe-Ni)", to: 0.192, color: c.core2 }, { name: "Outer core (liquid Fe-Ni)", to: 0.546, color: c.core }, { name: "Mantle", to: 0.996, color: c.mantle }, { name: "Crust", to: 1, color: c.crust }],
    gases: [{ name: "N2", pct: 78.08, color: "#5b8bd0" }, { name: "O2", pct: 20.95, color: "#7ed0a0" }, { name: "Ar", pct: 0.93, color: "#c9a3e0" }, { name: "CO2", pct: 0.042, color: "#e2874a" }] },
  { id: "mars", name: "Mars", radiusKm: 3389.5, massKg: 6.417e23, rotationH: 24.623, tiltDeg: 25.19, color: "#c4623a", surface: "~6 mbar, 210 K mean", field: "none",
    fieldNote: "No global field today. Strong magnetised crust in the southern highlands shows a dynamo existed and died, roughly 4 billion years ago.",
    atmNote: "CO2 atmosphere ~1% of Earth's pressure; solar-wind stripping (MAVEN) removed most of it.",
    layers: [{ name: "Core (liquid, Fe-S)", to: 0.54, color: c.core }, { name: "Mantle", to: 0.99, color: c.mantle }, { name: "Crust (~25-70 km)", to: 1, color: c.crust }],
    gases: [{ name: "CO2", pct: 95, color: "#e2874a" }, { name: "N2", pct: 2.8, color: "#5b8bd0" }, { name: "Ar", pct: 2.1, color: "#c9a3e0" }], uncertain: "Core radius from InSight seismology (~1830 km)." },
  { id: "venus", name: "Venus", radiusKm: 6051.8, massKg: 4.867e24, rotationH: -5832.5, tiltDeg: 177.4, color: "#e3c07a", surface: "92 bar, 737 K", field: "none",
    fieldNote: "No intrinsic field. Slow spin and perhaps no solid inner core; an induced magnetosphere forms where the solar wind meets the ionosphere.",
    atmNote: "Dense CO2 with sulphuric-acid clouds. The surface is hotter than Mercury's.",
    layers: [{ name: "Core (size inferred)", to: 0.52, color: c.core }, { name: "Mantle", to: 0.99, color: c.mantle }, { name: "Crust", to: 1, color: c.crust }],
    gases: [{ name: "CO2", pct: 96.5, color: "#e2874a" }, { name: "N2", pct: 3.5, color: "#5b8bd0" }], uncertain: "Interior is inferred from Earth analogy; no seismometer has operated there." },
  { id: "mercury", name: "Mercury", radiusKm: 2439.7, massKg: 3.301e23, rotationH: 1407.6, tiltDeg: 0.03, color: "#9b948b", surface: "exosphere (~1e-14 bar)", field: "weak",
    fieldNote: "A weak dipole, ~1% of Earth's, offset north of the centre. The planet's huge iron core still has a liquid layer.",
    atmNote: "Not a true atmosphere: sodium, oxygen, helium atoms sputtered off the surface.",
    layers: [{ name: "Core (solid inner, liquid outer)", to: 0.83, color: c.core }, { name: "Mantle", to: 0.985, color: c.mantle }, { name: "Crust", to: 1, color: c.crust }],
    gases: [{ name: "O", pct: 42, color: "#7ed0a0" }, { name: "Na", pct: 29, color: "#e2c14a" }, { name: "H2", pct: 22, color: "#d9b98a" }, { name: "He", pct: 6, color: "#e6d3f0" }], uncertain: "Exosphere fractions are approximate and vary." },
  { id: "jupiter", name: "Jupiter", radiusKm: 69911, massKg: 1.898e27, rotationH: 9.925, tiltDeg: 3.13, color: "#d8a46a", surface: "gas giant (1-bar radius)", field: "dipole", fluid: true,
    fieldNote: "Strongest planetary field: ~20,000x Earth's magnetic moment. Dynamo in the metallic-hydrogen layer. The magnetosphere is the largest structure in the Solar System.",
    atmNote: "Mostly H2 and He with traces of CH4, NH3, H2O. Juno found a diffuse (dilute) core rather than a sharp one.",
    layers: [{ name: "Dilute core (rock/ice + H)", to: 0.3, color: c.core }, { name: "Metallic hydrogen", to: 0.8, color: c.met }, { name: "Molecular H2/He envelope", to: 1, color: c.h2 }],
    gases: [{ name: "H2", pct: 89.8, color: "#d9b98a" }, { name: "He", pct: 10.2, color: "#e6d3f0" }], uncertain: "Layer boundaries are schematic; Juno gravity data favour a fuzzy transition." },
  { id: "saturn", name: "Saturn", radiusKm: 58232, massKg: 5.683e26, rotationH: 10.56, tiltDeg: 26.73, color: "#e0c58c", surface: "gas giant (1-bar radius)", field: "dipole", fluid: true,
    fieldNote: "Field ~580x Earth's moment, almost perfectly aligned with the spin axis (a puzzle for dynamo theory).",
    atmNote: "H2 and He. Rain of helium may fall inside Saturn. Rotation period comes from ring seismology.",
    layers: [{ name: "Dilute core", to: 0.2, color: c.core }, { name: "Metallic hydrogen", to: 0.6, color: c.met }, { name: "Molecular H2/He envelope", to: 1, color: c.h2 }],
    gases: [{ name: "H2", pct: 96.3, color: "#d9b98a" }, { name: "He", pct: 3.25, color: "#e6d3f0" }, { name: "CH4+other", pct: 0.45, color: "#8fc7a8" }], uncertain: "Ring seismology suggests an extended dilute core (~60% of radius); boundaries here are schematic." },
  { id: "neptune", name: "Neptune", radiusKm: 24622, massKg: 1.024e26, rotationH: 16.11, tiltDeg: 28.32, color: "#4a76d8", surface: "ice giant (1-bar radius)", field: "offset", fluid: true,
    fieldNote: "Field tilted 47 degrees from the spin axis and offset by ~half a radius from the centre, probably generated in a shell of conducting 'ices' (water/ammonia).",
    atmNote: "H2, He and ~1-2% methane, which absorbs red light and makes it blue.",
    layers: [{ name: "Rock/iron core", to: 0.25, color: c.core }, { name: "Hot 'ice' mantle (H2O, NH3, CH4)", to: 0.8, color: "#5da5c9" }, { name: "H2/He/CH4 envelope", to: 1, color: "#6f8fe0" }],
    gases: [{ name: "H2", pct: 80, color: "#d9b98a" }, { name: "He", pct: 19, color: "#e6d3f0" }, { name: "CH4", pct: 1.5, color: "#5fd0b0" }], uncertain: "Only one flyby (Voyager 2, 1989); interior is model-based." },
  { id: "europa", name: "Europa", radiusKm: 1560.8, massKg: 4.799e22, rotationH: 85.2, tiltDeg: 0.1, color: "#d9d2c0", surface: "trace O2 (~1e-12 bar)", field: "induced",
    fieldNote: "No intrinsic field. Jupiter's rotating field induces currents in a salty ocean; Galileo's magnetometer saw it.",
    atmNote: "Thin oxygen exosphere made by radiation splitting surface ice. Possible water plumes (HST hints, not settled).",
    layers: [{ name: "Metal core", to: 0.3, color: c.core }, { name: "Rocky mantle", to: 0.92, color: c.mantle }, { name: "Global ocean (~60-150 km)", to: 0.985, color: c.ocean }, { name: "Ice shell (~15-25 km)", to: 1, color: c.ice }],
    gases: [{ name: "O2", pct: 100, color: "#7ed0a0" }], uncertain: "Ice/ocean thicknesses uncertain; the shell is drawn thicker than true scale." },
  { id: "io", name: "Io", radiusKm: 1821.6, massKg: 8.932e22, rotationH: 42.46, tiltDeg: 0, color: "#e6d36a", surface: "SO2 (~1e-9 bar)", field: "induced",
    fieldNote: "No intrinsic field. It sits inside Jupiter's magnetosphere, and volcanic gases feed a plasma torus along its orbit.",
    atmNote: "Thin SO2 atmosphere sustained by volcanoes and sublimation. Most volcanically active body known (hundreds of active vents).",
    layers: [{ name: "Fe/FeS core", to: 0.4, color: c.core }, { name: "Partly molten silicate mantle", to: 0.97, color: c.mantle }, { name: "Crust", to: 1, color: "#d9c15a" }],
    gases: [{ name: "SO2", pct: 90, color: "#e6d36a" }, { name: "SO", pct: 5, color: "#e29a4a" }, { name: "other", pct: 5, color: "#9aa" }], uncertain: "Juno (2024) found no evidence of a global shallow magma ocean; heating comes from tides in Jupiter's gravity." },
  { id: "titan", name: "Titan", radiusKm: 2574.7, massKg: 1.3452e23, rotationH: 382.7, tiltDeg: 0.3, color: "#d9a14a", surface: "1.45 bar, 94 K", field: "none",
    fieldNote: "No intrinsic field detected. Cassini/Huygens showed it is shielded only by Saturn's magnetosphere (most of the time).",
    atmNote: "Thick N2 atmosphere with methane; methane rain and lakes. Dragonfly (rotorcraft) is planned to launch in 2028.",
    layers: [{ name: "Hydrated rocky core", to: 0.55, color: c.core }, { name: "High-pressure ice", to: 0.75, color: "#a8c0d0" }, { name: "Water-ammonia ocean", to: 0.95, color: c.ocean }, { name: "Ice shell", to: 1, color: c.ice }],
    gases: [{ name: "N2", pct: 95, color: "#5b8bd0" }, { name: "CH4", pct: 4.9, color: "#5fd0b0" }, { name: "H2+other", pct: 0.1, color: "#d9b98a" }], uncertain: "Cassini gravity/tide data imply a subsurface ocean; depths are approximate." },
  { id: "moon", name: "Moon", radiusKm: 1737.4, massKg: 7.342e22, rotationH: 655.7, tiltDeg: 1.54, color: "#bdb8ae", surface: "exosphere (~1e-15 bar)", field: "none",
    fieldNote: "No global field now. A short-lived ancient dynamo is suggested by magnetised rocks; local crustal 'magnetic anomalies' remain.",
    atmNote: "Surface-bounded exosphere: He, Ne, Ar, Na, K. Temperatures swing from ~100 K to ~390 K.",
    layers: [{ name: "Inner core (solid)", to: 0.14, color: c.core2 }, { name: "Outer core (fluid)", to: 0.2, color: c.core }, { name: "Mantle", to: 0.977, color: c.mantle }, { name: "Crust (~40 km avg)", to: 1, color: c.crust }],
    gases: [{ name: "Ar/He/Ne/Na/K", pct: 100, color: "#bdb8ae" }], uncertain: "Core sizes from Apollo/GRAIL data reanalysis." },
];

export const worldById = (id: string) => WORLDS.find((w) => w.id === id) ?? WORLDS[0];
export const worldGravity = (w: World) => surfaceGravity(w.massKg, w.radiusKm * 1000);
export const worldEscapeKms = (w: World) => escapeVelocity(w.massKg, w.radiusKm * 1000) / 1000;
export const rotationLabel = (h: number) => {
  const a = Math.abs(h);
  const s = a >= 48 ? `${(a / 24).toFixed(1)} days` : `${a.toFixed(2)} h`;
  return h < 0 ? `${s} (retrograde)` : s;
};

export type MeteorShower = { id: string; name: string; peak: [number, number]; parent: string; zhr: number; speedKms: number; note: string };
export const SHOWERS: MeteorShower[] = [
  { id: "quad", name: "Quadrantids", peak: [1, 3], parent: "2003 EH1 (asteroid/dead comet)", zhr: 80, speedKms: 41, note: "Sharp peak lasting a few hours." },
  { id: "lyr", name: "Lyrids", peak: [4, 22], parent: "C/1861 G1 Thatcher", zhr: 18, speedKms: 49, note: "Among the oldest recorded showers (~2,700 years)." },
  { id: "eta", name: "Eta Aquariids", peak: [5, 6], parent: "1P/Halley", zhr: 50, speedKms: 66, note: "Better from the tropics and southern hemisphere." },
  { id: "per", name: "Perseids", peak: [8, 12], parent: "109P/Swift-Tuttle", zhr: 100, speedKms: 59, note: "Summer favourite; fast, bright, many fireballs." },
  { id: "dra", name: "Draconids", peak: [10, 8], parent: "21P/Giacobini-Zinner", zhr: 10, speedKms: 20, note: "Slow meteors; rare outbursts of thousands per hour." },
  { id: "ori", name: "Orionids", peak: [10, 21], parent: "1P/Halley", zhr: 20, speedKms: 66, note: "Halley's second shower, in autumn." },
  { id: "leo", name: "Leonids", peak: [11, 17], parent: "55P/Tempel-Tuttle", zhr: 15, speedKms: 71, note: "Storms (thousands per hour) about every 33 years; fastest of the major showers." },
  { id: "gem", name: "Geminids", peak: [12, 14], parent: "3200 Phaethon (asteroid)", zhr: 120, speedKms: 35, note: "Slow, bright, multicoloured; one of the strongest showers." },
];
/** Days from `now` to the next peak date of a shower (peaks are approximate calendar dates). */
export function daysToPeak(s: MeteorShower, now: Date) {
  const y = now.getUTCFullYear();
  let t = Date.UTC(y, s.peak[0] - 1, s.peak[1]);
  if (t < Date.UTC(y, now.getUTCMonth(), now.getUTCDate())) t = Date.UTC(y + 1, s.peak[0] - 1, s.peak[1]);
  return Math.round((t - Date.UTC(y, now.getUTCMonth(), now.getUTCDate())) / 86400000);
}

export type FamousImpact = { id: string; name: string; where: string; when: string; diameterM: number; speedKms: number; density: number; angleDeg: number; target: string; outcome: string; note: string; atmosphere?: boolean; gravity?: number; targetDensity?: number };
export const FAMOUS: FamousImpact[] = [
  { id: "chicxulub", name: "Chicxulub", where: "Yucatan, Mexico", when: "66 million years ago", diameterM: 12000, speedKms: 20, density: 2700, angleDeg: 60, target: "sedimentary + crystalline", outcome: "Crater ~180 km, peak ring; end-Cretaceous mass extinction", targetDensity: 2750,
    note: "Impactor ~10-15 km (carbonaceous?). Real crater is about 180 km; this simple scaling gives a smaller number, so treat giant-crater results as a lower bound." },
  { id: "tunguska", name: "Tunguska", where: "Siberia, Russia", when: "30 June 1908", diameterM: 50, speedKms: 15, density: 3000, angleDeg: 35, target: "forest/permafrost", outcome: "Airburst ~5-10 km up; ~2,000 km2 of forest flattened, no crater", note: "Energy estimates range ~3 to 30 megatons TNT; ~10-15 Mt is a common figure." },
  { id: "chelyabinsk", name: "Chelyabinsk", where: "Urals, Russia", when: "15 February 2013", diameterM: 19, speedKms: 19, density: 3300, angleDeg: 18, target: "city", outcome: "Airburst ~30 km up, ~0.4-0.5 Mt; shock wave broke windows and injured ~1,500", note: "Observed entry speed ~19 km/s at a shallow angle; ~17-20 m stony body. Best-documented large impact event." },
  { id: "barringer", name: "Meteor (Barringer) Crater", where: "Arizona, USA", when: "~50,000 years ago", diameterM: 50, speedKms: 13, density: 7800, angleDeg: 45, target: "sedimentary", outcome: "Bowl crater ~1.2 km wide, ~170 m deep", note: "Canyon Diablo iron meteorite, ~30-50 m; most of it vaporised or fragmented. Best-preserved young crater on Earth.", targetDensity: 2400 },
  { id: "tycho", name: "Tycho", where: "Moon, southern highlands", when: "~108 million years ago", diameterM: 7000, speedKms: 20, density: 2700, angleDeg: 45, target: "lunar highland", outcome: "Complex crater ~85 km wide, central peak, rays > 1,500 km", note: "Young enough that its rays are still bright; Surveyor 7 landed on its ejecta blanket.", atmosphere: false, gravity: 1.62 },
];

export type Extremophile = { id: string; name: string; domain: string; limit: string; where: string; relevance: string };
export const EXTREMOPHILES: Extremophile[] = [
  { id: "methanopyrus", name: "Methanopyrus kandleri (strain 116)", domain: "Archaea", limit: "Grows at up to ~122 C (under pressure)", where: "Hydrothermal vents, Gulf of California", relevance: "Hot-water habitats on Enceladus/Europa floors." },
  { id: "deino", name: "Deinococcus radiodurans", domain: "Bacteria", limit: "Survives ~5,000-15,000 Gy of radiation (humans: ~5 Gy lethal)", where: "Soils, dust, reactor cooling water", relevance: "Surface Mars radiation, long dormancy." },
  { id: "tardigrade", name: "Tardigrades", domain: "Animals", limit: "Dry 'tun' state survives vacuum, ~-270 C to >100 C", where: "Moss, lichens; tested outside the ISS in 2007", relevance: "Not a long-term space dweller, but shows dormancy limits." },
  { id: "psychro", name: "Psychrophiles in Antarctic lakes", domain: "Bacteria/Archaea", limit: "Active below 0 C in brine; growth recorded near -15 C", where: "Lake Vostok, Antarctic brines and permafrost", relevance: "Europa and Mars brines." },
  { id: "acido", name: "Picrophilus torridus", domain: "Archaea", limit: "Grows near pH 0 (about 60 C)", where: "Acidic solfataras, Japan", relevance: "Venus cloud-layer habitability debates." },
  { id: "halo", name: "Halophilic archaea (Halobacterium)", domain: "Archaea", limit: "Saturated salt brines (~5 M NaCl)", where: "Salt lakes, evaporite crystals", relevance: "Martian salts and brines." },
];
export const BIOSIGNATURES = [
  { name: "O2 + CH4 together", note: "Both are destroyed by chemistry in a few million years or less; having both implies constant replenishment (Earth's life)." },
  { name: "Seasonal CH4 on Mars", note: "Curiosity sees methane that varies with season; the source (geology or biology) is unsettled." },
  { name: "Phosphine on Venus (2020 claim)", note: "The detection is disputed; reanalyses found it weak or absent. Not evidence of life." },
  { name: "Dimethyl sulfide on K2-18 b (2023-2025 claims)", note: "Tentative, contested; needs independent confirmation." },
  { name: "Mars 'Cheyava Falls' rock (Perseverance, reported 2025)", note: "Leopard-spot mineral patterns are a potential biosignature that could also form without life; Mars Sample Return would be needed to test it." },
];
