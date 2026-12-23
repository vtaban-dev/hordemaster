import * as THREE from 'three';
import { inkMaterial } from './ink';
import { Kit, type V3 } from './kit';

const H = Math.PI / 2, DARK = '#262c42', STEEL = '#566080', GREY = '#8e99b8', RUBBER = '#1b1c26';
export interface Coat { main: string; trim: string; light: string; hull: string }
/** Ours: blue steel with copper, like the hero's armor. */
export const OURS: Coat = { main: '#5a6c96', trim: '#d9793a', light: '#ffd9a0', hull: '#39435f' };

type Fn = (s: number) => void;
const both = (f: Fn) => { f(1); f(-1); };
let ink: ReturnType<typeof inkMaterial> | null = null;
const mesh = (k: Kit) => { const m = new THREE.Mesh(k.build(), ink ??= inkMaterial(false)); m.castShadow = m.receiveShadow = true; return m; };

/** A pair of wheels on their axle, turning around X. */
function axle(r: number, w: number, wide: number, hub: string) {
  const k = new Kit(); both(s => { k.push([s * wide, 0, 0], [0, 0, H]);
    k.tube([[-w / 2, r * 0.8, r * 0.8], [-w * 0.42, r, r], [w * 0.42, r, r], [w / 2, r * 0.8, r * 0.8]], { color: RUBBER, gloss: 0.3 }, 14); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; k.box(0.13, w * 0.96, 0.13, { color: '#30323f', at: [Math.cos(a) * r, 0, Math.sin(a) * r], rot: [0, -a, 0] }, 0.03); }
    k.cyl(r * 0.56, w * 1.04, { color: hub, gloss: 1 }, 10); k.cyl(r * 0.24, w * 1.16, { color: DARK }, 8); for (let i = 0; i < 5; i++) { const a = i * 1.257; k.box(r * 0.5, w * 1.1, 0.07, { color: DARK, at: [Math.cos(a) * r * 0.34, 0, Math.sin(a) * r * 0.34], rot: [0, -a, 0] }, 0.02); } k.pop(); });
  k.pipe([-wide, 0, 0], [wide, 0, 0], 0.09, { color: STEEL, gloss: 1 }); return mesh(k);
}
/** Somebody at the wheel: only a helmet, shoulders and hands are ever seen. */
function driver(k: Kit, x: number, y: number, z: number, skin: string, cap: string) {
  k.push([x, y, z]); k.box(0.62, 0.5, 0.4, { color: DARK, panel: 0.5, at: [0, 0.1, 0] }, 0.14); k.ball(0.25, { color: skin, at: [0, 0.58, 0.02], scale: [1, 1.05, 1] }, 12, 9); k.tube([[0, 0.28, 0.28], [0.12, 0.27, 0.27], [0.25, 0.14, 0.14]], { color: cap, gloss: 1, at: [0, 0.6, 0] }, 10); k.box(0.42, 0.13, 0.1, { color: '#ffb84a', glow: 0.9, at: [0, 0.6, 0.23] }, 0.04);
  both(s => { k.pipe([s * 0.3, 0.22, 0], [s * 0.2, 0.05, 0.5], 0.08, { color: skin }); }); k.geo(new THREE.TorusGeometry(0.21, 0.035, 6, 14), { color: RUBBER, at: [0, 0.08, 0.55], rot: [-0.5, 0, 0] }); k.pop();
}
export interface Vehicle { root: THREE.Group; body: THREE.Object3D; wheels: THREE.Object3D[]; /** Metres from wheel hub to ground. */ r: number; /** Where somebody stands. */ deck: THREE.Vector3; rotor?: THREE.Object3D }
function assemble(k: Kit, wheels: [THREE.Object3D, number][], r: number, deck: [number, number, number], rotor?: THREE.Object3D): Vehicle {
  const root = new THREE.Group(), body = new THREE.Group(); body.add(mesh(k)); root.add(body); for (const [w, z] of wheels) { w.position.set(0, r, z); root.add(w); } if (rotor) body.add(rotor); return { root, body, wheels: wheels.map(w => w[0]), r, deck: new THREE.Vector3(...deck), ...(rotor ? { rotor } : {}) };
}

