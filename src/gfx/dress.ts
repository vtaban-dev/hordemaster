import * as THREE from 'three';
import type { BuildingType } from '../rules/data';
import type { Rng } from '../rules/rng';
import { label, poster, screen } from './decals';
import type { Kit } from './kit';

/** What the detail passes need to know about a room. */
export interface Look { type: BuildingType; wall: string; paint: string; trim: string; accent: string; light: string; floor: string }
type V3 = [number, number, number];
/** Hangs a decal in the frame the kit is working in. */
type Hang = (m: THREE.Mesh, x: number, y: number, z: number) => void;
const H = Math.PI / 2, WHITE = '#dfe5f2', GREY = '#aab4ce', RUBBER = '#1d2136', RED = '#ff4a3c';
const pick = <T>(r: Rng, a: readonly T[]) => a[Math.floor(r() * a.length)];

/* ---------- small parts ---------- */
/** Cable that sags between two points. */
function cable(k: Kit, a: V3, b: V3, sag: number, r: number, color: string) {
  let p = a; for (let i = 1; i <= 7; i++) { const t = i / 7, q: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t]; k.pipe(p, q, r, { color, gloss: 0.5 }, r, 6); p = q; }
}
function valve(k: Kit, x: number, y: number, z: number, r: number, color: string) { k.geo(new THREE.TorusGeometry(r, r * 0.16, 6, 14), { color, gloss: 1, at: [x, y, z] }); for (let i = 0; i < 3; i++) k.box(r * 1.9, r * 0.16, r * 0.14, { color, at: [x, y, z], rot: [0, 0, i * 1.047] }, 0.01); k.cyl(r * 0.24, r * 0.9, { color: GREY, at: [x, y, z - r * 0.3], rot: [H, 0, 0] }, 8); }
function gauge(k: Kit, x: number, y: number, z: number, r: number, c: string) { k.cyl(r, 0.12, { color: GREY, at: [x, y, z], rot: [H, 0, 0] }, 14); k.cyl(r * 0.8, 0.14, { color: '#f4f0dc', glow: 0.75, at: [x, y, z], rot: [H, 0, 0] }, 14); k.box(r * 0.9, r * 0.1, 0.16, { color: c, at: [x + r * 0.15, y + r * 0.12, z], rot: [0, 0, 0.7] }, 0.005); }
function fan(k: Kit, x: number, y: number, z: number, r: number, t: Look) { k.geo(new THREE.TorusGeometry(r, r * 0.14, 6, 18), { color: GREY, gloss: 1, at: [x, y, z] }); k.cyl(r * 0.98, 0.06, { color: RUBBER, at: [x, y, z - 0.08], rot: [H, 0, 0] }, 16); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.box(r * 0.72, r * 0.34, 0.03, { color: t.trim, at: [x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, z], rot: [0.5 * Math.cos(a), 0.5 * Math.sin(a), a] }, 0.01); } k.cyl(r * 0.24, 0.16, { color: t.paint, at: [x, y, z], rot: [H, 0, 0] }, 10); }
export function barrel(k: Kit, x: number, z: number, color: string, y = 0, band = '#1d2136') { k.tube([[0, 0.31, 0.31], [0.05, 0.35, 0.35], [0.3, 0.34, 0.34], [0.33, 0.37, 0.37], [0.38, 0.34, 0.34], [0.66, 0.34, 0.34], [0.69, 0.37, 0.37], [0.74, 0.34, 0.34], [1, 0.35, 0.35], [1.05, 0.31, 0.31]], { color, gloss: 0.9, at: [x, y, z] }, 14); k.tube([[0.44, 0.349, 0.349], [0.6, 0.349, 0.349]], { color: band, at: [x, y, z] }, 14); k.cyl(0.06, 0.05, { color: GREY, at: [x + 0.16, y + 1.07, z] }, 8); }
function canister(k: Kit, x: number, z: number, color: string, h = 1.5) { k.tube([[0, 0.17, 0.17], [0.06, 0.2, 0.2], [h * 0.82, 0.2, 0.2], [h * 0.95, 0.11, 0.11], [h, 0.06, 0.06]], { color, gloss: 1, at: [x, 0, z] }, 12); k.cyl(0.05, 0.16, { color: GREY, at: [x, h + 0.06, z] }, 8); k.tube([[h * 0.55, 0.206, 0.206], [h * 0.64, 0.206, 0.206]], { color: WHITE, at: [x, 0, z] }, 12); }
function toolbox(k: Kit, x: number, y: number, z: number, a: number, color: string) { k.push([x, y, z], [0, a, 0]); k.box(0.72, 0.3, 0.36, { color, panel: 0.4, at: [0, 0.15, 0] }, 0.04); k.box(0.7, 0.12, 0.34, { color: RUBBER, at: [0, 0.35, 0] }, 0.04, [0.9, 0.6]); k.pipe([-0.2, 0.46, 0], [0.2, 0.46, 0], 0.03, { color: GREY, gloss: 1 }); k.pop(); }
function spool(k: Kit, x: number, z: number, color: string) { k.push([x, 0.45, z], [H, 0, 0.3]); for (const y of [-0.3, 0.3]) k.cyl(0.45, 0.07, { color: '#b98556', at: [0, y, 0] }, 14); k.cyl(0.33, 0.52, { color, gloss: 0.6 }, 14); for (let i = 0; i < 4; i++) k.tube([[-0.02, 0.35, 0.35], [0.02, 0.35, 0.35]], { color: RUBBER, at: [0, -0.18 + i * 0.12, 0] }, 14); k.pop(); }

