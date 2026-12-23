import { rng } from '../rules/rng';
import type { FactionId } from './factions';
import { Kit } from './kit';

type P = { x: number; z: number };
/** What a land is made of: its top, the slopes above it, the cliff under it and the strip along the water. */
interface Soil { top: string; high: string; peak: string; cliff: string; shore: string }
const SOIL: Record<FactionId, Soil> = {
  home: { top: '#ffb066', high: '#ff9a52', peak: '#ffc58a', cliff: '#c8623a', shore: '#ffe0a6' }, miners: { top: '#ffdc8c', high: '#f5c46a', peak: '#ffe9b4', cliff: '#c98a4a', shore: '#fff0c0' },
  mecha: { top: '#dfeaff', high: '#eaf2ff', peak: '#ffffff', cliff: '#7fa6de', shore: '#b4d8fa' }, plasma: { top: '#c795ff', high: '#a970f0', peak: '#e2c2ff', cliff: '#6a3fb0', shore: '#efc6ff' }, rival: { top: '#b89aa6', high: '#9a7a8e', peak: '#d0b4b8', cliff: '#6a4458', shore: '#e2c6b8' },
};
/** Land without a base on it, so that the map does not end where the bases do. */
const WILD: [FactionId, number, number][] = [['home', -46, 33], ['home', -44, 21], ['miners', 45, 21], ['miners', 49, 36], ['miners', 13, 39], ['mecha', -47, 3], ['mecha', -50, -10], ['mecha', 49, -9], ['mecha', -78, 14], ['mecha', 82, 2], ['rival', -46, -30], ['rival', -34, -42], ['rival', -4, -41], ['plasma', 49, -31], ['plasma', 38, -45], ['plasma', 20, -40], ['mecha', -80, -40], ['miners', -72, 44], ['plasma', 84, -50]];
const STEP = 1.2, X0 = -96, Z0 = -78, NX = 160, NZ = 114, SEA = -2.6;
const toLeg = (x: number, z: number, a: P, b: P) => { const dx = b.x - a.x, dz = b.z - a.z, u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a.x - dx * u, z - a.z - dz * u); };

