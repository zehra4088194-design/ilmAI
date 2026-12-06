/** Physical exploration routes. No numerical 'next level': every descent has a material or a structure behind it. */
import type { LevelDefinition, LevelId, NodeDef } from '../core/types';
import { ELEMENT_NODE, MATERIALS, type ElementSymbol, type MaterialId, type MoleculeId } from './catalog';
import type { ExploreContext } from './state';

interface Route {
  to: LevelId;
  material?: MaterialId;
  molecule?: MoleculeId;
  element?: ElementSymbol;
}
const matter = (material: MaterialId): Route => ({ to: 'L11', material, molecule: MATERIALS[material].molecule });
const molecule = (id: MoleculeId, material?: MaterialId): Route => ({ to: 'L12', molecule: id, ...(material ? { material } : {}) });
const atom = (element: ElementSymbol): Route => ({ to: 'L13', element });

const ROUTES: Record<string, Route> = {
  'L01.sun': matter('plasma'),
  'L01.atmosphere': matter('air'),
  'L01.earth-surface': { to: 'L02', material: 'plant' },
  'L02.forest-canopy': { to: 'L03', material: 'plant' },
  'L02.tree-trunk': matter('cellulose'),
  'L02.plant': { to: 'L03', material: 'plant' },
  'L02.soil': matter('mineral'),
  'L02.water-cycle': matter('water'),
  'L02.atmosphere-co2': molecule('carbon-dioxide', 'air'),
  'L02.herbivore': matter('animal'),
  'L02.oxygen-release': molecule('oxygen', 'air'),
  'L02.river': matter('water'),
  'L02.decomposers': matter('protein'),
  'L02.grass': { to: 'L03', material: 'plant' },
  'L01.ozone-layer': atom('O'),
  'L03.roots': matter('plant'),
  'L03.root-hair': matter('plant'),
  'L03.stem-xylem': matter('cellulose'),
  'L03.phloem': { ...matter('plant'), molecule: 'glucose' },
  'L03.leaf': { to: 'L04', material: 'plant' },
  'L03.transpiration-stream': molecule('water', 'water'),
  'L03.fruit-storage': { ...matter('plant'), molecule: 'glucose' },
  'L03.soil-mineral': matter('mineral'),
  'L03.soil-water': matter('water'),
  'L04.cuticle': atom('C'),
  'L04.upper-epidermis': matter('plant'),
  'L04.palisade-mesophyll': { to: 'L06', material: 'plant' },
  'L04.spongy-mesophyll': { to: 'L06', material: 'plant' },
  'L04.lower-epidermis': matter('plant'),
  'L04.vein': matter('plant'),
  'L04.xylem': molecule('water', 'water'),
  'L04.phloem': atom('C'),
  'L04.air-space': matter('air'),
  'L05.guard-cell': { to: 'L06', material: 'plant' },
  'L05.subsidiary-cell': matter('plant'),
  'L05.stomatal-pore': matter('air'),
  'L05.potassium-ions': atom('K'),
  'L05.co2-entry': molecule('carbon-dioxide', 'air'),
  'L05.o2-exit': molecule('oxygen', 'air'),
  'L05.water-vapour': molecule('water', 'water'),
  'L05.microfibrils': molecule('cellulose', 'cellulose'),
  'L05.guard-chloroplast': { to: 'L07', material: 'plant' },
  'L05.h-atpase': molecule('protein', 'protein'),
  'L05.aba-signal': atom('C'),
  'L06.cell-wall': molecule('cellulose', 'cellulose'),
  'L06.plasma-membrane': molecule('lipid', 'lipid'),
  'L06.central-vacuole': matter('water'),
  'L06.nucleus': matter('dna'),
  'L06.mitochondrion': matter('protein'),
  'L06.cytoplasm': matter('water'),
  'L06.er-golgi': matter('lipid'),
  'L06.peroxisome': matter('protein'),
  'L06.plasmodesmata': molecule('lipid', 'lipid'),
  'L06.tonoplast': molecule('lipid', 'lipid'),
  'L07.outer-membrane': molecule('lipid', 'lipid'),
  'L07.inner-membrane': molecule('lipid', 'lipid'),
  'L07.intermembrane-space': molecule('water', 'water'),
  'L07.thylakoid-lumen': molecule('water', 'water'),
  'L07.stroma-lamella': { to: 'L08', material: 'lipid' },
  'L07.chloroplast-dna': matter('dna'),
  'L07.starch-granule': matter('sugar'),
  'L07.ribosomes': matter('protein'),
  'L08.thylakoid-membrane': molecule('lipid', 'lipid'),
  'L08.lumen': molecule('water', 'water'),
  'L08.stroma-side': molecule('water', 'water'),
  'L08.cytochrome-b6f': molecule('protein', 'protein'),
  'L08.psi': { to: 'L09', material: 'pigment', molecule: 'chlorophyll' },
  'L08.atp-synthase': molecule('protein', 'protein'),
  'L08.plastocyanin': molecule('protein', 'protein'),
  'L08.ferredoxin': molecule('protein', 'protein'),
  'L08.fnr-nadp-reductase': molecule('protein', 'protein'),
  'L08.lhcii': molecule('chlorophyll', 'pigment'),
  'L08.c-ring': molecule('protein', 'protein'),
  'L08.oec-water-splitting': molecule('water', 'water'),
  'L09.chlorophyll-a': molecule('chlorophyll', 'pigment'),
  'L09.p680': molecule('chlorophyll', 'pigment'),
  'L09.p700': molecule('chlorophyll', 'pigment'),
  'L09.oec-mn-cluster': atom('Mn'),
  'L09.water-molecule': molecule('water', 'water'),
  'L09.o2-release': molecule('oxygen', 'air'),
  'L09.tyrosine-z': atom('C'),
  'L10.rubisco': molecule('protein', 'protein'),
  'L10.co2-fixation': molecule('carbon-dioxide', 'air'),
  'L10.glucose-synthesis': molecule('glucose', 'sugar'),
  'L10.c4-bundle-sheath': { to: 'L06', material: 'plant' },
  'L10.cam-vacuole': matter('water'),
  'L10.cam-stoma': { to: 'L05', material: 'plant' },
  'L10.pep-carboxylase': molecule('protein', 'protein'),
  'L10.starch-sucrose': matter('sugar'),
  'L11.cell-wall': molecule('cellulose', 'cellulose'),
  'L11.membrane': molecule('lipid', 'lipid'),
  'L11.cytoplasm': molecule('water', 'water'),
  'L11.nucleus': molecule('dna', 'dna'),
  'L11.water': molecule('water', 'water'),
  'L11.mineral': molecule('silica', 'mineral'),
  'L11.protein': molecule('protein', 'protein'),
  'L11.dna': molecule('dna', 'dna'),
  'L11.plasma': atom('H'),
  'L11.gas': molecule('nitrogen', 'air'),
  'L11.oxygen-gas': molecule('oxygen', 'air'),
  'L13.nucleus': { to: 'L14' },
};

