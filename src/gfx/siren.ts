import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { INFO_OUT } from './ink';
import { Kit } from './kit';
import { APOTHEM, inkWorld, lampMat, sideDir, type Room } from './rooms';

const REACH = 7;
/** The red lamps on the walls of a room that can raise the alarm. Dark until then; `set` turns them and sweeps their beams around. */
export class Sirens {
  private group = new THREE.Group(); private beams: THREE.Mesh[] = []; private glass = lampMat(); private light: THREE.ShaderMaterial; private lit = 0;
  constructor(private room: Room) {
    this.glass.uniforms.c.value.set(COLD);
    this.light = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uAlpha: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: INFO_OUT + 'uniform float uAlpha; varying vec2 vUv; void main() { gl_FragColor = vec4(vec3(1.0, 0.09, 0.05) * pow(clamp(vUv.y, 0.0, 1.0), 1.7) * uAlpha /* the rim can fall just outside, and a negative base glows white */, 0.0); gInfo = vec4(0.0); }' });
    const cone = (s: number) => { const g = new THREE.ConeGeometry(1.15, REACH, 14, 1, true); g.translate(0, -REACH / 2, 0); g.rotateZ(s * (Math.PI / 2 - 0.16)); return g; }, beam = mergeGeometries([cone(1), cone(-1)])!, foot = new Kit(); foot.cyl(0.52, 0.24, { color: '#2b3350', at: [0, 0, 0] }, 10); foot.cyl(0.42, 0.14, { color: '#ffb000', at: [0, 0.14, 0] }, 10);
    const base = foot.build(), dome = new THREE.SphereGeometry(0.36, 12, 8); dome.scale(1, 1.25, 1); const metal = inkWorld();
    const all = this.places(); for (const [x, y, z] of all) { const b = new THREE.Mesh(beam, this.light); b.position.set(x, y + 0.42, z); b.visible = false; b.renderOrder = 4; this.beams.push(b); this.group.add(b); }
    if (room.open) for (const p of all) if (p[1] === 4.4) { const m = new Kit(); m.cyl(0.09, 2.3, { color: '#2b3350', at: [0, 0, 0] }, 6); const o = new THREE.Mesh(m.build(), metal); o.position.set(p[0], 3.25, p[2]); this.group.add(o); }
    const every = (g: THREE.BufferGeometry, up: number) => mergeGeometries(all.map(([x, y, z]) => g.clone().translate(x, y + up, z)))!; this.group.add(new THREE.Mesh(every(base, 0), metal), new THREE.Mesh(every(dome, 0.42), this.glass));
    room.group.add(this.group);
  }
  /** Over every gate, where nobody misses them; on two walls, or on masts under the open sky; and on the posts between the corridors. */
  private places(): [number, number, number][] {
    const { room } = this, out: [number, number, number][] = [], gates = new Set(room.spec.links.map(l => l.side));
    for (const s of gates) { const n = sideDir(s); out.push([n.x * (APOTHEM - 0.5), 4.95, n.z * (APOTHEM - 0.5)]); }
    const tall = room.solids.filter(s => s.round && s.y1 > 4 && s.y1 < 5).map(s => [s.x - room.x, s.y1 + 0.1, s.z - room.z] as [number, number, number]);
    if (!tall.length) for (let s = 0; s < 6; s++) if (!gates.has(s)) { const n = sideDir(s), r = APOTHEM - (room.open ? 0.1 : 0.55); out.push([n.x * r, room.open ? 4.4 : 5.2, n.z * r]); }
    while (out.length < 12 && tall.length) { const far = (p: number[]) => Math.min(...out.map(o => Math.hypot(o[0] - p[0], o[2] - p[2]))), best = tall.reduce((a, b) => far(b) > far(a) ? b : a); if (far(best) < 4) break; out.push(best); }
    return out;
  }
  /** `on` 0 to 1: how hard they burn right now. */
  set(on: number, time: number) {
    if (!on && !this.lit) return; this.lit = on; this.glass.uniforms.c.value.set(COLD).lerp(HOT, on); this.light.uniforms.uAlpha.value = on * 1.5; this.beams.forEach((b, i) => { b.visible = on > 0; b.rotation.y = time * 4.2 * (i % 2 ? -1 : 1) + i; });
  }
}
const COLD = '#3a0c0a', HOT = new THREE.Color('#ff2a18');
