import * as THREE from 'three';
import type { FlyRole } from '../rules/data';
import type { Rig } from './characters';
import { inkMaterial, type InkMaterial } from './ink';
import { Kit, thrifty } from './kit';

/** What the raid asks of a body, whether it walks or flies. */
export type Body = Pick<Rig, 'root' | 'mat' | 'head' | 'chest' | 'guard' | 'fallTime' | 'hit' | 'die' | 'update' | 'dispose' | 'recoil' | 'muzzleWorld' | 'setWeapon' | 'rise' | 'shove'>;

const INK = '#1a2034', STEEL = '#8b97b4', DARK = '#39425e', GOLD = '#ffb52e', H = Math.PI / 2, both = (f: (s: number) => void) => { f(-1); f(1); };
type Parts = Record<string, THREE.BufferGeometry>;

/** A fat yellow bird in a miner's helmet, with a temper. */
function canary(): Parts {
  const k = new Kit(), Y = '#ffd12e', L = '#fff0a8', O = '#ff8a1e';
  k.geo(new THREE.SphereGeometry(0.33, 16, 12), { color: Y, gloss: 0.7, scale: [1, 0.98, 1.08] }); k.geo(new THREE.SphereGeometry(0.27, 14, 10), { color: L, gloss: 0.4, at: [0, -0.08, 0.1] });
  both(s => { k.ball(0.115, { color: '#ffffff', at: [s * 0.115, 0.12, 0.27] }, 12, 9); k.ball(0.05, { color: INK, at: [s * 0.1, 0.105, 0.37] }, 8, 6); k.box(0.17, 0.045, 0.08, { color: INK, at: [s * 0.12, 0.22, 0.33], rot: [0.2, 0, s * 0.42] }, 0.015); k.geo(new THREE.ConeGeometry(0.035, 0.14, 5), { color: O, at: [s * 0.12, -0.36, 0.02] }); for (const t of [-1, 0, 1]) k.pipe([s * 0.12, -0.42, 0.02], [s * 0.12 + t * 0.05, -0.47, 0.1], 0.02, { color: O }, 0.008, 5); });
  k.cone(0.1, 0.24, { color: O, gloss: 1, at: [0, 0.02, 0.44], rot: [H + 0.1, 0, 0] }, 6); k.cone(0.07, 0.15, { color: '#d9601a', gloss: 1, at: [0, -0.06, 0.39], rot: [H + 0.45, 0, 0] }, 6);
  // the helmet of the shift, with the lamp on
  k.push([0, 0.2, -0.02], [-0.12, 0, 0.08]); k.tube([[0, 0.29, 0.3], [0.1, 0.275, 0.285], [0.19, 0.18, 0.19], [0.225, 0.04, 0.05]], { color: '#e8591c', gloss: 1 }, 14); k.tube([[-0.02, 0.35, 0.38], [0.015, 0.34, 0.37]], { color: '#e8591c', gloss: 1 }, 14); k.box(0.07, 0.05, 0.5, { color: INK, at: [0, 0.2, -0.02] }, 0.02); k.cyl(0.085, 0.09, { color: STEEL, at: [0, 0.1, 0.29], rot: [H, 0, 0] }, 10); k.cyl(0.065, 0.1, { color: '#fff2b0', glow: 2.2, at: [0, 0.1, 0.295], rot: [H, 0, 0] }, 10); k.pop();
  for (const i of [-1, 0, 1]) k.box(0.1, 0.035, 0.34, { color: i ? '#e8a81c' : Y, at: [i * 0.09, 0.02, -0.42], rot: [0.35, i * -0.35, 0] }, 0.015);
  for (const [x, y, z] of [[0.24, -0.1, -0.2], [-0.2, 0.05, -0.26], [-0.27, -0.16, 0.02]] as const) k.ball(0.05, { color: '#7fd048', at: [x, y, z] }, 7, 5); // what the mine did to it
  const w = new Kit(); w.bulge([0, 0, 0.02], [0.36, 0.02, 0], 0.12, { color: Y, gloss: 0.6 }, 0.35); for (let i = 0; i < 4; i++) w.box(0.34 - i * 0.05, 0.03, 0.1, { color: i % 2 ? '#e8a81c' : '#ffc21a', at: [0.4 - i * 0.075, -0.005 * i, -0.02 - i * 0.075], rot: [0, 0.18 + i * 0.12, 0] }, 0.012);
  return { body: k.build(), wing: w.build() };
}
/** A company drone on its first job: one big eye, a necktie, and a bomb it should not have been given. */
function intern(): Parts {
  const k = new Kit(), W = '#e8edf6', R = '#e8202e';
  k.box(0.52, 0.32, 0.46, { color: W, gloss: 1, panel: 0.4 }, 0.11); k.box(0.54, 0.07, 0.48, { color: DARK, at: [0, 0.03, 0] }, 0.03); k.box(0.3, 0.1, 0.3, { color: R, gloss: 1, at: [0, 0.18, -0.02] }, 0.05);
  k.cyl(0.16, 0.1, { color: INK, at: [0, 0.02, 0.23], rot: [H, 0, 0] }, 16); k.cyl(0.115, 0.12, { color: '#ff3a4a', glow: 1.9, at: [0, 0.02, 0.24], rot: [H, 0, 0] }, 14); k.ball(0.035, { color: '#fff', glow: 2.4, at: [0.04, 0.065, 0.31] }, 6, 5); k.box(0.3, 0.035, 0.1, { color: DARK, at: [0, 0.17, 0.25], rot: [0.3, 0, 0.1] }, 0.012);
  // the necktie
  k.box(0.1, 0.075, 0.05, { color: R, gloss: 0.8, at: [0, -0.18, 0.225] }, 0.02); k.box(0.12, 0.27, 0.03, { color: R, gloss: 0.8, at: [0, -0.34, 0.225], rot: [-0.12, 0, 0] }, 0.012, 0.6); for (let i = 0; i < 3; i++) k.box(0.125, 0.022, 0.034, { color: GOLD, at: [0, -0.27 - i * 0.07, 0.226 - i * 0.008], rot: [-0.12, 0, 0.35] }, 0.004);
  k.box(0.1, 0.12, 0.02, { color: '#fff', at: [-0.17, -0.12, 0.235] }, 0.006); k.box(0.06, 0.04, 0.024, { color: '#38b6ff', at: [-0.17, -0.1, 0.237] }, 0.004); // the badge
  both(x => both(z => { k.pipe([x * 0.2, 0.05, z * 0.18], [x * 0.46, 0.13, z * 0.4], 0.04, { color: DARK }, 0.03, 6); k.cyl(0.07, 0.12, { color: STEEL, at: [x * 0.46, 0.15, z * 0.4] }, 10); k.cyl(0.075, 0.03, { color: R, at: [x * 0.46, 0.11, z * 0.4] }, 10); })); both(s => k.pipe([s * 0.14, -0.15, -0.04], [s * 0.17, -0.3, -0.04], 0.022, { color: DARK }, 0.022, 5)); k.pipe([0, 0.2, -0.16], [0.03, 0.42, -0.2], 0.012, { color: DARK }, 0.008, 5); k.ball(0.03, { color: R, glow: 1.6, at: [0.03, 0.43, -0.2] }, 6, 5);
  const r = new Kit(); r.box(0.44, 0.012, 0.055, { color: '#c4cde0' }, 0.004); r.box(0.055, 0.012, 0.44, { color: '#c4cde0' }, 0.004); r.cyl(0.03, 0.05, { color: INK }, 6);
  return { body: k.build(), rotor: r.build(), bomb: bombShape() };
}
let shell: THREE.BufferGeometry | null = null;
/** The parcel the drones carry, also on its way down. */
export function bombShape() { if (shell) return shell; const k = new Kit(); k.ball(0.17, { color: INK, gloss: 1 }, 14, 10); k.tube([[-0.03, 0.176, 0.176], [0.03, 0.176, 0.176]], { color: GOLD, gloss: 0.8 }, 14); k.cyl(0.05, 0.09, { color: STEEL, at: [0, 0.18, 0] }, 8); for (let i = 0; i < 4; i++) k.box(0.02, 0.12, 0.12, { color: '#e8202e', at: [Math.sin(i * H) * 0.09, 0.22, Math.cos(i * H) * 0.09], rot: [0, i * H, 0] }, 0.005); k.ball(0.035, { color: '#ff3a1e', glow: 2.4, at: [0, -0.165, 0] }, 7, 5); return shell = k.build(); }
/** It got out of the lab, and the lab is glad. */
function jelly(): Parts {
  const k = new Kit(), C = '#3fe0f0', V = '#8a5cff';
  k.tube([[-0.06, 0.4, 0.4], [0.04, 0.43, 0.43], [0.18, 0.38, 0.38], [0.3, 0.25, 0.25], [0.37, 0.1, 0.1], [0.385, 0.01, 0.01]], { color: C, glow: 0.55, gloss: 1 }, 18); k.tube([[-0.1, 0.33, 0.33], [-0.05, 0.4, 0.4]], { color: V, glow: 0.7 }, 18);
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; k.ball(0.065, { color: V, glow: 0.9, at: [Math.sin(a) * 0.39, -0.06, Math.cos(a) * 0.39] }, 7, 5); if (i % 3 === 0) k.ball(0.06, { color: '#d8fbff', glow: 1.5, at: [Math.sin(a + 0.3) * 0.33, 0.2, Math.cos(a + 0.3) * 0.33] }, 7, 5); }
  both(s => { k.ball(0.085, { color: '#0f1830', gloss: 1, at: [s * 0.14, 0.08, 0.385] }, 10, 8); k.ball(0.03, { color: '#ffffff', glow: 1.8, at: [s * 0.14 + 0.03, 0.11, 0.455] }, 6, 5); }); k.ball(0.13, { color: '#e8fbff', glow: 2, at: [0, -0.1, 0] }, 10, 8);
  k.box(0.13, 0.1, 0.012, { color: '#ffe9b0', at: [0.3, -0.1, 0.28], rot: [0, 0.75, 0.15] }, 0.004); k.box(0.09, 0.015, 0.016, { color: '#e8202e', at: [0.302, -0.09, 0.283], rot: [0, 0.75, 0.15] }, 0.002); // still wears its label
  const t = new Kit(); t.pipe([0, 0, 0], [0.03, -0.28, 0.02], 0.045, { color: V, glow: 0.7 }, 0.032, 6); t.pipe([0.03, -0.28, 0.02], [-0.03, -0.55, 0], 0.032, { color: C, glow: 0.8 }, 0.02, 6); t.pipe([-0.03, -0.55, 0], [0.02, -0.78, 0.02], 0.02, { color: C, glow: 1 }, 0.006, 5); t.ball(0.04, { color: '#e8fbff', glow: 2.2, at: [0.02, -0.79, 0.02] }, 6, 5);
  return { body: k.build(), arm: t.build() };
}
/** Lends at forty percent a day. The fins are real, the smile is not. */
function shark(): Parts {
  const k = new Kit(), B = '#4f7fa8', D = '#35597c', L = '#eef4f8', R = '#c81e3a';
  k.push([0, 0, 0], [H, 0, 0]); k.tube([[-0.62, 0.05, 0.08, 0, 0.02], [-0.36, 0.15, 0.18, 0, 0.01], [0, 0.26, 0.27], [0.24, 0.25, 0.24], [0.44, 0.16, 0.14, 0, -0.05], [0.56, 0.04, 0.04, 0, -0.07]], { color: B, gloss: 1 }, 16); k.tube([[-0.4, 0.1, 0.1, 0, 0.09], [0, 0.2, 0.2, 0, 0.1], [0.22, 0.2, 0.17, 0, 0.1], [0.38, 0.11, 0.09, 0, 0.05]], { color: L, gloss: 0.8 }, 14); k.pop();
  k.box(0.3, 0.13, 0.12, { color: '#5c1424', at: [0, -0.1, 0.33], rot: [0.5, 0, 0] }, 0.04); for (let i = -3; i <= 3; i++) { k.cone(0.021, 0.075, { color: i === 1 ? GOLD : '#ffffff', gloss: 1, at: [i * 0.04, -0.075, 0.4 - Math.abs(i) * 0.018], rot: [Math.PI, 0, 0] }, 4); k.cone(0.019, 0.06, { color: '#ffffff', at: [i * 0.037 + 0.018, -0.155, 0.37 - Math.abs(i) * 0.018] }, 4); }
  both(s => { k.ball(0.052, { color: '#ffffff', at: [s * 0.185, 0.07, 0.3] }, 9, 7); k.ball(0.028, { color: INK, at: [s * 0.21, 0.065, 0.335] }, 7, 5); k.box(0.13, 0.035, 0.07, { color: D, at: [s * 0.185, 0.115, 0.31], rot: [0.2, 0, s * 0.5] }, 0.012); for (let i = 0; i < 3; i++) k.box(0.012, 0.12, 0.02, { color: D, at: [s * 0.262, -0.01, 0.12 - i * 0.055], rot: [0.3, 0, 0] }, 0.004); });
  k.box(0.045, 0.32, 0.24, { color: D, gloss: 0.9, at: [0, 0.32, -0.06], rot: [-0.55, 0, 0] }, 0.02, [0.7, 0.4]); k.box(0.04, 0.34, 0.15, { color: D, gloss: 0.9, at: [0, 0.16, -0.68], rot: [-0.6, 0, 0] }, 0.016, [0.8, 0.5]); k.box(0.04, 0.22, 0.12, { color: D, gloss: 0.9, at: [0, -0.1, -0.66], rot: [0.7, 0, 0] }, 0.016, [0.8, 0.9]);
  // collar, tie, and a bowler for the meetings
  k.push([0, -0.02, 0.17], [H, 0, 0]); k.tube([[-0.03, 0.27, 0.27], [0.03, 0.262, 0.262]], { color: L }, 18, false); k.pop(); k.box(0.1, 0.07, 0.05, { color: R, gloss: 1, at: [0, -0.27, 0.2] }, 0.018); k.box(0.1, 0.28, 0.03, { color: R, gloss: 1, at: [0, -0.42, 0.17], rot: [0.16, 0, 0] }, 0.012, 0.65); k.box(0.034, 0.05, 0.034, { color: GOLD, gloss: 1, at: [0, -0.38, 0.186], rot: [0.16, 0, 0] }, 0.005);
  k.push([0, 0.27, 0.16], [0.12, 0, 0.1]); k.cyl(0.18, 0.02, { color: INK }, 16); k.tube([[0, 0.12, 0.12], [0.08, 0.12, 0.12], [0.13, 0.07, 0.07], [0.145, 0.01, 0.01]], { color: INK, gloss: 0.9 }, 14); k.tube([[0.005, 0.125, 0.125], [0.035, 0.125, 0.125]], { color: GOLD, gloss: 1 }, 14, false); k.pop();
  for (const s of [-1, 1]) { k.cyl(0.055, 0.26, { color: STEEL, gloss: 1, at: [s * 0.12, 0.2, -0.3], rot: [H, 0, 0] }, 10); k.cone(0.045, 0.16, { color: '#7fe6ff', glow: 2, at: [s * 0.12, 0.2, -0.5], rot: [-H, 0, 0] }, 7); }
  const w = new Kit(); w.box(0.34, 0.035, 0.2, { color: D, gloss: 0.9, at: [0.13, -0.07, -0.05], rot: [0, 0.5, -0.4] }, 0.014, [0.6, 1]);
  return { body: k.build(), wing: w.build() };
}
/** One of the coils that keep a professor in the air. */
function coil(): Parts {
  const k = new Kit(), V = '#7d4dff'; k.cyl(0.2, 0.1, { color: INK, at: [0, -0.34, 0] }, 12); k.cyl(0.09, 0.62, { color: STEEL, at: [0, -0.02, 0] }, 10); for (let i = 0; i < 5; i++) k.geo(new THREE.TorusGeometry(0.17 - i * 0.012, 0.038, 7, 18), { color: i % 2 ? GOLD : '#e08a3a', gloss: 1, at: [0, -0.24 + i * 0.1, 0], rot: [H, 0, 0] });
  k.geo(new THREE.TorusGeometry(0.24, 0.05, 8, 20), { color: V, gloss: 1, at: [0, 0.3, 0], rot: [H, 0, 0] }); k.ball(0.17, { color: '#a8f4ff', glow: 2.2, at: [0, 0.36, 0] }, 12, 9); for (let i = 0; i < 3; i++) k.box(0.05, 0.16, 0.2, { color: DARK, at: [Math.sin(i * 2.094) * 0.2, -0.4, Math.cos(i * 2.094) * 0.2], rot: [0.3, i * 2.094, 0] }, 0.015); k.cone(0.12, 0.2, { color: '#8af4ff', glow: 1.8, at: [0, -0.5, 0], rot: [Math.PI, 0, 0] }, 8);
  return { body: k.build() };
}
/** The Foreman's aviary. */
function cage(): Parts {
  const k = new Kit(), O = '#e8591c'; for (const y of [-0.72, 0.62]) k.geo(new THREE.TorusGeometry(0.72, 0.07, 8, 24), { color: y > 0 ? O : INK, gloss: 1, at: [0, y, 0], rot: [H, 0, 0] }); k.cyl(0.72, 0.08, { color: DARK, at: [0, -0.74, 0] }, 20); k.geo(new THREE.TorusGeometry(0.725, 0.03, 6, 24), { color: STEEL, at: [0, -0.05, 0], rot: [H, 0, 0] });
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, x = Math.sin(a) * 0.71, z = Math.cos(a) * 0.71; k.pipe([x, -0.72, z], [x, 0.62, z], 0.026, { color: STEEL, gloss: 1 }, 0.026, 5); k.pipe([x, 0.62, z], [x * 0.14, 1, z * 0.14], 0.026, { color: STEEL, gloss: 1 }, 0.022, 5); } k.cyl(0.13, 0.1, { color: O, at: [0, 1.02, 0] }, 10); k.geo(new THREE.TorusGeometry(0.12, 0.035, 6, 14), { color: GOLD, gloss: 1, at: [0, 1.18, 0] }); k.box(0.26, 0.2, 0.07, { color: GOLD, gloss: 1, at: [0, -0.05, 0.74] }, 0.03); k.box(0.05, 0.08, 0.08, { color: INK, at: [0, -0.07, 0.75] }, 0.01);
  const b = new Kit(); for (const [x, y, z] of [[-0.26, -0.44, 0.14], [0.26, -0.46, 0.12], [0, -0.45, -0.28]] as const) { b.geo(new THREE.SphereGeometry(0.21, 10, 8), { color: '#ffd12e', at: [x, y, z] }); b.cone(0.06, 0.14, { color: '#ff8a1e', at: [x, y, z + 0.25], rot: [H, 0, 0] }, 5); both(s => b.ball(0.05, { color: INK, at: [x + s * 0.08, y + 0.07, z + 0.17] }, 6, 5)); b.tube([[0.12, 0.19, 0.19], [0.22, 0.1, 0.1]].map(([h, r]) => [y + h, r, r, x, z] as [number, number, number, number, number]), { color: '#e8591c' }, 9); }
  return { body: k.build(), birds: b.build() };
}
let seat: THREE.BufferGeometry | null = null;
/** What the Chairman sits in when he takes off. */
export function throne() { if (!seat) { const k = new Kit(), R = '#a8182a', q = (s: number) => [s * 0.62, 0] as const; k.box(1.15, 0.2, 1, { color: R, gloss: 0.7, at: [0, 0, 0] }, 0.09); k.box(1.25, 0.12, 1.1, { color: GOLD, gloss: 1, at: [0, -0.14, 0] }, 0.04); k.box(1.1, 1.75, 0.2, { color: R, gloss: 0.7, at: [0, 0.85, -0.56], rot: [-0.12, 0, 0] }, 0.09, 0.85); k.box(1.2, 0.16, 0.26, { color: GOLD, gloss: 1, at: [0, 1.76, -0.67] }, 0.05); for (let i = 0; i < 6; i++) k.ball(0.04, { color: GOLD, at: [(i % 3 - 1) * 0.3, 0.6 + Math.floor(i / 3) * 0.5, -0.42 - Math.floor(i / 3) * 0.06] }, 6, 5); both(s => { k.box(0.17, 0.12, 0.95, { color: GOLD, gloss: 1, at: [q(s)[0], 0.42, 0.02] }, 0.04); k.box(0.12, 0.4, 0.12, { color: INK, at: [q(s)[0], 0.2, 0.36] }, 0.03); k.ball(0.09, { color: '#ff3a4a', glow: 1.6, at: [s * 0.5, 1.88, -0.68] }, 8, 6); }); k.cyl(0.14, 0.3, { color: STEEL, at: [0, -0.34, 0] }, 10); for (let i = 0; i < 5; i++) k.box(0.12, 0.08, 0.55, { color: INK, at: [Math.sin(i * 1.257) * 0.26, -0.5, Math.cos(i * 1.257) * 0.26], rot: [0, i * 1.257, 0] }, 0.03); seat = k.build(); } const mat = inkMaterial(false), m = new THREE.Mesh(seat, mat); m.castShadow = true; return m; }