/** A long-legged buggy with an open deck behind the cage. Nose on +Z. The raiders' ones carry spikes and scrap plates. */
export function buggy(c: Coat, raider: boolean): Vehicle {
  const k = new Kit(), tube = raider ? '#3a3038' : GREY;
  k.box(1.5, 0.42, 4.3, { color: c.hull, panel: 0.8, at: [0, 0.86, 0] }, 0.14); k.box(1.34, 0.42, 1.5, { color: c.main, panel: 1, at: [0, 1.16, 1.42], rot: [0.12, 0, 0] }, 0.16, [0.78, 0.92]); k.box(0.36, 0.1, 1.4, { color: c.trim, at: [0, 1.38, 1.42], rot: [0.12, 0, 0] }, 0.04); k.box(1.62, 0.5, 0.3, { color: DARK, panel: 0.6, at: [0, 0.82, 2.3], rot: [-0.25, 0, 0] }, 0.12);
  both(s => {
    k.box(0.44, 0.5, 1.9, { color: c.main, panel: 1, at: [s * 0.92, 0.98, -0.1] }, 0.14, 0.9); k.box(0.46, 0.12, 1.7, { color: c.trim, at: [s * 0.94, 1.12, -0.1] }, 0.04); k.box(0.66, 0.12, 1.1, { color: c.hull, panel: 0.6, at: [s * 1.16, 1.32, 1.5], rot: [0.05, 0, s * -0.1] }, 0.05, 0.8); k.box(0.7, 0.12, 1.2, { color: c.hull, panel: 0.6, at: [s * 1.2, 1.42, -1.5], rot: [-0.05, 0, s * -0.1] }, 0.05, 0.8);
    for (const z of [1.5, -1.5]) { k.pipe([s * 0.6, 0.9, z], [s * 1.12, 0.6, z], 0.07, { color: GREY, gloss: 1 }); k.pipe([s * 0.6, 1.25, z - 0.25], [s * 1.05, 0.68, z], 0.1, { color: c.trim, gloss: 1 }); }
    k.cyl(0.17, 0.14, { color: DARK, at: [s * 0.46, 1.12, 2.24], rot: [H, 0, 0] }, 12); k.cyl(0.13, 0.16, { color: c.light, glow: 2.2, at: [s * 0.46, 1.12, 2.25], rot: [H, 0, 0] }, 12); k.box(0.24, 0.1, 0.06, { color: '#ff3b2e', glow: 2.2, at: [s * 0.62, 0.98, -2.2] }, 0.02);
    // the cage around the driver
    k.pipe([s * 0.62, 1.2, 0.95], [s * 0.52, 2.12, 0.32], 0.06, { color: tube, gloss: 1 }); k.pipe([s * 0.52, 2.12, 0.32], [s * 0.52, 2.12, -0.42], 0.06, { color: tube, gloss: 1 }); k.pipe([s * 0.52, 2.12, -0.42], [s * 0.66, 1.2, -0.66], 0.06, { color: tube, gloss: 1 });
    k.pipe([s * 0.5, 1.1, -2.1], [s * 0.72, 1.7, -2.5], 0.09, { color: STEEL, gloss: 1 }, 0.12); k.cyl(0.08, 0.06, { color: '#ff8a2a', glow: 2, at: [s * 0.73, 1.72, -2.52], rot: [-0.5, 0, 0] }, 8);
  });
  for (const z of [0.32, -0.42]) k.pipe([-0.52, 2.12, z], [0.52, 2.12, z], 0.06, { color: tube, gloss: 1 }); k.box(1.02, 0.06, 0.7, { color: c.main, panel: 0.8, at: [0, 2.2, -0.05] }, 0.03); for (let i = -1; i < 2; i++) k.box(0.24, 0.16, 0.12, { color: i ? c.light : '#fff6e0', glow: 1.9, at: [i * 0.32, 2.28, 0.32] }, 0.04);
  driver(k, 0, 1.14, 0.02, raider ? '#6fae4a' : '#8fc25c', raider ? '#7a4630' : c.trim);
  // the engine under the deck, and the deck
  k.box(1.1, 0.4, 1.3, { color: DARK, panel: 0.8, gloss: 1, at: [0, 1.14, -1.4] }, 0.1); for (let i = 0; i < 4; i++) both(s => k.box(0.2, 0.14, 0.2, { color: GREY, at: [s * 0.5, 1.2, -0.95 - i * 0.3] }, 0.04)); k.box(1.36, 0.1, 1.5, { color: STEEL, panel: 1, at: [0, 1.42, -1.42] }, 0.04); k.box(1.4, 0.06, 0.1, { color: c.trim, at: [0, 1.48, -2.12] }, 0.02);
  if (raider) { for (let i = -3; i < 4; i++) k.cone(0.09, 0.62, { color: '#d8d2c4', gloss: 1, at: [i * 0.24, 0.82, 2.66], rot: [H, 0, 0] }, 6); both(s => { k.box(0.1, 0.72, 1.3, { color: '#7a4630', panel: 1, at: [s * 1.2, 1.02, -0.05], rot: [0, 0, s * 0.12] }, 0.03); for (const z of [-0.5, 0.4]) k.cone(0.08, 0.5, { color: '#d8d2c4', gloss: 1, at: [s * 1.45, 1.02, z], rot: [0, 0, s * -H] }, 6); k.pipe([s * 0.6, 1.45, -2.1], [s * 0.6, 3.2, -2.3], 0.03, { color: DARK }); k.box(0.04, 0.5, 0.8, { color: c.trim, at: [s * 0.6, 2.9, -2.66], rot: [0.1, 0.1, 0] }, 0.01, [1, 0.6]); }); k.ball(0.24, { color: '#e6dcc0', at: [0, 1.02, 2.5] }, 10, 8); }
  return assemble(k, [[axle(0.62, 0.46, 1.32, c.trim), 1.5], [axle(0.68, 0.56, 1.36, c.trim), -1.5]], 0.62, [0, 1.47, -1.3]);
}
/** A one-seat ram: an engine, a plough, and a load of dynamite. */
export function ram(c: Coat): Vehicle {
  const k = new Kit(); k.box(1, 0.5, 2.4, { color: c.hull, panel: 1, at: [0, 0.8, 0] }, 0.16); k.box(1.9, 0.9, 0.2, { color: c.main, panel: 1, at: [0, 0.78, 1.5], rot: [-0.3, 0, 0] }, 0.1, 0.86); for (let i = -2; i < 3; i++) k.cone(0.12, 0.7, { color: '#d8d2c4', gloss: 1, at: [i * 0.4, 0.62, 1.85], rot: [H, 0, 0] }, 6);
  for (let i = 0; i < 6; i++) k.cyl(0.17, 0.95, { color: '#e8302a', gloss: 1, at: [(i % 3 - 1) * 0.36, 1.32 + (i > 2 ? 0.34 : 0), -0.75], rot: [H, 0, 0] }, 9); k.box(1.2, 0.12, 0.16, { color: '#ffd23c', at: [0, 1.5, -0.75] }, 0.03); k.ball(0.17, { color: '#ff5a2a', glow: 2.6, at: [0, 1.95, -0.75] }, 8, 6); driver(k, 0, 1.02, 0.2, '#b6d84a', '#e8302a');
  return assemble(k, [[axle(0.5, 0.36, 0.86, c.trim), 0.95], [axle(0.56, 0.42, 0.9, c.trim), -0.95]], 0.5, [0, 1.2, -0.6]);
}
/** The road train: a truck with a plough, a rocket rack and too much fuel on its back. */
export function truck(c: Coat): Vehicle {
  const k = new Kit(); k.box(2.3, 0.6, 9, { color: c.hull, panel: 0.8, at: [0, 1.4, 0] }, 0.2); k.box(2.7, 2.1, 2.4, { color: c.main, panel: 1, at: [0, 2.6, 2.5] }, 0.3, [0.86, 0.8]); k.box(2.1, 0.5, 0.2, { color: '#ffb84a', glow: 1.2, at: [0, 2.95, 3.62], rot: [-0.2, 0, 0] }, 0.08); k.box(3.3, 1.5, 0.3, { color: '#7a4630', panel: 1, at: [0, 1.3, 4.7], rot: [-0.3, 0, 0] }, 0.14, 0.86); for (let i = -3; i < 4; i++) k.cone(0.15, 0.9, { color: '#d8d2c4', gloss: 1, at: [i * 0.46, 1.1, 5.2], rot: [H, 0, 0] }, 6);
  both(s => { k.pipe([s * 1.15, 2.4, 1.1], [s * 1.15, 4.8, 0.9], 0.15, { color: GREY, gloss: 1 }, 0.19); k.cyl(0.14, 0.06, { color: '#ff8a2a', glow: 2.2, at: [s * 1.15, 4.84, 0.9] }, 8); k.box(0.24, 1.5, 5, { color: '#7a4630', panel: 1, at: [s * 1.5, 2.1, -1.6], rot: [0, 0, s * 0.1] }, 0.08); k.box(0.26, 0.3, 4.6, { color: c.trim, at: [s * 1.56, 2.3, -1.6], rot: [0, 0, s * 0.1] }, 0.05); for (let i = 0; i < 5; i++) k.cone(0.1, 0.6, { color: '#d8d2c4', at: [s * 1.86, 2, -3.6 + i], rot: [0, 0, s * -H] }, 6); k.box(0.3, 0.3, 0.1, { color: '#ff3b2e', glow: 2.4, at: [s * 0.9, 1.6, -4.5] }, 0.04); });
  // the fuel at the back: it glows, so everybody knows
  both(s => { k.cyl(0.62, 2.6, { color: '#c8342a', panel: 0.6, gloss: 1, at: [s * 0.68, 2.4, -3.2], rot: [H, 0, 0] }, 14); for (const z of [-4.1, -3.2, -2.3]) k.cyl(0.66, 0.16, { color: '#ffd23c', at: [s * 0.68, 2.4, z], rot: [H, 0, 0] }, 14); k.cyl(0.34, 0.1, { color: '#ff7a1e', glow: 2.2, at: [s * 0.68, 2.4, -4.52], rot: [H, 0, 0] }, 12); });
  k.push([0, 3.9, -0.6], [0.22, 0, 0]); k.box(2, 0.9, 1.7, { color: c.hull, panel: 1 }, 0.12); for (let x = -1; x < 2; x++) for (const y of [-0.2, 0.2]) { k.cyl(0.17, 0.2, { color: DARK, at: [x * 0.58, y, -0.86], rot: [H, 0, 0] }, 10); k.cyl(0.1, 0.24, { color: '#ff5a2a', glow: 1.6, at: [x * 0.58, y, -0.86], rot: [H, 0, 0] }, 8); } k.pop(); k.cyl(0.5, 0.8, { color: DARK, at: [0, 3.1, -0.6] }, 10); k.box(2.2, 0.2, 2.6, { color: STEEL, panel: 1, at: [0, 2.72, -0.6] }, 0.06);
  k.pipe([0, 3.6, 2.4], [0, 6.2, 2.2], 0.04, { color: DARK }); k.box(0.05, 1, 1.7, { color: c.trim, at: [0, 5.6, 1.3], rot: [0.08, 0.1, 0] }, 0.01, [1, 0.7]);
  const w = () => axle(0.86, 0.66, 1.46, c.trim); return assemble(k, [[w(), 3], [w(), -1.4], [w(), -3.3]], 0.86, [0, 2.82, -1.6]);
}
/** A gyrocopter made of scrap: a pod, a boom, a gun on each side. `k` 2 is the armored one. */
export function copter(c: Coat, heavy: boolean): Vehicle {
  const k = new Kit(); k.tube([[-1.5, 0.5, 0.5], [-0.9, 0.86, 0.9], [0.4, 0.92, 0.95], [1.3, 0.62, 0.6], [1.75, 0.24, 0.24]], { color: c.main, panel: 1, rot: [H, 0, 0] }, 10, false); k.box(1.05, 0.5, 0.9, { color: '#ffb84a', glow: 0.8, at: [0, 0.5, 0.86], rot: [0.5, 0, 0] }, 0.2, 0.7); k.pipe([0, 0.15, -1.2], [0, 0.5, -4], 0.24, { color: c.hull }, 0.1); k.box(0.12, 1.3, 0.8, { color: c.trim, at: [0, 0.9, -4], rot: [0.35, 0, 0] }, 0.04, [0.8, 0.7]); k.box(1.7, 0.1, 0.5, { color: c.main, at: [0, 0.5, -3.7] }, 0.03, 0.8); k.cyl(0.14, 0.9, { color: DARK, at: [0, 1.25, 0] }, 8);
  both(s => { k.box(1.2, 0.14, 0.7, { color: c.hull, panel: 0.6, at: [s * 1.2, 0, 0.1] }, 0.05, 0.9); k.cyl(0.22, 1.2, { color: STEEL, panel: 0.6, at: [s * 1.6, -0.18, 0.25], rot: [H, 0, 0] }, 10); k.pipe([s * 1.6, -0.18, 0.8], [s * 1.6, -0.18, 1.7], 0.08, { color: DARK }); k.pipe([s * 0.7, -0.8, 1], [s * 0.7, -0.8, -1.1], 0.07, { color: DARK }); for (const z of [0.6, -0.6]) k.pipe([s * 0.4, -0.2, z], [s * 0.7, -0.8, z], 0.05, { color: DARK }); k.cyl(0.18, 0.1, { color: '#ff8a2a', glow: 2.2, at: [s * 0.4, 0.2, -1.52], rot: [H, 0, 0] }, 10);
    if (heavy) { k.box(0.24, 1.3, 2.2, { color: '#7a4630', panel: 1, at: [s * 1.02, 0.1, 0], rot: [0, 0, s * 0.14] }, 0.08); for (const y of [-0.5, -0.86]) k.cyl(0.16, 1.1, { color: '#ff5a2a', at: [s * 1.6, y, 0.2], rot: [H, 0, 0] }, 8); } });
  k.ball(0.16, { color: '#ff3b2e', glow: 2.4, at: [0, -0.42, 1.3] }, 8, 6); for (let i = -1; i < 2; i++) k.cone(0.07, 0.4, { color: '#d8d2c4', at: [i * 0.2, -0.3, 1.75], rot: [H, 0, 0] }, 5);
  const r = new Kit(); for (let i = 0; i < 3; i++) { const a = i * 2.094; r.box(3.3, 0.05, 0.26, { color: '#3a3f56', at: [Math.cos(a) * 1.7, 0, -Math.sin(a) * 1.7], rot: [0, a, 0] }, 0.02); r.box(0.4, 0.06, 0.28, { color: c.trim, at: [Math.cos(a) * 3.1, 0, -Math.sin(a) * 3.1], rot: [0, a, 0] }, 0.02); } r.cyl(0.24, 0.3, { color: DARK }, 8); const rotor = mesh(r); rotor.position.y = 1.7;
  const v = assemble(k, [], 0, [0, 0, 0], rotor); if (heavy) v.body.scale.setScalar(1.6); return v;
}
/** A lookout beside the road, with fuel at its feet. */
export function outpost(c: Coat) {
  const k = new Kit(); for (const a of [-1, 1]) for (const b of [-1, 1]) { k.pipe([a * 1.7, 0, b * 1.7], [a * 1.1, 5, b * 1.1], 0.17, { color: '#7a4630' }); k.pipe([a * 1.6, 0.6, b * 1.6], [a * 1.2, 4.2, -b * 1.2], 0.07, { color: DARK }); }
  k.box(3.2, 0.26, 3.2, { color: STEEL, panel: 1, at: [0, 5.1, 0] }, 0.06); both(s => { k.box(0.16, 0.95, 3.2, { color: c.main, panel: 1, at: [s * 1.55, 5.65, 0] }, 0.05); k.box(3.2, 0.95, 0.16, { color: c.main, panel: 1, at: [0, 5.65, s * 1.55] }, 0.05); k.pipe([s * 1.4, 5.2, 1.4], [s * 1.3, 7.7, 1.2], 0.08, { color: DARK }); k.pipe([s * 1.4, 5.2, -1.4], [s * 1.3, 7.7, -1.2], 0.08, { color: DARK }); }); k.box(3.5, 0.2, 3.5, { color: c.hull, panel: 1, at: [0, 7.8, 0] }, 0.08, 0.8); k.box(3.5, 0.16, 0.2, { color: c.trim, at: [0, 5.2, -1.68] }, 0.04); k.ball(0.2, { color: '#ff3b2e', glow: 2.6, at: [0, 8.1, 0] }, 8, 6);
  for (const [x, z] of [[-1.1, -2.3], [0, -2.7], [1, -2.2]]) { k.cyl(0.5, 1.3, { color: '#c8342a', gloss: 1, at: [x, 0.65, z] }, 12); for (const y of [0.3, 1]) k.cyl(0.53, 0.12, { color: '#ffd23c', at: [x, y, z] }, 12); }
  const g = new THREE.Group(); g.add(mesh(k)); return g;
}
export const rocket = () => { const k = new Kit(); k.cyl(0.15, 0.9, { color: '#e8e2d2', gloss: 1, rot: [H, 0, 0] }, 8); k.cone(0.16, 0.4, { color: '#e8302a', gloss: 1, at: [0, 0, 0.62], rot: [H, 0, 0] }, 8); for (let i = 0; i < 4; i++) k.box(0.5, 0.04, 0.24, { color: '#e8302a', at: [0, 0, -0.36], rot: [0, 0, i * H / 2] }, 0.01); k.cyl(0.12, 0.1, { color: '#ffd23c', glow: 3, at: [0, 0, -0.5], rot: [H, 0, 0] }, 8); return mesh(k); };

