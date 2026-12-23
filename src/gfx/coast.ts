import { rng } from '../rules/rng';
import { Kit } from './kit';

type P = { x: number; z: number };
/** Beach in front, meadow in the middle, snow at the back: each a step higher than the one before. */
export type Climate = 'sand' | 'grass' | 'snow';
export const LEVEL: Record<Climate, number> = { sand: 0, grass: 1, snow: 2.2 };
type Band = [foot: number, flare: number, coast: string, inland: string];
const SEA = -2.6;
const toLeg = (x: number, z: number, a: P, b: P) => { const dx = b.x - a.x, dz = b.z - a.z, u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a.x - dx * u, z - a.z - dz * u); };
const wave = (x: number, z: number) => Math.sin(x * 0.17 + z * 0.09) * 1.3 + Math.sin(z * 0.23 - x * 0.07 + 2) * 1.2 + Math.sin(x * 0.51 + 1) * Math.sin(z * 0.47) * 0.8;
/** A fixed throw of the dice for a spot, 0 to 1. */
const chip = (x: number, z: number) => { const v = Math.sin(Math.round(x * 50) * 12.9898 + Math.round(z * 50) * 78.233) * 43758.5453; return v - Math.floor(v); };

/** A grid of `NX` by `NZ` cells to draw land on: heights are fields, and land is wherever a field is above 0. */
function relief(X0: number, Z0: number, NX: number, NZ: number, STEP: number) {
  const W = NX + 1, size = W * (NZ + 1);
  const field = (f: (n: number, x: number, z: number) => number) => { const v = new Float32Array(size); for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) v[j * W + i] = f(j * W + i, X0 + i * STEP, Z0 + j * STEP); return v; };
  const read = (v: Float32Array, x: number, z: number) => { const a = Math.max(0, Math.min(NX - 0.001, (x - X0) / STEP)), b = Math.max(0, Math.min(NZ - 0.001, (z - Z0) / STEP)), i = Math.floor(a), j = Math.floor(b), u = a - i, w = b - j, n = j * W + i; return (v[n] * (1 - u) + v[n + 1] * u) * (1 - w) + (v[n + W] * (1 - u) + v[n + W + 1] * u) * w; };
  /** The part of the grid where `v` is above 0 (and not yet above `upto`), flat at `y`, with a craggy wall that steps outwards band by band. */
  const slab = (to: Kit, v: Float32Array, upto: number, y: number, color: string, bands: Band[] = [], gloss = 0.08, dry?: Float32Array) => {
    const top: number[] = [], walls = bands.map((): [number[], number[]] => [[], []]), at = (i: number, j: number) => v[j * W + i], px = (i: number) => X0 + i * STEP, pz = (j: number) => Z0 + j * STEP;
    const out = ([x, z]: number[], by: number) => { if (!by) return [x, z]; const gx = read(v, x - STEP, z) - read(v, x + STEP, z), gz = read(v, x, z - STEP) - read(v, x, z + STEP), l = Math.hypot(gx, gz) || 1, d = by * (0.35 + chip(x, z) * 1.3); return [x + gx / l * d, z + gz / l * d]; };
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]; if (q.every(c => c <= 0) || q.every(c => c > upto)) continue;
      if (q.every(c => c > 0)) { let e = i + 1; while (e < NX && at(e + 1, j) > 0 && at(e + 1, j + 1) > 0 && Math.min(at(e, j), at(e, j + 1), at(e + 1, j), at(e + 1, j + 1)) <= upto) e++; const a = px(i), b = px(e), c = pz(j), d = pz(j + 1); top.push(a, y, c, a, y, d, b, y, d, a, y, c, b, y, d, b, y, c); i = e - 1; continue; }
      const c = [[px(i), pz(j)], [px(i), pz(j + 1)], [px(i + 1), pz(j + 1)], [px(i + 1), pz(j)]], ring: number[][] = [], cuts: number[] = [];
      for (let n = 0; n < 4; n++) { const m = (n + 1) % 4; if (q[n] > 0) ring.push(c[n]); if (q[n] > 0 !== q[m] > 0) { const u = q[n] / (q[n] - q[m]); cuts.push(ring.length); ring.push([c[n][0] + (c[m][0] - c[n][0]) * u, c[n][1] + (c[m][1] - c[n][1]) * u]); } }
      for (let n = 1; n < ring.length - 1; n++) top.push(ring[0][0], y, ring[0][1], ring[n][0], y, ring[n][1], ring[n + 1][0], y, ring[n + 1][1]);
      for (const n of cuts) {
        const m = (n + 1) % ring.length; if (!cuts.includes(m) || cuts.length === 4 && q[0] > 0 === (n % 2 === 0)) continue; let a = ring[n], b = ring[m], hi = y, by = 0; const soft = dry && read(dry, a[0], a[1]) > 1.6 ? 1 : 0;
        bands.forEach(([lo, flare], w) => { by += flare; const c = out(ring[n], by), d = out(ring[m], by); walls[w][soft].push(a[0], hi, a[1], c[0], lo, c[1], d[0], lo, d[1], a[0], hi, a[1], d[0], lo, d[1], b[0], hi, b[1]); a = c; b = d; hi = lo; });
      }
    }
    to.raw(top, null, { color, gloss }); bands.forEach(([, , a, b], w) => { to.raw(walls[w][0], null, { color: a, gloss }); to.raw(walls[w][1], null, { color: b, gloss }); });
  };
  return { field, read, slab };
}
/** The sea with its shallows and the foam along the coast; `dry` is metres to the water. */
function water(slab: ReturnType<typeof relief>['slab'], dry: Float32Array) {
  const sea = new Kit(); slab(sea, dry.map(v => v + 5), 4, SEA + 0.03, '#35c8ee', [], 0.3); slab(sea, dry.map(v => v + 2.6), 2.4, SEA + 0.06, '#6fe2f2', [], 0.3); slab(sea, dry.map((v, n) => v + 1.15 + chip(n, 3) * 0.35), 2, SEA + 0.09, '#f2feff', [], 0.2);
  sea.box(620, 1, 620, { color: '#17aee2', gloss: 0.3, at: [0, SEA - 0.5, 0] }, 0.01); return sea.build();
}

