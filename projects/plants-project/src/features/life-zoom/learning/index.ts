import type { PanelDef } from '../core/types';
import { BadgeWatcher } from './ui/BadgeWatcher';
import { GameHud } from './ui/GameHud';
import { GamePins } from './ui/GamePins';
import { LearnButton, LearnSheet } from './ui/Sheet';

/**
 * Session 9 — Learning layer: "📚 Learn" toolbar button → bottom-sheet with Quiz / Label game / Board Q&A /
 * Glossary / Progress / Badges. Reads levels at runtime (getLevels/getNode) and persists only through the
 * core store's `progress` (recordQuiz, awardBadge).
 */
export const panels: PanelDef[] = [
  { id: 'learning-button', slot: 'toolbar', order: 60, Component: LearnButton },
  { id: 'learning-sheet', slot: 'overlay', order: 60, Component: LearnSheet },
  { id: 'learning-game-hud', slot: 'overlay', order: 61, Component: GameHud },
  { id: 'learning-badges', slot: 'overlay', order: 62, Component: BadgeWatcher },
  { id: 'learning-game-pins', slot: 'canvas', order: 60, Component: GamePins },
];
