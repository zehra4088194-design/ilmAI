/**
 * Canonical contract, extended with material / molecular / atomic exploration.
 * Canonical level ids, slugs and the REQUIRED node manifest.
 * Every session codes against these ids, so parallel work never collides.
 */
export const LEVEL_IDS = ['L01', 'L02', 'L03', 'L04', 'L05', 'L06', 'L07', 'L08', 'L09', 'L10', 'L11', 'L12', 'L13', 'L14'] as const;
/** The original board-syllabus chapters; atomic extension has its own contextual quizzes. */
export const PHOTOSYNTHESIS_LEVEL_IDS = LEVEL_IDS.slice(0, 10);
export type LevelId = (typeof LEVEL_IDS)[number];

export const LEVEL_SLUGS: Record<LevelId, string> = {
  L01: 'sun-earth',
  L02: 'ecosystem',
  L03: 'plant',
  L04: 'leaf',
  L05: 'stomata',
  L06: 'plant-cell',
  L07: 'chloroplast',
  L08: 'thylakoid',
  L09: 'molecular',
  L10: 'calvin-cycle',
  L11: 'material',
  L12: 'molecules',
  L13: 'atom',
  L14: 'nucleus',
};

export const START_LEVEL: LevelId = 'L01';

/** Node id format: `<LevelId>.<kebab-name>`  e.g. `L05.guard-cell` */
export const NODE_ID_RE = /^L(0[1-9]|1[0-4])\.[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * REQUIRED nodes per level. Level sessions MUST implement every id listed
 * (they may add more). Missions, labs, quizzes, tutor and label-game reference
 * ONLY ids from this manifest (or ids they verified exist in the level's data.ts).
 * A node's `zoomTo` edges (marked →) define the zoom graph.
 */
export const REQUIRED_NODES: Record<LevelId, readonly string[]> = {
  L01: ['L01.sun', 'L01.photon-stream', 'L01.atmosphere', 'L01.earth-surface' /* → L02 */, 'L01.day-night-line'],
  L02: ['L02.sunlight', 'L02.forest-canopy', 'L02.plant' /* → L03 */, 'L02.soil', 'L02.water-cycle', 'L02.atmosphere-co2', 'L02.herbivore', 'L02.oxygen-release'],
  L03: ['L03.roots', 'L03.root-hair', 'L03.stem-xylem', 'L03.phloem', 'L03.leaf' /* → L04 */, 'L03.sunlight-in', 'L03.transpiration-stream', 'L03.fruit-storage'],
  L04: ['L04.cuticle', 'L04.upper-epidermis', 'L04.palisade-mesophyll' /* → L06 */, 'L04.spongy-mesophyll', 'L04.vein', 'L04.xylem', 'L04.phloem', 'L04.lower-epidermis', 'L04.stoma' /* → L05 */, 'L04.air-space'],
  L05: ['L05.guard-cell', 'L05.stomatal-pore', 'L05.potassium-ions', 'L05.co2-entry', 'L05.o2-exit', 'L05.water-vapour', 'L05.subsidiary-cell', 'L05.aba-signal', 'L05.turgor'],
  L06: ['L06.cell-wall', 'L06.plasma-membrane', 'L06.central-vacuole', 'L06.nucleus', 'L06.mitochondrion', 'L06.chloroplast' /* → L07 */, 'L06.cytoplasm', 'L06.er-golgi', 'L06.peroxisome', 'L06.plasmodesmata'],
  L07: ['L07.outer-membrane', 'L07.inner-membrane', 'L07.intermembrane-space', 'L07.stroma' /* → L10 */, 'L07.thylakoid-lumen', 'L07.granum' /* → L08 */, 'L07.stroma-lamella', 'L07.chloroplast-dna', 'L07.starch-granule', 'L07.ribosomes'],
  L08: ['L08.thylakoid-membrane', 'L08.lumen', 'L08.stroma-side', 'L08.psii' /* → L09 */, 'L08.cytochrome-b6f', 'L08.psi', 'L08.atp-synthase', 'L08.plastoquinone', 'L08.plastocyanin', 'L08.ferredoxin', 'L08.fnr-nadp-reductase', 'L08.lhcii', 'L08.proton-gradient'],
  L09: ['L09.chlorophyll-a', 'L09.p680', 'L09.photon-absorption', 'L09.oec-mn-cluster', 'L09.water-molecule', 'L09.o2-release', 'L09.electron-flow', 'L09.pheophytin', 'L09.p700', 'L09.carotenoid', 'L09.nadph-formation'],
  L10: ['L10.rubisco', 'L10.co2-fixation', 'L10.rubp', 'L10.pga-3', 'L10.atp-use', 'L10.nadph-use', 'L10.g3p', 'L10.rubp-regeneration', 'L10.glucose-synthesis', 'L10.photorespiration', 'L10.c4-bundle-sheath', 'L10.cam-vacuole', 'L10.starch-sucrose'],
  L11: ['L11.cell-wall', 'L11.membrane', 'L11.cytoplasm', 'L11.nucleus', 'L11.water', 'L11.mineral', 'L11.protein', 'L11.dna'],
  L12: ['L12.hydrogen', 'L12.carbon', 'L12.nitrogen', 'L12.oxygen', 'L12.phosphorus', 'L12.magnesium', 'L12.silicon', 'L12.sulfur', 'L12.calcium'],
  L13: ['L13.nucleus', 'L13.electron-cloud', 'L13.inner-shell', 'L13.valence-shell', 'L13.proton', 'L13.neutron'],
  L14: ['L14.proton', 'L14.neutron', 'L14.binding', 'L14.isotope', 'L14.radius', 'L14.quarks'],
};

/** Required zoom edges (source node → target level). Level sessions must set `zoomTo` on these. */
export const REQUIRED_ZOOMS: Record<string, LevelId> = {
  'L01.earth-surface': 'L02',
  'L02.plant': 'L03',
  'L03.leaf': 'L04',
  'L04.stoma': 'L05',
  'L04.palisade-mesophyll': 'L06',
  'L06.chloroplast': 'L07',
  'L07.granum': 'L08',
  'L07.stroma': 'L10',
  'L08.psii': 'L09',
  'L02.soil': 'L11',
  'L09.water-molecule': 'L12',
  'L12.oxygen': 'L13',
  'L13.nucleus': 'L14',
};