/** One continent in three climates with craggy cliffs, the shallows around it, and everything that grows on it. */
export function coast(places: { climate: Climate; at: P }[], legs: [number, number][]) {
  const k = new Kit(), r = rng(77), { field, read, slab } = relief(-108, -84, 180, 134, 1.2);
  const near = (x: number, z: number, is: (c: Climate) => boolean) => { let m = 1e9; for (const p of places) if (is(p.climate)) m = Math.min(m, Math.hypot(x - p.at.x, z - p.at.z)); for (const [a, b] of legs) if (is(places[a].climate) && is(places[b].climate)) m = Math.min(m, toLeg(x, z, places[a].at, places[b].at)); return m; };
  /** Metres to the water, below 0 at sea: a wide land with a bay at the front and one on the right. */
  const inland = (x: number, z: number) => { let e = 0; for (const d of [54.5 + Math.max(0, -z - 6) * 0.3 - Math.abs(x + 0.5), 51.6 - z, Math.hypot(x + 14.8, z - 55) - 10.5, Math.hypot(x - 15.5, z - 56) - 9, Math.hypot(x - 57, z + 2) - 10, Math.hypot(x + 58, z - 17) - 10, Math.hypot(x - 61, z + 34) - 8]) e += Math.exp(-d / 2.2); return -2.2 * Math.log(e) + wave(x * 1.25, z * 1.25) * 0.8 + Math.sin(x * 1.1) * Math.sin(z * 0.9) * 0.35; };
  /** Metres into the meadow (or the snow behind it), and into the snow. */
  const green = (x: number, z: number) => (near(x, z, c => c === 'sand') - near(x, z, c => c !== 'sand')) / 2 + wave(z, x) * 0.5, white = (x: number, z: number) => (near(x, z, c => c !== 'snow') - near(x, z, c => c === 'snow')) / 2 + wave(x + 9, z) * 0.45;
  /** Free ground around a spot; things in front of a base would hide it, so they keep further off. */
  const clear = (x: number, z: number) => Math.min(...places.map(p => Math.hypot(p.at.x - x, (z - p.at.z) * (z > p.at.z ? 0.8 : 1)) - 6.2), ...legs.map(([a, b]) => toLeg(x, z, places[a].at, places[b].at) - 1.9));
  const dry = field((_, x, z) => inland(x, z)), meadow = field((_, x, z) => green(x, z)), cold = field((_, x, z) => white(x, z)), free = field((_, x, z) => clear(x, z));
  const climate = (x: number, z: number): Climate => read(cold, x, z) > 0 ? 'snow' : read(meadow, x, z) > 0 ? 'grass' : 'sand';

  slab(k, field(n => Math.min(dry[n] - 0.6, 2.4 - meadow[n])), 99, 0, '#ffe0a0', [[-0.45, 0.1, '#ffd48a', '#ffd48a'], [-1.5, 0.45, '#e0a868', '#e0a868'], [SEA - 0.3, 0.6, '#b98252', '#b98252']]);
  slab(k, field((n, x, z) => Math.min(dry[n] - 2, wave(x * 1.6, z * 1.9) - 1.1)), 99, 0.03, '#ffd890');
  slab(k, field(n => Math.min(dry[n] - 0.1, meadow[n], 2.4 - cold[n])), 99, LEVEL.grass, '#93d64a', [[0.6, 0.12, '#7cc43c', '#7cc43c'], [-0.4, 0.4, '#d2a676', '#9fce58'], [SEA - 0.3, 0.8, '#a87c58', '#a87c58']], 0.08, dry);
  slab(k, field((n, x, z) => Math.min(dry[n] - 1.5, meadow[n] - 1, wave(x * 1.5 + 20, z * 1.7) - 0.9)), 99, LEVEL.grass + 0.03, '#a6e258');
  slab(k, field((n, x, z) => Math.min(dry[n] - 3, meadow[n] - 1.8, -cold[n] - 1.6, free[n] - 0.6, 1.6 + wave(x * 2, z * 2) * 0.8)), 99, LEVEL.grass + 0.6, '#aee65e', [[LEVEL.grass - 0.05, 0.9, '#86cc44', '#86cc44']]);
  slab(k, field(n => Math.min(dry[n], cold[n])), 99, LEVEL.snow, '#eaf3ff', [[1.7, 0.15, '#ffffff', '#ffffff'], [0.4, 0.7, '#b9d6f6', '#d3e6fb'], [SEA - 0.3, 0.9, '#8db8e6', '#8db8e6']], 0.08, dry);
  const drift = field((n, x, z) => Math.min(dry[n] - 2.4, cold[n] - 1.6, free[n] - 0.5 + wave(x * 1.7, z * 1.7) * 0.4));
  for (const [i, [from, y]] of [[0, 3.3], [2.2, 4.7], [4.6, 6.4]].entries()) slab(k, drift.map(v => v - from), 99, y, '#f6faff', [[y - 0.35, 0.2, '#ffffff', '#ffffff'], [y - 1.6, 1, i % 2 ? '#c4dcf8' : '#cfe3fa', i % 2 ? '#c4dcf8' : '#cfe3fa']]);

  for (let z = -80; z < 56; z += 3.4) for (let x = -80; x < 80; x += 3.4) {
    const px = x + r() * 2.6, pz = z + r() * 2.6, dice = r(), big = 1.15 + r() * 0.5, turn = r() * 6.28, open = read(free, px, pz), edge = Math.min(read(dry, px, pz) - 1.4, Math.abs(read(meadow, px, pz)) - 0.9, Math.abs(read(cold, px, pz)) - 1); if (edge < 0 || open < 0) continue;
    const c = climate(px, pz), h = read(drift, px, pz), y = c !== 'snow' ? LEVEL[c] : h > 4.6 ? 6.4 : h > 2.2 ? 4.7 : h > 0 ? 3.3 : LEVEL.snow, wood = wave(px * 1.3 + 30, pz * 1.3) > -0.2; k.push([px, y, pz], [0, turn, 0], big);
    if (c === 'sand') { if (dice < 0.4 && open > 0.8) palm(k); else if (dice < 0.6) bush(k); else if (dice < 0.78) rock(k, '#b4b9c6', 0.7 + r() * 0.5); }
    else if (c === 'grass') { if (wood && dice < 0.6 && open > 0.8) { pine(k, false); if (open > 2) { k.push([1.5, 0, 0.7], [0, 1, 0], 0.8); pine(k, false); k.pop(); } } else if (!wood && dice < 0.22 && read(meadow, px, pz) < 5 && open > 0.8) palm(k); else if (dice > 0.86) flowers(k); else if (dice > 0.76) rock(k, '#b4b9c6', 0.8 + r() * 0.6); else if (dice > 0.68) bush(k); }
    else if (dice < (wood ? 0.42 : 0.1) && open > 0.6) { pine(k, true); if (open > 2 && wood) { k.push([1.6, 0, 0.6], [0, 1, 0], 0.78); pine(k, true); k.pop(); } } else if (dice > 0.9) rock(k, '#dcebff', 0.9 + r() * 0.8);
    k.pop();
  }
  // boulders in front of the beach, broken ice at the back
  for (let i = 0; i < 380; i++) { const x = -84 + r() * 168, z = -60 + r() * 124, d = read(dry, x, z), s = 0.7 + r() * 1.1, turn = r() * 6, ice = z < 2; if (Math.hypot(x + 14.8, z - 54) < 9 || d > -2.2 || d < (ice ? -13 : -7) || i % (ice ? 3 : 5)) continue; k.push([x, SEA - 0.1, z], [0, turn, 0], s); rock(k, ice ? '#f4faff' : '#aeb4c4', 1.2 + r() * 1.2); k.pop(); }
  return { land: k.build(), sea: water(slab, dry), ground: (x: number, z: number) => LEVEL[climate(x, z)] };
}

