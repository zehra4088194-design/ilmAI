import type { PanelDef } from '../core/types';
import { Director } from './Director';
import { MissionPicker } from './Picker';
import { MissionPlayer } from './Player';
import { Tracer } from './Tracer';

export { missions } from './data';

/**
 * Session 7 — Missions ("follow a particle through the whole zoom").
 *  overlay : director (clock, level jumps, sim scripts, speech sync, recap dialog)
 *  left    : mission picker (launcher + bottom-sheet dialog; layout-guard marker while a mission runs)
 *  bottom  : player bar (subtitles, progress, prev/next, play/pause, speed, narration, exit)
 *  canvas  : 3D tracer (glowing marker + trail + destination ring)
 */
export const panels: PanelDef[] = [
  { id: 'missions.director', slot: 'overlay', order: 10, Component: Director },
  { id: 'missions.picker', slot: 'left', order: 10, Component: MissionPicker },
  { id: 'missions.player', slot: 'bottom', order: 10, Component: MissionPlayer },
  { id: 'missions.tracer', slot: 'canvas', order: 10, Component: Tracer },
];
