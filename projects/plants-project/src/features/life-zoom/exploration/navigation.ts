'use client';
import { getNode } from '../core/registry';
import { useLZ } from '../core/store';
import type { LevelId } from '../core/types';
import { clearPush, resetView, rig } from '../engine/rig';
import { useEngine } from '../engine/state';
import { ELEMENTS, MATERIALS, MOLECULES, type ElementSymbol, type MaterialId, type MoleculeId } from './catalog';
import { useExplore } from './state';
import { useMenu } from './menuState';
import { resolveNodeView } from './selectors';
import { contextForNode } from './routes';

function closeMap() {
  useMenu.getState().close();
  useExplore.getState().setMapOpen(false);
  useEngine.setState({ drawerOpen: false, kbNode: null });
  useLZ.getState().setOpenModal(null);
  clearPush();
}

export function exploreNode(id: string) {
  const node = getNode(id);
  if (!node || rig.locked) return;
  closeMap();
  if (node.zoomTo) {
    const view = resolveNodeView(id, useExplore.getState());
    useLZ.getState().zoomIntoNode(id);
    // Global search can name a part absent from the specimen being left.
    // Save that outgoing visit first, then use the resolved source and real route.
    if (view) useExplore.getState().setContext({ ...view.context, ...contextForNode(node) });
  }
  else inspectNode(id);
}

export function inspectNode(id: string) {
  const view = resolveNodeView(id, useExplore.getState());
  if (!view || rig.locked) return;
  closeMap();
  useLZ.getState().goToLevel(view.levelId);
  useExplore.getState().setContext(view.context);
  if (view.plantType) useLZ.getState().setSim({ plantType: view.plantType });
  useLZ.getState().focusNode(view.focusedNode);
  if (!view.focusedNode && !rig.locked) resetView();
}

export function jumpToLevel(id: LevelId) {
  if (rig.locked) return;
  closeMap();
  if (useLZ.getState().currentLevel === id) { useLZ.getState().focusNode(null); resetView(); }
  else useLZ.getState().goToLevel(id);
}

export function exploreMaterial(id: MaterialId) {
  if (rig.locked || !MATERIALS[id]) return;
  closeMap();
  useLZ.getState().goToLevel('L11');
  useLZ.getState().focusNode(null);
  const material = MATERIALS[id];
  useExplore.getState().setContext({ material: id, molecule: material.molecule, sourceLabel: material.label, sourceNode: null, entryPoint: null });
  if (!rig.locked) resetView();
}

export function chooseMolecule(id: MoleculeId) {
  if (rig.locked || !MOLECULES[id]) return;
  closeMap();
  useLZ.getState().goToLevel('L12');
  useLZ.getState().focusNode(null);
  // A library choice is a new reference specimen, not a claim that it belongs to the previous material.
  useExplore.getState().setContext({ molecule: id, sourceLabel: null, sourceNode: null, entryPoint: null });
  if (!rig.locked) resetView();
}

export function chooseElement(id: ElementSymbol) {
  if (rig.locked || !ELEMENTS[id]) return;
  closeMap();
  const current = useLZ.getState().currentLevel;
  if (current !== 'L14') useLZ.getState().goToLevel('L13');
  useLZ.getState().focusNode(null);
  useExplore.getState().setContext({ element: id, sourceLabel: null, sourceNode: null, entryPoint: null });
  if (!rig.locked) resetView();
}
