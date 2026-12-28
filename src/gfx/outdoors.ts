import * as THREE from 'three';
import { rng } from '../rules/rng';
import { inkMaterial } from './ink';
import { FACTIONS, type Land } from './factions';
import { Kit } from './kit';
import { footShade } from './shade';

const H = Math.PI / 2, mat = () => (own ??= inkMaterial(true, undefined, undefined, true)); let own: ReturnType<typeof inkMaterial> | null = null;
const GREY = '#8792b0', DARK = '#262c42', STEEL = '#566080', GOLD = '#ffb000';

/** One industrial tower of a base: stepped foot, a bundle of stacks, collars, decks and lamps. */
export function tower(k: Kit, x: number, z: number, s: number, seed: number) {
  const r = rng(seed * 131 + 7), body = ['#66708e', '#7d7f94', '#57617f'][seed % 3], sand = '#c08a5a', band = seed % 2 ? '#ffd23c' : '#ff9a2e'; k.push([x, 0, z], [0, seed * 0.9, 0], s);
  k.box(9, 3, 8, { color: sand, panel: 1, gloss: 0.3, at: [0, 1.3, 0] }, 1.2, 0.78); k.box(6.6, 2.2, 5.8, { color: body, panel: 1, gloss: 0.4, at: [0, 3.8, 0] }, 0.8, 0.85);
  for (const [px, pz, rr, h] of [[0, 0, 1.5, 15 + r() * 6], [2.2, 0.9, 0.9, 9 + r() * 5], [-1.9, 1.2, 1.05, 11 + r() * 4], [0.4, -2, 0.7, 7 + r() * 4]]) {
    k.tube([[3, rr * 1.15, rr * 1.15], [h * 0.45, rr, rr], [h * 0.46, rr * 0.82, rr * 0.82], [h * 0.8, rr * 0.8, rr * 0.8], [h * 0.81, rr * 0.6, rr * 0.6], [h, rr * 0.58, rr * 0.58]], { color: body, panel: 0.9, gloss: 0.5, at: [px, 0, pz] }, 12, false);
    for (const f of [0.38, 0.62, 0.95]) k.cyl(rr * (f > 0.8 ? 0.72 : 1.12), 0.35, { color: DARK, at: [px, h * f, pz] }, 12); k.cyl(rr * 0.86, 0.24, { color: band, glow: 1.4, at: [px, h * 0.7, pz] }, 12);
  }
  k.box(4.6, 1.5, 3.6, { color: STEEL, panel: 1, at: [0.2, 9.4, 0.2] }, 0.5, 0.86); k.box(5.6, 0.25, 4.4, { color: DARK, at: [0.2, 8.6, 0.2] }, 0.1); for (const sx of [-1, 1]) { k.box(0.16, 0.7, 4.3, { color: GREY, at: [0.2 + sx * 2.7, 9, 0.2] }, 0.04); k.box(1, 0.4, 0.1, { color: band, glow: 1.5, at: [0.2 + sx * 1, 9.6, 1.95] }, 0.03); k.pipe([sx * 3.2, 1.6, 2.4], [sx * 1.5, 8.4, 0.8], 0.22, { color: STEEL }); }
  k.pipe([2.4, 4.6, -1.8], [2.4, 8, -1.8], 0.4, { color: sand }); k.pipe([2.4, 8, -1.8], [0.4, 9, -0.6], 0.4, { color: sand }); k.pipe([0, 15, 0], [0.1, 25, 0], 0.08, { color: DARK }); k.ball(0.24, { color: '#ff3b2e', glow: 2.6, at: [0.1, 25, 0] }, 8, 6); k.pop();
}
/** Armored outer wall between two points, leaning back, with buttresses and lamps. */
export function rampart(k: Kit, a: [number, number], b: [number, number], h = 5, seed = 0) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), n = Math.max(1, Math.round(L / 6)), w = L / n, rot = -Math.atan2(dz, dx);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; k.push([a[0] + dx * t, 0, a[1] + dz * t], [0, rot, 0]); const c = (i + seed) % 3;
    k.box(w * 0.98, h, 3, { color: '#b98556', panel: 1, gloss: 0.3, at: [0, h / 2, 0] }, 0.3, [0.98, 0.5]); k.box(w * 0.62, h * 0.55, 0.5, { color: c ? '#66708e' : GOLD, panel: 1, at: [0, h * 0.45, 1.08], rot: [-0.15, 0, 0] }, 0.3); k.box(w, 0.6, 1.9, { color: DARK, at: [0, h + 0.1, 0] }, 0.15); k.box(1.1, h * 1.12, 3.5, { color: STEEL, panel: 0.8, at: [w / 2, h * 0.56, 0] }, 0.3, [0.8, 0.5]); k.box(0.3, 0.9, 0.2, { color: '#ffb84a', glow: 1.6, at: [w / 2, h * 0.75, 1.32] }, 0.04);
    if (c === 1) for (let j = 0; j < 4; j++) k.box(w * 0.46, 0.12, 0.2, { color: DARK, at: [0, h * 0.32 + j * 0.3, 1.36], rot: [-0.15, 0, 0] }, 0.03); else if (c === 2) { k.cyl(0.9, 0.4, { color: DARK, at: [0, h * 0.46, 1.36], rot: [H - 0.15, 0, 0] }, 10); k.cyl(0.62, 0.42, { color: GREY, at: [0, h * 0.46, 1.4], rot: [H - 0.15, 0, 0] }, 10); }
    if ((i + seed) % 2) { k.box(1.6, 1.3, 1.5, { color: '#66708e', panel: 1, at: [0.6, h + 0.95, 0] }, 0.3, 0.8); k.pipe([0.6, h + 1.4, 0], [0.6, h + 3.6, 0], 0.07, { color: DARK }); }
    k.pop(); }
}

