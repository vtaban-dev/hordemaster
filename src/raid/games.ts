import * as THREE from 'three';
import { cardShape, chipShape } from '../gfx/house';
import { inkMaterial, INFO_OUT } from '../gfx/ink';
import { T } from '../rules/data';
import type { Enemy } from './enemy';
import type { Raid } from './raid';

const W = T.mutants.wheel, TURN = Math.PI * 2;
/** Eight slices of floor round the middle of the room, red and black in turn. */
const SLICES = 8;
let paint: THREE.Material | null = null;
/** A card or a chip in flight. */
const thrown = (geo: THREE.BufferGeometry) => new THREE.Mesh(geo, paint ??= inkMaterial(false));
/** `n` cards side by side, `gap` radians apart, from the hand of `e` towards (x, z). */
export function fan(raid: Raid, e: Enemy, x: number, z: number, n: number, gap: number, speed: number, damage: number) {
  const from = new THREE.Vector3(e.x, e.up(0.6), e.z), to = Math.atan2(x - e.x, z - e.z), far = Math.max(3, Math.hypot(x - e.x, z - e.z)), fall = (1.05 - from.y) / far;
  for (let i = 0; i < n; i++) { const a = to + (i - (n - 1) / 2) * gap, d = new THREE.Vector3(Math.sin(a), fall, Math.cos(a)).normalize(); raid.shoot({ at: from.clone().addScaledVector(d, e.radius + 0.3), dir: d, speed, damage, meta: e.metaOf, color: i % 2 ? '#ff3a54' : '#fff0d0', size: 0.9, splash: 0, gravity: 0, mesh: thrown(cardShape()) }, e.guard); }
  raid.hear('card', e.x, e.z);
}
/** Chips along the floor in every direction, with a hole here and there. */
export function chips(raid: Raid, e: Enemy, n: number, turn: number, speed: number, damage: number) {
  for (let i = 0; i < n; i++) { const a = turn + i / n * TURN, d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); raid.shoot({ at: new THREE.Vector3(e.x, 0.75, e.z).addScaledVector(d, e.radius), dir: d, speed, damage, meta: e.metaOf, color: '#ffc02e', size: 1.6, splash: 0, gravity: 0, mesh: thrown(chipShape()) }); }
}

const tableMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { uTurn: { value: 0 }, uShow: { value: 0 }, uLit: { value: -1 }, uCall: { value: -1 }, uHeat: { value: 0 }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: INFO_OUT + `uniform float uTurn, uShow, uLit, uCall, uHeat, uTime; varying vec2 vP;
    void main() {
      float r = length(vP), s = fract(atan(vP.x, vP.y) / 6.2831853 - uTurn) * ${SLICES}.0, n = floor(s), odd = mod(n, 2.0), f = s - n, side = min(f, 1.0 - f) * r * 0.785;
      vec3 col = odd < 0.5 ? vec3(0.62, 0.03, 0.09) : vec3(0.03, 0.03, 0.07); float a = 0.62;
      float line = max(smoothstep(0.11, 0.05, side), smoothstep(0.09, 0.03, abs(r - 6.0)));
      if (uCall < 0.0) col += vec3(1.0, 0.75, 0.3) * 0.55 * step(abs(n - uLit), 0.1);
      else if (abs(odd - uCall) < 0.5) { float bar = smoothstep(0.35, 0.5, abs(fract((vP.x + vP.y) * 0.5 - uTime * 0.7) - 0.5) + 0.12); col = mix(vec3(0.75, 0.10, 0.02), vec3(1.5, 0.72, 0.12), bar) * (0.45 + 0.9 * uHeat + 0.25 * sin(uTime * 14.0) * uHeat); a = 0.8; }
      else { col = vec3(0.02, 0.10, 0.08); a = 0.35; }
      col = mix(col, vec3(1.25, 0.82, 0.25), line * 0.8); gl_FragColor = vec4(col * (0.35 + 0.65 * a), max(a, line * 0.8)) * uShow; gInfo = vec4(0.0);
    }`,
});
/** The floor as a roulette table: a light runs round, one colour is called, and a moment later everything of that colour blows up. */
export class Table {
  private t = -1; private turn = 0; private stop = 0; private mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null; private tick = -1; private hit = false;
  constructor(private raid: Raid, private e: Enemy) {}
  get on() { return this.t >= 0; }
  /** The colour that is about to blow: whether a spot is on it. */
  hot(x: number, z: number) { return this.called && this.slice(x, z) % 2 === this.stop % 2; }
  private get called() { return this.on && this.t >= W.spin && this.t < W.spin + W.warn; }
  private slice(x: number, z: number) { const { x: rx, z: rz } = this.e.room, a = Math.atan2(x - rx, z - rz) / TURN - this.turn; return Math.floor((a - Math.floor(a)) * SLICES); }
  private lay() { const { room } = this.e; this.mesh ??= new THREE.Mesh(new THREE.CircleGeometry(19.6, 64).rotateX(-Math.PI / 2), tableMaterial()); this.mesh.position.set(room.x, 0.045, room.z); this.mesh.renderOrder = 2; this.raid.scene.add(this.mesh); }
  spin() { this.t = 0; this.turn = Math.random(); this.stop = SLICES * 3 + Math.floor(Math.random() * SLICES); this.tick = -1; this.hit = false; this.lay(); this.raid.hear('wheel', this.e.x, this.e.z); this.raid.tip('wheel', 'One colour is about to blow. When it is called, stand on the other'); }
  /** For the camera only: the table lies there, `k` from 0 to 1. */
  show(k: number) { if (k >= 1) { this.end(); return; } if (!this.mesh) this.lay(); const u = this.mesh!.material.uniforms; u.uShow.value = Math.sin(k * Math.PI); u.uLit.value = Math.floor(k * 24) % SLICES; }
  update(dt: number) {
    if (!this.on) return; const { raid, e } = this, u = this.mesh!.material.uniforms, t = this.t += dt, p = raid.player; u.uTime.value = raid.time;
    if (t < W.spin) { const k = 1 - (1 - t / W.spin) ** 2.4, n = Math.floor(k * (this.stop + 0.999)); u.uTurn.value = this.turn; u.uShow.value = Math.min(1, t * 4); u.uCall.value = -1; u.uLit.value = n % SLICES; if (n !== this.tick) { this.tick = n; if (this.stop - n < 9) raid.hear('ping', e.x, e.z); } return; }
    if (t < W.spin + W.warn) { if (u.uCall.value < 0) { u.uCall.value = this.stop % 2; raid.hear('alarm', e.x, e.z); raid.hud.banner(this.stop % 2 ? 'Black' : 'Red', `Get off ${this.stop % 2 ? 'black' : 'red'}`); } u.uHeat.value = (t - W.spin) / W.warn; return; }
    if (!this.hit) {
      this.hit = true; raid.shake(0.9); raid.hear('blow', e.room.x, e.room.z);
      for (let i = 0; i < SLICES; i++) if (i % 2 === this.stop % 2) for (const r of [4.5, 9.5, 13.5]) { const a = ((i + 0.5) / SLICES + this.turn) * TURN, at = { x: e.room.x + Math.sin(a) * r, y: 0.2, z: e.room.z + Math.cos(a) * r }; raid.fx.shell(at, 0.4, 2 + r * 0.16, 0.4, '#ff8a1f', 1.8); for (let j = 0; j < 3; j++) raid.fx.add({ at: { x: at.x + Math.random() * 3 - 1.5, y: 0.2, z: at.z + Math.random() * 3 - 1.5 }, vel: { x: 0, y: 4 + Math.random() * 4, z: 0 }, drag: 2, size: 0.7, end: 0.1, life: 0.55, sprite: 'puff', color: j ? '#ff8a1f' : '#ffd23c', glow: 1.9 }); }
      if (p.alive && p.dodge <= 0 && this.slice(p.x, p.z) % 2 === this.stop % 2 && !raid.shield?.covers(p)) raid.hurtPlayer(e.power * W.blow, e.metaOf, p.x + (p.x - e.room.x) * 0.1, p.z + (p.z - e.room.z) * 0.1); e.expose();
    }
    u.uShow.value = 1 - (t - W.spin - W.warn) / 0.35; if (u.uShow.value <= 0) this.end();
  }
  end() { this.t = -1; if (this.mesh) { this.raid.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; } }
}