/** The gun everything is about: a ring on the deck, a yoke that turns, and six barrels that spin. The gunner stands behind it, at the origin. */
export function turret(c: Coat) {
  const ring = new Kit(), yoke = new Kit(), gun = new Kit(), spin = new Kit(), z = 0.86; ring.cyl(0.78, 0.12, { color: DARK, panel: 0.5, at: [0, 0.02, 0] }, 20); ring.geo(new THREE.TorusGeometry(0.74, 0.05, 6, 28), { color: c.trim, gloss: 1, at: [0, 0.09, 0], rot: [H, 0, 0] });
  yoke.box(0.26, 0.9, 0.24, { color: STEEL, panel: 0.6, at: [0, 0.5, z], rot: [-0.1, 0, 0] }, 0.06, 0.8); both(s => { yoke.box(0.09, 0.5, 0.26, { color: c.main, at: [s * 0.24, 1.08, z] }, 0.03); }); yoke.box(0.62, 0.12, 0.3, { color: c.main, at: [0, 0.86, z] }, 0.04);
  // the gun turns around its own pin at (0, 0, 0)
  gun.box(0.34, 0.36, 0.8, { color: c.hull, panel: 1, at: [0, 0, 0] }, 0.09); gun.box(0.14, 0.08, 0.7, { color: c.trim, at: [0, 0.2, 0] }, 0.03); both(s => { gun.box(0.5, 0.72, 0.07, { color: c.main, panel: 1, at: [s * 0.42, 0.1, 0.4], rot: [0, s * 0.25, 0] }, 0.1, 0.9); gun.box(0.52, 0.09, 0.09, { color: c.trim, at: [s * 0.42, 0.4, 0.4], rot: [0, s * 0.25, 0] }, 0.02); gun.pipe([s * 0.12, 0.02, -0.4], [s * 0.16, 0.02, -0.62], 0.03, { color: DARK }); gun.pipe([s * 0.16, -0.08, -0.62], [s * 0.16, 0.12, -0.62], 0.035, { color: RUBBER }); }); gun.cyl(0.24, 0.36, { color: '#4a5270', panel: 0.6, at: [0.34, -0.12, -0.05], rot: [H, 0, 0] }, 12); both(s => { gun.box(0.24, 0.4, 0.9, { color: c.main, panel: 1, at: [s * 0.86, 0.12, 0.1] }, 0.06); gun.box(0.26, 0.06, 0.92, { color: c.trim, at: [s * 0.86, 0.3, 0.1] }, 0.02); for (const y of [0.02, 0.21]) { gun.cyl(0.085, 0.06, { color: DARK, at: [s * 0.86, y, 0.56], rot: [H, 0, 0] }, 10); gun.cone(0.06, 0.14, { color: '#e8302a', gloss: 1, at: [s * 0.86, y, 0.6], rot: [H, 0, 0] }, 8); } gun.box(0.3, 0.1, 0.16, { color: STEEL, at: [s * 0.66, 0.16, 0.05] }, 0.02); }); gun.cyl(0.2, 0.2, { color: DARK, gloss: 1, at: [0, 0, 0.48], rot: [H, 0, 0] }, 12);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; spin.pipe([Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0.5], [Math.cos(a) * 0.105, Math.sin(a) * 0.105, 1.62], 0.036, { color: '#aab4cc', gloss: 1 }); } for (const q of [0.85, 1.5]) spin.cyl(0.165, 0.09, { color: q > 1 ? c.trim : DARK, gloss: 1, at: [0, 0, q], rot: [H, 0, 0] }, 12);
  const root = new THREE.Group(), turn = new THREE.Group(), tilt = new THREE.Group(), barrels = mesh(spin); root.add(mesh(ring), turn); turn.add(mesh(yoke), tilt); tilt.position.set(0, 1.2, z); tilt.add(mesh(gun), barrels); return { root, turn, tilt, barrels, tip: new THREE.Vector3(0, 0, 1.7) };
}

