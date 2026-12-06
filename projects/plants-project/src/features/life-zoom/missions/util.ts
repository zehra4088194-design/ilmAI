import { getLevel } from '../core/registry';
import type { Depth, Lang, LevelId, MissionDef, QuizItem } from '../core/types';
import { missions } from './data';

/** Pause after a level change (scene remount + zoom-in animation) and after a same-level step (camera / focus ring). */
export const SETTLE_LEVEL_MS = 1300;
export const SETTLE_SAME_MS = 450;
export const SETTLE_REDUCED_MS = 200;

export const getMission = (id: string): MissionDef | undefined => missions.find((m) => m.id === id);

/** Tracer / accent colour per mission (ARCHITECTURE → Visual language). */
const COLORS: Record<string, string> = {
  'follow-photon': '#fbbf24', // light = warm gold
  'water-journey': '#38bdf8', // water = blue
  'co2-to-sugar': '#a59fd6', // CO₂ = grey-violet
  'electron-relay': '#22d3ee', // electrons = cyan
  'sugar-journey': '#f8fafc', // sugar = white
  'oxygen-breath': '#fb7185', // O₂ = pink-red
  'day-in-leaf': '#2dd4bf', // brand teal (the whole day)
};
export const missionColor = (id: string) => COLORS[id] ?? '#2dd4bf';

/** Total playing time: narration clocks plus the settle pauses the director inserts (so the picker shows an honest number). */
export function estimateTotalMs(def: MissionDef): number {
  let total = 0;
  let prev: LevelId | null = null;
  for (const s of def.steps) {
    total += s.durationMs + (prev !== null && prev === s.levelId ? SETTLE_SAME_MS : SETTLE_LEVEL_MS);
    prev = s.levelId;
  }
  return total;
}

export function fmtDuration(ms: number, lang: Lang): string {
  const secs = Math.max(5, Math.round(ms / 5000) * 5); // round to 5 s
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  if (lang === 'ur') {
    const parts: string[] = [];
    if (m) parts.push(`${m} منٹ`);
    if (s) parts.push(`${s} سیکنڈ`);
    return `تقریباً ${parts.join(' ')}`;
  }
  return `≈ ${m ? `${m} min` : ''}${m && s ? ' ' : ''}${s ? `${s} s` : ''}`;
}

export function touchedLevels(def: MissionDef): LevelId[] {
  const out: LevelId[] = [];
  for (const s of def.steps) if (!out.includes(s.levelId)) out.push(s.levelId);
  return out;
}

function missionNodeIds(def: MissionDef): Set<string> {
  const ids = new Set<string>();
  for (const s of def.steps) {
    ids.add(s.to);
    if (s.from) ids.add(s.from);
    s.highlight?.forEach((h) => ids.add(h));
  }
  return ids;
}

/**
 * Builds the completion recap at runtime from the touched levels' quizzes (levels/Lxx/data.ts → quiz).
 * Preference order: questions about nodes the mission actually visited, matching the learner's depth, spread across levels.
 * Returns fewer than `count` items (possibly none) when the levels have not shipped enough quiz items yet.
 */
export function buildRecap(def: MissionDef, depth: Depth, count = 3): QuizItem[] {
  const nodes = missionNodeIds(def);
  const pool: { q: QuizItem; score: number }[] = [];
  for (const lv of touchedLevels(def)) {
    for (const q of getLevel(lv)?.quiz ?? []) {
      if (!q || !q.question || q.options?.length !== 4) continue;
      let score = Math.random(); // tie-break so replays vary
      if (q.nodeId && nodes.has(q.nodeId)) score += 3;
      if (depth === 'basic' ? q.depth === 'basic' : q.depth === 'advanced') score += 2;
      else if (depth === 'basic' && q.depth === 'advanced') score -= 2; // don't hand a Class 9 learner an advanced item unless nothing else
      pool.push({ q, score });
    }
  }
  const picked: QuizItem[] = [];
  const perLevel = new Map<LevelId, number>();
  pool.sort((a, b) => b.score - a.score);
  // first pass: at most one per level (variety), second pass: fill up
  for (const pass of [1, 99]) {
    for (const { q } of pool) {
      if (picked.length >= count) break;
      if (picked.includes(q)) continue;
      if ((perLevel.get(q.levelId) ?? 0) >= pass) continue;
      picked.push(q);
      perLevel.set(q.levelId, (perLevel.get(q.levelId) ?? 0) + 1);
    }
  }
  return picked;
}
