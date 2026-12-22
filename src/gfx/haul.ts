import * as THREE from 'three';
import type { Res } from '../rules/data';
import { beamMaterial, inkMaterial } from './ink';
import { Kit } from './kit';

const BAND: Record<Res, string> = { metal: '#ff9a3c', machinery: '#ffd23c', chemical: '#7dff5a', mineral: '#45d8ff' }, SPOT = [[-0.52, 0, -0.5], [0.52, 0, -0.5], [-0.52, 0, 0.5], [0.52, 0, 0.5], [-0.3, 0.8, 0], [0.55, 0.8, 0.05]];
let shared: ReturnType<typeof inkMaterial> | null = null;
function crate(color: string) {
  const k = new Kit(); k.box(0.92, 0.76, 0.92, { color: '#3f4c74', panel: 0.9, at: [0, 0.39, 0] }, 0.1); for (const s of [-1, 1]) { k.box(0.13, 0.8, 0.96, { color, at: [s * 0.3, 0.39, 0] }, 0.03); k.box(0.42, 0.34, 0.05, { color, glow: 1.1, at: [0, 0.44, s * 0.46] }, 0.02); } k.box(0.4, 0.05, 0.4, { color, glow: 0.8, at: [0, 0.78, 0] }, 0.02); return k.build();
}

/** Stolen goods, stacked and ready. The ship's beam pulls the crates up one after another. */
export class Haul {
  /** Seconds from the first crate leaving the ground to the last one gone. */
  static readonly TIME = 2;
  readonly group = new THREE.Group(); private crates: THREE.Mesh[]; private beam: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor(kinds: Res[], private top: number) {
    shared ??= inkMaterial(true); const made = kinds.map(k => crate(BAND[k]));
    this.crates = SPOT.map(([x, y, z], i) => { const m = new THREE.Mesh(made[i % made.length], shared!); m.position.set(x, y, z); m.rotation.y = (i * 37 % 7 - 3) * 0.05; m.castShadow = m.receiveShadow = true; this.group.add(m); return m; });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.75, top, 24, 1, true), beamMaterial('#6fd4ff')); this.beam.position.y = top / 2; this.beam.visible = false; this.group.add(this.beam);
  }
  /** `s` is seconds since the beam took hold; below zero the stack just stands there. */
  update(s: number, time: number, beam = s >= 0 && s < Haul.TIME + 0.25) {
    this.beam.visible = beam; const u = this.beam.material.uniforms; u.uTime.value = -time; u.uAlpha.value = 1.1 * THREE.MathUtils.clamp(s < 0 ? 0.5 : Math.min(0.5 + s * 3, (Haul.TIME + 0.25 - s) * 4), 0, 1);
    this.crates.forEach((m, i) => { // the top of the stack goes first
      const n = SPOT.length - 1 - i, t = THREE.MathUtils.clamp((s - n * 0.17) / (Haul.TIME - (SPOT.length - 1) * 0.17), 0, 1), [x, y, z] = SPOT[i], up = t * t * (2.2 - 1.2 * t), near = 1 - up * 0.8;
      m.position.set(x * near, y + (this.top - y) * up, z * near); m.rotation.set(up * (1 + i * 0.3), (i * 37 % 7 - 3) * 0.05 + up * 4, up * (i % 2 ? 0.9 : -0.9)); m.visible = t < 1; m.scale.setScalar(1 - 0.45 * up);
    });
  }
}
