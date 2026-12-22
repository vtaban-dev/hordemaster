import * as THREE from 'three';
import type { MachineKind } from '../rules/night';
import { label } from './decals';
import { inkMaterial } from './ink';
import { Kit } from './kit';

const HUE: Record<MachineKind, string> = { crate: '#ffd23c', power: '#c98cff', shock: '#5fd4ff', turret: '#ff8a1f' }, DARK = '#1f2740', STEEL = '#5c6a8e';
let mat: ReturnType<typeof inkMaterial> | null = null;
const mesh = (k: Kit) => { const m = new THREE.Mesh(k.build(), mat ??= inkMaterial(true)); m.castShadow = m.receiveShadow = true; return m; };

/** Something that takes scrap. Stands with its back to the wall, the front is +Z. */
export interface Machine { kind: MachineKind; x: number; z: number; group: THREE.Group; /** What moves: the gun of the turret, the coil, the question mark. */ head: THREE.Object3D }
export function machine(kind: MachineKind): { group: THREE.Group; head: THREE.Object3D } {
  const g = new THREE.Group(), k = new Kit(), hue = HUE[kind], head = new THREE.Group(); g.add(head);
  if (kind === 'crate') { const q = label('?', 1.5, hue, 1.5); q.position.y = 0; const back = q.clone(); back.rotation.y = Math.PI; head.add(q, back); head.position.y = 2.1; return { group: g, head }; }
  k.box(1.9, 0.22, 1.2, { color: DARK, panel: 0.5, at: [0, 0.11, 0] }, 0.06);
  for (const s of [-1, 1]) { k.box(0.2, 2.1, 1.08, { color: hue, at: [s * 0.84, 1.2, 0] }, 0.06); k.box(0.06, 1.7, 0.1, { color: hue, glow: 1.7, at: [s * 0.84, 1.25, 0.55] }, 0.02); }
  if (kind === 'power') { // a drinks machine, three flavours lit up behind the glass
    k.box(1.62, 2.4, 1, { color: '#4a3a78', panel: 0.8, at: [0, 1.35, 0] }, 0.12); k.box(1.22, 1.12, 0.08, { color: '#140f28', at: [0, 1.62, 0.5] }, 0.05);
    ['#ff5a6c', '#5fe07a', '#5fd4ff'].forEach((c, i) => { k.cyl(0.13, 0.62, { color: c, glow: 1.4, at: [(i - 1) * 0.37, 1.6, 0.55] }, 8); k.cyl(0.08, 0.14, { color: '#e8eefc', at: [(i - 1) * 0.37, 1.98, 0.55] }, 8); k.box(0.3, 0.04, 0.2, { color: STEEL, at: [(i - 1) * 0.37, 1.26, 0.55] }, 0.01); });
    k.box(0.9, 0.3, 0.12, { color: '#0c0a18', at: [0, 0.66, 0.5] }, 0.04); k.box(1.7, 0.16, 1.1, { color: DARK, at: [0, 2.6, 0] }, 0.05);
  } else if (kind === 'shock') { // a switch box with a coil on top
    k.box(1.62, 1.5, 0.95, { color: '#2f5a86', panel: 0.8, at: [0, 0.95, 0] }, 0.12); k.box(0.9, 0.8, 0.08, { color: DARK, at: [0, 1.05, 0.48] }, 0.04); k.box(0.14, 0.56, 0.12, { color: '#ff4a3c', at: [0.1, 1.16, 0.62], rot: [0.5, 0, 0.2] }, 0.04); k.cyl(0.12, 0.12, { color: '#ffd23c', glow: 1.2, at: [-0.26, 1.24, 0.53], rot: [Math.PI / 2, 0, 0] }, 8);
    k.cyl(0.2, 1.2, { color: STEEL, gloss: 1, at: [0, 2.2, 0] }, 10); const h = new Kit(); for (let i = 0; i < 5; i++) h.geo(new THREE.TorusGeometry(0.4 - i * 0.035, 0.05, 6, 20).rotateX(Math.PI / 2), { color: hue, glow: 1.3, at: [0, i * 0.2 - 0.4, 0] }); h.geo(new THREE.IcosahedronGeometry(0.26, 1), { color: '#dff6ff', glow: 1.6, at: [0, 0.78, 0] }); head.add(mesh(h)); head.position.y = 2.2;
  } else { // an ammunition locker with a gun on its roof
    k.box(1.62, 1.6, 0.95, { color: '#7a4a2c', panel: 0.8, at: [0, 1, 0] }, 0.12); for (let i = 0; i < 6; i++) { k.cyl(0.075, 0.42, { color: '#ffc83c', gloss: 1, at: [-0.5 + i * 0.2, 1.12, 0.5] }, 8); k.cyl(0.05, 0.14, { color: '#d86a2a', at: [-0.5 + i * 0.2, 1.4, 0.5] }, 8); } k.box(1.24, 0.1, 0.16, { color: DARK, at: [0, 0.9, 0.52] }, 0.02); k.cyl(0.42, 0.5, { color: DARK, at: [0, 2.05, 0] }, 10, 0.3);
    const h = new Kit(); h.box(0.62, 0.5, 0.8, { color: hue, panel: 0.6, at: [0, 0.1, 0] }, 0.12, 0.85); h.box(0.7, 0.16, 0.3, { color: DARK, at: [0, 0.12, -0.3] }, 0.04); for (const s of [-1, 1]) { h.cyl(0.075, 1.05, { color: STEEL, gloss: 1, at: [s * 0.15, 0.08, 0.8], rot: [Math.PI / 2, 0, 0] }, 8); h.cyl(0.11, 0.2, { color: DARK, at: [s * 0.15, 0.08, 1.3], rot: [Math.PI / 2, 0, 0] }, 8); } h.box(0.3, 0.09, 0.05, { color: '#ff4a3c', glow: 2.2, at: [0, 0.27, 0.41] }, 0.01); head.add(mesh(h)); head.position.y = 2.5;
  }
  g.add(mesh(k)); const sign = label(kind.toUpperCase(), 0.34, '#fff4e0', 1); sign.position.set(0, kind === 'power' ? 2.36 : 0.5, 0.56); g.add(sign); return { group: g, head };
}
