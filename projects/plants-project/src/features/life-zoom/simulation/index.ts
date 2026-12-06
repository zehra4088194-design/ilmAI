import { createElement, lazy, Suspense } from 'react';
import type { PanelDef } from '../core/types';
import { useLZ } from '../core/store';
import { LabsButton } from './labs/LabsButton';
import { SimDock } from './ui/Dock';

// Session 11: the labs (5 SVG experiments, ~150 KB source) load only when the Labs modal is first opened.
const LabsOverlayLazy = lazy(() => import('./labs/LabsOverlay').then((m) => ({ default: m.LabsOverlay })));
function LabsOverlay() {
  const open = useLZ((s) => s.openModal === 'labs');
  return open ? createElement(Suspense, { fallback: null }, createElement(LabsOverlayLazy)) : null;
}

/**
 * Session 8 panels:
 *  - bottom  : collapsible simulation dock (controls, readouts, graphs, comparison) — also owns the single day/night ticker
 *  - toolbar : 🧪 Labs button
 *  - overlay : virtual-labs modal (SVG/DOM only — no second WebGL canvas)
 */
export const panels: PanelDef[] = [
  { id: 'sim-dock', slot: 'bottom', order: 40, Component: SimDock },
  { id: 'sim-labs-button', slot: 'toolbar', order: 40, Component: LabsButton },
  { id: 'sim-labs', slot: 'overlay', order: 40, Component: LabsOverlay },
];
