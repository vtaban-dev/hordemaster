import table from '../data/looks.json';
import type { Skin } from '../gfx/patterns';
import { hash } from './rng';

export type Cover = 'steel' | 'sandbags' | 'stone' | 'crystal' | 'drums' | 'crates';
/** One place to fight in. Edit src/data/looks.json to change it, or to give a base another one. */
export interface Look { cover: Cover; floor: Skin; wall: Skin; ground: Skin; trim: string; paint: string; light: string; fill: string; fog: string; land?: Record<string, string | string[]> }
export type LookId = keyof typeof table.looks;
export const LOOKS = table.looks as unknown as Record<LookId, Look>;
export const LOOK_IDS = Object.keys(LOOKS) as LookId[];
const BASES = table.bases as Record<string, LookId>, RIVALS = table.rivals as LookId[];
/** The look of a base: fixed by its name, so that it is the same place every time, however its rooms are laid out. */
export const lookOf = (base: string, rival = false): LookId => (!rival && BASES[base]) || RIVALS[hash(base) % RIVALS.length];
