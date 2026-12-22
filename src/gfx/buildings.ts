import * as THREE from 'three';
import type { BuildingType } from '../rules/data';
import { inkMaterial } from './ink';
import { Kit, type Paint } from './kit';
import { THEMES } from './rooms';

const H = Math.PI / 2, WHITE = '#dfe6f2', DARK = '#262c42', STEEL = '#76829d', YELLOW = '#ffb000', RUBBER = '#1d2030';

/** The colour a building is known by: its floor, its paint and its sign. Told apart from the far end of the zoom before any shape is. */
export const HUE: Record<BuildingType, string> = {
  pad: '#8a97b4', hq: '#2f7cf0', forge: '#ff6a1c', junk: '#e0a020', chem: '#58d82c', mineral: '#22c4f0', silo: '#b98a5c', lab: '#9a58ff', workshop: '#e8303c', armory: '#8d9c34', mutantlab: '#f0509a',
};
const shade = (c: string, k: number) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();

/** A toothed wheel lying flat at its own origin. */
function gear(k: Kit, r: number, h: number, p: Paint, at: [number, number, number], rot: [number, number, number]) {
  k.push(at, rot); k.cyl(r, h, p, 18); const n = Math.round(r * 7); for (let i = 0; i < n; i++) { const t = i / n * 6.283; k.box(r * 0.36, h * 0.95, r * 0.34, { ...p, at: [Math.cos(t) * r * 1.08, 0, Math.sin(t) * r * 1.08], rot: [0, -t, 0] }, 0.05, 0.9); }
  k.cyl(r * 0.62, h * 1.12, { color: DARK }, 14); k.cyl(r * 0.3, h * 1.3, p, 10); k.pop();
}
/** A flat shape cut from thick plate, facing +Z. */
function plate(k: Kit, outline: [number, number][], depth: number, p: Paint) { const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))); k.geo(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1, curveSegments: 1 }), { gloss: 0.9, ...p }, true); }
const SHIELD: [number, number][] = [[0, -1.5], [0.75, -1], [1.2, -0.2], [1.3, 1.05], [0.65, 1.12], [0, 1.45], [-0.65, 1.12], [-1.3, 1.05], [-1.2, -0.2], [-0.75, -1]];
const STAR: [number, number][] = Array.from({ length: 10 }, (_, i) => { const t = H + i * Math.PI / 5, r = i % 2 ? 0.27 : 0.66; return [Math.cos(t) * r, Math.sin(t) * r]; });

