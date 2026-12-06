/** FROZEN CONTRACT. Runtime registry filled once by LifeZoomApp (keeps imports acyclic). */
import type { LevelDefinition, LevelId, NodeDef, NodeId } from './types';
import { addExplorationRoutes } from '../exploration/routes';

let LEVELS: LevelDefinition[] = [];
export function registerLevels(levels: LevelDefinition[]) {
  LEVELS = addExplorationRoutes(levels).sort((a, b) => a.order - b.order);
}
export const getLevels = () => LEVELS;
export const getLevel = (id: LevelId) => LEVELS.find((l) => l.id === id);
export function getNode(id: NodeId): NodeDef | undefined {
  return getLevel(id.split('.')[0] as LevelId)?.nodes.find((n) => n.id === id);
}