/* ---------- floor ---------- */
/** Deck patchwork, the grated ring round the centre piece and glowing trenches out to the walls. */
export function dressFloor(k: Kit, t: Look, open: number[], rand: Rng, calm = 1, /** Not where the floor has a pattern of its own to show. */ plates = true) {
  const tint = (q: number) => '#' + new THREE.Color(t.floor).lerp(new THREE.Color(q > 0 ? '#ffffff' : '#0c1024'), Math.abs(q) * calm).getHexString();
  if (plates) for (let i = 0; i < 6; i++) for (const [R, u, w, d, q] of [[7.6, 0, 4.4, 1.7, 0.1], [13.6, -3.6, 3.2, 1.6, -0.14], [13.6, 3.6, 3.2, 1.6, -0.14], [11, 0, 2.6, 2.2, i % 2 ? -0.1 : 0.06]]) { // plates bolted over the deck, square to the walls
    const a = i * Math.PI / 3; k.push([Math.cos(a) * R - Math.sin(a) * u, 0, Math.sin(a) * R + Math.cos(a) * u], [0, -a + H, 0]);
    k.box(w, 0.03, d, { color: tint(q), panel: 0.35 * calm, gloss: 0.7, at: [0, 0.008, 0] }, 0.02); for (const sx of [-1, 1]) for (const sz of [-1, 1]) bolt(k, sx * (w / 2 - 0.12), sz * (d / 2 - 0.12)); if (R === 11 && rand() < 0.5) for (let j = 0; j < 6; j++) k.box(w * 0.6, 0.02, 0.05, { color: t.trim, at: [0, 0.03, -d * 0.3 + j * d * 0.12] }, 0.005); k.pop();
  }
  const R0 = 4.75, R1 = 5.95;
  for (let i = 0; i < 6; i++) { // the ring
    const a = i * Math.PI / 3, L = (R: number) => R * 1.1547; k.push([Math.cos(a) * (R0 + R1) / 2, 0, Math.sin(a) * (R0 + R1) / 2], [0, -a + H, 0]);
    k.box(L(5.3), 0.02, R1 - R0 - 0.16, { color: t.accent, glow: 0.5, at: [0, 0.008, 0] }, 0.005); for (const s of [-1, 1]) k.box(L(s > 0 ? R1 : R0), 0.07, 0.16, { color: t.trim, at: [0, 0.02, s * (R1 - R0) / 2] }, 0.03);
    for (let j = 0; j < 17; j++) k.box(0.15, 0.05, R1 - R0 - 0.1, { color: '#39415f', gloss: 0.9, at: [(j - 8) * 0.34, 0.025, 0] }, 0.015); k.pop();
    const c = a + Math.PI / 6, rc = (R0 + R1) / 2 * 1.1547; k.cyl(0.86, 0.09, { color: t.trim, at: [Math.cos(c) * rc, 0.03, Math.sin(c) * rc] }, 6); k.cyl(0.62, 0.1, { color: t.paint, at: [Math.cos(c) * rc, 0.03, Math.sin(c) * rc] }, 6); k.cyl(0.4, 0.11, { color: t.trim, at: [Math.cos(c) * rc, 0.03, Math.sin(c) * rc] }, 6);
  }
  for (let i = 0; i < 6; i++) { // trenches run to the closed walls
    if (open.includes(i)) continue; const a = i * Math.PI / 3; k.push([Math.cos(a) * 11.2, 0, Math.sin(a) * 11.2], [0, -a + H, 0]);
    k.box(0.62, 0.02, 10.2, { color: t.accent, glow: 0.75, at: [0, 0.012, 0] }, 0.005); for (const s of [-1, 1]) { k.box(0.2, 0.08, 10.3, { color: t.trim, at: [s * 0.4, 0.02, 0] }, 0.03); k.box(0.07, 0.03, 10.2, { color: t.paint, at: [s * 0.62, 0.012, 0] }, 0.01); }
    for (let j = 0; j < 21; j++) if (j % 7 !== 3) k.box(0.66, 0.05, 0.16, { color: '#39415f', gloss: 0.9, at: [0, 0.03, -5 + j * 0.5] }, 0.015); k.pop();
  }
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6, x = Math.cos(a) * 11, z = Math.sin(a) * 11; k.cyl(0.72, 0.05, { color: t.trim, at: [x, 0.012, z] }, 6); k.cyl(0.58, 0.06, { color: '#4a5474', panel: 0.6, at: [x, 0.016, z] }, 6); for (let j = -1; j < 2; j++) k.box(0.7, 0.03, 0.07, { color: t.paint, at: [x + j * 0.02, 0.05, z + j * 0.22], rot: [0, 0.4, 0] }, 0.01); }
}

