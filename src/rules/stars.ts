import { NPC_BASES, type NpcBase } from './data';
import { pace } from './pace';
import type { RaidResult } from './economy';

/** Three stars on every base of the road: take it, take it without dying, and one thing of its own. A star once won stays. */
export interface Aim { text: string; done: (r: RaidResult) => boolean }
export function aims(b: NpcBase): Aim[] {
  const i = NPC_BASES.indexOf(b), way = pace(b, i), time = way.length * 45, row = 8 + Math.floor(i / 2), heads = way.filter(r => !r.mood).length * 3 + (i >> 1);
  const own: Aim[] = [
    { text: `Finish within ${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`, done: r => r.seconds <= time },
    { text: `${row} kills in a row`, done: r => r.streak >= row },
    { text: `${heads} headshots`, done: r => r.headshots >= heads },
  ];
  return [{ text: 'Clear the base', done: () => true }, { text: 'Finish without dying', done: r => r.deaths === 0 }, own[i % 3]];
}
/** Which stars this raid earned, one bit each. */
export const earned = (r: RaidResult): number => { const b = NPC_BASES.find(x => x.name === r.name); return b && r.win ? aims(b).reduce((m, a, i) => m | (a.done(r) ? 1 << i : 0), 0) : 0; };
export const starCount = (mask: number) => [1, 2, 4].filter(b => mask & b).length;
