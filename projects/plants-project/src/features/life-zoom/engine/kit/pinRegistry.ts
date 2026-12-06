'use client';
/** Shared registry used by <Pin/> and <PinManager/> to declutter labels (max ~12 visible, nearest first, fade by distance). */
import type { Object3D } from 'three';

export interface PinEntry {
  obj: Object3D | null;
  el: HTMLElement | null;
  active: boolean;
  always: boolean;
  target: number;
  cur: number;
}
export const pins = new Set<PinEntry>();
export const MAX_PINS = 12;
export const PIN_FADE_NEAR = 16;
export const PIN_FADE_FAR = 30;