const MAKE: Record<FlyRole, () => Parts> = { Canary: canary, Intern: intern, Jelly: jelly, Shark: shark, Coil: coil, Cage: cage }, made = new Map<FlyRole, Parts>();
export class Wings implements Body {
  readonly root = new THREE.Group(); readonly mat: InkMaterial = inkMaterial(false, 0.75); readonly head: THREE.Object3D; readonly chest: THREE.Object3D; guard = 1; fallTime = 0;
  /** What it carries. */ readonly load: THREE.Object3D | null = null;
  /** How hard the wings beat, and how far it leans into the way it goes. */ beat = 1; lean = 0; bank = 0; /** Shakes with rage, 0 to 1. */ rage = 0;
  private readonly body = new THREE.Group(); private moving: THREE.Object3D[] = []; private t = Math.random() * 9; private jolt = 0;
  constructor(readonly kind: FlyRole) {
    let g = made.get(kind); if (!g) made.set(kind, g = MAKE[kind]());
    const part = (geo: THREE.BufferGeometry, x = 0, y = 0, z = 0) => { const m = thrifty(new THREE.Mesh(geo, this.mat), true); m.castShadow = true; m.position.set(x, y, z); this.body.add(m); return m; };
    this.root.add(this.body); this.head = this.chest = part(g.body);
    if (g.wing) for (const s of [1, -1]) { const w = part(g.wing, s * 0.26, 0.05, -0.04); w.scale.x = s; this.moving.push(w); }
    if (g.rotor) for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const r = part(g.rotor, x * 0.46, 0.23, z * 0.4); r.castShadow = false; this.moving.push(r); }
    if (g.arm) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, m = part(g.arm, Math.sin(a) * 0.24, -0.08, Math.cos(a) * 0.24); m.rotation.y = a; this.moving.push(m); }
    if (g.bomb) this.load = part(g.bomb, 0, -0.42, -0.04); if (g.birds) this.moving.push(part(g.birds));
  }
  setWeapon() { /* none of them holds a gun */ } recoil() { /* nor feels one */ } shove() { /* it is falling already */ } rise() { return true; }
  muzzleWorld(out: THREE.Vector3) { return this.head.getWorldPosition(out); }
  hit() { this.jolt = 1; } die() { this.fallTime = 1e-3; }
  update({ dt }: { dt: number }) {
    this.t += dt; this.jolt *= Math.exp(-dt * 9); const { t, body, kind } = this, shake = this.rage * 0.05 + this.jolt * 0.09;
    body.position.set(Math.sin(t * 71) * shake, Math.cos(t * 63) * shake, 0); body.rotation.set(this.lean, 0, this.bank + Math.sin(t * 40) * this.jolt * 0.3); body.scale.setScalar(1);
    if (kind === 'Canary') { const a = Math.sin(t * 24 * this.beat); this.moving.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (this.beat ? 0.25 + a * 0.85 : 1.15); w.rotation.x = -0.2 - a * 0.2; }); }
    else if (kind === 'Shark') { const a = Math.sin(t * 5 * (0.6 + this.beat)); body.rotation.y = a * 0.13; this.moving.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (a * 0.22 - 0.05); w.rotation.y = (i ? -1 : 1) * this.lean * 0.4; }); }
    else if (kind === 'Intern') this.moving.forEach((r, i) => { r.rotation.y += dt * (i % 2 ? 41 : -41) * this.beat; });
    else if (kind === 'Jelly') { const p = Math.sin(t * 3.2 * this.beat); body.scale.set(1 + p * 0.07, 1 - p * 0.1, 1 + p * 0.07); this.moving.forEach((m, i) => { m.rotation.x = 0.16 + Math.sin(t * 2.6 + i * 1.1) * 0.22; m.rotation.z = Math.cos(t * 2.1 + i * 1.7) * 0.18; }); }
    else if (kind === 'Coil') body.rotation.y = t * 5; else for (const b of this.moving) { b.position.set(Math.sin(t * 9) * 0.05, Math.abs(Math.sin(t * 14)) * 0.12 * (1 + this.rage), Math.cos(t * 11) * 0.05); b.rotation.y = Math.sin(t * 3) * 0.5; }
  }
  dispose() { this.mat.dispose(); }
}