/** What stands on the plinth: one big thing per building that says what happens there. `c` is the building's own colour. */
const TOP: Record<BuildingType, (k: Kit, lv: number, a: string, c: string) => void> = {
  // a ship on its landing ring
  pad: (k, _l, a) => {
    k.cyl(3.3, 0.25, { color: DARK, at: [0, 1.2, 0], rot: [0, Math.PI / 6, 0] }, 6); k.cyl(2.9, 0.1, { color: a, glow: 1.1, at: [0, 1.32, 0], rot: [0, Math.PI / 6, 0] }, 6); k.cyl(2.65, 0.14, { color: STEEL, at: [0, 1.32, 0], rot: [0, Math.PI / 6, 0] }, 6);
    k.push([0, 2.7, 0], [0, 0.5, 0], 1.3); k.box(1.3, 0.75, 3.2, { color: WHITE }, 0.3, [0.75, 0.85]); k.box(0.8, 0.4, 0.9, { color: '#45d8ff', glow: 1.1, at: [0, 0.42, 0.95] }, 0.15, 0.7); k.box(0.18, 0.9, 0.9, { color: YELLOW, at: [0, 0.7, -1.2], rot: [-0.3, 0, 0] }, 0.05, [1, 0.6]);
    for (const s of [-1, 1]) { k.box(1.5, 0.12, 1.2, { color: YELLOW, at: [s * 1.2, 0.15, -0.3], rot: [0, 0, s * 0.1] }, 0.05); k.cyl(0.42, 1.2, { color: DARK, at: [s * 1.95, 0.15, -0.3], rot: [H, 0, 0] }, 12); k.cyl(0.32, 0.06, { color: '#45d8ff', glow: 2, at: [s * 1.95, 0.15, -0.92], rot: [H, 0, 0] }, 12); k.pipe([s * 0.5, -0.3, 0.6], [s * 0.75, -0.95, 0.8], 0.06, { color: DARK }); } k.pop();
  },
  // a blue command tower under a tower crane
  hq: (k, l, a, c) => {
    const h = 3.7 + l * 0.2; k.tube([[1, 2.3, 2.3], [2.1, 2.2, 2.2], [2.5, 1.6, 1.6]], { color: WHITE, gloss: 0.9 }, 6, false); k.tube([[1.55, 2.32, 2.32], [1.85, 2.29, 2.29]], { color: c, gloss: 1 }, 6, false);
    k.tube([[2.3, 1.2, 1.2], [h, 1, 1], [h + 0.4, 1.75, 1.75], [h + 1, 1.7, 1.7]], { color: c, gloss: 0.9 }, 8, false); k.tube([[h + 0.5, 1.79, 1.79], [h + 0.88, 1.76, 1.76]], { color: a, glow: 1.4 }, 8, false); k.tube([[h + 1, 1.8, 1.8], [h + 1.25, 1.6, 1.6], [h + 1.5, 0.5, 0.5]], { color: WHITE, gloss: 1 }, 8, false);
    const x = -2.1, z = -1.3, y = h + 2.1; for (const [dx, dz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) k.pipe([x + dx, 1, z + dz], [x + dx, y, z + dz], 0.09, { color: YELLOW }); for (let i = 1.5; i < y; i += 0.62) k.box(0.62, 0.09, 0.62, { color: YELLOW, at: [x, i, z] }, 0.02);
    k.box(0.9, 0.7, 0.9, { color: YELLOW, at: [x, y, z] }, 0.12); k.push([x, y + 0.45, z], [0, -0.42, 0]); for (const s of [-0.2, 0.2]) k.pipe([-1.3, 0, s], [4.9, 0, s], 0.09, { color: YELLOW }); k.pipe([0, 1.1, 0], [4.6, 0.05, 0], 0.05, { color: DARK }); k.pipe([0, 0, 0], [0, 1.15, 0], 0.12, { color: YELLOW }); for (let i = -1; i < 5; i += 0.6) k.box(0.09, 0.09, 0.44, { color: YELLOW, at: [i, 0, 0] }, 0.02); k.box(0.8, 0.8, 0.8, { color: DARK, at: [-1.3, -0.2, 0] }, 0.1);
    k.pipe([4.3, 0, 0], [4.3, -1.9, 0], 0.04, { color: DARK }); k.box(1, 0.8, 1, { color: '#ff7a1a', at: [4.3, -2.3, 0] }, 0.12); k.pop();
    for (let i = 0; i < l; i++) { const t = 0.35 + i * 0.36; k.box(0.55, 0.5 + (i % 3) * 0.25, 0.55, { color: [YELLOW, WHITE, c][i % 3], at: [Math.cos(t) * 2.75, 1.3, Math.sin(t) * 2.75], rot: [0, -t, 0] }, 0.08); }
  },
  // a black furnace: lava pours from the ladle into the moulds
  forge: (k, l, a) => {
    const brick = '#5a2e2a', hot = '#ff8420'; k.box(3.6, 2.5, 2.4, { color: brick, at: [0, 2.2, -0.8] }, 0.25, [0.86, 0.86]); k.box(3.9, 0.35, 2.7, { color: DARK, at: [0, 1.15, -0.8] }, 0.1); k.box(3.4, 0.3, 2.3, { color: DARK, at: [0, 3.4, -0.8] }, 0.1); k.box(1.9, 1.5, 0.3, { color: DARK, at: [0, 1.9, 0.42] }, 0.2, [0.8, 1]); k.box(1.45, 1.15, 0.3, { color: hot, glow: 1.2, at: [0, 1.8, 0.5] }, 0.18, [0.8, 1]);
    for (const s of [-1, 1]) { const h = 6 + l * 0.12 - (s > 0 ? 0.9 : 0); k.tube([[3, 0.62, 0.62], [h, 0.46, 0.46], [h + 0.25, 0.58, 0.58]], { color: brick, gloss: 0.7, at: [s * 1.15, 0, -1.5] }, 12); for (const y of [0.62, 0.8]) k.cyl(0.56, 0.26, { color: WHITE, at: [s * 1.15, 3 + (h - 3) * y, -1.5] }, 12); k.cyl(0.42, 0.1, { color: a, glow: 2.2, at: [s * 1.15, h + 0.24, -1.5] }, 12); }
    k.push([0, 4.2, 0], [0.62, 0, 0]); k.tube([[-0.75, 0.6, 0.6], [0.45, 0.95, 0.95], [0.62, 1.02, 1.02]], { color: DARK, gloss: 1 }, 12); k.cyl(0.86, 0.08, { color: hot, glow: 1.15, at: [0, 0.62, 0] }, 12); k.pop(); for (const s of [-1, 1]) k.pipe([s * 1.15, 3.4, -0.1], [s * 1.1, 4.3, 0], 0.13, { color: YELLOW });
    k.pipe([0, 4.1, 0.95], [0, 1.2, 1.5], 0.2, { color: hot, glow: 1.3 }, 0.15); k.cyl(1.05, 0.22, { color: DARK, at: [0, 1.1, 1.75] }, 12); k.cyl(0.88, 0.26, { color: hot, glow: 1.15, at: [0, 1.12, 1.75] }, 12);
    for (let i = 0; i < 2 + l; i++) { const s = i % 2 ? 1 : -1, n = i >> 1; k.box(0.95, 0.32, 0.5, { color: n % 2 ? '#d6dbe8' : '#ff9a3c', glow: n % 2 ? 0 : 0.9, at: [s * (1.95 + (n % 2) * 0.12), 1.2 + (n >> 1) * 0.34, 0.95 + (n % 2) * 0.62] }, 0.06, [0.8, 0.7]); }
  },
  // big gears on a heap, and a claw that brings the next wreck
  junk: (k, l, a, c) => {
    const mix = ['#e8641c', STEEL, c, '#59627a', '#3f9ad0']; for (let i = 0; i < 12 + l; i++) { const y = 1.25 + Math.floor(i / 7) * 0.55, t = i * 2.4, R = 2 - y * 0.42; k.box(0.85, 0.55, 0.9, { color: mix[i % 5], at: [Math.cos(t) * R - 0.3, y, Math.sin(t) * R], rot: [i, i * 2, i * 3] }, 0.1); }
    gear(k, 1.35, 0.5, { color: c, gloss: 1 }, [-0.8, 3.1, 0.5], [H - 0.25, 0, 0.12]); gear(k, 0.85, 0.42, { color: WHITE, gloss: 1 }, [1.05, 2.35, 1.2], [H - 0.35, 0, -0.2]); gear(k, 0.62, 0.36, { color: '#ff7a1a', gloss: 1 }, [-2.1, 1.75, 1.35], [H - 0.5, 0, 0.3]);
    for (let i = 0; i < 3; i++) k.geo(new THREE.TorusGeometry(0.42, 0.18, 8, 16), { color: RUBBER, at: [2.35, 1.18 + i * 0.33, -0.2 + i * 0.04], rot: [H, 0, 0] });
    k.box(1, 0.5, 1, { color: DARK, at: [1.7, 1.2, -1.8] }, 0.1); k.pipe([1.7, 1.2, -1.8], [1.7, 5.9, -1.8], 0.26, { color: YELLOW }); k.pipe([2.4, 5.7, -1.9], [-1.5, 6, -0.6], 0.2, { color: YELLOW }); k.pipe([-1.2, 5.9, -0.7], [-1.2, 5.3, -0.7], 0.05, { color: DARK }); k.cyl(0.55, 0.3, { color: '#ff3a3a', gloss: 1, at: [-1.2, 5.2, -0.7] }, 12);
    k.box(1.5, 0.45, 0.8, { color: '#3f9ad0', at: [-1.2, 4.8, -0.7], rot: [0.1, 0.3, 0.16] }, 0.12); k.box(0.8, 0.3, 0.7, { color: DARK, at: [-1.15, 5.03, -0.7], rot: [0.1, 0.3, 0.16] }, 0.1, 0.75); k.box(0.3, 0.3, 0.3, { color: a, glow: 1.4, at: [1.7, 6.15, -1.8] }, 0.05);
    for (let i = 0; i < l - 1; i++) k.box(0.62, 0.45, 0.62, { color: mix[(i + 2) % 5], at: [-2.45, 1.25 + (i % 5) * 0.46, -0.7 - Math.floor(i / 5) * 0.7], rot: [0, i * 0.2, 0] }, 0.08);
  },
  // a flask the size of a house
  chem: (k, l, a, c) => {
    k.cyl(2.15, 0.3, { color: DARK, at: [0, 1.15, 0] }, 16); k.tube([[1.3, 1.85, 1.85], [1.6, 1.98, 1.98], [2.9, 1.3, 1.3]], { color: a, glow: 0.85 }, 18); k.tube([[2.9, 1.3, 1.3], [4.1, 0.66, 0.66], [5.3, 0.6, 0.6], [5.42, 0.85, 0.85], [5.66, 0.85, 0.85]], { color: WHITE, gloss: 1 }, 18); k.cyl(1.34, 0.12, { color: DARK, at: [0, 2.92, 0] }, 18); k.cyl(0.62, 0.08, { color: a, glow: 1.5, at: [0, 5.68, 0] }, 14);
    for (let i = 0; i < 5; i++) k.ball(0.2 + (i % 3) * 0.09, { color: '#efffd0', glow: 1.4, at: [-0.7 + i * 0.36, 1.8 + (i * 7 % 4) * 0.22, 1.85 - (i * 7 % 4) * 0.15] }); for (let i = 0; i < 3; i++) k.ball(0.26 - i * 0.05, { color: a, glow: 1.3, at: [0.2 - i * 0.22, 6.05 + i * 0.45, 0] });
    for (let i = 0; i < 2 + Math.floor(l / 3); i++) { const t = [2.75, 0.4, -0.55, 3.7, -1.57][i % 5], x = Math.cos(t) * 2.75, z = Math.sin(t) * 2.75, y = 1.75 + (i % 2) * 0.2; k.cyl(0.5, 0.7, { color: DARK, at: [x, 1.2, z] }, 10); k.ball(0.75, { color: i % 2 ? c : YELLOW, gloss: 1, at: [x, y + 0.2, z] }, 16, 12); k.cyl(0.77, 0.16, { color: DARK, at: [x, y + 0.2, z] }, 16); k.pipe([x, y + 0.9, z], [Math.cos(t) * 0.9, 3.9, Math.sin(t) * 0.9], 0.12, { color: STEEL }); }
    for (let i = 0; i < l; i++) { const t = 1 + i * 0.33; k.cyl(0.27, 0.62, { color: i % 2 ? YELLOW : c, at: [Math.cos(t) * 2.85, 1.3, Math.sin(t) * 2.85] }, 10); }
  },
  // crystals breaking out of dark rock, a drill at work
  mineral: (k, l, a, c) => {
    const rock = '#3d3a5c'; for (let i = 0; i < 7; i++) { const t = i * 0.9; k.geo(new THREE.IcosahedronGeometry(0.95 - (i % 3) * 0.16, 0), { color: rock, at: [Math.cos(t) * 1.5, 1.15, Math.sin(t) * 1.4], rot: [i, i * 2, 0] }, true); }
    for (let i = 0; i < 7 + l; i++) { const t = i * 2.4, R = i ? 0.55 + i * 0.12 : 0, h = Math.max(1.1, 5 + l * 0.08 - i * 0.42), w = Math.max(0.26, 0.85 - i * 0.05); k.tube([[0, w * 0.7, w * 0.7], [h * 0.7, w, w], [h, 0.02, 0.02]], { color: i % 3 === 0 ? '#d4f8ff' : i % 3 === 1 ? a : c, glow: i % 3 === 0 ? 1.1 : 0.75, at: [Math.cos(t) * R, 1, Math.sin(t) * R], rot: [Math.sin(t) * R * 0.32, t, -Math.cos(t) * R * 0.32] }, 6, false); }
    k.box(0.9, 0.5, 1.1, { color: YELLOW, at: [2.4, 1.3, -0.9] }, 0.1); k.pipe([2.4, 1.4, -0.9], [2.2, 3.7, -0.7], 0.17, { color: YELLOW }); k.pipe([2.2, 3.7, -0.7], [1.5, 3.2, -0.2], 0.24, { color: DARK }); k.pipe([1.5, 3.2, -0.2], [0.85, 2.7, 0.2], 0.3, { color: WHITE }, 0.02);
    k.push([-1.3, 1.45, 2.25], [0, 0.35, 0]); k.box(1.2, 0.6, 0.8, { color: DARK }, 0.1, 1.15); for (const x of [-0.35, 0.35]) k.cyl(0.2, 0.95, { color: YELLOW, at: [x, -0.3, 0], rot: [H, 0, 0] }, 10); for (let i = 0; i < 4; i++) k.cone(0.24, 0.7, { color: i % 2 ? a : '#d4f8ff', glow: 1, at: [-0.4 + i * 0.27, 0.5, (i % 2) * 0.2 - 0.1], rot: [0, i, (i - 1.5) * 0.2] }, 6); k.pop();
  },
  // one tank for each resource, in its colour
  silo: (k, l) => {
    const y = 3.6 + l * 0.16; for (const [x, z, c, h] of [[-1.15, -1.1, '#ff7a2a', y + 0.9], [1.15, -1.1, '#ffc83c', y + 0.5], [-1.15, 1.05, '#58d82c', y - 0.7], [1.15, 1.05, '#22c4f0', y - 1.1]] as const) {
      k.tube([[1, 1.08, 1.08], [h, 1.08, 1.08]], { color: '#efe6d4', gloss: 1, at: [x, 0, z] }, 18); k.tube([[h, 1.12, 1.12], [h + 0.35, 0.98, 0.98], [h + 0.75, 0.4, 0.4], [h + 0.95, 0.38, 0.38]], { color: c, gloss: 1, at: [x, 0, z] }, 18); k.cyl(1.12, 0.55, { color: c, gloss: 1, at: [x, 1.7, z] }, 18); k.cyl(1.12, 0.14, { color: DARK, at: [x, h - 0.3, z] }, 18); k.box(0.22, (h - 2.2) * 0.75, 0.1, { color: c, glow: 1.3, at: [x, (h + 2) / 2, z + 1.07] }, 0.03);
    }
    k.pipe([-1.15, y + 1.4, -1.1], [1.15, y + 1, -1.1], 0.14, { color: DARK }); for (let i = 0; i < l; i++) { const t = -0.5 + i * 0.36; k.box(0.55, 0.5, 0.55, { color: ['#ff7a2a', '#ffc83c', '#58d82c', '#22c4f0'][i % 4], at: [Math.cos(t) * 2.85, 1.27, Math.sin(t) * 2.85], rot: [0, i, 0] }, 0.08); }
  },
  // an atom over a white dome
  lab: (k, l, a, c) => {
    k.tube([[1, 2.4, 2.4], [1.7, 2.35, 2.35], [2.5, 1.75, 1.75], [2.9, 0.8, 0.8]], { color: WHITE, gloss: 1 }, 18); k.tube([[1.3, 2.43, 2.43], [1.62, 2.4, 2.4]], { color: c, glow: 0.6 }, 18); for (let i = 0; i < 8; i++) { const t = i * 0.785; k.box(0.55, 0.42, 0.12, { color: DARK, at: [Math.cos(t) * 2.06, 2.08, Math.sin(t) * 2.06], rot: [-0.72, -t + H, 0] }, 0.08); }
    k.tube([[2.8, 0.5, 0.5], [3.6, 0.22, 0.22]], { color: DARK }, 12); const y = 4.75; k.ball(0.85, { color: a, glow: 1.1, at: [0, y, 0] }, 18, 14); for (let i = 0; i < 3; i++) { k.push([0, y, 0], [-0.7, 0, i * 2.094]); k.geo(new THREE.TorusGeometry(1.9, 0.1, 8, 40), { color: i % 2 ? YELLOW : WHITE, gloss: 1, scale: [1, 0.42, 1] }); k.ball(0.27, { color: '#ffffff', glow: 1.6, at: [1.9, 0, 0] }); k.pop(); }
    for (let i = 0; i < l; i++) { const t = -0.2 + i * 0.36; k.cyl(0.25, 0.8, { color: i % 2 ? c : WHITE, gloss: 1, at: [Math.cos(t) * 2.85, 1.4, Math.sin(t) * 2.85] }, 10); k.ball(0.25, { color: a, glow: 1.3, at: [Math.cos(t) * 2.85, 1.85, Math.sin(t) * 2.85] }, 10, 8); }
  },
  // a gun shop, and there is no mistaking what it sells
  workshop: (k, l, a, c) => {
    k.box(4.2, 2, 3, { color: '#8d97b0', at: [0, 2, -0.5] }, 0.2, [0.96, 0.94]); k.box(4.5, 0.32, 3.3, { color: c, at: [0, 3.1, -0.5] }, 0.1); k.box(2.2, 1.5, 0.2, { color: DARK, at: [-0.6, 1.8, 1] }, 0.08); k.box(1.95, 1.3, 0.2, { color: '#ffd9a0', glow: 1.1, at: [-0.6, 1.72, 1.06] }, 0.08); for (let i = 0; i < 7; i++) k.box(0.62, 0.12, 1.15, { color: i % 2 ? WHITE : c, at: [-1.86 + i * 0.62, 2.68, 1.45], rot: [0.42, 0, 0] }, 0.03);
    k.push([0, 4.75, -0.35], [-0.42, 0, 0.1], 1.05); k.box(2.3, 0.8, 0.5, { color: c, gloss: 1 }, 0.12); k.box(1.5, 0.22, 0.54, { color: YELLOW, at: [-0.1, -0.12, 0] }, 0.05); k.pipe([1, 0.08, 0], [3, 0.08, 0], 0.2, { color: DARK }); k.box(0.6, 0.55, 0.5, { color: DARK, at: [2.7, 0.08, 0] }, 0.1); k.box(1.2, 0.5, 0.42, { color: WHITE, at: [1.6, 0.05, 0] }, 0.1); k.box(1.35, 0.55, 0.42, { color: DARK, at: [-1.75, -0.12, 0], rot: [0, 0, 0.14] }, 0.12); k.box(0.3, 0.95, 0.44, { color: WHITE, at: [-2.4, -0.25, 0] }, 0.1); k.box(0.5, 1.15, 0.4, { color: '#8d97b0', at: [0.5, -0.8, 0], rot: [0, 0, 0.2] }, 0.08); k.box(0.42, 0.85, 0.4, { color: DARK, at: [-0.75, -0.7, 0], rot: [0, 0, -0.3] }, 0.08); k.cyl(0.24, 1, { color: DARK, at: [0.1, 0.65, 0], rot: [0, 0, H] }, 12); k.cyl(0.18, 0.06, { color: a, glow: 1.6, at: [0.62, 0.65, 0], rot: [0, 0, H] }, 12); k.pop(); for (const s of [-1.1, 1.1]) k.pipe([s, 3.2, -0.9], [s * 0.9, 4.4, -0.6], 0.12, { color: DARK });
    for (let i = 0; i < l; i++) { const n = i % 5; k.box(0.62, 0.5, 0.62, { color: [YELLOW, c, WHITE][i % 3], at: [1.05 + (n % 2) * 0.66, 1.27 + Math.floor(i / 5) * 0.5 + (n > 3 ? 0.5 : 0), 1.35 + (n % 4 > 1 ? 0.68 : 0)], rot: [0, i * 0.15, 0] }, 0.08); }
  },
  // a bunker behind a great shield, rockets in the rack
  armory: (k, l, a, c) => {
    k.box(4.4, 1.9, 3, { color: c, at: [0, 1.95, -0.6] }, 0.4, [0.82, 0.78]); k.box(3.3, 0.3, 2.2, { color: DARK, at: [0, 2.95, -0.6] }, 0.1); for (const s of [-1, 1]) { k.box(0.8, 1.5, 0.3, { color: DARK, at: [s * 1.6, 1.7, 0.85], rot: [-0.12, 0, 0] }, 0.1); k.box(0.6, 0.16, 0.34, { color: a, glow: 1.2, at: [s * 1.6, 2, 0.86], rot: [-0.12, 0, 0] }, 0.04); }
    k.push([0, 3.25, 1.05], [-0.3, 0, 0], 1.28); plate(k, SHIELD, 0.3, { color: YELLOW }); k.push([0, 0, 0.3], [0, 0, 0], 0.82); plate(k, SHIELD, 0.12, { color: shade(c, 0.75) }); k.push([0, 0, 0.16]); plate(k, STAR, 0.12, { color: WHITE }); k.pop().pop().pop();
    for (let i = 0; i < 3 + Math.ceil(l / 2); i++) { const x = (i % 4 - 1.5) * 0.78, z = -1.1 - Math.floor(i / 4) * 0.75, h = 5 + l * 0.08; k.tube([[3, 0.27, 0.27], [h, 0.27, 0.27], [h + 0.8, 0.03, 0.03]], { color: WHITE, gloss: 1, at: [x, 0, z] }, 10); k.tube([[h, 0.29, 0.29], [h + 0.82, 0.03, 0.03]], { color: '#ff4a3a', gloss: 1, at: [x, 0, z] }, 10); k.cyl(0.29, 0.14, { color: YELLOW, at: [x, h - 0.5, z] }, 10); }
    for (let i = 0; i < l; i++) { const s = i % 2 ? 1 : -1, n = i >> 1; k.cyl(0.26, 0.7, { color: n % 2 ? c : YELLOW, at: [s * (2.55 - (n % 2) * 0.3), 1.35, 1.35 - n * 0.55] }, 10); }
  },
  // something with horns, grown in a tank
  mutantlab: (k, l, a, c) => {
    const skin = '#3f8a5c', bone = '#f2ead0'; k.cyl(1.75, 0.6, { color: c, gloss: 1, at: [0, 1.3, 0] }, 16); k.cyl(1.5, 0.1, { color: a, glow: 1.2, at: [0, 1.62, 0] }, 16); k.push([0, 3.35, 0]); k.geo(new THREE.CylinderGeometry(1.5, 1.5, 3.4, 18, 1, true, H + 0.5, Math.PI - 1), { color: a, glow: 0.6 }); k.geo(new THREE.CylinderGeometry(1.44, 1.44, 3.4, 18, 1, true, H + 0.5, Math.PI - 1).scale(-1, 1, 1), { color: a, glow: 0.75 }); k.pop(); for (const t of [0.12, 1.02, -0.05, Math.PI + 0.05]) k.pipe([Math.cos(t * Math.PI) * 1.55, 1.5, 0.15], [Math.cos(t * Math.PI) * 1.55, 5.1, 0.15], 0.12, { color: WHITE });
    k.tube([[5, 1.72, 1.72], [5.45, 1.8, 1.8], [5.95, 1.2, 1.2], [6.1, 0.5, 0.5]], { color: c, gloss: 1 }, 16); k.cyl(1.76, 0.16, { color: WHITE, at: [0, 5.1, 0] }, 16);
    k.push([0, 1.6, 0.15], [0, 0, 0], 1.06); for (const s of [-1, 1]) { k.pipe([s * 0.32, 0, 0], [s * 0.4, 1, 0], 0.27, { color: skin }); k.pipe([s * 0.8, 1.9, 0.05], [s * 1.12, 1.15, 0.35], 0.24, { color: skin }); k.pipe([s * 1.12, 1.15, 0.35], [s * 0.85, 0.65, 0.7], 0.27, { color: skin }); k.tube([[0, 0.17, 0.17], [0.45, 0.12, 0.12], [0.85, 0.01, 0.01]], { color: bone, at: [s * 0.34, 2.6, 0.1], rot: [0, 0, -s * 0.6] }, 8); k.ball(0.32, { color: skin, at: [s * 0.72, 1.92, 0] }); } k.tube([[0.9, 0.5, 0.38], [1.5, 0.66, 0.46], [2, 0.74, 0.5], [2.25, 0.4, 0.34]], { color: skin }, 12); k.ball(0.44, { color: skin, at: [0, 2.45, 0.2] }); k.box(0.56, 0.24, 0.3, { color: bone, at: [0, 2.27, 0.48] }, 0.06); k.pop();
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, x = s * 2.45, z = -0.7; k.cyl(0.62, 0.5, { color: DARK, at: [x, 1.2, z] }, 12); k.cyl(0.5, 1.7, { color: a, glow: 0.7, at: [x, 2.25, z] }, 14); k.tube([[3.05, 0.6, 0.6], [3.3, 0.66, 0.66], [3.6, 0.3, 0.3]], { color: c, gloss: 1, at: [x, 0, z] }, 12); k.pipe([x, 3.5, z], [s * 1.2, 5.3, -0.3], 0.13, { color: DARK }); }
    for (let i = 0; i < l; i++) { const t = 0.45 + i * 0.25; k.ball(0.3 + (i % 3) * 0.05, { color: i % 2 ? c : a, glow: i % 2 ? 0 : 0.8, at: [Math.cos(t) * 2.7, 1.25, Math.sin(t) * 2.7], scale: 1 }, 10, 8); }
  },
};

