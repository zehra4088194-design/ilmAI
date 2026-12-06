import type { PanelDef } from '../core/types';
import { ExperienceRoot, ExperienceToolbar } from './Root';
import { CaptureBridge } from './capture';

/**
 * Session 10 — Experience polish: cinematic intro, coach marks, procedural audio, photo mode + share card,
 * Grand Tour, help/legend and settings sheets. Integrates only via panels, the store and window events
 * (`lifezoom:capture` → `lifezoom:captured`).
 */
export const panels: PanelDef[] = [
  { id: 'exp-toolbar', slot: 'toolbar', order: 900, Component: ExperienceToolbar },
  { id: 'exp-overlay', slot: 'overlay', order: 900, Component: ExperienceRoot },
  { id: 'exp-capture', slot: 'canvas', order: 900, Component: CaptureBridge },
];
