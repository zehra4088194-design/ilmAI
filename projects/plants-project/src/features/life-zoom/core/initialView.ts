import { LEVEL_IDS, START_LEVEL } from './ids';
import { getLevel, getLevels } from './registry';
import { useLZ } from './store';
import { contextForNode, pathToLevel } from '../exploration/routes';
import { DEFAULT_CONTEXT, snapshotContext, useExplore, type ExploreContext } from '../exploration/state';
import { resolveNodeView } from '../exploration/selectors';
import type { LevelId } from './types';

const validLevel = (value: unknown): value is LevelId => typeof value === 'string' && (LEVEL_IDS as readonly string[]).includes(value);

function contextAlong(path: LevelId[]) {
  let context = snapshotContext(DEFAULT_CONTEXT);
  const trail: ExploreContext[] = [];
  for (let i = 0; i < path.length - 1; i++) {
    trail.push(snapshotContext(context));
    const edge = getLevel(path[i])?.nodes.find((node) => node.zoomTo === path[i + 1]);
    if (edge) context = { ...context, ...contextForNode(edge) };
  }
  return { context, trail };
}

/** Initial links use a real route and a specimen containing the requested object. Returns a valid deferred selection. */
export function applyInitialView(level: unknown, node: unknown): string | null {
  const fromNode = typeof node === 'string' ? node.split('.')[0] : null;
  let target = validLevel(level) ? level : validLevel(fromNode) ? fromNode : useLZ.getState().currentLevel;
  if (!getLevel(target)) target = START_LEVEL;
  let path = pathToLevel(getLevels(), target);
  let { context, trail } = contextAlong(path);
  const requested = typeof node === 'string' && fromNode === target ? resolveNodeView(node, context) : undefined;
  if (requested && requested.levelId !== target) {
    target = requested.levelId;
    path = pathToLevel(getLevels(), target);
    ({ context, trail } = contextAlong(path));
  }
  if (requested) context = { ...context, ...requested.context };
  useExplore.getState().setContext(context);
  useExplore.getState().seedTrail(trail);
  useLZ.setState((s) => ({
    currentLevel: target, history: path.slice(0, -1), focusedNode: null, hoveredNode: null,
    progress: { ...s.progress, visitedLevels: s.progress.visitedLevels.includes(target) ? s.progress.visitedLevels : [...s.progress.visitedLevels, target] },
  }));
  if (requested?.plantType) useLZ.getState().setSim({ plantType: requested.plantType });
  return requested?.focusedNode ?? null;
}