/** Named illustrative chemistry: never silently substitute a different molecule for an exact compound. */
const CHEMISTRY_REFERENCES: Record<string, Route> = {
  'L08.plastoquinone': atom('C'),
  'L09.pheophytin': atom('C'),
  'L09.carotenoid': atom('C'),
  'L09.nadph-formation': atom('P'),
  'L10.rubp': atom('C'),
  'L10.pga-3': atom('C'),
  'L10.bpg-13': atom('P'),
  'L10.atp-use': atom('P'),
  'L10.nadph-use': atom('P'),
  'L10.g3p': atom('C'),
};

export function routeForNode(node: NodeDef): Route | undefined {
  if (node.id.startsWith('L14.')) return undefined;
  if (node.id === 'L11.free-electron') return undefined;
  const element = node.id.startsWith('L12.') ? ELEMENT_NODE[node.id.split('.')[1]] : undefined;
  if (element) return atom(element);
  const route = ROUTES[node.id];
  if (route) return { ...route, to: node.zoomTo ?? route.to };
  // Dive into an element actually present in that compound, without replacing the compound with an unrelated one.
  if (CHEMISTRY_REFERENCES[node.id]) return CHEMISTRY_REFERENCES[node.id];
  if (node.zoomTo) return { to: node.zoomTo };
  if (node.id.startsWith('L12.')) return undefined;
  if (node.id.startsWith('L13.')) return undefined;
  if (node.id.startsWith('L11.')) return { to: 'L12' };
  if (node.kind === 'organism') return matter('plant');
  if (node.id.startsWith('L03.') && node.kind === 'structure') return matter('plant');
  if (node.id === 'L04.chloroplasts') return { to: 'L07', material: 'plant' };
  if (node.id === 'L04.bundle-sheath') return { to: 'L06', material: 'plant' };
  if (node.kind === 'structure') return matter('protein');
  return undefined;
}

export function contextForNode(node: NodeDef): Partial<ExploreContext> {
  const route = routeForNode(node);
  if (!route) return {};
  const { to: _to, ...context } = route;
  const origin = Number(node.id.slice(1, 3)) <= 10 ? { sourceNode: node.id, sourceLabel: node.label } : {};
  return { ...context, ...origin, entryPoint: [...node.position] };
}

export function addExplorationRoutes(levels: LevelDefinition[]): LevelDefinition[] {
  return levels.map((level) => ({ ...level, nodes: level.nodes.map((node) => {
    const route = routeForNode(node);
    return route && !node.zoomTo ? { ...node, zoomTo: route.to } : node;
  }) }));
}

/** A deep link uses a real path through the graph, not the numerical level order. */
export function pathToLevel(levels: LevelDefinition[], target: LevelId): LevelId[] {
  const queue: LevelId[][] = [['L01']];
  const seen = new Set<LevelId>();
  while (queue.length) {
    const path = queue.shift()!;
    const id = path[path.length - 1];
    if (id === target) return path;
    if (seen.has(id)) continue;
    seen.add(id);
    const level = levels.find((l) => l.id === id);
    for (const node of level?.nodes ?? []) if (node.zoomTo && !seen.has(node.zoomTo)) queue.push([...path, node.zoomTo]);
  }
  return [target];
}