/** The home island: a meadow on every cell that can be built on, a beach around it, ponds where cells are missing, and small islands further out. `apart` is the distance between cells. */
export function island(seed: number, cells: P[], apart: number) {
  const k = new Kit(), r = rng(seed), { field, read, slab } = relief(-112, -112, 160, 160, 1.4), beach = -1.1, half = apart / 2;
  /** Metres outside the nearest cell, below 0 inside one. */
  const off = (x: number, z: number) => { let m = 1e9; for (const c of cells) { const a = Math.abs(x - c.x), b = Math.abs(z - c.z); m = Math.min(m, Math.max(a, a / 2 + b * 0.866) - half); } return m; };
  const keys = Array.from({ length: 9 }, (_, i) => { const a = i * 0.698 + 0.3 + r() * 0.3, d = 70 + r() * 26; return { x: Math.cos(a) * d, z: Math.sin(a) * d, R: 9 + r() * 8 }; }), key = (x: number, z: number) => Math.max(...keys.map(q => q.R - Math.hypot(x - q.x, z - q.z))) + wave(x * 1.3, z * 1.3) * 0.8;
  const out = field((_, x, z) => off(x, z)), far = field((_, x, z) => key(x, z)), dry = field((n, x, z) => { const u = Math.min(1, Math.max(0, (Math.hypot(x, z) - 20) / 12)); return Math.max(2.4 + 2.6 * u + wave(x * 1.2, z * 1.2) * (0.25 + 0.6 * u) - out[n], far[n]); });
  slab(k, dry.map((v, n) => Math.min(v - 0.6, out[n] + 1.4)), 99, beach, '#ffe0a0', [[beach - 0.4, 0.1, '#ffd48a', '#ffd48a'], [SEA - 0.3, 0.7, '#cf9458', '#cf9458']]);
  slab(k, out.map(v => 1 - v), 99, -0.04, '#7dc446', [[-0.45, 0.12, '#6db53a', '#6db53a'], [beach - 0.2, 0.35, '#c99a68', '#c99a68']]);
  for (const [from, y, top, side] of [[3.4, 0.2, '#93d64a', '#c99a68'], [6, 2, '#a6e258', '#b98a5c'], [8.6, 4, '#b4ea68', '#b98a5c']] as const) slab(k, far.map((v, n) => Math.min(v - from, out[n] - 8)), 99, y, top, [[y - 0.45, 0.12, '#79c03a', '#79c03a'], [y - 2.2, 0.7, side, side]]);
  for (const c of cells) k.tube([[-0.1, half * 1.085, half * 1.085], [0, half * 1.06, half * 1.06]], { color: ['#90d352', '#98d85a', '#8bce4d'][Math.floor(r() * 3)], gloss: 0.08, at: [c.x, 0, c.z], rot: [0, Math.PI / 6, 0] }, 6, false);
  // the corners of the cells are never built on
  for (const c of cells) for (let i = 0; i < 2; i++) if (r() < 0.3) { const a = (i + 0.5) * Math.PI / 3; k.push([c.x + Math.cos(a) * half * 1.155, 0, c.z + Math.sin(a) * half * 1.155], [0, r() * 6, 0], 0.75); if (r() < 0.6) flowers(k); else bush(k); k.pop(); }
  for (let z = -108; z < 108; z += 3.3) for (let x = -108; x < 108; x += 3.3) {
    const px = x + r() * 2.4, pz = z + r() * 2.4, dice = r(), o = read(out, px, pz), t = read(dry, px, pz), f = read(far, px, pz), big = 1.05 + r() * 0.45; if (t < 1.8 || o < 2.1 || dice > 0.6) continue;
    const y = o < 8 || f < 3.4 ? beach : f < 6 ? 0.2 : f < 8.6 ? 2 : 4; if ([3.4, 6, 8.6].some(e => o >= 8 && Math.abs(f - e) < 0.7)) continue; k.push([px, y, pz], [0, r() * 6.28, 0], big);
    if (y > 0 && dice < 0.4) pine(k, false); else if (dice < 0.3) palm(k); else if (dice < 0.45) bush(k); else rock(k, '#b4b9c6', 0.7 + r() * 0.8); k.pop();
  }
  for (let i = 0; i < 70; i++) { const x = -100 + r() * 200, z = -100 + r() * 200, d = read(dry, x, z), h = 0.9 + r(); if (d > -2.4 || d < -9 || Math.abs(Math.hypot(x, z) - 54) < 5) continue; k.push([x, SEA - 0.1, z], [0, r() * 6, 0], 0.7 + r() * 0.8); rock(k, '#aeb4c4', h); k.pop(); }
  return { land: k.build(), sea: water(slab, dry) };
}

