// Only the existing directory and the actual spacecraft catalogue can select a view.
import directory from '../../study-entry/directory.json';
import { CRAFT_BY_ID } from './craft/crafts';

export type ProjectTarget = { kind: 'scene' | 'panel' | 'sandbox'; id: string; view?: string };

const targets = new Map<string, ProjectTarget>(
  directory.flatMap((group) => group.entries.map((entry) => [entry.id, entry.target as ProjectTarget] as const))
);

export function projectEntry(search: string): ProjectTarget | null {
  const id = new URLSearchParams(search).get('entry');
  if (!id) return null;
  const target = targets.get(id);
  if (target) return target;
  if (id.startsWith('craft:') && Object.hasOwn(CRAFT_BY_ID, id)) {
    return { kind: 'scene', id: 'craft:mission-map', view: id };
  }
  return null;
}