/* ---------- on the water ---------- */
/** A hull from stern to bow: `w` half its width, `deck` how high it stands out of the water. */
function hull(k: Kit, w: number, L: number, deck: number, color: string, keel: string) {
  const ring = (z: number, a: number, up: number, low: number): V3[] => [[a * 0.45, low, z], [a * 0.86, 0.1, z], [a, up, z], [-a, up, z], [-a * 0.86, 0.1, z], [-a * 0.45, low, z]], at = (o: number, lift: number) => [ring(-L / 2, (w * 0.9 + o), deck + lift, -0.7), ring(-L * 0.2, w + o, deck + lift, -0.8), ring(L * 0.12, w * 0.96 + o, deck * 1.08 + lift, -0.7), ring(L * 0.34, w * 0.62 + o, deck * 1.22 + lift, -0.2), ring(L * 0.5, w * 0.1 + o, deck * 1.42 + lift, deck * 0.75)];
  k.loft(at(0, 0), { color, panel: 1 }); k.loft(at(0.06, 0).map(r => r.map(([x, y, z]): V3 => [x, y > 0.5 ? y : Math.max(y, deck * 0.72 + (z / L + 0.5) * deck * 0.4), z])), { color: keel });
}
/** Two outboard motors at the stern. */
const motors = (k: Kit, x: number, z: number, c: Coat) => both(s => { k.box(0.5, 0.75, 0.62, { color: c.main, panel: 0.7, at: [s * x, 1.4, z - 0.4] }, 0.14, 0.85); k.box(0.52, 0.12, 0.64, { color: c.trim, at: [s * x, 1.3, z - 0.4] }, 0.04); k.box(0.2, 1.3, 0.3, { color: DARK, at: [s * x, 0.5, z - 0.4] }, 0.05); });
/** Something to stand the gun on, over a hull. The raiders' boats carry spikes and scrap plates. */
export function gunboat(c: Coat, raider: boolean): Vehicle {
  const k = new Kit(), tube = raider ? '#3a3038' : GREY; hull(k, 1.5, 7.4, 1.05, c.hull, c.main); k.box(2.3, 0.14, 4.2, { color: STEEL, panel: 1, at: [0, 1.1, -1.3] }, 0.04); k.box(1.9, 0.16, 1.7, { color: STEEL, panel: 1, at: [0, 1.38, -1.4] }, 0.05); k.box(1.8, 0.07, 0.12, { color: c.trim, at: [0, 1.47, -2.2] }, 0.02);
  k.box(1.7, 0.55, 1.5, { color: c.main, panel: 1, at: [0, 1.42, 1.15], rot: [0.1, 0, 0] }, 0.18, [0.8, 0.86]); k.box(0.34, 0.1, 1.9, { color: c.trim, at: [0, 1.62, 1.6], rot: [0.02, 0, 0] }, 0.03); k.box(1.4, 0.46, 0.08, { color: '#ffb84a', glow: 0.7, at: [0, 1.86, 0.72], rot: [-0.55, 0, 0] }, 0.05); driver(k, 0, 1.2, -0.02, raider ? '#6fae4a' : '#8fc25c', raider ? '#7a4630' : c.trim); motors(k, 0.62, -3.6, c);
  both(s => { k.pipe([s * 1.36, 1.1, 0.7], [s * 1.36, 1.72, 0.4], 0.05, { color: tube, gloss: 1 }); k.pipe([s * 1.36, 1.72, 0.4], [s * 1.36, 1.72, -3], 0.05, { color: tube, gloss: 1 }); for (const z of [-1.2, -3]) k.pipe([s * 1.36, 1.1, z], [s * 1.36, 1.72, z], 0.05, { color: tube, gloss: 1 }); k.box(0.12, 0.42, 2.4, { color: c.main, panel: 0.8, at: [s * 1.5, 1.2, -1.6] }, 0.05); k.cyl(0.12, 0.14, { color: c.light, glow: 2.2, at: [s * 0.5, 1.46, 2.5], rot: [H, 0, 0] }, 10); k.box(0.2, 0.1, 0.06, { color: '#ff3b2e', glow: 2.2, at: [s * 1.1, 1.24, -3.66] }, 0.02); });
  if (raider) { for (let i = 0; i < 4; i++) both(s => k.cone(0.09, 0.6, { color: '#d8d2c4', gloss: 1, at: [s * (0.5 + i * 0.3), 1.42, 3.1 - i * 0.55], rot: [0.9, 0, s * -0.5] }, 6)); both(s => { k.box(0.1, 0.8, 1.4, { color: '#7a4630', panel: 1, at: [s * 1.62, 1.1, -0.4], rot: [0, 0, s * 0.14] }, 0.03); k.pipe([s * 0.9, 1.2, -3], [s * 0.9, 3.4, -3.3], 0.03, { color: DARK }); k.box(0.04, 0.5, 0.8, { color: c.trim, at: [s * 0.9, 3.1, -3.7], rot: [0.1, 0.1, 0] }, 0.01, [1, 0.6]); }); k.ball(0.26, { color: '#e6dcc0', at: [0, 1.6, 3.4] }, 10, 8); }
  return assemble(k, [], 0, [0, 1.47, -1.3]);
}
/** A fire boat: a motor, a mad driver, and a load of dynamite. */
export function fireboat(c: Coat): Vehicle {
  const k = new Kit(); hull(k, 0.72, 3.8, 0.75, c.hull, c.main); k.box(0.9, 0.4, 1, { color: c.main, panel: 1, at: [0, 1, 0.75], rot: [0.2, 0, 0] }, 0.12, 0.8); driver(k, 0, 0.95, 0.1, '#b6d84a', '#e8302a'); motors(k, 0.3, -1.6, c); for (let i = -1; i < 2; i++) k.cone(0.1, 0.7, { color: '#d8d2c4', gloss: 1, at: [i * 0.24, 0.9, 2.05], rot: [H, 0, 0] }, 6);
  for (let i = 0; i < 6; i++) k.cyl(0.17, 0.95, { color: '#e8302a', gloss: 1, at: [(i % 3 - 1) * 0.36, 1.1 + (i > 2 ? 0.34 : 0), -0.95], rot: [H, 0, 0] }, 9); k.box(1.2, 0.12, 0.16, { color: '#ffd23c', at: [0, 1.28, -0.95] }, 0.03); k.ball(0.18, { color: '#ff5a2a', glow: 2.6, at: [0, 1.72, -0.95] }, 8, 6); return assemble(k, [], 0, [0, 1.2, -0.6]);
}
/** The warship: a bridge, a rocket rack, and too much fuel at its stern. */
export function warship(c: Coat): Vehicle {
  const k = new Kit(); hull(k, 2.5, 13, 1.75, c.hull, c.main); k.box(3.9, 0.16, 8.4, { color: STEEL, panel: 1, at: [0, 1.82, -1.6] }, 0.05); k.box(3, 1.9, 2.4, { color: c.main, panel: 1, at: [0, 2.7, 2.3] }, 0.3, [0.82, 0.78]); k.box(2.2, 0.5, 0.2, { color: '#ffb84a', glow: 1.2, at: [0, 3.1, 3.36], rot: [-0.24, 0, 0] }, 0.08); k.box(2.2, 0.5, 1.7, { color: c.trim, panel: 0.6, at: [0, 3.8, 2.1] }, 0.12);
  both(s => { k.box(0.22, 1.1, 6.4, { color: '#7a4630', panel: 1, at: [s * 2.3, 2.1, -2.2], rot: [0, 0, s * 0.1] }, 0.07); k.box(0.24, 0.26, 6, { color: c.trim, at: [s * 2.36, 2.3, -2.2], rot: [0, 0, s * 0.1] }, 0.05); for (let i = 0; i < 6; i++) k.cone(0.11, 0.6, { color: '#d8d2c4', at: [s * 2.7, 2, -5 + i * 1.1], rot: [0, 0, s * -H] }, 6); for (let i = 0; i < 3; i++) k.cone(0.16, 1, { color: '#d8d2c4', gloss: 1, at: [s * (0.5 + i * 0.5), 2.3, 6 - i * 0.9], rot: [1, 0, s * -0.4] }, 6);
    k.cyl(0.68, 2.6, { color: '#c8342a', panel: 0.6, gloss: 1, at: [s * 0.76, 2.55, -3.9], rot: [H, 0, 0] }, 14); for (const z of [-4.8, -3.9, -3]) k.cyl(0.72, 0.16, { color: '#ffd23c', at: [s * 0.76, 2.55, z], rot: [H, 0, 0] }, 14); k.cyl(0.36, 0.1, { color: '#ff7a1e', glow: 2.2, at: [s * 0.76, 2.55, -5.24], rot: [H, 0, 0] }, 12); k.box(0.3, 0.3, 0.1, { color: '#ff3b2e', glow: 2.4, at: [s * 1.7, 1.5, -6.54] }, 0.04); });
  k.push([0, 3.9, -0.6], [0.22, 0, 0]); k.box(2.2, 0.95, 1.7, { color: c.hull, panel: 1 }, 0.12); for (let x = -1; x < 2; x++) for (const y of [-0.22, 0.22]) { k.cyl(0.18, 0.2, { color: DARK, at: [x * 0.62, y, -0.86], rot: [H, 0, 0] }, 10); k.cyl(0.11, 0.24, { color: '#ff5a2a', glow: 1.6, at: [x * 0.62, y, -0.86], rot: [H, 0, 0] }, 8); } k.pop(); k.cyl(0.55, 1.5, { color: DARK, at: [0, 2.8, -0.6] }, 10);
  k.pipe([0, 3.9, 1.8], [0, 7.6, 1.6], 0.07, { color: DARK }); k.box(0.05, 1.2, 2, { color: c.trim, at: [0, 6.8, 0.6], rot: [0.08, 0.1, 0] }, 0.01, [1, 0.7]); k.box(1.6, 0.1, 0.1, { color: DARK, at: [0, 5.6, 1.7] }, 0.02); return assemble(k, [], 0, [0, 1.92, -1.7]);
}
/** A sea mine: a spiked ball that floats half under. */
export function seaMine(): Vehicle {
  const k = new Kit(); k.cyl(1.5, 0.08, { color: '#f2fbff', at: [0, 0.16, 0] }, 9); k.ball(0.95, { color: '#3a3f56', panel: 0.7, at: [0, 0.35, 0] }, 14, 10); k.cyl(0.98, 0.2, { color: '#e8302a', at: [0, 0.42, 0] }, 16); for (let i = 0; i < 7; i++) { const a = i * 0.9; k.cone(0.12, 0.45, { color: '#c8c2b4', gloss: 1, at: [Math.cos(a) * 1.08, 0.62, Math.sin(a) * 1.08], rot: [Math.sin(a) * H * 0.8, 0, -Math.cos(a) * H * 0.8] }, 6); } k.cone(0.12, 0.45, { color: '#c8c2b4', at: [0.35, 1.4, 0], rot: [0, 0, -0.4] }, 6); k.ball(0.2, { color: '#ff3b2e', glow: 2.8, at: [0, 1.32, 0] }, 8, 6);
  return assemble(k, [], 0, [0, 0, 0]);
}
/** What a lookout stands on out at sea. */
export function raft(c: Coat) { const k = new Kit(); k.cyl(6.4, 0.08, { color: '#f2fbff', at: [0, 0.14, 0] }, 12); both(s => { for (const z of [-3, 0, 3]) k.cyl(0.62, 7.4, { color: s * z > 0 ? c.trim : '#c8342a', panel: 0.6, at: [s * 0, 0.05, z], rot: [0, 0, H] }, 12); }); k.box(7.6, 0.24, 8, { color: '#8a6244', panel: 1, at: [0, 0.62, 0] }, 0.06); return mesh(k); }
