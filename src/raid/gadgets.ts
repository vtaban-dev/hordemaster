import * as THREE from 'three';
import { INFO_OUT } from '../gfx/ink';
import { Kit } from '../gfx/kit';
import { inkWorld } from '../gfx/rooms';
import { raySphere, type Vec } from './world';

const DOME = new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2);
/** Hexagons on a sphere: the stereographic map keeps every cell regular. Hits send a ripple over it. */
const domeMaterial = (color?: string) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { uTime: { value: 0 }, uAlpha: { value: 1 }, uGrow: { value: 0 }, uLow: { value: color ? new THREE.Color(color) : new THREE.Color().setRGB(0.1, 0.95, 0.55) }, uHigh: { value: color ? new THREE.Color(color) : new THREE.Color().setRGB(0.16, 0.72, 1) }, uHits: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 1, 0, 9)) } },
  vertexShader: 'varying vec3 vP, vN, vV; void main() { vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
  fragmentShader: INFO_OUT + `uniform float uTime, uAlpha, uGrow; uniform vec4 uHits[4]; uniform vec3 uLow, uHigh; varying vec3 vP, vN, vV;
    float edge(vec2 p) { p = abs(p); return 0.5 - max(p.x, dot(p, vec2(0.5, 0.8660254))); }
    void main() {
      vec3 n = normalize(vP); vec2 p = n.xz / (1.0 + n.y) * 5.2; const vec2 s = vec2(1.0, 1.7320508);
      vec2 a = mod(p, s) - s * 0.5, b = mod(p + s * 0.5, s) - s * 0.5, c = dot(a, a) < dot(b, b) ? a : b, id = p - c;
      float rnd = fract(sin(dot(floor(id * 7.0 + 0.5), vec2(12.98, 78.23))) * 43758.5), line = 1.0 - smoothstep(0.015, 0.05, edge(c));
      float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0), pulse = 0.5 + 0.5 * sin(uTime * 1.8 + rnd * 6.28), hit = 0.0;
      for (int i = 0; i < 4; i++) { float d = acos(clamp(dot(n, uHits[i].xyz), -1.0, 1.0)), t = uHits[i].w; hit += (smoothstep(0.22, 0.0, abs(d - t * 1.9)) + smoothstep(0.3, 0.0, d)) * max(0.0, 1.0 - t * 1.8); }
      float foot = smoothstep(0.10, 0.0, n.y), wipe = smoothstep(uGrow - 0.12, uGrow, 1.0 - n.y), front = wipe * (1.0 - smoothstep(uGrow, uGrow + 0.01, 1.0 - n.y));
      vec3 col = mix(uLow, uHigh, smoothstep(0.0, 0.7, n.y));
      float k = (line * (0.5 + 0.5 * fres) + 0.05 + 0.06 * pulse + fres * 0.42 + foot * 0.9 + hit * (0.5 + line)) * step(1.0 - n.y, uGrow) + front * 1.5;
      if (!gl_FrontFacing) k *= 0.42; // seen from inside, or through: keep the view clear
      gl_FragColor = vec4((col + hit * 0.5) * k * uAlpha, min(0.4, k * 0.25) * uAlpha); gInfo = vec4(0.0);
    }`,
});

/** The dome from the 2013 trailer: mutant bullets stop on its skin, yours pass through. */
export class Shield {
  readonly group = new THREE.Group(); private dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>; private age = 0; private n = 0;
  constructor(readonly x: number, readonly z: number, readonly r: number, readonly life: number, /** One colour all over, for somebody else's. */ color?: string) {
    this.dome = new THREE.Mesh(DOME, domeMaterial(color)); const k = new Kit(); k.cyl(0.5, 0.12, { color: '#262c42', at: [0, 0.06, 0] }, 6, 0.4); k.cyl(0.26, 0.1, { color: color ?? '#5affc8', glow: 2, at: [0, 0.14, 0] }, 6);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; k.box(0.34, 0.09, 0.15, { color: '#dfe5f2', at: [Math.cos(a) * 0.46, 0.06, Math.sin(a) * 0.46], rot: [0, -a, 0] }, 0.03); }
    this.dome.scale.setScalar(r); this.dome.renderOrder = 5; this.group.add(new THREE.Mesh(k.build(), inkWorld()), this.dome); this.group.position.set(x, 0, z);
  }
  covers(p: { x: number; z: number }) { return Math.hypot(p.x - this.x, p.z - this.z) < this.r; }
  /** Distance at which a ray enters from outside, or Infinity. */
  stops(o: Vec, d: Vec, max: number) { const c = new THREE.Vector3(this.x, 0, this.z), from = Math.hypot(o.x - c.x, o.y, o.z - c.z); if (from <= this.r) return Infinity; const t = raySphere(o, d, c, this.r); return t < max ? t : Infinity; }
  dispose() { this.dome.material.dispose(); }
  ripple(at: Vec) { const h = this.dome.material.uniforms.uHits.value[this.n++ % 4] as THREE.Vector4; h.set((at.x - this.x) / this.r, at.y / this.r, (at.z - this.z) / this.r, 0); }
  update(dt: number) {
    this.age += dt; const u = this.dome.material.uniforms, left = this.life - this.age; u.uTime.value = this.age; u.uGrow.value = Math.min(1.02, this.age * 3); for (const h of u.uHits.value as THREE.Vector4[]) h.w += dt;
    u.uAlpha.value = left < 2 ? Math.max(0, left / 2) * (0.65 + 0.35 * Math.sin(this.age * 22)) : 1; return left > 0;
  }
}

let mineGeo: THREE.BufferGeometry | null = null;
/** One mine of a cluster: thrown in a low arc, armed on the ground, waiting for a foot. */
export class Mine {
  readonly mesh: THREE.Mesh; age = 0; readonly at: THREE.Vector3;
  constructor(private from: THREE.Vector3, private to: { x: number; z: number }, readonly life: number, readonly damage: number) {
    if (!mineGeo) { const k = new Kit(); k.cyl(0.24, 0.1, { color: '#2a2f46', at: [0, 0.06, 0] }, 8, 0.18); k.cyl(0.09, 0.07, { color: '#ff3b2e', glow: 2.6, at: [0, 0.13, 0] }, 8); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; k.box(0.16, 0.05, 0.07, { color: '#ffb000', at: [Math.cos(a) * 0.24, 0.04, Math.sin(a) * 0.24], rot: [0, -a, 0] }, 0.015); } mineGeo = k.build(); }
    this.mesh = new THREE.Mesh(mineGeo, inkWorld()); this.mesh.castShadow = true; this.at = this.mesh.position; this.at.copy(from);
  }
  get armed() { return this.age > 0.75; }
  update(dt: number) {
    this.age += dt; const t = Math.min(1, this.age / 0.5); this.at.set(this.from.x + (this.to.x - this.from.x) * t, this.from.y * (1 - t) + Math.sin(t * Math.PI) * 1.1, this.from.z + (this.to.z - this.from.z) * t); this.mesh.rotation.x = (1 - t) * 7;
    this.mesh.scale.setScalar(this.armed ? 1 + Math.max(0, Math.sin(this.age * 9)) * 0.08 : 1); return this.age < this.life;
  }
}
