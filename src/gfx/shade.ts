import * as THREE from 'three';
import { INFO_OUT } from './ink';

/** What something covers of the floor: half sizes, turned like a solid. */
export interface Foot { x: number; z: number; hx: number; hz: number; cos: number; sin: number; round: boolean }

let own: THREE.ShaderMaterial | null = null;
/** Darkens the floor and leaves the ink lines alone. */
const paint = () => own ??= new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `attribute float aK; varying float vK; void main() { vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: INFO_OUT + `varying float vK; void main() { float k = clamp(vK, 0.0, 1.0), a = k * sqrt(k) * 0.55; /* at an edge the card may read a little below nothing */ gl_FragColor = vec4(vec3(0.03, 0.02, 0.07) * a, a); gInfo = vec4(0.0); }`,
});

/** The light that never gets under and right beside things, laid on the floor once: a dark foot under each, fading out over `reach` metres. Costs one draw, on every device. */
export function footShade(feet: Foot[], /** Height to lay it at. */ y: number | ((x: number, z: number) => number), reach = 0.7): THREE.Mesh | null {
  // a machine is made of many parts: what stands inside the foot of another has none of its own
  const kept: Foot[] = []; for (const f of [...feet].sort((a, b) => b.hx * b.hz - a.hx * a.hz)) if (!kept.some(k => { const dx = f.x - k.x, dz = f.z - k.z; return Math.abs(dx * k.cos - dz * k.sin) < k.hx && Math.abs(dx * k.sin + dz * k.cos) < k.hz; })) kept.push(f);
  if (!kept.length) return null; const pos: number[] = [], dark: number[] = [], index: number[] = [], N = 16;
  for (const f of kept) {
    const at = pos.length / 3, r = Math.min(reach, 0.4 + Math.max(f.hx, f.hz) * 0.8), put = (u: number, v: number, k: number) => { const x = f.x + u * f.cos + v * f.sin, z = f.z - u * f.sin + v * f.cos; pos.push(x, typeof y === 'number' ? y : y(x, z), z); dark.push(k); }; put(0, 0, 1);
    for (let i = 0; i < N; i++) { const a = (i + 0.5) / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), u = f.round ? c * f.hx : Math.sign(c) * f.hx, v = f.round ? s * f.hz : Math.sign(s) * f.hz; put(u, v, 1); put(u + c * r * 0.5, v + s * r * 0.5, 0.5); put(u + c * r, v + s * r, 0); }
    for (let i = 0; i < N; i++) { const a = at + 1 + i * 3, b = at + 1 + (i + 1) % N * 3; index.push(at, b, a); for (const k of [0, 1]) index.push(a + k, b + k, b + k + 1, a + k, b + k + 1, a + k + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(dark, 1)); g.setIndex(index);
  const m = new THREE.Mesh(g, paint()); m.renderOrder = 1; return m;
}