/** Canyon land with a rival skyline. Nothing tall stands within reach of the points in `keep`. */
export function desert(keep: { x: number; z: number }[] = [{ x: 0, z: 0 }], near = 27, land: Land = FACTIONS.home.land) {
  const k = new Kit(-0.7), g = new THREE.Group(), r = rng(4242), free = (x: number, z: number, rad: number) => keep.every(c => Math.hypot(c.x - x, c.z - z) > near + rad), ROCK = land.rock, y0 = -0.7;
  k.cyl(330, 1, { color: land.ground, gloss: 0.05, at: [0, y0 - 0.5, 0] }, 48);
  // mesas: hard bright strata over soft dark ones, each step a little out of line
  for (let i = 0, made = 0; made < 40 && i < 300; i++) {
    const a = r() * 6.283, R = 62 + r() * 170, x = Math.cos(a) * R, z = Math.sin(a) * R, w = 6 + r() * 15, h = 10 + r() * 30; if (!free(x, z, w * 1.5)) continue; made++; const n = 4 + Math.floor(r() * 3); let y = -2; k.push([x, 0, z], [0, r() * 6, 0], [1.15, 1, 0.85 + r() * 0.3]);
    for (let j = 0; j < n; j++) { const t = j / n, th = (h + 2) / n, rad = w * (1.25 - t * 0.55) * (j % 2 ? 0.93 : 1.04), sides = 11, soft = j % 2; k.tube([[y, rad * 1.05, rad * 1.05], [y + th * 0.2, rad, rad], [y + th * 0.82, rad * 0.96, rad * 0.96], [y + th, rad * 0.86, rad * 0.86]], { color: soft ? land.soft : ROCK[(made + (j >> 1)) % 3], at: [(r() - 0.5) * w * 0.14, 0, (r() - 0.5) * w * 0.14], rot: [0, r() * 0.5, 0] }, sides, false); y += th; }
    for (let j = 0; j < 5; j++) { const b = r() * 6.283, s = 0.8 + r() * 2.2; k.geo(new THREE.IcosahedronGeometry(s, 0), { color: ROCK[j % 3], at: [Math.cos(b) * w * 1.5, y0 + s * 0.3, Math.sin(b) * w * 1.5], rot: [r() * 3, r() * 3, 0], scale: [1.3, 0.8, 1] }, true); } k.pop();
  }
  // stones, dry bushes, dunes and plates of cracked ground
  for (let i = 0; i < 260; i++) {
    const a = r() * 6.283, R = 21 + r() * r() * 95, x = Math.cos(a) * R, z = Math.sin(a) * R; if (!keep.every(c => Math.hypot(c.x - x, c.z - z) > 21)) continue;
    if (i % 3 === 0) { const s = 0.2 + r() * 0.9; k.geo(new THREE.IcosahedronGeometry(s, 0), { color: ROCK[i % 9 % 3], at: [x, y0 + s * 0.25, z], rot: [r() * 3, r() * 3, 0], scale: [1.4, 0.8, 1] }, true); }
    else if (i % 3 === 1) for (let j = 0; j < 9; j++) { const b = j * 2.4, l = 0.5 + r() * 0.8, o = 0.35 + (j % 3) * 0.25; k.cone(0.07, l, { color: land.plant[j % 3 ? 0 : 1], at: [x + Math.cos(b) * o * 0.5, y0 + l * 0.42, z + Math.sin(b) * o * 0.5], rot: [Math.sin(b) * o, 0, -Math.cos(b) * o] }, 4); }
    else k.cyl(1.4 + r() * 3.4, 0.07, { color: land.dune[i % 2 ? 0 : 1], gloss: 0.1, at: [x, y0 + 0.01, z], rot: [0, r() * 3, 0] }, 7);
  }
  for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283, h = 26 + r() * 40, w = 26 + r() * 20; k.tube([[-4, w * 1.4, w], [h * 0.55, w * 0.75, w * 0.5], [h, w * 0.12, w * 0.1]], { color: land.hill[i % 2], at: [Math.cos(a) * 285, 0, Math.sin(a) * 285], rot: [0, -a + H + r() * 0.4, 0] }, 7, false); }
  for (let i = 0, made = 0; made < 7 && i < 200; i++) { const a = r() * 6.283, R = 58 + r() * 60, x = Math.cos(a) * R, z = Math.sin(a) * R; if (!free(x, z, 9)) continue; made++; tower(k, x, z, 0.9 + r() * 0.6, made); const b = a + 0.16 + r() * 0.1; rampart(k, [x, z], [Math.cos(b) * R, Math.sin(b) * R], 4 + r() * 2, made); }
  const m = new THREE.Mesh(k.build(), mat()); m.receiveShadow = true; g.add(m); const dark = footShade(k.feet, y0 + 0.1, 1.6); if (dark) g.add(dark); return g;
}
