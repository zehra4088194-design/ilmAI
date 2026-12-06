import { LEVEL_IDS, NODE_ID_RE } from './ids';
import type { LevelId, ProgressSnapshot, SimInputs } from './types';

const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const strings = (value: unknown): string[] => Array.isArray(value) ? [...new Set(value.filter((x): x is string => typeof x === 'string' && x.length > 0))] : [];

/** Older or incomplete snapshots must not break every panel that reads progress. */
export function normalizeProgress(value: unknown, currentLevel?: LevelId): ProgressSnapshot {
  const p = record(value);
  const visitedLevels = strings(p.visitedLevels).filter((id): id is LevelId => (LEVEL_IDS as readonly string[]).includes(id));
  if (currentLevel && !visitedLevels.includes(currentLevel)) visitedLevels.push(currentLevel);
  return {
    visitedLevels,
    visitedNodes: strings(p.visitedNodes).filter((id) => NODE_ID_RE.test(id)),
    quiz: Object.fromEntries(Object.entries(record(p.quiz)).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean')),
    badges: strings(p.badges),
    missionsDone: strings(p.missionsDone),
    labsDone: strings(p.labsDone),
  };
}

/** Validate the existing control ranges at the shared boundary, before readouts or geometry see them. */
export function sanitizeSimPatch(current: SimInputs, patch: Partial<SimInputs>): SimInputs {
  const p = record(patch);
  const next = { ...current };
  const ranges = { lightPct: [0, 100], co2Ppm: [100, 1500], tempC: [5, 50], waterPct: [0, 100], hourOfDay: [0, 24] } as const;
  for (const key of Object.keys(ranges) as (keyof typeof ranges)[]) {
    const value = p[key];
    if (typeof value === 'number' && Number.isFinite(value)) next[key] = Math.min(ranges[key][1], Math.max(ranges[key][0], value));
  }
  if (p.wavelengthNm === null) next.wavelengthNm = null;
  else if (typeof p.wavelengthNm === 'number' && Number.isFinite(p.wavelengthNm)) next.wavelengthNm = Math.min(720, Math.max(380, p.wavelengthNm));
  if (p.plantType === 'c3' || p.plantType === 'c4' || p.plantType === 'cam') next.plantType = p.plantType;
  if (typeof p.autoDayNight === 'boolean') next.autoDayNight = p.autoDayNight;
  return (Object.keys(next) as (keyof SimInputs)[]).every((key) => next[key] === current[key]) ? current : next;
}

export const asRecord = record;