/* ---------- walls: +Z looks into the room, X runs along the wall, the face is at z = 0 ---------- */
/** Shared by every closed wall: service lines, sagging cables, meters and warning plates. */
export function dressWall(k: Kit, t: Look, rand: Rng, hang: Hang) {
  for (const s of [-1, 1]) {
    const x = s * 5.3; k.box(2.3, 0.7, 0.34, { color: t.trim, panel: 0.6, at: [x, 4.95, 0.16] }, 0.1); for (let i = 0; i < 5; i++) k.box(0.22, 0.16, 0.1, { color: [t.accent, RED, '#ffc83c', '#4fe08a', t.accent][(i + (s > 0 ? 2 : 0)) % 5], glow: 1.3, at: [x - 0.8 + i * 0.4, 5, 0.34] }, 0.02);
    if (rand() < 0.5) { fan(k, x, 3.6, 0.34, 0.62, t); gauge(k, x + s * 0.98, 4.05, 0.28, 0.17, RED); gauge(k, x + s * 0.98, 3.6, 0.28, 0.17, RED); } else { k.box(1.5, 1.15, 0.3, { color: WHITE, panel: 0.7, at: [x, 3.72, 0.24] }, 0.1); k.box(1.2, 0.16, 0.34, { color: t.accent, glow: 1.2, at: [x, 4.1, 0.26] }, 0.02); valve(k, x - 0.36, 3.6, 0.52, 0.24, RED); valve(k, x + 0.36, 3.6, 0.52, 0.24, t.paint); }
    k.pipe([s * 3.05, 0.9, 0.42], [s * 3.05, 6.1, 0.42], 0.11, { color: t.paint, gloss: 1 }); k.pipe([s * 2.78 - s * 0.5, 5.15, 0.4], [s * 7.6, 5.42, 0.62], 0.06, { color: GREY, gloss: 1 }); for (const y of [1.7, 3.2, 4.7]) k.cyl(0.16, 0.14, { color: t.trim, at: [s * 3.05, y, 0.42] }, 10);
    cable(k, [s * 3.5, 5.75, 0.75], [s * 7.1, 5.75, 0.75], 0.55 + rand() * 0.4, 0.045, RUBBER); cable(k, [s * 3.5, 5.7, 0.8], [s * 7.1, 5.7, 0.8], 0.3 + rand() * 0.3, 0.035, t.paint); k.box(0.5, 0.62, 0.3, { color: t.wall, panel: 0.6, at: [s * 8.2, 2, 0.2] }, 0.06); k.box(0.3, 0.06, 0.08, { color: '#4fe08a', glow: 1.6, at: [s * 8.2, 2.18, 0.37] }, 0.01); k.pipe([s * 8.2, 2.3, 0.2], [s * 8.2, 5.8, 0.2], 0.05, { color: RUBBER });
  }
  hang(label(pick(rand, ['CAUTION', 'NO SMOKING', 'KEEP CLEAR', 'MIND THE MUTANTS', 'DO NOT FEED']), 0.2, t.trim, 1), -5.3, 2.12, 0.31); hang(label(pick(rand, ['SECTOR 7', 'PUMP 02', 'LINE B', 'HIGH VOLTAGE', 'WASH HANDS']), 0.2, t.trim, 1), 5.3, 2.12, 0.31);
}
/** The two pieces of wall beside a gate. */
export function dressGate(k: Kit, t: Look, rand: Rng, hang: Hang) {
  for (const s of [-1, 1]) {
    k.box(4.6, 0.9, 0.6, { color: t.trim, panel: 0.8, at: [s * 6, 0.45, 0.2] }, 0.14); k.box(4.4, 0.07, 0.1, { color: t.accent, glow: 1.5, at: [s * 6, 0.95, 0.4] }, 0.02); k.box(0.6, 5.9, 0.7, { color: t.trim, panel: 0.5, at: [s * 7.7, 2.95, 0.2] }, 0.16); k.box(0.8, 0.8, 0.95, { color: WHITE, at: [s * 7.7, 5.2, 0.25] }, 0.18, 0.8);
    k.box(3.2, 3.1, 0.3, { color: t.wall, panel: 1, at: [s * 5.6, 3, 0.05] }, 0.24); k.box(3.2, 0.55, 0.38, { color: t.paint, panel: 0.5, at: [s * 5.6, 1.75, 0.08] }, 0.08); k.box(3.3, 0.2, 0.5, { color: t.trim, at: [s * 5.6, 4.65, 0.12] }, 0.06);
    if (s > 0) { k.box(1.5, 1.1, 0.3, { color: t.trim, at: [4.95, 3.35, 0.25], rot: [0.1, 0, 0] }, 0.1); hang(screen(1.28, 0.88, t.accent, Math.floor(rand() * 4)), 4.95, 3.35, 0.43); k.box(1, 0.4, 0.55, { color: t.trim, panel: 0.4, at: [4.95, 2.45, 0.35] }, 0.08); for (let i = 0; i < 4; i++) k.box(0.13, 0.05, 0.13, { color: [RED, '#ffc83c', '#4fe08a', t.accent][i], glow: 1.4, at: [4.62 + i * 0.22, 2.67, 0.45] }, 0.02); fan(k, 6.5, 3.4, 0.3, 0.52, t); }
    else { for (let i = 0; i < 3; i++) { k.cyl(0.2, 2.5, { color: i === 1 ? t.paint : GREY, at: [-4.6 - i * 0.55, 3.2, 0.36] }, 12); for (const y of [2.2, 4.1]) k.cyl(0.26, 0.16, { color: t.trim, at: [-4.6 - i * 0.55, y, 0.36] }, 12); } valve(k, -5.15, 3, 0.68, 0.25, RED); gauge(k, -6.6, 3.7, 0.3, 0.24, RED); gauge(k, -6.6, 3.1, 0.3, 0.24, RED); }
    k.pipe([s * 3.4, 5.35, 0.35], [s * 9, 5.35, 0.35], 0.12, { color: GREY, gloss: 1 }); cable(k, [s * 3.8, 5.25, 0.5], [s * 7.6, 5.4, 0.6], 0.5, 0.045, RUBBER);
  }
  k.box(3.4, 0.9, 0.5, { color: t.paint, panel: 0.5, at: [0, 5.65, 0.35] }, 0.16); hang(label(pick(rand, ['EXIT', 'GATE', 'MIND YOUR HEAD']), 0.62, t.trim, 1), 0, 5.62, 0.63); for (const s of [-1, 1]) { k.ball(0.2, { color: RED, glow: 2, at: [s * 2.1, 5.6, 0.45] }, 10, 7); k.cyl(0.26, 0.12, { color: t.trim, at: [s * 2.1, 5.6, 0.3], rot: [H, 0, 0] }, 10); }
}
/** The bay that says what this room is for. Fills x -3..3, y 1.2..5. */
export function trade(k: Kit, t: Look, rand: Rng, hang: Hang) {
  k.box(6, 3.7, 0.3, { color: t.trim, panel: 0.8, at: [0, 3, 0.05] }, 0.3);
  switch (t.type) {
    case 'forge': // a ladle pouring into a mould
      k.box(4.8, 2.9, 0.2, { color: '#2a2436', panel: 1, at: [0, 3, 0.18] }, 0.2); k.push([-0.7, 4.1, 0.95], [0, 0, -0.5]); k.tube([[-0.6, 0.5, 0.5], [-0.4, 0.68, 0.62], [0.5, 0.82, 0.74], [0.6, 0.74, 0.66]], { color: '#3b4262', panel: 0.6, gloss: 0.9 }, 12, false); k.cyl(0.64, 0.06, { color: '#ffb32e', glow: 2.3, at: [0, 0.6, 0] }, 12); k.cyl(0.84, 0.16, { color: t.paint, at: [0, 0.2, 0] }, 12); k.pop();
      k.pipe([0.06, 4.2, 0.95], [0.14, 1.75, 0.95], 0.1, { color: '#ffd23c', glow: 2.6 }, 0.14); k.box(2.6, 0.7, 1.1, { color: '#3b4262', panel: 0.6, at: [0.4, 1.35, 0.8] }, 0.12); k.box(2.2, 0.08, 0.7, { color: '#ff8a1e', glow: 2.1, at: [0.4, 1.71, 0.8] }, 0.02); for (let i = 0; i < 3; i++) k.box(0.62, 0.26, 0.36, { color: ['#ff6a1e', '#e8902e', GREY][i], glow: i ? 0 : 1.2, gloss: 1, at: [2.1 + (i % 2) * 0.1, 1.2 + i * 0.28, 0.6] }, 0.05, 0.8); for (const x of [-1.6, 0.2]) k.pipe([x, 5, 0.95], [x, 4.4, 0.95], 0.06, { color: GREY }); break;
    case 'chem': // stills and coloured flasks
      for (let i = 0; i < 4; i++) { const x = -2.1 + i * 1.4, c = ['#6dff3e', '#3ee8ff', '#ffd23c', '#c86bff'][i]; k.cyl(0.46, 2.2, { color: c, glow: 1, at: [x, 3, 0.55] }, 14); for (const y of [1.8, 4.2]) k.cyl(0.56, 0.3, { color: GREY, at: [x, y, 0.55] }, 14); for (let j = 0; j < 4; j++) k.ball(0.07 + (j % 2) * 0.05, { color: '#ffffff', glow: 1.2, at: [x + (rand() - 0.5) * 0.5, 2.3 + j * 0.45, 1] }, 6, 5); k.pipe([x, 4.3, 0.55], [x + 0.7, 4.9, 0.55], 0.08, { color: t.paint, gloss: 1 }); } k.pipe([-2.8, 1.45, 0.75], [2.8, 1.45, 0.75], 0.14, { color: GREY, gloss: 1 }); break;
    case 'mineral': { // crystals breaking through the plates
      for (let i = 0; i < 8; i++) { const a = i * 0.8; k.geo(new THREE.IcosahedronGeometry(0.65 + rand() * 0.4, 0), { color: '#3d4a78', at: [Math.cos(a) * 1.7, 2.7 + Math.sin(a) * 1, 0.25], rot: [rand() * 3, rand() * 3, 0] }, true); }
      for (let i = 0; i < 13; i++) { const a = i * 2.4, r = i / 13, l = 1.9 - r * 1, w = 0.3 - r * 0.12; k.tube([[0, w * 0.7, w * 0.7], [l * 0.7, w, w], [l, 0.02, 0.02]], { color: i % 3 ? '#38b4f4' : '#a6ecff', glow: i % 3 ? 0.9 : 1.4, at: [Math.cos(a) * r * 1.8, 2.7 + Math.sin(a) * r * 1.1, 0.2], rot: [H - Math.sin(a) * r * 0.9, 0, -Math.cos(a) * r * 0.9] }, 6, false); } break; }
    case 'junk': // sorted scrap behind bars
      for (let i = 0; i < 26; i++) k.box(0.4 + rand() * 0.7, 0.25 + rand() * 0.5, 0.4 + rand() * 0.4, { color: pick(rand, ['#f0641a', '#7a86a4', '#2f8fd8', '#ffb000', WHITE, '#8a5a3c']), panel: 0.5, at: [-2.3 + rand() * 4.6, 1.5 + rand() * 1.9 * (1 - i / 40), 0.45], rot: [rand(), rand() * 3, rand()] }, 0.06); for (let i = 0; i < 9; i++) k.pipe([-2.6 + i * 0.65, 1.2, 0.95], [-2.6 + i * 0.65, 4.6, 0.95], 0.05, { color: GREY, gloss: 1 }); for (const y of [1.3, 3, 4.6]) k.box(5.6, 0.14, 0.14, { color: t.paint, at: [0, y, 0.95] }, 0.03); break;
    case 'hq': // the war wall
      k.box(4.9, 3, 0.24, { color: '#101730', at: [0, 3.1, 0.24] }, 0.1); hang(screen(4.5, 2.6, '#38c4ff', 0), 0, 3.1, 0.38); for (const s of [-1, 1]) { k.box(0.26, 3.2, 0.5, { color: WHITE, at: [s * 2.62, 3.1, 0.3] }, 0.08); k.box(0.1, 2.7, 0.1, { color: '#ffb02e', glow: 1.4, at: [s * 2.62, 3.1, 0.58] }, 0.02); } break;
    case 'silo': case 'armory': // racks
      for (let y = 0; y < 3; y++) { k.box(5.4, 0.12, 0.8, { color: GREY, at: [0, 1.5 + y * 1.12, 0.55] }, 0.03); for (let i = 0; i < 6; i++) { const x = -2.3 + i * 0.92; if (rand() < 0.12) continue; if (t.type === 'silo') k.box(0.7, 0.66, 0.6, { color: pick(rand, [t.paint, WHITE, '#56628a', RED]), panel: 0.7, at: [x, 1.9 + y * 1.12, 0.55] }, 0.06); else { k.box(0.62, 0.2, 0.3, { color: pick(rand, ['#3a425e', t.paint, RED]), at: [x, 1.86 + y * 1.12, 0.62], rot: [0, 0, 0.2] }, 0.04); k.pipe([x + 0.2, 1.93 + y * 1.12, 0.62], [x + 0.62, 2.02 + y * 1.12, 0.62], 0.05, { color: GREY, gloss: 1 }); k.box(0.12, 0.3, 0.16, { color: RUBBER, at: [x - 0.1, 1.72 + y * 1.12, 0.62] }, 0.02); } } } for (const x of [-2.75, 0, 2.75]) k.box(0.14, 3.5, 0.85, { color: t.trim, at: [x, 3, 0.55] }, 0.03); break;
    case 'lab': case 'mutantlab': { // specimens
      const c = t.type === 'lab' ? '#b98bff' : '#2ee8a0'; for (const x of [-1.9, 0, 1.9]) { k.cyl(0.7, 2.6, { color: c, glow: 0.8, at: [x, 3, 0.4] }, 16); k.ball(0.26, { color: '#15382f', glow: 0.35, at: [x, 3.6, 0.95] }, 10, 7); k.bulge([x, 3.5, 0.95], [x + 0.1, 2.3, 0.95], 0.3, { color: '#15382f', glow: 0.35 }); for (const s of [-1, 1]) k.bulge([x + s * 0.2, 3.3, 0.98], [x + s * 0.34, 2.6, 1], 0.09, { color: '#15382f', glow: 0.35 }); for (const y of [1.6, 4.4]) k.cyl(0.82, 0.35, { color: GREY, at: [x, y, 0.4] }, 16); k.box(0.5, 0.2, 0.1, { color: RED, glow: 1.4, at: [x, 1.6, 1.22] }, 0.02); } break; }
    default: // workshop: tools on a board
      k.box(5.3, 2.6, 0.14, { color: '#b98556', gloss: 0.3, at: [0, 3.3, 0.22] }, 0.06); for (let i = 0; i < 9; i++) { const x = -2.2 + i * 0.55, a = (rand() - 0.5) * 0.3; k.push([x, 3.4 + (i % 2) * 0.4, 0.36], [0, 0, a]); k.box(0.1, 0.95, 0.07, { color: i % 3 ? GREY : RUBBER }, 0.02); if (i % 3 === 0) k.box(0.42, 0.22, 0.14, { color: RED, at: [0, 0.42, 0] }, 0.03); else if (i % 3 === 1) { k.geo(new THREE.TorusGeometry(0.13, 0.05, 6, 10), { color: GREY, gloss: 1, at: [0, 0.52, 0] }); } else k.cone(0.12, 0.3, { color: t.paint, at: [0, 0.55, 0] }, 6); k.pop(); } k.box(5.3, 0.16, 0.9, { color: GREY, at: [0, 1.75, 0.5] }, 0.04); toolbox(k, -1.6, 1.83, 0.5, 0.1, RED); toolbox(k, 1.3, 1.83, 0.5, -0.2, t.paint); k.box(0.5, 0.4, 0.4, { color: '#56628a', at: [0.1, 2.02, 0.5] }, 0.05);
  }
  for (const s of [-1, 1]) k.box(0.3, 3.9, 0.6, { color: t.paint, panel: 0.3, at: [s * 3.02, 3, 0.2] }, 0.1); k.box(6.3, 0.3, 0.7, { color: t.trim, at: [0, 4.95, 0.25] }, 0.08);
}

