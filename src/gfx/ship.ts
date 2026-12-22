import * as THREE from 'three';
import { hordeMark, label } from './decals';
import type { Fx } from './fx';
import { beamMaterial, inkMaterial } from './ink';
import { Kit } from './kit';

const H = Math.PI / 2, mat = () => (own ??= inkMaterial(true)); let own: ReturnType<typeof inkMaterial> | null = null;
const HULL = '#dfe5f2', GREY = '#8792b0', DARK = '#262c42', STEEL = '#566080', GOLD = '#ffb000';
export const mix = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, ease = (a: number, b: number, t: number) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

/** Where the ramp meets the ground and where the bay swallows whoever walks in, along the ship's own X. */
export const RAMP_FOOT = 7.1, RAMP_TOP = 4, BAY = 4;

/** The ship that carries the hero out and back. It is parked, hatch open, until someone flies it. */
export class Ship {
  readonly group: THREE.Group; private readonly parts = hull(); private readonly fire = flames(); power = 0;
  constructor(readonly at = new THREE.Vector3(), readonly yaw = 0) { this.group = this.parts.group; this.group.rotation.order = 'YXZ'; this.group.add(this.fire); this.group.position.copy(at); this.group.rotation.y = yaw; this.hatch(1); this.gear(1); this.throttle(0, 0); }

  /** 0 shut, 1 open with the ramp on the ground. */
  hatch(k: number) { const out = ease(0, 0.55, k), { ramp, leaves } = this.parts; ramp.visible = out > 0.01; ramp.position.set(RAMP_TOP - 3.5 * (1 - out), 1.7, 0); ramp.rotation.z = -0.505 * ease(0.45, 1, k); leaves.forEach((l, i) => l.position.set(4.16, 2.75, (i ? 1 : -1) * mix(0.47, 1.06, out))); }
  private gear(k: number) { const g = this.parts.gear; g.visible = k > 0.02; g.scale.y = Math.max(0.02, k); g.position.y = 1.7 * (1 - k); }
  private throttle(k: number, t: number) { this.power = k; this.fire.visible = k > 0.03; this.fire.scale.y = Math.max(0.01, k * (0.92 + Math.sin(t * 60) * 0.08)); for (const f of this.fire.children) (f as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>).material.uniforms.uTime.value = t * 5; }

