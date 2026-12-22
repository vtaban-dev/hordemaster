import { DIRS, key } from './layout';
import type { Rng } from './rng';

/** A room cut into 19 small hexes. `cells` in room metres; an edge lies between two of them, or on the rim. */
export interface Edge { x: number; z: number; /** The way it faces: 60 degrees times this. */ side: number }
export interface Maze { cells: { x: number; z: number; /** Steps from the way in. */ far: number; /** Sides with a partition. */ shut: number[] }[]; /** The dead end farthest from both gates. */ nook: number; walls: Edge[]; /** Passages with a frame around them. */ gaps: Edge[]; /** Steps from the way in to the way out. */ way: number }
/** From the middle of a small hex to its side. Five of them in a row fill a room from gate to gate. */
export const CELL = 3.4;

/** Corridors from the gate at side `from` to the one at `to`: the longest way out of many tries, with a few short cuts so that nobody gets cornered. */
export function maze(rand: Rng, from: number, to: number): Maze {
  const dir = (k: number) => ({ x: Math.cos(k * Math.PI / 3), z: Math.sin(k * Math.PI / 3) }), at = new Map<string, number>(), hex: { q: number; r: number; x: number; z: number }[] = [];
  for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) if (Math.abs(q + r) <= 2) { const x = CELL * 2 * (q * dir(0).x + r * dir(1).x), z = CELL * 2 * r * dir(1).z; at.set(key(q, r), hex.length); hex.push({ q, r, x, z }); }
  // which axial step goes which way in metres
  const step = Array.from({ length: 6 }, (_, k) => { const d = dir(k); return DIRS.find(([q, r]) => Math.hypot(q * dir(0).x + r * dir(1).x - d.x, r * dir(1).z - d.z) < 0.01)!; });
  const next = hex.map(h => step.map(([q, r]) => at.get(key(h.q + q, h.r + r)) ?? -1)), cornerOf = (k: number) => at.get(key(step[k][0] * 2, step[k][1] * 2))!, start = cornerOf(from), end = cornerOf(to);
  const steps = (open: Set<string>) => { const far = hex.map(() => -1), q = [start]; far[start] = 0; for (const c of q) next[c].forEach((n, k) => { if (n >= 0 && far[n] < 0 && open.has(`${c},${k}`)) { far[n] = far[c] + 1; q.push(n); } }); return far; };
  let best: { open: Set<string>; far: number[] } | null = null;
  for (let i = 0; i < 40; i++) {
    const open = new Set<string>(), seen = new Set([start]), stack = [start], join = (c: number, k: number) => { open.add(`${c},${k}`); open.add(`${next[c][k]},${(k + 3) % 6}`); };
    while (stack.length) { const c = stack[stack.length - 1], ways = [0, 1, 2, 3, 4, 5].filter(k => next[c][k] >= 0 && !seen.has(next[c][k])); if (!ways.length) { stack.pop(); continue; } const k = ways[Math.floor(rand() * ways.length)]; join(c, k); seen.add(next[c][k]); stack.push(next[c][k]); }
    for (let n = 0, tries = 0; n < 4 && tries < 60; tries++) { const c = Math.floor(rand() * hex.length), k = Math.floor(rand() * 6); if (next[c][k] >= 0 && !open.has(`${c},${k}`)) { join(c, k); n++; } }
    const far = steps(open); if (!best || far[end] > best.far[end]) best = { open, far };
  }
  const cells = hex.map((h, c) => ({ x: h.x, z: h.z, far: best!.far[c], shut: [0, 1, 2, 3, 4, 5].filter(k => !best!.open.has(`${c},${k}`) && !(c === start && k === from) && !(c === end && k === to)) }));
  const off = (c: number) => Math.min(Math.hypot(hex[c].x - hex[start].x, hex[c].z - hex[start].z), Math.hypot(hex[c].x - hex[end].x, hex[c].z - hex[end].z)), nook = hex.map((_, c) => c).filter(c => c !== start && c !== end).sort((a, b) => cells[b].shut.length - cells[a].shut.length || off(b) - off(a))[0];
  const walls: Edge[] = [], gaps: Edge[] = [];
  hex.forEach((h, c) => next[c].forEach((n, k) => {
    if (n >= 0 && n < c || n < 0 && ((c === start && k === from) || (c === end && k === to))) return; const d = dir(k), e = { x: h.x + d.x * CELL, z: h.z + d.z * CELL, side: k };
    if (n < 0 || !best!.open.has(`${c},${k}`)) walls.push(e); else if (rand() < 0.4) gaps.push(e);
  }));
  return { cells, nook, walls, gaps, way: best!.far[end] };
}