/** A knot of loose gear, about 1.7 x 1 m, centred on the frame origin. */
export function clutter(k: Kit, t: Look, rand: Rng) {
  const c = [t.paint, '#2f8fd8', RED, WHITE, '#56628a']; k.box(1.9, 0.12, 1.15, { color: '#8a6a48', gloss: 0.2, at: [0, 0.06, 0] }, 0.03); for (let i = 0; i < 5; i++) k.box(0.28, 0.05, 1.12, { color: '#b08a5c', gloss: 0.2, at: [-0.76 + i * 0.38, 0.14, 0] }, 0.01);
  k.push([0, 0.16, 0]); switch (Math.floor(rand() * 4)) {
    case 0: for (const [x, z, y] of [[-0.45, -0.1, 0], [0.32, -0.16, 0], [-0.05, 0.2, 1.06]] as const) barrel(k, x, z, pick(rand, c), y); break;
    case 1: for (let i = 0; i < 4; i++) canister(k, -0.62 + i * 0.42, -0.12 + (i % 2) * 0.16, pick(rand, c), 1.3 + rand() * 0.3); k.box(1.8, 0.08, 0.1, { color: RUBBER, at: [0, 0.8, 0.14] }, 0.02); break;
    case 2: spool(k, -0.45, 0, t.paint); k.box(0.7, 0.55, 0.65, { color: '#56628a', panel: 0.8, at: [0.45, 0.28, 0] }, 0.06); toolbox(k, 0.45, 0.55, 0, 0.4, RED); break;
    default: k.box(0.85, 0.7, 0.8, { color: WHITE, panel: 1, at: [-0.4, 0.35, 0] }, 0.07); k.box(0.75, 0.6, 0.7, { color: t.paint, panel: 1, at: [0.45, 0.3, 0.02], rot: [0, 0.2, 0] }, 0.07); k.box(0.7, 0.55, 0.65, { color: '#56628a', panel: 1, at: [-0.1, 0.98, 0], rot: [0, 0.5, 0] }, 0.07); k.box(0.3, 0.08, 0.72, { color: t.accent, glow: 1.4, at: [-0.4, 0.4, 0.06] }, 0.02);
  } k.pop();
}

