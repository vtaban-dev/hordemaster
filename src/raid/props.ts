import * as THREE from 'three';
import { Kit } from '../gfx/kit';
import { inkWorld, type PropSpot, type Room } from '../gfx/rooms';
import { rayCapsule, type Solid, type Vec } from './world';

const H = Math.PI / 2, models = new Map<string, THREE.BufferGeometry>();
const model = (id: string, make: (k: Kit) => void) => { let g = models.get(id); if (!g) { const k = new Kit(); make(k); models.set(id, g = k.build()); } return g; };
const barrel = (k: Kit) => {
  k.tube([[0, 0.34, 0.34], [0.06, 0.4, 0.4], [0.34, 0.38, 0.38], [0.38, 0.42, 0.42], [0.44, 0.38, 0.38], [0.76, 0.38, 0.38], [0.8, 0.42, 0.42], [0.86, 0.38, 0.38], [1.14, 0.4, 0.4], [1.2, 0.33, 0.33]], { color: '#e8202a', gloss: 1 }, 14);
  k.tube([[0.5, 0.39, 0.39], [0.7, 0.39, 0.39]], { color: '#ffd23c', glow: 0.9 }, 14); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; k.box(0.1, 0.2, 0.03, { color: '#1a1420', at: [Math.cos(a) * 0.385, 0.6, Math.sin(a) * 0.385], rot: [0, -a + H, 0.5] }, 0.005); }
  k.cyl(0.09, 0.08, { color: '#dfe5f2', at: [0.12, 1.22, 0] }, 8); k.cyl(0.05, 0.06, { color: '#ff5a1e', glow: 2.4, at: [-0.14, 1.23, 0] }, 8);
};
const cooler = (k: Kit, whole: boolean) => { // +Z looks away from the furnace
  k.tube([[0, 0.95, 0.95], [0.18, 0.9, 0.9], [0.42, 0.66, 0.66]], { color: '#2a2f46', gloss: 0.8 }, 8, false);
  k.pipe([0, 0.5, -0.4], [0, 0.5, -1.5], 0.2, { color: '#8792b0', gloss: 1 }); for (const s of [-1, 1]) k.box(0.16, whole ? 2.3 : 1.1, 0.34, { color: '#dfe5f2', gloss: 0.9, at: [s * 0.62, whole ? 1.3 : 0.8, 0], rot: [0, 0, whole ? 0 : s * -0.35] }, 0.05);
  if (whole) {
    k.cyl(0.46, 1.6, { color: '#3cdcff', glow: 1.5, at: [0, 1.25, 0] }, 14); for (const y of [0.5, 1.25, 2.02]) k.cyl(0.54, 0.16, { color: '#dfe5f2', gloss: 1, at: [0, y, 0] }, 14);
    k.tube([[2.05, 0.6, 0.6], [2.3, 0.66, 0.66], [2.55, 0.3, 0.3]], { color: '#2a2f46', gloss: 0.8 }, 8, false); k.pipe([0, 2.4, -0.1], [0, 2.7, -1.5], 0.16, { color: '#8792b0', gloss: 1 }); k.ball(0.12, { color: '#3cdcff', glow: 2.4, at: [0, 2.62, 0] }, 8, 6);
  } else for (let i = 0; i < 6; i++) { const a = i * 1.047; k.box(0.12, 0.5 + (i % 3) * 0.18, 0.05, { color: '#5a6a80', at: [Math.cos(a) * 0.44, 0.6, Math.sin(a) * 0.44], rot: [0, -a, 0.2] }, 0.01, [1, 0.3]); }
};
const mesh = (g: THREE.BufferGeometry) => { const m = new THREE.Mesh(g, inkWorld()); m.castShadow = m.receiveShadow = true; return m; };

/** Something in a room that can be shot to pieces: a fuel barrel, or one of the coolers that keep the furnace from blowing. */
export class Prop {
  readonly kind: PropSpot['kind']; readonly at: THREE.Vector3; readonly r: number; readonly top: number; readonly solid: Solid;
  hp: number; hurtAt = -9; dead = false; /** Seconds until a lit barrel goes up, or -1. */ fuse = -1; private node: THREE.Mesh;
  constructor(spot: PropSpot, private room: Room, readonly maxHp: number) {
    this.kind = spot.kind; this.solid = spot.solid; this.hp = maxHp; const big = spot.kind === 'cooler'; this.r = big ? 0.8 : 0.46; this.top = big ? 2.6 : 1.3; this.at = new THREE.Vector3(spot.solid.x, big ? 1.3 : 0.7, spot.solid.z);
    this.node = mesh(big ? model('cooler', k => cooler(k, true)) : model('barrel', barrel)); this.node.position.set(this.at.x - room.x, 0, this.at.z - room.z); this.node.rotation.y = big ? Math.atan2(this.node.position.x, this.node.position.z) : spot.solid.x * 3; room.group.add(this.node);
  }
  hit(o: Vec, d: Vec) { return this.dead ? Infinity : rayCapsule(o, d, this.at.x, this.at.z, 0, this.top, this.r); }
  break() { this.dead = true; this.fuse = -1; if (this.kind === 'cooler') this.node.geometry = model('wreck', k => cooler(k, false)); else { this.room.group.remove(this.node); this.solid.off = true; } }
}
/** Burnt shell over the furnace glow, once it has blown. */
export function burntCore(room: Room) {
  const m = mesh(model('burnt', k => { k.tube([[1.7, 2.05, 2.05], [2.6, 2.15, 2.1], [3.4, 1.98, 2.1], [4.6, 2.12, 2.0], [5.5, 2.0, 2.0]], { color: '#1d1822' }, 11, false); for (let i = 0; i < 9; i++) { const a = i * 0.698; k.box(0.1, 0.8 + (i % 3) * 0.5, 0.12, { color: '#ff5a14', glow: 1.5, at: [Math.cos(a) * 2.05, 2.7 + (i % 4) * 0.5, Math.sin(a) * 2.05], rot: [0.3, -a, (i % 2 ? 1 : -1) * 0.4] }, 0.02, 0.4); } })); room.group.add(m);
}