function rock(k: Kit, color: string, h: number) { k.tube([[-0.3, 1.15, 1], [h * 0.45, 1, 0.8, 0.1], [h, 0.45, 0.35, 0.2, 0.1]], { color, gloss: 0.1 }, 6, false); k.tube([[-0.3, 0.6, 0.5], [h * 0.4, 0.4, 0.3]], { color, gloss: 0.1, at: [1.2, 0, 0.5] }, 5, false); }
function pine(k: Kit, snowy: boolean) { k.cyl(0.2, 0.8, { color: '#8a5c3c', gloss: 0.1, at: [0, 0.3, 0] }, 6); for (let i = 0; i < 3; i++) { const y = 1.2 + i * 0.85, w = 1.25 - i * 0.3; k.cone(w, 1.5, { color: ['#1f8a55', '#28a064', '#34b572'][i], gloss: 0.1, at: [0, y, 0], rot: [0, i, 0] }, 8); if (snowy) k.cone(w * 0.74, 1.12, { color: '#ffffff', gloss: 0.1, at: [0, y + 0.26, 0], rot: [0, i, 0] }, 8); } }
function palm(k: Kit) {
  k.tube([[-0.1, 0.24, 0.24], [0.9, 0.19, 0.19, 0.1], [1.8, 0.16, 0.16, 0.3], [2.6, 0.13, 0.13, 0.62]], { color: '#b57a42', gloss: 0.1 }, 7);
  for (let i = 0; i < 7; i++) { k.push([0.62, 2.62, 0], [0, i * 0.898, 0]); k.box(1, 0.1, 0.5, { color: i % 2 ? '#36c455' : '#27ab49', gloss: 0.2, at: [0.48, 0.08, 0], rot: [0, 0, 0.05] }, 0.03); k.box(0.85, 0.09, 0.4, { color: i % 2 ? '#4fd668' : '#36c455', gloss: 0.2, at: [1.24, -0.16, 0], rot: [0, 0, -0.65] }, 0.03); k.pop(); }
  for (const [x, z] of [[0.45, 0.2], [0.8, -0.15]]) k.ball(0.16, { color: '#7a4a2c', gloss: 0.2, at: [x, 2.45, z] }, 6, 5);
}
function bush(k: Kit) { for (let i = 0; i < 6; i++) k.tube([[0, 0.16, 0.1], [0.6, 0.24, 0.12], [1.5, 0.02, 0.02]], { color: i % 2 ? '#5fc83e' : '#46b03a', gloss: 0.1, at: [0, -0.05, 0], rot: [0.6, i * 1.047, 0] }, 4, false); }
function flowers(k: Kit) { for (let i = 0; i < 4; i++) { const x = Math.cos(i * 2.2) * 0.55, z = Math.sin(i * 2.2) * 0.55; k.cone(0.34, 0.4, { color: '#5fbf3c', gloss: 0.1, at: [x, 0.15, z] }, 5); k.cyl(0.24, 0.1, { color: '#ffffff', gloss: 0.1, at: [x, 0.45, z] }, 6); k.cyl(0.09, 0.08, { color: '#ffd23c', gloss: 0.1, at: [x, 0.53, z] }, 5); } }