  /** Flies in nose first, flares, turns its tail to the passengers and settles. `u` runs 0 to 1, `t` only makes things flicker. */
  approach(u: number, from: THREE.Vector3, t: number) {
    u = clamp(u, 0, 1); const { at } = this, g = this.group, along = 1 - Math.pow(1 - clamp(u / 0.8, 0, 1), 2.2), h = Math.atan2(at.z - from.z, from.x - at.x), d = this.yaw - h, turn = Math.atan2(Math.sin(d), Math.cos(d)), k = ease(0.46, 0.86, u), bank = Math.sin(clamp((u - 0.46) / 0.4, 0, 1) * Math.PI);
    g.position.set(mix(from.x, at.x, along), mix(from.y, 6, ease(-0.25, 0.72, u)) * (1 - ease(0.68, 1, u)) + Math.sin(t * 2.1) * 0.15 * (1 - ease(0.7, 0.95, u)), mix(from.z, at.z, along));
    g.rotation.set(-Math.sign(turn) * bank * 0.2, h + turn * k, 0.1 * (1 - ease(0.1, 0.35, u)) - 0.26 * Math.sin(clamp((u - 0.22) / 0.5, 0, 1) * Math.PI));
    this.gear(ease(0.42, 0.68, u)); this.throttle(u < 1 ? 0.75 + 0.55 * ease(0.5, 0.8, u) : 0, t);
  }
  /** Straight up, wheels in, nose down and gone. `s` is seconds since the wheels left the ground. */
  leave(s: number, t: number, turn = 0) {
    s = Math.max(0, s); const g = this.group, y = this.yaw + turn, go = Math.max(0, s - 1), run = 10 * go * go, k = ease(0.4, 2, s);
    g.position.set(this.at.x - Math.cos(y) * run, 5.6 * ease(0, 1.7, s) + 3.4 * go * go, this.at.z + Math.sin(y) * run); g.rotation.set(-Math.sign(turn) * Math.sin(k * Math.PI) * 0.22, this.yaw + turn * k, 0.13 * Math.sin(clamp((s - 0.7) / 1.3, 0, 1) * Math.PI) - 0.24 * ease(1.7, 2.8, s)); this.gear(1 - ease(0.5, 1.4, s)); this.throttle(0.5 + 0.8 * ease(0, 0.4, s), t); g.visible = s < 7;
  }
  /** Hangs in the air with everything folded in, as on the map. */
  hover(p: THREE.Vector3, yaw: number, bank: number, t: number) { this.hatch(0); this.gear(0); this.throttle(0.8, t); this.group.position.copy(p); this.group.rotation.set(-bank * 0.5, yaw, 0.04); }
  /** A place on the line of the ramp, `x` metres behind the ship's middle, at walking height. Same space as the group. */
  spot(x: number, out = new THREE.Vector3()) { return out.set(this.at.x + Math.cos(this.yaw) * x, x >= RAMP_FOOT ? 0 : Math.min(1, (RAMP_FOOT - x) / (RAMP_FOOT - RAMP_TOP)) * 1.72 + 0.08, this.at.z - Math.sin(this.yaw) * x); }
  /** Dust under the thrusters while they are close to the ground. */
  wash(fx: Fx, ox: number, oz: number, colors: [string, string]) {
    const p = this.group.position; if (p.y > 8 || this.power < 0.3 || Math.random() < 0.35) return; const i = Math.random() < 0.5 ? 0 : 1; { const a = Math.random() * 6.283, r = 1 + Math.random() * 2; fx.add({ at: { x: ox + p.x + Math.cos(a) * r, y: 0.2, z: oz + p.z + Math.sin(a) * (r + 3) }, vel: { x: Math.cos(a) * 9, y: 0.6 + Math.random() * 0.8, z: Math.sin(a) * 9 }, drag: 1.6, size: 0.2, end: 0.7 + Math.random() * 0.6, life: 0.55 + Math.random() * 0.35, sprite: 'puff', color: colors[i] }); }
  }
}