/** Every land as an island of its own with a stepped coast, the shallows around it, and bridges where the road leaves it. */
export function isles(places: { land: FactionId; at: P }[], legs: [number, number][]) {
  const lands = Object.keys(SOIL) as FactionId[], k = new Kit(), sea = new Kit(), r = rng(77);
  const spines = lands.map(f => [...places.filter(p => p.land === f).map((p): [P, P] => [p.at, p.at]), ...legs.filter(([a, b]) => places[a].land === f && places[b].land === f).map(([a, b]): [P, P] => [places[a].at, places[b].at]), ...WILD.filter(w => w[0] === f).map(([, x, z]): [P, P] => [{ x, z }, { x, z }])]);
  const wave = (x: number, z: number) => Math.sin(x * 0.17 + z * 0.09) * 1.3 + Math.sin(z * 0.23 - x * 0.07 + 2) * 1.2 + Math.sin(x * 0.51 + 1) * Math.sin(z * 0.47) * 0.8;
  /** How deep inside every land a spot is, in metres; below 0 is water. A base always keeps solid ground around it. */
  const depths = (x: number, z: number) => { const d = spines.map(s => { let m = 1e9; for (const [a, b] of s) m = Math.min(m, toLeg(x, z, a, b)); return m; }), reach = 9.5 + wave(x, z), gap = 1.7 - Math.min(0, wave(z, x) * 0.12); return d.map((v, f) => { let other = 1e9; d.forEach((o, i) => { if (i !== f) other = Math.min(other, o); }); return Math.min(reach - v, (other - v) / 2 - gap); }); };
  const clear = (x: number, z: number) => Math.min(...places.map(p => Math.hypot(p.at.x - x, p.at.z - z) - 7.4), ...legs.map(([a, b]) => toLeg(x, z, places[a].at, places[b].at) - 2.6));

  /** The part of the grid where `v` is above `from` (and not yet above `to`), flat at `y`, with a wall down to `foot`. */
  const slab = (to: Kit, v: Float32Array, from: number, upto: number, y: number, bands: [foot: number, color: string][], color: string, gloss = 0.1, glow = 0) => {
    const top: number[] = [], walls = bands.map((): number[] => []), at = (i: number, j: number) => v[j * (NX + 1) + i] - from, px = (i: number) => X0 + i * STEP, pz = (j: number) => Z0 + j * STEP;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]; if (q.every(c => c <= 0) || q.every(c => c > upto - from)) continue;
      if (q.every(c => c > 0)) { let e = i + 1; while (e < NX && [at(e + 1, j), at(e + 1, j + 1)].every(c => c > 0) && ![at(e, j), at(e, j + 1), at(e + 1, j), at(e + 1, j + 1)].every(c => c > upto - from)) e++; const a = px(i), b = px(e), c = pz(j), d = pz(j + 1); top.push(a, y, c, a, y, d, b, y, d, a, y, c, b, y, d, b, y, c); i = e - 1; continue; }
      const c = [[px(i), pz(j)], [px(i), pz(j + 1)], [px(i + 1), pz(j + 1)], [px(i + 1), pz(j)]], ring: number[][] = [], cuts: number[] = [];
      for (let n = 0; n < 4; n++) { const m = (n + 1) % 4; if (q[n] > 0) ring.push(c[n]); if (q[n] > 0 !== q[m] > 0) { const u = q[n] / (q[n] - q[m]); cuts.push(ring.length); ring.push([c[n][0] + (c[m][0] - c[n][0]) * u, c[n][1] + (c[m][1] - c[n][1]) * u]); } }
      for (let n = 1; n < ring.length - 1; n++) top.push(ring[0][0], y, ring[0][1], ring[n][0], y, ring[n][1], ring[n + 1][0], y, ring[n + 1][1]);
      for (const n of cuts) { const m = (n + 1) % ring.length; if (!cuts.includes(m) || cuts.length === 4 && q[0] > 0 === (n % 2 === 0)) continue; const [a, b] = [ring[n], ring[m]]; let hi = y; bands.forEach(([lo], w) => { walls[w].push(a[0], hi, a[1], a[0], lo, a[1], b[0], lo, b[1], a[0], hi, a[1], b[0], lo, b[1], b[0], hi, b[1]); hi = lo; }); }
    }
    to.raw(top, null, { color, gloss, glow }); bands.forEach(([, c], w) => { to.raw(walls[w], null, { color: c, gloss }); });
  };

  const deep = new Float32Array((NX + 1) * (NZ + 1)), free = new Float32Array(deep.length), each = lands.map(() => new Float32Array(deep.length)), spots: [x: number, z: number, land: number, deep: number][] = [];
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const n = j * (NX + 1) + i, x = X0 + i * STEP, z = Z0 + j * STEP, d = depths(x, z); free[n] = clear(x, z); deep[n] = Math.max(...d); d.forEach((v, f) => { each[f][n] = v; }); }
  for (let z = -76; z < 56; z += 3.1) for (let x = -92; x < 92; x += 3.1) { const px = x + r() * 2.4, pz = z + r() * 2.4, d = depths(px, pz), f = d.findIndex(v => v >= 1.5); if (f >= 0) spots.push([px, pz, f, d[f]]); }
  for (const [f, id] of lands.entries()) {
    const s = SOIL[id], v = each[f], hill = new Float32Array(deep.length);
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const n = j * (NX + 1) + i, x = X0 + i * STEP, z = Z0 + j * STEP; hill[n] = Math.min(v[n] - 2.6, free[n] - 1.7 + wave(x * 1.7, z * 1.7) * 0.5); }
    slab(k, v, 0, 0.75, -1.75, [[SEA - 0.6, s.shore]], s.shore); slab(k, v, 0.7, 99, 0, [[-0.5, s.top], [-1.8, s.cliff]], s.top);
    slab(k, hill, 0, 1.7, 1.3, [[0.85, s.high], [-0.1, s.cliff]], s.high); slab(k, hill, 1.6, 3.1, 2.7, [[2.2, s.peak], [1.2, s.cliff]], s.peak); slab(k, hill, 3, 99, 4.2, [[3.6, s.peak], [2.6, s.cliff]], s.peak);
    for (const [px, pz, land, t] of spots) {
      if (land !== f) continue; const open = clear(px, pz), dice = r(), size = 0.8 + r() * 0.5, turn = r() * 6.28; if (open < 0.4 || dice > 0.62) continue;
      const h = Math.min(t - 2.6, open - 1.7 + wave(px * 1.7, pz * 1.7) * 0.5), y = h > 3 ? 4.2 : h > 1.6 ? 2.7 : h > 0 ? 1.3 : 0; k.push([px, y, pz], [0, turn, 0], size); grow(k, id, dice / 0.62, t < 4.5, s); k.pop();
    }
  }
  slab(sea, deep, -4.2, -1.7, SEA + 0.03, [], '#3fc0f0', 0.3); slab(sea, deep, -1.8, -0.35, SEA + 0.06, [], '#6fdcf4', 0.3); slab(sea, deep, -0.4, 0.4, SEA + 0.09, [], '#eafcff', 0.2);
  sea.box(420, 1, 340, { color: '#27a3e6', gloss: 0.3, at: [0, SEA - 0.5, 0] }, 0.01);
  // a bridge wherever the road leaves the land
  for (const [a, b] of legs) {
    const p = places[a], q = places[b]; if (p.land === q.land) continue; const l = Math.hypot(q.at.x - p.at.x, q.at.z - p.at.z), way = (u: number) => ({ x: p.at.x + (q.at.x - p.at.x) * u, z: p.at.z + (q.at.z - p.at.z) * u }), dry = (u: number) => { const w = way(u); return depths(w.x, w.z).some(v => v > 0.9); };
    let u0 = 0.5, u1 = 0.5; while (u0 > 0.2 && !dry(u0)) u0 -= 0.02; while (u1 < 0.8 && !dry(u1)) u1 += 0.02; const m = way((u0 + u1) / 2), w = (u1 - u0) * l + 1.2; k.push([m.x, 0, m.z], [0, -Math.atan2(q.at.z - p.at.z, q.at.x - p.at.x), 0]);
    k.box(w, 0.35, 2.5, { color: '#dfe6f4', at: [0, 0.12, 0] }, 0.08); for (const s of [-1, 1]) { k.box(w, 0.4, 0.22, { color: '#ff8a3c', at: [0, 0.5, s * 1.2] }, 0.06); for (const e of [-1, 1]) k.cyl(0.28, 3, { color: '#aab6d0', at: [e * w * 0.26, -1.4, s * 0.8] }, 6); } k.pop();
  }
  // broken ice and rocks out at sea
  for (let i = 0; i < 240; i++) { const x = -92 + r() * 184, z = -74 + r() * 126, n = Math.round((z - Z0) / STEP) * (NX + 1) + Math.round((x - X0) / STEP), h = 0.6 + r() * 1.8; if (deep[n] > -1.6 || deep[n] < -9 || i % 3) continue; const cold = z < 8; k.tube([[0, 1.5, 1.2], [h * 0.5, 1.25, 1], [h, 0.7, 0.5]], { color: cold ? '#f6fbff' : '#c79a6a', at: [x, SEA - 0.1, z], rot: [0, r() * 6, 0], scale: 0.5 + r() * 0.7 }, 6, false); }
  return { land: k.build(), sea: sea.build() };
}

