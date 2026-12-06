/** FROZEN CONTRACT. Aggregates every module's UI panels. */
import type { PanelDef } from './core/types';
import { panels as missions } from './missions';
import { panels as simulation } from './simulation';
import { panels as learning } from './learning';
import { panels as experience } from './experience';

export const PANELS: PanelDef[] = [...missions, ...simulation, ...learning, ...experience].sort((a, b) => a.order - b.order);