/** What every building gains with its levels, on the six corners of its plinth; gates take the sides. */
function fittings(k: Kit, l: number, a: string) {
  const gold = '#ffc83a', at = (i: number, r = 3.62) => { const t = Math.PI / 6 + i * Math.PI / 3; return [Math.cos(t) * r, Math.sin(t) * r, -t] as const; };
  for (let i = 0; i < 6; i++) {
    const [x, z, t] = at(i);
    if (l > 4) { k.box(0.95, 1.1, 0.9, { color: WHITE, gloss: 0.9, at: [x, 1.1, z], rot: [0, t, 0] }, 0.2, [0.7, 0.8]); k.box(0.99, 0.2, 0.94, { color: YELLOW, at: [x, 0.95, z], rot: [0, t, 0] }, 0.05, 0.95); }
    if (l > 7) k.box(0.76, 0.2, 0.8, { color: gold, gloss: 1, at: [x, 1.72, z], rot: [0, t, 0] }, 0.06, 0.85);
    const y = l > 7 ? 1.8 : l > 4 ? 1.6 : 1; if (l > 9) { k.tube([[y, 0.3, 0.3], [y + 0.7, 0.22, 0.22], [y + 2.6, 0.01, 0.01]], { color: a, glow: 1.5, at: [x, 0, z] }, 6, false); continue; }
    if (l > (i % 2 ? 2 : 1)) { k.cyl(0.11, 0.7, { color: DARK, at: [x, y + 0.35, z] }, 8); k.ball(0.24, { color: a, glow: 1.8, at: [x, y + 0.82, z] }, 10, 8); k.cyl(0.2, 0.08, { color: YELLOW, at: [x, y + 0.62, z] }, 8); }
  }
  const ring = (y: number, r: number, h: number, color: string, glow = 0) => k.tube([[y, r, r], [y + h, r - 0.02, r - 0.02]], { color, glow, gloss: 1, rot: [0, Math.PI / 6, 0] }, 6, false);
  if (l > 3) ring(0.3, 4.36, 0.13, a, 1.3); if (l > 7) ring(0.12, 4.4, 0.13, gold);
  if (l > 5) { const [x, z] = at(4, 3.1); k.pipe([x, 1, z], [x, 4.6, z], 0.12, { color: DARK }, 0.06); k.tube([[0, 0.12, 0.12], [0.16, 0.6, 0.6], [0.34, 0.95, 0.95], [0.3, 0.8, 0.8], [0.12, 0.1, 0.1]], { color: WHITE, gloss: 1, at: [x, 4.4, z], rot: [0.9, 0.4, 0] }, 14); k.ball(0.14, { color: '#ff3a4c', glow: 2.4, at: [x, 5.2, z] }); }
  if (l > 6) for (const i of [3, 5]) { const [x, z] = at(i, 3.35); k.pipe([x, 1, z], [x, 4.6, z], 0.09, { color: YELLOW }); k.box(0.95, 1.9, 0.07, { color: a, gloss: 0.4, at: [x + (i === 3 ? 0.5 : -0.5), 3.5, z] }, 0.03, [1, 1]); k.box(0.6, 0.3, 0.09, { color: gold, glow: 0.6, at: [x + (i === 3 ? 0.5 : -0.5), 3.7, z] }, 0.03); }
  if (l > 8) for (const i of [0, 2]) { const [x, z] = at(i, 3.3); k.cyl(0.42, 0.4, { color: DARK, at: [x, 2.3, z] }, 10); k.box(0.62, 0.42, 0.8, { color: gold, gloss: 1, at: [x, 2.65, z] }, 0.12); for (const s of [-1, 1]) k.pipe([x + s * 0.16, 2.7, z + 0.3], [x + s * 0.16, 2.78, z + 1.3], 0.09, { color: DARK }); }
}

export function buildingMesh(type: BuildingType, level: number) {
  const k = new Kit(), t = THEMES[type], c = HUE[type], size = type === 'pad' ? 1 : 0.9 + level * 0.014, turn: Paint['rot'] = [0, Math.PI / 6, 0]; k.tube([[0, 4.3, 4.3], [0.35, 4.3, 4.3], [0.75, 3.9, 3.9], [1, 3.8, 3.8]], { color: '#5c6985', gloss: 0.9, rot: turn }, 6, false);
  k.tube([[0.42, 4.27, 4.27], [0.72, 3.97, 3.97]], { color: c, gloss: 0.9, rot: turn }, 6, false); k.tube([[0.98, 3.55, 3.55], [1.06, 3.5, 3.5]], { color: shade(c, 0.17), gloss: 0.6, rot: turn }, 6, false);
  k.push([0, 1 - size, 0], [0, 0, 0], size); TOP[type](k, level, t.accent, c); k.pop(); if (type !== 'pad') fittings(k, level, t.accent);
  const m = new THREE.Mesh(k.build(), inkMaterial(true, 0.16)); m.castShadow = m.receiveShadow = true; return m;
}
