import { getLevel } from '../core/registry';
import type { LevelDefinition, LevelId, NodeDef, PlantType } from '../core/types';
import { useLZ } from '../core/store';
import { ELEMENT_NODE, moleculeGeometry } from '../levels/L12-molecules/geometry';
import { useExplore, type ExploreContext } from './state';
import { ELEMENT_NODE as SYMBOL_BY_NODE, MATERIALS, type ElementSymbol, type MaterialId, type MoleculeId } from './catalog';

const MATERIAL_NODES: Record<MaterialId, string[]> = {
  plant: ['cell-wall', 'membrane', 'cytoplasm', 'nucleus', 'water', 'protein', 'dna'],
  animal: ['membrane', 'cytoplasm', 'nucleus', 'water', 'protein', 'dna'],
  water: ['specimen', 'water'], air: ['specimen', 'gas', 'oxygen-gas'], mineral: ['specimen', 'mineral'],
  cellulose: ['specimen', 'cell-wall'], protein: ['specimen', 'protein'], dna: ['specimen', 'dna'],
  lipid: ['specimen', 'membrane'], sugar: ['specimen'], pigment: ['specimen'], plasma: ['plasma', 'free-electron'],
};
const PLANT_NODES: Record<string, PlantType> = {
  'L10.c4-bundle-sheath': 'c4', 'L10.pep-carboxylase': 'c4',
  'L10.cam-vacuole': 'cam', 'L10.cam-stoma': 'cam',
  'L10.glucose-synthesis': 'c3', 'L10.starch-sucrose': 'c3', 'L10.tpt-export': 'c3',
  'L10.photorespiration': 'c3', 'L10.glycolate-salvage': 'c3',
};

/** Only show choices actually represented in this specimen; a water molecule has no carbon target. */
export function visibleNodes(level: LevelDefinition, context: ExploreContext, plantType: PlantType = 'c3'): NodeDef[] {
  if (level.id === 'L10') return level.nodes.filter((node) => !PLANT_NODES[node.id] || PLANT_NODES[node.id] === plantType);
  if (level.id === 'L11') {
    const ids = new Set(MATERIAL_NODES[context.material].map((id) => `L11.${id}`));
    return level.nodes.filter((n) => ids.has(n.id));
  }
  if (level.id === 'L12') {
    const ids = new Set(moleculeGeometry(context.molecule).atoms.map((a) => `L12.${ELEMENT_NODE[a.el]}`));
    ids.add('L12.bond');
    return level.nodes.filter((n) => ids.has(n.id));
  }
  if ((level.id === 'L13' || level.id === 'L14') && context.element === 'H') return level.nodes.filter((n) => !n.id.endsWith('.neutron'));
  return level.nodes;
}

export function getVisibleNodes(id: LevelId): NodeDef[] {
  const level = getLevel(id);
  return level ? visibleNodes(level, useExplore.getState(), useLZ.getState().sim.plantType) : [];
}

export interface NodeView {
  levelId: LevelId;
  context: Partial<ExploreContext>;
  focusedNode: string | null;
  plantType?: PlantType;
}
const ELEMENT_SPECIMENS: Partial<Record<ElementSymbol, { molecule: MoleculeId; material: MaterialId }>> = {
  H: { molecule: 'water', material: 'water' }, O: { molecule: 'water', material: 'water' },
  C: { molecule: 'carbon-dioxide', material: 'air' }, N: { molecule: 'nitrogen', material: 'air' },
  P: { molecule: 'dna', material: 'dna' }, Mg: { molecule: 'chlorophyll', material: 'pigment' },
  Si: { molecule: 'silica', material: 'mineral' },
};

/** Resolve an existing card/search/deep-link target to a specimen that really contains it.
 * No state changes: callers navigate first so the outgoing context is saved correctly.
 * Elements absent from all molecular specimens open their neutral atomic reference. */
export function resolveNodeView(id: string, base: ExploreContext): NodeView | undefined {
  const levelId = id.split('.')[0] as LevelId;
  const level = getLevel(levelId);
  if (!level?.nodes.some((node) => node.id === id)) return undefined;
  const result: NodeView = { levelId, context: {}, focusedNode: id };
  if (PLANT_NODES[id]) result.plantType = PLANT_NODES[id];
  const resetSource = { sourceLabel: null, sourceNode: null, entryPoint: null };
  const visible = visibleNodes(level, base).some((node) => node.id === id);
  if (levelId === 'L11' && !visible) {
    const part = id.slice(4);
    const material = (Object.keys(MATERIAL_NODES) as MaterialId[]).find((key) => MATERIAL_NODES[key].includes(part));
    if (material) result.context = { material, molecule: MATERIALS[material].molecule, ...resetSource };
  } else if (levelId === 'L12') {
    const element = SYMBOL_BY_NODE[id.slice(4)];
    if (element) {
      result.context = { element };
      if (!visible) {
        const specimen = ELEMENT_SPECIMENS[element];
        if (specimen) result.context = { ...result.context, ...specimen, ...resetSource };
        else return { levelId: 'L13', context: { element, ...resetSource }, focusedNode: null };
      }
    }
  } else if ((levelId === 'L13' || levelId === 'L14') && id.endsWith('.neutron') && base.element === 'H') {
    result.context = { element: 'O', ...resetSource };
  }
  return result;
}

export interface ReferenceScale { log10m: number; label: string }
const MATERIAL_SCALES: Record<MaterialId, ReferenceScale> = {
  plant: { log10m: -5, label: '≈ 10 µm' }, animal: { log10m: -5, label: '≈ 10 µm' },
  water: { log10m: -8.3, label: '≈ 5 nm' }, air: { log10m: -8.3, label: '≈ 5 nm' }, plasma: { log10m: -8.3, label: '≈ 5 nm' },
  mineral: { log10m: -8, label: '≈ 10 nm' }, cellulose: { log10m: -8, label: '≈ 10 nm' }, protein: { log10m: -8, label: '≈ 10 nm' },
  dna: { log10m: -8, label: '≈ 10 nm' }, lipid: { log10m: -8, label: '≈ 10 nm' }, pigment: { log10m: -8, label: '≈ 10 nm' },
  sugar: { log10m: -9, label: '≈ 1 nm' },
};
/** Reference scales identify the model's order of magnitude; rendered parts and nucleus are enlarged for clarity. */
export function scaleForLevel(level: LevelDefinition, context: ExploreContext): ReferenceScale {
  return level.id === 'L11' ? MATERIAL_SCALES[context.material] : { log10m: level.scaleLog10m, label: level.scaleLabel };
}
