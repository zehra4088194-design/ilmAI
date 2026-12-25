/** The Study page uses this small projection, not a second copy of mission details. */
import { readFileSync, writeFileSync } from 'node:fs';
import { CRAFTS, DATA_AS_OF } from '../src/modules/craft/crafts.ts';
import { DESTS } from '../src/modules/craft/types.ts';
import { GROUP_OF, HIDDEN_PANELS } from '../src/modules/explore.ts';
import { DESTINATIONS } from '../src/modules/journeys/data.ts';

const directory = JSON.parse(readFileSync(new URL('./directory.json', import.meta.url), 'utf8'));
const entries = directory.flatMap((group) => group.entries);
const ids = entries.map((entry) => entry.id);
if (new Set(ids).size !== ids.length) throw new Error('Duplicate Study directory IDs');
for (const entry of entries) {
  const target = entry.target;
  if (target.kind === 'sandbox' ? !['gravity', 'fabric'].includes(target.id) : !Object.hasOwn(GROUP_OF, target.id)) {
    throw new Error('Unknown module in Study directory: ' + target.id);
  }
  if (target.view && target.id === 'relativity:lab' && !['fabric', 'hole', 'lens', 'special'].includes(target.view)) throw new Error('Unknown relativity view');
  if (target.view && target.id === 'journeys:scene' && !DESTINATIONS.some((d) => d.id === target.view)) throw new Error('Unknown journey destination');
}
const mapped = new Set(entries.map((entry) => entry.target.id));
for (const id of Object.keys(GROUP_OF)) {
  if (!HIDDEN_PANELS.has(id) && !mapped.has(id)) throw new Error('Study directory is missing ' + id);
}
for (const destination of DESTINATIONS) {
  if (!entries.some((entry) => entry.target.id === 'journeys:scene' && entry.target.view === destination.id)) throw new Error('Study directory is missing journey ' + destination.id);
}

const result = {
  dataAsOf: DATA_AS_OF,
  groups: DESTS.map(({ id, label }) => ({
    id, label,
    entries: CRAFTS.filter((c) => c.dest === id).map(({ id, name, aliases, agency, launch }) => ({
      id, name, aliases, agency, year: launch.slice(0, 4)
    })),
  })).filter(({ entries }) => entries.length > 0),
};
const file = new URL('./craft-directory.json', import.meta.url);
const expected = JSON.stringify(result, null, 2) + '\n';
if (process.argv.includes('--check')) {
  if (readFileSync(file, 'utf8') !== expected) throw new Error('Spacecraft directory is out of date. Run generate-craft-directory.mjs.');
} else writeFileSync(file, expected);