/** The gunship from the 2013 trailer: beetle nose, belly thrusters, two tall swept tails. Nose points to -X. */
function hull() {
  const k = new Kit(), gear = new Kit(), ramp = new Kit(), door = new Kit(), group = new THREE.Group(), both = (f: (s: number) => void) => { f(1); f(-1); };
  // body: dark core, white shells over it. A tube on its side: +Y of the rings runs to the nose
  k.tube([[-3.9, 1.25, 1.45], [-3.3, 1.5, 1.75], [0, 1.62, 1.9], [2.4, 1.5, 1.8], [4.2, 1.2, 1.5, -0.12], [5.6, 0.8, 1.05, -0.34], [6.5, 0.36, 0.55, -0.5]], { color: DARK, panel: 0.8, gloss: 0.7, at: [0, 2.9, 0], rot: [0, 0, H] }, 10, false);
  for (const [x, w, y, d] of [[2.5, 2, 4.28, 2.5], [0.2, 2.3, 4.42, 2.7], [-2.2, 2.2, 4.28, 2.6]] as const) { k.box(w, 0.42, d, { color: HULL, panel: 0.9, at: [x, y, 0] }, 0.16, [0.9, 0.72]); k.box(w * 0.5, 0.12, d * 0.5, { color: STEEL, panel: 1, at: [x, y + 0.24, 0] }, 0.05); }
  both(s => {
    for (const [x, w] of [[2.45, 2], [0.2, 2.2], [-2.05, 2.1]] as const) { k.box(w, 1.25, 0.32, { color: HULL, panel: 1, at: [x, 3.45, s * 1.72], rot: [s * -0.36, 0, 0] }, 0.16); k.box(w * 0.9, 0.8, 0.3, { color: STEEL, panel: 1, at: [x, 2.32, s * 1.74], rot: [s * 0.32, 0, 0] }, 0.12); }
    k.box(6.2, 0.14, 0.12, { color: GOLD, at: [0.2, 2.86, s * 1.98] }, 0.04); for (let i = 0; i < 4; i++) k.box(0.1, 0.5, 0.1, { color: DARK, at: [1.9 + i * 0.26, 3.5, s * 1.93], rot: [s * -0.36, 0, 0.4] }, 0.02);
    // cheek armor, glass, chin guns
    k.box(2.4, 1, 0.34, { color: GOLD, panel: 0.8, at: [-4.15, 2.62, s * 1.3], rot: [0.1 * s, s * 0.22, 0.06] }, 0.18, [0.75, 0.8]); k.box(1.5, 0.52, 0.16, { color: '#46c8ff', glow: 0.95, at: [-4.5, 3.42, s * 0.86], rot: [s * -0.62, s * 0.2, 0.2] }, 0.1, 0.72); k.box(0.12, 0.62, 0.24, { color: HULL, at: [-4.42, 3.45, s * 0.9], rot: [s * -0.62, s * 0.2, 0.2] }, 0.04);
    k.pipe([-4.4, 1.72, s * 0.62], [-6.9, 1.66, s * 0.62], 0.1, { color: DARK, gloss: 1 }); k.cyl(0.16, 0.5, { color: STEEL, at: [-6.9, 1.66, s * 0.62], rot: [0, 0, H] }, 8); k.box(1.2, 0.42, 0.44, { color: STEEL, panel: 0.6, at: [-4.5, 1.76, s * 0.62] }, 0.1);
    // stub wing and the thruster pod, nozzles down
    k.box(2.6, 0.34, 2.2, { color: HULL, panel: 0.9, at: [0.7, 3.25, s * 2.7], rot: [s * 0.16, 0, 0] }, 0.12, 0.86); k.box(0.7, 0.36, 2.24, { color: GOLD, at: [1.2, 3.28, s * 2.7], rot: [s * 0.16, 0, 0] }, 0.1, 0.86);
    k.push([0.7, 2.7, s * 4.1], [0, 0, 0.16]); k.tube([[-1.1, 0.82, 0.82], [-0.8, 1.02, 0.98], [0.5, 1.12, 1.04], [1.15, 0.86, 0.8], [1.4, 0.5, 0.5]], { color: HULL, panel: 0.9 }, 12, false); k.tube([[-0.2, 1.13, 1.05], [0.1, 1.17, 1.09]], { color: GOLD, gloss: 1 }, 12); k.tube([[-1.75, 0.94, 0.94], [-1.45, 0.86, 0.86], [-1, 0.66, 0.66]], { color: DARK, gloss: 1 }, 14);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k.box(0.1, 0.55, 0.16, { color: STEEL, at: [Math.cos(a) * 0.88, -1.4, Math.sin(a) * 0.88], rot: [0, -a, 0] }, 0.03); } k.cyl(0.74, 0.08, { color: '#ff9a2a', glow: 1.9, at: [0, -1.62, 0] }, 14); k.cyl(0.4, 0.1, { color: '#fff2c4', glow: 2.6, at: [0, -1.63, 0] }, 12); k.cyl(0.5, 0.3, { color: DARK, at: [0, 1.46, 0] }, 10); k.pop();
    for (const y of [2.9, 3.2]) k.pipe([-0.6, y, s * 1.9], [-0.1, y - 0.1, s * 3.2], 0.09, { color: STEEL });
    // the tails
    k.box(2.7, 0.8, 0.7, { color: STEEL, panel: 0.8, at: [3.4, 4.1, s * 1.35], rot: [s * 0.3, 0, 0] }, 0.2); k.push([4.7, 5.9, s * 2.05], [s * 0.3, 0, -0.55]); k.box(2.2, 4.3, 0.26, { color: HULL, panel: 1 }, 0.1, [0.6, 0.6]); k.box(0.42, 4.1, 0.34, { color: DARK, at: [-0.78, 0, 0], rot: [0, 0, -0.1] }, 0.1); k.box(1.46, 0.7, 0.32, { color: GOLD, at: [0.02, 1.72, 0] }, 0.08, [0.9, 0.9]); k.box(0.3, 0.12, 0.36, { color: '#ff3b2e', glow: 2.4, at: [0.1, 2.2, 0] }, 0.03); for (let i = 0; i < 4; i++) k.box(0.7, 0.06, 0.32, { color: DARK, at: [0.35, -1.2 + i * 0.28, 0] }, 0.02); k.pop();
    // legs
    for (const x of [-3, 2.4]) { gear.pipe([x, 1.7, s * 1.1], [x + 0.3, 0.3, s * 1.95], 0.17, { color: DARK }); gear.pipe([x + 0.7, 1.7, s * 1.1], [x + 0.35, 0.8, s * 1.75], 0.08, { color: GREY, gloss: 1 }); gear.box(1.05, 0.2, 0.7, { color: STEEL, at: [x + 0.3, 0.1, s * 2] }, 0.06, 0.8); }
  });
  for (let i = 0; i < 5; i++) k.pipe([-1.4 + i * 0.5, 4.75, -0.35 + (i % 2) * 0.16], [-0.9 + i * 0.5, 4.75, 0.35 - (i % 2) * 0.16], 0.07, { color: GREY }); k.pipe([-2.8, 4.5, 0.5], [-2.4, 6, 0.5], 0.03, { color: DARK }); k.cyl(0.4, 0.24, { color: STEEL, at: [-2.6, 4.6, -0.4] }, 10);
  k.ball(0.3, { color: DARK, at: [-5.7, 1.95, 0] }); k.ball(0.15, { color: '#ff3b2e', glow: 2, at: [-5.92, 1.9, 0] });
  // hatch at the back: a frame round a dark bay, two leaves, and the ramp, which slides out of the belly
  k.box(0.35, 2.7, 2.7, { color: DARK, panel: 0.7, gloss: 1, at: [3.95, 2.85, 0] }, 0.2); k.box(0.1, 2.2, 2.1, { color: '#0d1122', at: [4.12, 2.75, 0] }, 0.04); both(s => k.box(0.12, 2.1, 0.1, { color: '#ffb84a', glow: 1.5, at: [4.17, 2.75, s * 0.98] }, 0.03)); k.box(0.12, 0.12, 2, { color: '#ffb84a', glow: 1.5, at: [4.17, 3.87, 0] }, 0.03);
  door.box(0.1, 2.1, 0.94, { color: '#3a4768', panel: 0.8 }, 0.05); door.box(0.13, 0.3, 0.7, { color: GOLD, at: [0, 0.3, 0] }, 0.03);
  ramp.box(3.5, 0.16, 2.2, { color: DARK, panel: 0.6, at: [1.75, 0, 0] }, 0.05); for (let i = 0; i < 7; i++) ramp.box(0.1, 0.06, 1.9, { color: GREY, at: [0.35 + i * 0.46, 0.1, 0] }, 0.02); both(s => ramp.box(3.4, 0.24, 0.12, { color: GOLD, at: [1.75, 0.04, s * 1.1] }, 0.03));
  const part = (kit: Kit) => { const m = new THREE.Mesh(kit.build(), mat()); m.castShadow = m.receiveShadow = true; group.add(m); return m; };
  part(k); const left = part(door), right = part(door);
  both(s => { const d = hordeMark(1.05, DARK, 1); d.position.set(0.2, 3.5, s * 1.93); d.rotation.set(s * -0.36, s > 0 ? 0 : Math.PI, 0); group.add(d); const n = label('HM-01', 0.42, DARK, 1); n.position.set(-2.1, 3.5, s * 1.94); n.rotation.set(s * -0.36, s > 0 ? 0 : Math.PI, 0); group.add(n); });
  return { group, gear: part(gear), ramp: part(ramp), leaves: [left, right] };
}
/** Two exhaust flames under the pods; scale.y is the throttle. */
function flames() {
  const g = new THREE.Group(); for (const s of [-1, 1]) for (const [r, h, c] of [[0.62, 4.2, '#ff7a1a'], [0.34, 2.6, '#fff0c0']] as const) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, r, h, 16, 1, true).rotateX(Math.PI).translate(0, -h / 2, 0), beamMaterial(c)); const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, m.geometry.attributes.position.getY(i) / -h); m.position.set(0.95, 1.1, s * 4.1); m.rotation.z = 0.16; m.renderOrder = 4; m.material.uniforms.uAlpha.value = 3; g.add(m); } return g;
}