/** A heap of soft white balls. */
export function cloud(seed: number) { const k = new Kit(), r = rng(seed); for (let i = 0; i < 7; i++) { const s = 1.7 + r() * 1.5; k.ball(s, { color: '#ffffff', gloss: 0, at: [(i - 3) * 1.7, s * 0.4, (r() - 0.5) * 3] }, 12, 8); } return k.build(); }
/** A little motor boat heading along +X with its wake behind it, afloat at the level of the sea. */
export function boat() {
  const k = new Kit(); k.push([0, SEA, 0]); const hull = (y: number, w: number, l: number): [number, number, number][] => [[-1.7, y, -w], [-1.7, y, w], [0.6, y, w], [l, y, 0], [0.6, y, -w]];
  k.loft([hull(-0.2, 0.5, 1.7), hull(0.35, 0.8, 2.2)], { color: '#e8503c', gloss: 0.4 }); k.loft([hull(0.35, 0.8, 2.2), hull(0.62, 0.86, 2.35)], { color: '#ffffff', gloss: 0.4 }); k.box(1.3, 0.8, 1.05, { color: '#ffffff', at: [-0.4, 0.95, 0] }, 0.1); k.box(1.5, 0.18, 1.25, { color: '#e8503c', at: [-0.45, 1.42, 0] }, 0.05); k.box(0.1, 0.4, 0.85, { color: '#3a6ea8', at: [0.27, 1.02, 0] }, 0.02);
  for (const s of [-1, 1]) k.raw([-1.4, 0.12, s * 0.6, -6.5, 0.12, s * 2.1, -5.6, 0.12, s * 1.5, 0.6, 0.12, s * 0.9, -4, 0.12, s * 1.9, -1.6, 0.12, s * 0.8].flatMap((_, i, a) => i % 9 ? [] : s < 0 ? a.slice(i, i + 9) : [...a.slice(i, i + 3), ...a.slice(i + 6, i + 9), ...a.slice(i + 3, i + 6)]), null, { color: '#f2feff', gloss: 0 });
  k.pop(); return k.build();
}
