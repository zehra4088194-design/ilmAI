/** FROZEN CONTRACT. Registry of all levels. */
import type { LevelDefinition } from '../core/types';
import { level as L01 } from './L01-sun-earth';
import { level as L02 } from './L02-ecosystem';
import { level as L03 } from './L03-plant';
import { level as L04 } from './L04-leaf';
import { level as L05 } from './L05-stomata';
import { level as L06 } from './L06-plant-cell';
import { level as L07 } from './L07-chloroplast';
import { level as L08 } from './L08-thylakoid';
import { level as L09 } from './L09-molecular';
import { level as L10 } from './L10-calvin-cycle';
import { level as L11 } from './L11-material';
import { level as L12 } from './L12-molecules';
import { level as L13 } from './L13-atom';
import { level as L14 } from './L14-nucleus';

export const LEVELS: LevelDefinition[] = [L01, L02, L03, L04, L05, L06, L07, L08, L09, L10, L11, L12, L13, L14];
