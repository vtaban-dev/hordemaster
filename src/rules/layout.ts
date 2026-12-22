import type { BuildingType } from './data';
import { rng } from './rng';

/** Axial hex coordinates. Side k faces 60*k degrees; the neighbour's matching side is k+3. */
export const DIRS: readonly [number, number][] = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
export interface Placed { id: number; type: BuildingType; q: number; r: number; rot: number }

const GATES: Record<BuildingType, number[]> = {
  pad: [0, 1, 5], hq: [0, 2, 4], forge: [0, 2, 4], junk: [0, 1, 3], chem: [0, 3], mineral: [0, 2],
  silo: [0, 3, 4], lab: [0, 3, 5], workshop: [0, 1, 3, 4], armory: [0, 3], mutantlab: [0, 2, 3],
};
export const gatesOf = (p: Pick<Placed, 'type' | 'rot'>) => GATES[p.type].map(g => (g + p.rot) % 6);
export const key = (q: number, r: number) => `${q},${r}`;

/** Sides of `p` whose gate meets an open gate of a neighbour. */
export function links(p: Placed, all: Placed[]): { side: number; to: Placed }[] {
  const out: { side: number; to: Placed }[] = [];
  for (const side of gatesOf(p)) {
    const [dq, dr] = DIRS[side];
    const to = all.find(o => o.q === p.q + dq && o.r === p.r + dr);
    if (to && gatesOf(to).includes((side + 3) % 6)) out.push({ side, to });
  }
  return out;
}

export function reachable(all: Placed[]): Set<number> {
  const pad = all.find(p => p.type === 'pad');
  const seen = new Set<number>();
  if (!pad) return seen;
  const queue = [pad];
  seen.add(pad.id);
  while (queue.length) for (const { to } of links(queue.shift()!, all)) if (!seen.has(to.id)) { seen.add(to.id); queue.push(to); }
  return seen;
}

/** Every building must be linked, gate to gate, to the Landing Pad (and so to the HQ). */
export const isValid = (all: Placed[]) =>
  new Set(all.map(p => key(p.q, p.r))).size === all.length && reachable(all).size === all.length;

export function fits(all: Placed[], p: Placed, terrain: Set<string>): boolean {
  if (!terrain.has(key(p.q, p.r))) return false;
  return isValid([...all.filter(o => o.id !== p.id), p]);
}

/** First rotation that works on this plateau, starting from the current one. */
export function autoRotate(all: Placed[], p: Placed, terrain: Set<string>): number | null {
  for (let i = 0; i < 6; i++) {
    const rot = (p.rot + i) % 6;
    if (fits(all, { ...p, rot }, terrain)) return rot;
  }
  return null;
}

export const TERRAIN_RADIUS = 3;
export function makeTerrain(seed: number, keep: Placed[]): Set<string> {
  const r = rng(seed), out = new Set<string>(), R = TERRAIN_RADIUS;
  const kept = new Set(keep.map(p => key(p.q, p.r)));
  for (let q = -R; q <= R; q++) for (let s = Math.max(-R, -q - R); s <= Math.min(R, -q + R); s++) {
    const near = keep.some(p => DIRS.some(([a, b]) => p.q + a === q && p.r + b === s));
    if (kept.has(key(q, s)) || r() > (near ? 0.12 : 0.3)) out.add(key(q, s));
  }
  return out;
}