/** One thing that grows or stands on a land. */
function grow(k: Kit, land: FactionId, dice: number, coast: boolean, s: Soil) {
  const rock = (c: string, h: number) => { k.tube([[-0.2, 1.1, 0.95], [h * 0.45, 0.95, 0.8], [h, 0.5, 0.42]], { color: c, gloss: 0.1 }, 7, false); };
  if (land === 'mecha') { if (dice < 0.75) { k.cyl(0.18, 0.7, { color: '#7a5a48', at: [0, 0.3, 0] }, 5); for (let i = 0; i < 3; i++) k.cone(1.1 - i * 0.27, 1.25, { color: ['#2f9a78', '#3fb58a', '#ffffff'][i], gloss: 0.1, at: [0, 1.05 + i * 0.72, 0] }, 7); } else k.tube([[-0.2, 1.3, 1.1], [1.2, 0.8, 0.7], [2.6, 0.02, 0.02]], { color: '#cfe6ff', gloss: 0.5 }, 5, false); }
  else if (land === 'plasma') { if (dice < 0.6) for (let i = 0; i < 3; i++) k.tube([[0, 0.3, 0.3], [1.1 - i * 0.2, 0.4, 0.4], [2 - i * 0.45, 0.03, 0.03]], { color: ['#ff8ae0', '#7af5d0', '#fff0ff'][i], glow: i === 1 ? 0.8 : 0, gloss: 0.9, at: [(i - 1) * 0.55, -0.1, i % 2 * 0.4], rot: [0, i, (1 - i) * 0.35] }, 5, false); else { k.cyl(0.16, 1.4, { color: '#f4dcff', at: [0, 0.7, 0] }, 6); k.ball(0.85, { color: '#ff7ac8', gloss: 0.3, at: [0, 1.6, 0], scale: [1, 0.62, 1] }, 8, 6); } }
  else if (land === 'rival') { if (dice < 0.5) for (const [x, h, a] of [[-0.4, 2.2, 0.35], [0.4, 1.7, -0.3], [0, 2.7, 0.05]]) k.tube([[0, 0.22, 0.22], [h * 0.6, 0.16, 0.16], [h, 0.02, 0.02]], { color: '#fff1d6', gloss: 0.3, at: [x, -0.1, 0], rot: [0, 0, a] }, 5, false); else rock(dice < 0.8 ? s.cliff : '#8d6478', 1.3); }
  else if (coast || dice < 0.22) { // a palm
    k.tube([[0, 0.2, 0.2], [1, 0.16, 0.16, 0.12], [2.1, 0.12, 0.12, 0.42]], { color: '#a8703c', gloss: 0.1 }, 6); for (let i = 0; i < 6; i++) { k.push([0.42, 2.15, 0], [0, i * 1.047, 0]); k.box(0.95, 0.1, 0.44, { color: i % 2 ? '#3fc45a' : '#2fa84e', gloss: 0.2, at: [0.45, 0.06, 0], rot: [0, 0, -0.12] }, 0.03); k.box(0.7, 0.09, 0.32, { color: i % 2 ? '#58d86a' : '#3fc45a', gloss: 0.2, at: [1.08, -0.2, 0], rot: [0, 0, -0.75] }, 0.03); k.pop(); }
  } else if (dice < 0.6) { k.tube([[0, 0.3, 0.3], [1.6, 0.34, 0.34], [1.9, 0.12, 0.12]], { color: '#49b35a', gloss: 0.1 }, 7); for (const e of [-1, 1]) { k.pipe([0, 0.7, 0], [e * 0.62, 0.85, 0], 0.16, { color: '#49b35a', gloss: 0.1 }); k.pipe([e * 0.62, 0.8, 0], [e * 0.62, 1.5, 0], 0.16, { color: '#5cc76a', gloss: 0.1 }, 0.1); } }
  else rock(dice < 0.8 ? s.cliff : s.high, 1.5);
}

/** A heap of soft white balls. */
export function cloud(seed: number) { const k = new Kit(), r = rng(seed); for (let i = 0; i < 7; i++) { const s = 1.7 + r() * 1.5; k.ball(s, { color: '#ffffff', gloss: 0, at: [(i - 3) * 1.7, s * 0.4, (r() - 0.5) * 3] }, 12, 8); } return k.build(); }