/** Ducts, fans, a gantry and hanging lines under the dome. */
export function dressCeiling(k: Kit, t: Look, rand: Rng) {
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, b = a + Math.PI / 3, P = (R: number, y: number, c: number): V3 => [Math.cos(c) * R, y, Math.sin(c) * R], c0 = a - Math.PI / 6, c1 = a + Math.PI / 6;
    k.pipe(P(13.4, 8.7, c0), P(13.4, 8.7, c1), 0.42, { color: i % 2 ? GREY : t.wall, gloss: 0.9 }, 0.42, 10); k.pipe(P(11.9, 9.5, c0), P(11.9, 9.5, c1), 0.16, { color: t.paint, gloss: 1 }); k.ball(0.55, { color: t.trim, at: P(13.4, 8.7, c0) }, 10, 8); for (const f of [0.25, 0.75]) { const q = c0 + (c1 - c0) * f; k.cyl(0.52, 0.2, { color: t.trim, at: [Math.cos(q) * 12.1, 8.7, Math.sin(q) * 12.1], rot: [H, 0, -(a + H)] }, 10); }
    // a glowing vent set in every dome face
    k.push(P(12.2, 9.95, a), [0, -a - H, 0]); k.push([0, 0, 0], [0.62, 0, 0]); k.box(4.6, 2.2, 0.3, { color: t.wall, panel: 1 }, 0.25); k.box(3.6, 1.4, 0.36, { color: t.accent, glow: 0.7 }, 0.1); for (let j = 0; j < 7; j++) k.box(0.2, 1.6, 0.5, { color: t.trim, at: [-1.5 + j * 0.5, 0, 0.02] }, 0.04); k.pop(); k.pop();
    cable(k, P(12, 9.3, a + 0.2), P(9.8, 8.9, b - 0.3), 0.9 + rand() * 0.9, 0.05, RUBBER); cable(k, P(9.6, 10.4, a + 0.1), P(7.2, 9.9, b), 0.7 + rand(), 0.045, i % 2 ? RUBBER : t.paint);
  }
}

/** Landing pad gear. Returns the footprints that need a collider: x, z, rotation, half width, half depth, height. */
export function dressPad(k: Kit, t: Look, open: number[], rand: Rng, fenceOnly = false, /** Not where the deck has a pattern of its own to show. */ plates = true): [number, number, number, number, number, number][] {
  const out: [number, number, number, number, number, number][] = [], place = (x: number, z: number, rot: number, w: number, d: number, h: number, f: () => void) => { k.push([x, 0, z], [0, rot, 0]); f(); k.pop(); out.push([x, z, rot, w, d, h]); };
  for (let i = 0; i < 6; i++) { // wall: buttresses, panels, rail, lamps
    const a = i * Math.PI / 3; if (open.includes(i)) continue; k.push([Math.cos(a) * 17, 0, Math.sin(a) * 17], [0, -a - H, 0]);
    k.box(18.6, 0.5, 0.6, { color: t.trim, panel: 0.6, at: [0, 0.25, 0.2] }, 0.12); k.pipe([-9, 2.95, -0.4], [9, 2.95, -0.4], 0.07, { color: t.paint, gloss: 1 }); for (let j = -3; j <= 3; j++) { const x = j * 2.9; k.box(0.55, 2.6, 0.8, { color: t.trim, panel: 0.5, at: [x, 1.3, 0.15] }, 0.16, [0.9, 0.7]); k.pipe([x, 2.4, -0.4], [x, 2.95, -0.4], 0.05, { color: GREY }); k.box(0.16, 0.5, 0.1, { color: t.accent, glow: 1.7, at: [x, 1.9, 0.52] }, 0.03); if (j < 3) { const c = (j + i + 6) % 3; k.box(1.9, 1.15, 0.24, { color: [t.wall, t.paint, WHITE][c], panel: 0.8, at: [x + 1.45, 1.28, 0.08] }, 0.16); if (c === 0) for (let q = 0; q < 4; q++) k.box(1.3, 0.09, 0.16, { color: t.trim, at: [x + 1.45, 0.95 + q * 0.2, 0.2], rot: [0.5, 0, 0] }, 0.02); } } k.pop();
  }
  for (let i = 0; i < 6; i++) { // light masts in the corners
    const a = i * Math.PI / 3 + H / 3, x = Math.cos(a) * 17.6, z = Math.sin(a) * 17.6; place(x, z, -a - H, 0.7, 0.7, 7, () => { k.box(1.5, 0.7, 1.5, { color: t.trim, panel: 0.6, at: [0, 0.35, 0] }, 0.2, 0.8); k.pipe([0, 0.6, 0], [0, 7.6, 0], 0.2, { color: GREY, gloss: 1 }, 0.13, 10); k.pipe([0, 5.2, 0], [0, 7.4, 1.3], 0.08, { color: t.trim }); k.box(2.4, 0.9, 0.4, { color: t.trim, at: [0, 7.6, 1.4], rot: [0.55, 0, 0] }, 0.1); for (const s of [-1, 0, 1]) k.box(0.62, 0.62, 0.1, { color: '#fff2d8', glow: 1.7, at: [s * 0.74, 7.55, 1.62], rot: [0.55, 0, 0] }, 0.06); k.ball(0.13, { color: RED, glow: 2.4, at: [0, 7.8, 0] }, 8, 6); });
  }
  if (fenceOnly) return out;
  place(-3.5, 12.4, 0.35, 2.7, 1.1, 2.4, () => { // fuel bowser
    k.box(5.2, 0.5, 2, { color: t.trim, panel: 0.6, at: [0, 0.72, 0] }, 0.12); k.push([0.5, 1.75, 0], [0, 0, H]); k.tube([[-2, 0.6, 0.6], [-1.8, 0.88, 0.88], [1.8, 0.88, 0.88], [2, 0.6, 0.6]], { color: WHITE, panel: 0.7, gloss: 1 }, 14); for (const y of [-1.2, 0, 1.2]) k.tube([[y - 0.12, 0.92, 0.92], [y + 0.12, 0.92, 0.92]], { color: t.paint, gloss: 1 }, 14); k.pop(); k.box(1.1, 1.5, 1.9, { color: t.paint, panel: 0.6, at: [-2.1, 1.6, 0] }, 0.25, [0.8, 0.9]); k.box(0.1, 0.6, 1.4, { color: '#4fc3ff', glow: 0.8, at: [-2.58, 1.9, 0], rot: [0, 0, -0.14] }, 0.05); for (const x of [-1.9, 0.6, 1.8]) for (const s of [-1, 1]) { k.cyl(0.46, 0.4, { color: RUBBER, at: [x, 0.46, s * 0.95], rot: [H, 0, 0] }, 14); k.cyl(0.2, 0.44, { color: GREY, at: [x, 0.46, s * 0.95], rot: [H, 0, 0] }, 8); } valve(k, 2.72, 1.3, 0.4, 0.2, RED);
  }); cable(k, [-3, 0.5, 11.2], [-6.3, 2.2, 2.6], 1.1, 0.09, RUBBER);
  place(-1.5, -12.6, -0.25, 1.9, 1.3, 3, () => { // ground control
    k.box(3.6, 1.5, 2.4, { color: '#56628a', panel: 1, at: [0, 0.75, 0] }, 0.25, 0.94); k.box(3.2, 1, 2.1, { color: WHITE, panel: 0.8, at: [0, 2, 0] }, 0.25, 0.85); k.box(2.8, 0.55, 0.12, { color: '#6fd6ff', glow: 1, at: [0, 2.05, 1], rot: [-0.15, 0, 0] }, 0.05); k.box(3.6, 0.2, 2.5, { color: t.paint, at: [0, 2.6, 0] }, 0.08); k.pipe([-1, 2.7, 0], [-1, 4.4, 0], 0.09, { color: GREY }); k.push([-1, 4.6, 0.2], [0.9, 0.4, 0]); k.tube([[-0.25, 0.1, 0.1], [0, 0.6, 0.6], [0.25, 0.95, 0.95]], { color: WHITE, gloss: 1 }, 16); k.pipe([0, 0, 0], [0, 0.8, 0], 0.04, { color: t.trim }); k.ball(0.1, { color: RED, glow: 2, at: [0, 0.85, 0] }, 8, 6); k.pop(); k.pipe([1.1, 2.7, -0.4], [1.1, 5.4, -0.4], 0.04, { color: t.trim });
  });
  for (const [x, z, r] of [[-12, 8.6, 0.4], [11.8, -7.2, -0.5], [2.6, 14.2, 0.1], [-11.4, -9.4, 0.9]] as const) place(x, z, r, 0.95, 0.6, 1.4, () => clutter(k, t, rand));
  if (plates) for (let i = 0; i < 30; i++) { const a = rand() * 6.283, R = 4 + rand() * 11, x = Math.cos(a) * R, z = Math.sin(a) * R, w = 1.2 + rand() * 2.2, d = 0.9 + rand() * 1.4; if (Math.hypot(x - 6, z) < 4) continue; k.push([x, 0, z], [0, Math.floor(rand() * 6) * H / 3, 0]); k.box(w, 0.03, d, { color: rand() < 0.5 ? '#7a86a6' : '#525c78', panel: 0.35, gloss: 0.4, at: [0, 0.006 + i * 0.0004, 0] }, 0.02); for (const sx of [-1, 1]) for (const sz of [-1, 1]) bolt(k, sx * (w / 2 - 0.12), sz * (d / 2 - 0.12)); k.pop(); }
  return out;
}
const bolt = (k: Kit, x: number, z: number) => k.cyl(0.032, 0.012, { color: '#39415f', gloss: 0.3, at: [x, 0.026, z] }, 6);

