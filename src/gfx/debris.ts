import * as THREE from 'three';
import { inkMaterial } from './ink';
import { Kit } from './kit';

const MAX = 72;
interface Bit { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: number; s: number; age: number; color: THREE.Color }
/** Solid pieces that fly off and stay on the floor for a while: armor plates, barrel staves, ice. One draw call. */
export class Debris {
  readonly mesh: THREE.InstancedMesh; private bits: Bit[] = [];
  constructor() {
    const k = new Kit(); k.box(0.3, 0.07, 0.22, { color: '#fff', gloss: 0.9 }, 0.03, 0.7);
    this.mesh = new THREE.InstancedMesh(k.build(), inkMaterial(false), MAX); this.mesh.setColorAt(0, new THREE.Color()); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.count = 0;
  }
  burst(at: { x: number; y: number; z: number }, n: number, colors: string[], speed: number, push = { x: 0, z: 0 }) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, k = speed * (0.4 + Math.random() * 0.8); if (this.bits.length >= MAX) this.bits.shift();
      this.bits.push({ p: new THREE.Vector3(at.x, at.y, at.z), v: new THREE.Vector3(Math.cos(a) * k + push.x * speed, speed * (0.5 + Math.random() * 0.7), Math.sin(a) * k + push.z * speed), r: new THREE.Euler(a, a * 2, 0), w: 6 + Math.random() * 12, s: 0.55 + Math.random() * 0.8, age: 0, color: new THREE.Color(colors[i % colors.length]) });
    }
  }
  update(dt: number) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(); let n = 0;
    this.bits = this.bits.filter(b => (b.age += dt) < 6);
    for (const b of this.bits) {
      b.v.y -= 15 * dt; b.p.addScaledVector(b.v, dt); b.r.x += b.w * dt; b.r.z += b.w * 0.6 * dt;
      if (b.p.y < 0.05) { b.p.y = 0.05; b.v.y *= -0.35; b.v.x *= 0.6; b.v.z *= 0.6; b.w *= 0.5; if (Math.abs(b.v.y) < 0.6) { b.v.set(0, 0, 0); b.w = 0; b.r.x = b.r.z = 0; } }
      m.compose(b.p, q.setFromEuler(b.r), s.setScalar(b.s * Math.min(1, (6 - b.age) * 2))); this.mesh.setMatrixAt(n, m); this.mesh.setColorAt(n++, b.color);
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
}