/* ---------- lived-in ---------- */
/** Paint, posters and scratches on a closed wall. */
export function scrawl(k: Kit, t: Look, rand: Rng, hang: Hang) {
  for (const s of [-1, 1]) { const m = Math.floor(rand() * 4), x = s * 7.12, y = 2.3; k.box(0.5, 0.74, 0.02, { color: m % 2 ? '#f0e2bc' : '#ffcf5a', gloss: 0.05, at: [x, y, 0.6], rot: [0, 0, (rand() - 0.5) * 0.16] }, 0.005); hang(poster(0.46, m % 2 ? '#a8261e' : '#1d2136', m), x, y, 0.63); }
}
/** A walkway over a wall with rails, brackets, a ladder and forgotten cargo. */
export function gantry(k: Kit, t: Look, rand: Rng) {
  const y = 5.55, w = 12.6; k.box(w, 0.14, 1.5, { color: '#39415f', panel: 1, gloss: 0.8, at: [0, y, 1.15] }, 0.04); for (const z of [0.42, 1.9]) k.box(w, 0.26, 0.12, { color: t.paint, at: [0, y, z] }, 0.03);
  for (let i = 0; i <= 8; i++) { const x = -w / 2 + 0.1 + i * (w - 0.2) / 8; k.pipe([x, y, 1.86], [x, y + 1.05, 1.86], 0.045, { color: GREY, gloss: 1 }); if (i % 2 === 0) { k.pipe([x, y - 0.05, 1.8], [x, y - 1.15, 0.3], 0.07, { color: t.trim }); k.box(0.3, 0.4, 0.2, { color: t.trim, at: [x, y - 1.15, 0.28] }, 0.05); } }
  for (const h of [0.55, 1.05]) k.pipe([-w / 2, y + h, 1.86], [w / 2, y + h, 1.86], 0.05, { color: h > 1 ? t.paint : GREY, gloss: 1 }); const lx = pick(rand, [-1, 1]) * 4.05; for (const s of [-1, 1]) k.pipe([lx + s * 0.25, 0.1, 1.98], [lx + s * 0.25, y + 1, 1.98], 0.045, { color: t.paint, gloss: 1 }); for (let i = 0; i < 15; i++) k.pipe([lx - 0.25, 0.4 + i * 0.36, 1.98], [lx + 0.25, 0.4 + i * 0.36, 1.98], 0.03, { color: GREY });
  k.push([-lx * 0.7, y + 0.07, 1.05]); clutter(k, t, rand); k.pop(); barrel(k, -lx * 0.2, 1, t.paint, y + 0.07); for (let i = 0; i < 3; i++) k.box(0.5, 0.06, 0.05, { color: t.light, glow: 1.5, at: [-4 + i * 4, y - 0.12, 1.2] }, 0.01); cable(k, [-w / 2, y, 1.95], [-w / 6, y, 1.95], 0.7, 0.04, RUBBER); cable(k, [w / 6, y, 1.95], [w / 2, y, 1.95], 0.5, 0.04, RUBBER);
}
/** Crane hooks with cargo, over the lanes but out of reach. */
export function hoist(k: Kit, t: Look, rand: Rng, a: number) {
  const x = Math.cos(a) * 11.2, z = Math.sin(a) * 11.2; k.push([x, 1.1, z], [0, -a + H, 0]); k.box(1.5, 0.5, 1, { color: t.paint, panel: 0.7, at: [0, 8.2, 0] }, 0.12); k.pipe([-0.3, 8.1, 0], [-0.3, 7, 0], 0.03, { color: RUBBER }); k.pipe([0.3, 8.1, 0], [0.3, 7, 0], 0.03, { color: RUBBER }); k.box(0.7, 0.45, 0.4, { color: t.paint, at: [0, 6.95, 0] }, 0.1);
  for (let i = 0; i < 6; i++) k.geo(new THREE.TorusGeometry(0.1, 0.03, 5, 8), { color: GREY, gloss: 1, at: [0, 6.62 - i * 0.14, 0], rot: [0, i % 2 ? H : 0, 0] });
  if (rand() < 0.6) { for (const s of [-1, 1]) for (const q of [-1, 1]) k.pipe([0, 5.8, 0], [s * 0.6, 5.2, q * 0.4], 0.025, { color: RUBBER }); k.box(1.5, 1, 1.05, { color: pick(rand, [WHITE, '#56628a', RED]), panel: 1, at: [0, 4.7, 0] }, 0.08); for (const s of [-1, 1]) k.box(0.14, 1.06, 1.1, { color: t.trim, at: [s * 0.45, 4.7, 0] }, 0.03); } else { k.cyl(0.42, 0.24, { color: t.trim, at: [0, 5.7, 0] }, 10); for (let i = 0; i < 4; i++) { const b = i * H; k.pipe([Math.cos(b) * 0.35, 5.65, Math.sin(b) * 0.35], [Math.cos(b) * 0.85, 5.1, Math.sin(b) * 0.85], 0.09, { color: GREY, gloss: 1 }); k.pipe([Math.cos(b) * 0.85, 5.1, Math.sin(b) * 0.85], [Math.cos(b) * 0.5, 4.5, Math.sin(b) * 0.5], 0.11, { color: t.paint, gloss: 1 }, 0.03); } } k.pop();
}
/** Cables over the deck, shell cases, bolts, paper and scrap. All flat enough to walk over. */
export function litter(k: Kit, t: Look, rand: Rng) {
  for (let i = 0; i < 2; i++) { let a = rand() * 6.283, x = Math.cos(a) * 14.4, z = Math.sin(a) * 14.4, h = a + Math.PI + (rand() - 0.5); const c = i % 3 ? RUBBER : pick(rand, [t.paint, RED]); for (let j = 0; j < 12; j++) { h += (rand() - 0.5) * 0.9; const nx = x + Math.cos(h) * 0.75, nz = z + Math.sin(h) * 0.75; if (Math.hypot(nx, nz) > 15 || Math.hypot(nx, nz) < 6.6) break; k.pipe([x, 0.05, z], [nx, 0.05, nz], 0.055, { color: c, gloss: 0.5 }, 0.055, 6); x = nx; z = nz; } k.box(0.34, 0.16, 0.24, { color: t.trim, at: [x, 0.08, z], rot: [0, h, 0] }, 0.04); }
  for (let i = 0; i < 30; i++) { const a = rand() * 6.283, R = 12 + rand() * 3, at: V3 = [Math.cos(a) * R, 0.035, Math.sin(a) * R], rot: V3 = [0, rand() * 6, 0], q = i % 6; if (q < 2) k.cyl(0.022, 0.11, { color: '#e8a83c', gloss: 1, at, rot: [H, 0, rand() * 6] }, 6); else if (q === 2) k.box(0.24, 0.006, 0.32, { color: '#efe4c4', gloss: 0.05, at, rot }, 0.002); else if (q === 3) k.box(0.2 + rand() * 0.35, 0.05, 0.1 + rand() * 0.2, { color: pick(rand, ['#7a86a4', '#8a5a3c', t.paint]), panel: 0.4, at, rot }, 0.015); else if (q === 4) k.geo(new THREE.TorusGeometry(0.07, 0.025, 5, 8), { color: GREY, gloss: 1, at, rot: [H, 0, 0] }); else k.cyl(0.055, 0.15, { color: pick(rand, [RED, '#2f8fd8', '#4fe08a']), gloss: 1, at: [at[0], 0.06, at[2]], rot: [H, 0, rand() * 6] }, 8); }
}
/** Cover that belongs to the trade of the room. Footprint 2.8 x 1.5; returns its height. */
export function feature(k: Kit, t: Look, rand: Rng): number {
  const base = (w = 2.8, d = 1.5) => { k.box(w, 0.24, d, { color: t.trim, panel: 0.4, at: [0, 0.12, 0] }, 0.08); for (const s of [-1, 1]) k.box(0.2, 0.26, d + 0.04, { color: t.paint, at: [s * (w / 2 - 0.24), 0.13, 0] }, 0.04); };
  switch (t.type) {
    case 'forge': base(); for (let y = 0; y < 4; y++) for (let i = 0; i < 4 - (y >> 1); i++) { const hot = rand() < 0.3, side = y % 2; k.box(side ? 1.25 : 0.6, 0.25, side ? 0.5 : 1.2, { color: hot ? '#ff7a1e' : pick(rand, [GREY, '#e8902e', '#c8d0e4']), glow: hot ? 1.3 : 0, gloss: 1, at: side ? [-0.65 + (i % 2) * 1.3, 0.38 + y * 0.27, -0.32 + (i >> 1) * 0.62] : [-0.98 + i * 0.66, 0.38 + y * 0.27, 0] }, 0.07, 0.84); } return 1.35;
    case 'chem': base(); for (const x of [-0.75, 0.75]) { k.tube([[0.24, 0.62, 0.62], [0.4, 0.68, 0.68], [0.7, 0.68, 0.68]], { color: GREY, panel: 0.4, at: [x, 0, 0] }, 14); k.cyl(0.58, 0.9, { color: '#54f02e', glow: 1.1, at: [x, 1.12, 0] }, 14); k.tube([[1.5, 0.68, 0.68], [1.75, 0.66, 0.66], [2, 0.3, 0.3]], { color: t.paint, gloss: 1, at: [x, 0, 0] }, 14); for (let i = 0; i < 4; i++) { const a = i * H + 0.7; k.box(0.1, 0.95, 0.12, { color: t.trim, at: [x + Math.cos(a) * 0.62, 1.12, Math.sin(a) * 0.62], rot: [0, -a, 0] }, 0.02); } } k.pipe([-0.75, 2, 0], [0.75, 2, 0], 0.12, { color: GREY, gloss: 1 }); valve(k, 0, 2.05, 0.2, 0.22, RED); return 2.05;
    case 'mineral': k.box(2.7, 0.7, 1.4, { color: '#3f4c7c', panel: 0.3, gloss: 0.4, at: [0, 0.35, 0] }, 0.3, 0.8); for (let i = 0; i < 6; i++) k.geo(new THREE.IcosahedronGeometry(0.4 + rand() * 0.3, 0), { color: '#33406e', at: [-1.1 + i * 0.44, 0.45 + rand() * 0.2, (rand() - 0.5) * 0.7], rot: [rand() * 3, rand() * 3, 0] }, true); for (let i = 0; i < 9; i++) { const x = -1 + i * 0.25, l = 0.7 + rand() * 1.1, w = 0.13 + rand() * 0.1; k.tube([[0, w * 0.7, w * 0.7], [l * 0.72, w, w], [l, 0.02, 0.02]], { color: i % 3 ? '#3cbcf8' : '#a8eeff', glow: i % 3 ? 0.9 : 1.4, at: [x, 0.5, (rand() - 0.5) * 0.7], rot: [(rand() - 0.5) * 0.9, 0, (rand() - 0.5) * 0.9 - x * 0.2] }, 6, false); } return 1.4;
    case 'junk': for (let y = 0; y < 2; y++) { const c = pick(rand, ['#f0641a', '#2f8fd8', '#ffb000', '#8b95b0']); k.push([(rand() - 0.5) * 0.2, y * 0.82, 0], [0, (rand() - 0.5) * 0.2, 0]); k.box(2.6, 0.76, 1.4, { color: c, panel: 0.8, at: [0, 0.4, 0] }, 0.16); k.box(1.4, 0.16, 1.44, { color: '#22283e', gloss: 1, at: [0.1, 0.5, 0] }, 0.04); for (const s of [-1, 1]) { k.cyl(0.3, 0.2, { color: RUBBER, at: [s * 0.8, 0.28, 0.68], rot: [H, 0, 0.3] }, 12); k.cyl(0.14, 0.24, { color: GREY, at: [s * 0.8, 0.28, 0.68], rot: [H, 0, 0] }, 8); k.box(0.1, 0.18, 0.34, { color: s > 0 ? RED : '#fff0c0', glow: 1, at: [s * 1.29, 0.48, -0.36] }, 0.03); } k.pop(); } for (let i = 0; i < 4; i++) k.pipe([-1 + i * 0.6, 1.5, 0.3], [-0.7 + i * 0.5, 2 + rand() * 0.3, -0.2], 0.035, { color: GREY }); return 1.7;
    case 'hq': case 'lab': base(); for (let i = 0; i < 3; i++) { const x = -0.88 + i * 0.88; k.box(0.82, 1.85, 1.1, { color: i % 2 ? WHITE : '#3a4568', panel: 0.7, at: [x, 1.15, 0] }, 0.08); for (const f of [-1, 1]) for (let j = 0; j < 6; j++) { k.box(0.62, 0.14, 0.04, { color: '#141a30', at: [x, 0.52 + j * 0.25, f * 0.56] }, 0.01); k.box(0.08 + rand() * 0.34, 0.04, 0.05, { color: pick(rand, [t.accent, '#4fe08a', '#ffc83c', t.accent]), glow: 1.6, at: [x - 0.12 + rand() * 0.1, 0.52 + j * 0.25, f * 0.57] }, 0.005); } } k.pipe([-1.2, 2.16, 0], [1.2, 2.16, 0], 0.09, { color: t.paint, gloss: 1 }); return 2.1;
    case 'armory': base(); for (let i = 0; i < 3; i++) { const x = -0.8 + i * 0.8; k.push([x, 0.62, 0], [H, 0, 0]); k.tube([[-0.75, 0.16, 0.16], [-0.6, 0.26, 0.26], [0.35, 0.26, 0.26], [0.8, 0.02, 0.02]], { color: pick(rand, [WHITE, '#7d8a5a', t.paint]), gloss: 1 }, 12); k.tube([[0.3, 0.27, 0.27], [0.4, 0.27, 0.27]], { color: RED }, 12); for (let j = 0; j < 4; j++) k.box(0.3, 0.26, 0.03, { color: t.trim, at: [Math.cos(j * H) * 0.26, -0.62, Math.sin(j * H) * 0.26], rot: [0, -j * H, 0] }, 0.01); k.pop(); } k.box(2.5, 0.1, 1.2, { color: GREY, at: [0, 0.96, 0] }, 0.03); for (let i = 0; i < 3; i++) k.box(0.7, 0.36, 0.5, { color: '#68764a', panel: 0.4, at: [-0.8 + i * 0.8, 1.19, 0] }, 0.04); return 1.35;
    case 'workshop': base(); k.box(1.2, 0.9, 0.9, { color: '#8b95b0', panel: 0.8, gloss: 1, at: [0, 0.95, 0] }, 0.12); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { k.cyl(0.15, 0.5, { color: t.trim, at: [-0.4 + i * 0.4, 1.5, s * 0.3], rot: [s * 0.5, 0, 0] }, 8); k.pipe([-0.4 + i * 0.4, 1, s * 0.45], [-0.9, 0.7, s * 0.62], 0.06, { color: '#c98a4a', gloss: 1 }); } k.pipe([s * 1.05, 0.2, 0], [s * 0.6, 1, 0], 0.09, { color: RED, gloss: 1 }); } k.cyl(0.42, 0.14, { color: GREY, at: [0.68, 0.95, 0], rot: [0, 0, H] }, 14); fan(k, 0, 0.98, 0.5, 0.26, t); toolbox(k, 1, 0.24, 0.35, 0.5, RED); return 1.6;
    case 'mutantlab': base(); k.box(2.5, 0.12, 1.3, { color: t.trim, at: [0, 1.95, 0] }, 0.04); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) k.pipe([-1.16 + i * 0.33, 0.24, s * 0.6], [-1.16 + i * 0.33, 1.95, s * 0.6], 0.04, { color: GREY, gloss: 1 }); k.bulge([-0.4, 0.4, 0], [0.5, 0.75, 0], 0.42, { color: '#4fae6a' }); k.ball(0.26, { color: '#5fc07a', at: [0.72, 0.86, 0] }, 10, 8); for (const s of [-1, 1]) k.ball(0.05, { color: '#ffe23c', glow: 2, at: [0.93, 0.92, s * 0.1] }, 6, 5); k.box(0.4, 0.3, 0.1, { color: RED, glow: 1.2, at: [0, 1.7, 0.66] }, 0.03); return 2;
    default: { const c = pick(rand, [t.paint, '#2f8fd8', RED, WHITE]); k.box(2.8, 1.7, 1.5, { color: c, panel: 0.5, at: [0, 0.9, 0] }, 0.05); for (const f of [-1, 1]) for (let i = 0; i < 11; i++) k.box(0.1, 1.4, 0.08, { color: c, at: [-1.2 + i * 0.24, 0.9, f * 0.75] }, 0.02); for (const s of [-1, 1]) for (const q of [-1, 1]) k.box(0.18, 1.8, 0.18, { color: t.trim, at: [s * 1.35, 0.9, q * 0.7] }, 0.03); for (const s of [-1, 1]) k.pipe([1.44, 0.3, s * 0.2], [1.44, 1.6, s * 0.2], 0.04, { color: GREY, gloss: 1 }); return 1.8; }
  }
}
