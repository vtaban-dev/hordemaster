import * as THREE from 'three';
import { sound } from '../audio';
import { beamMaterial, INFO_OUT } from '../gfx/ink';
import type { PowerId } from '../rules/bosses';
import { T } from '../rules/data';
import { Shield } from './gadgets';
import type { Enemy } from './enemy';
import type { Raid } from './raid';
import { rayWorld } from './world';

const K = T.mutants.powers, SMOOTH = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const TIPS: Record<PowerId | 'floor', string> = { dome: 'His dome stops your shots. Step inside, or shoot it down', wave: 'Jump over the ice, or dodge through it', volley: 'Twenty rockets. Stand between the lines', dark: 'He turned the lights off. They come back', floor: 'The rim is burning. Stay in the middle' };

/** Glowing plates at the rim of the room: the farther out, the hotter. */
const hotMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { uTime: { value: 0 }, uHeat: { value: 0 }, uIn: { value: K.floor.safe } },
  vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: INFO_OUT + `uniform float uTime, uHeat, uIn; varying vec2 vP;
    void main() {
      vec2 q = vP * 0.55; q += 0.35 * vec2(sin(q.y * 2.1), sin(q.x * 1.7 + 1.0)); vec2 c = abs(fract(q) - 0.5); float seam = smoothstep(0.40, 0.49, max(c.x, c.y));
      float r = length(vP), rim = smoothstep(0.35, 0.0, abs(r - uIn - 0.2)), beat = 0.75 + 0.25 * sin(uTime * 3.0 - r * 1.3), on = smoothstep(0.0, 0.5, r - uIn);
      vec3 col = mix(vec3(0.85, 0.07, 0.02), vec3(1.0, 0.55, 0.10), seam) * (0.35 + seam * 1.3) * beat;
      gl_FragColor = vec4(col * on * uHeat + vec3(1.6, 0.35, 0.08) * rim, (0.5 * uHeat * on + 0.4 * rim)); gInfo = vec4(0.0);
    }`,
});
/** The part of the floor nobody can stand on any more. */
export interface Hot { x: number; z: number; r: number; /** Seconds since it began, and whether it burns yet. */ t: number; on: boolean }

/** What a boss of the later bases does on top of his way of fighting. The boss casts, the room carries it out; all of it ends with him. */
export class Powers {
  /** Only what starts inside gets through. */ dome: Shield | null = null; private strength = 0;
  /** Where the rockets are about to go. */ lines: { a: THREE.Vector3; b: THREE.Vector3 }[] = [];
  /** How dark it is, 0 to 1. */ dark = 0; private night = -1; hot: Hot | null = null;
  /** The front of the ice on its way out. */ ring: { x: number; z: number; r: number; done: boolean; mesh: THREE.Group } | null = null;
  private cast: { id: PowerId; t: number } | null = null; private next = K.first; private n = 0; private floor: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null; private burnAt = 0;
  constructor(private raid: Raid, private e: Enemy) {}
  get casting() { return !!this.cast; } /** Something of his is under way. */ get busy() { return !!this.cast || !!this.dome || !!this.ring || this.night >= 0; }
  /** How far his arms are up, 0 to 1. */ get raise() { const c = this.cast; return c ? Math.min(1, c.t / K[c.id].wind * 1.6) : 0; }

  /** Whether he is at it and stands still for that. `free`: nothing else keeps him busy. */
  act(dt: number, free: boolean): boolean {
    const { raid, e } = this, c = this.cast, list = e.def!.powers ?? [];
    if (!c) {
      if (!list.length || !free) return false; this.next -= dt; if (this.next > 0 || this.dome || this.ring) return false;
      const id = list[this.n++ % list.length]; this.cast = { id, t: 0 }; raid.tip(id, TIPS[id]); if (id === 'wave') raid.telegraph(e.x, e.z, 2.6, K.wave.wind); if (id === 'volley') this.aim(); if (id === 'dark') raid.hear('lights', e.x, e.z); return true;
    }
    const was = c.t; c.t += dt; if (was < K[c.id].wind && c.t >= K[c.id].wind) this.release(c.id); if (c.t < K[c.id].wind + 0.35) return true;
    this.cast = null; this.next = c.id === 'dark' && list.length > 1 ? K.combo : K.every; if (c.id === 'wave' || c.id === 'volley') e.expose(); return false;
  }
  private aim() {
    const { e, raid } = this, p = raid.player, turn = Math.atan2(p.x - e.x, p.z - e.z), n = K.volley.rockets;
    this.lines = Array.from({ length: n }, (_, i) => { const a = turn + i / n * Math.PI * 2, d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), o = new THREE.Vector3(e.x, 0.95, e.z), far = rayWorld(o, d, 24, raid.solids); return { a: o.clone().addScaledVector(d, e.radius + 0.4).setY(0.06), b: o.clone().addScaledVector(d, Math.max(e.radius + 0.5, far)).setY(0.06) }; });
  }
  private release(id: PowerId) {
    const { e, raid } = this, { x, z } = e, color = e.def!.color;
    if (id === 'dome') { this.strength = e.maxHp * K.dome.share; this.dome = new Shield(x, z, K.dome.radius, K.dome.life, color); raid.scene.add(this.dome.group); raid.hear('shield', x, z); }
    else if (id === 'wave') {
      const mesh = new THREE.Group(); for (const [h, w, c] of [[1.05, 1, '#58c8ff'], [0.5, 0.97, '#e8fbff']] as const) { const m = new THREE.Mesh(new THREE.CylinderGeometry(w, w, h, 72, 1, true).translate(0, h / 2, 0), beamMaterial(c)); m.material.uniforms.uAlpha.value = 4; m.renderOrder = 5; mesh.add(m); }
      mesh.position.set(x, 0.03, z); raid.scene.add(mesh); this.ring = { x, z, r: 1, done: false, mesh }; raid.shake(0.9); raid.hear('icewave', x, z); raid.fx.explode(new THREE.Vector3(x, 0.2, z), 1.8, '#58c8ff');
    } else if (id === 'volley') {
      for (const l of this.lines) { const d = l.b.clone().sub(l.a).setY(0).normalize(); raid.shoot({ at: l.a.clone().setY(0.95), dir: d, speed: K.volley.speed, damage: e.power * K.volley.blow, meta: e.metaOf, color: '#ffb02e', size: 3.4, splash: 0, gravity: 0, rocket: true }); }
      this.lines = []; raid.hear('volley', x, z); raid.shake(0.6); raid.fx.shell({ x, y: 0.95, z }, 0.4, 2.6, 0.35, '#ffb02e', 2);
    } else this.night = 0;
  }
  /** What is already under way, whatever he does meanwhile. */
  update(dt: number) {
    const { raid, e } = this, p = raid.player;
    if (this.dome && !this.dome.update(dt)) this.drop();
    const w = this.ring; if (w) {
      const was = w.r; w.r += K.wave.speed * dt; const left = 1 - w.r / K.wave.reach; w.mesh.scale.set(w.r, Math.min(1, left * 3), w.r); for (let i = 0; i < 5; i++) { const a = Math.random() * 6.283; raid.fx.add({ at: { x: w.x + Math.sin(a) * w.r, y: 0.15, z: w.z + Math.cos(a) * w.r }, vel: { x: Math.sin(a) * 3, y: 2.2 + Math.random() * 2, z: Math.cos(a) * 3 }, g: 9, size: 0.14, end: 0.04, life: 0.5, sprite: 'shard', color: '#c8f2ff', glow: 1.5, spin: 6 }); }
      const d = Math.hypot(p.x - w.x, p.z - w.z); if (!w.done && d > was - K.wave.wide && d < w.r + K.wave.wide * 0.4 && !p.air && p.feet < 0.4 && p.dodge <= 0) { w.done = true; if (!raid.sheltered(w)) { raid.hurtPlayer(e.power * K.wave.blow, e.metaOf, w.x, w.z); raid.freezeHero(K.wave.freeze, K.wave.after); } }
      if (left <= 0) this.melt();
    }
    if (this.night >= 0) { // two slow dips, then out; it comes back the way it went. Never faster than three times a second
      const t = this.night += dt, D = K.dark; this.dark = t < 1.4 ? SMOOTH(0.5 - 0.5 * Math.cos(t / 1.4 * Math.PI * 5)) * (0.55 + t * 0.32) : t < D.life ? 1 : 1 - SMOOTH((t - D.life) / 0.8); if (t > D.life + 0.8) { this.night = -1; this.dark = 0; }
    }
    if (e.def!.floor && !this.hot && e.hp < e.maxHp * K.floor.at && !e.feigns) this.heat();
    const h = this.hot; if (h) {
      h.t += dt; h.on = h.t > K.floor.warn; const u = this.floor!.material.uniforms; u.uTime.value = raid.time; u.uHeat.value = h.on ? Math.min(1, 0.35 + (h.t - K.floor.warn) * 2) : 0.2 + 0.15 * Math.sin(h.t * 7);
      if (h.on && p.alive && p.feet < 0.3 && !p.air && Math.hypot(p.x - h.x, p.z - h.z) > h.r + 0.2 && (this.burnAt -= dt) <= 0) { this.burnAt = K.floor.every; raid.hurtPlayer(p.maxHp * K.floor.burn, raid.spec.level * 10, p.x + (p.x - h.x) * 0.1, p.z + (p.z - h.z) * 0.1); raid.fx.add({ at: { x: p.x, y: 0.3, z: p.z }, vel: { x: 0, y: 2, z: 0 }, size: 0.5, end: 0.05, life: 0.5, sprite: 'puff', color: '#ff7a1f', glow: 1.7 }); }
    }
  }
  private heat() {
    const c = this.e.room, geo = new THREE.RingGeometry(K.floor.safe, 19.6, 56, 1).rotateX(-Math.PI / 2); this.hot = { x: c.x, z: c.z, r: K.floor.safe, t: 0, on: false }; this.burnAt = 0;
    this.floor = new THREE.Mesh(geo, hotMaterial()); this.floor.position.set(c.x, 0.05, c.z); this.floor.renderOrder = 2; this.raid.scene.add(this.floor); this.raid.tip('floor', TIPS.floor); this.raid.hud.banner('The floor is burning', 'Get to the middle'); sound.play('alarm');
  }
  /** A shot against the outside of the dome. */
  chip(at: { x: number; y: number; z: number }, damage: number) {
    const d = this.dome; if (!d) return; d.ripple(at); this.raid.fx.add({ at, size: 0.2, end: 0.55, life: 0.16, sprite: 'star', color: this.e.def!.color, glow: 2 }); this.strength -= damage;
    if (this.strength <= 0) { this.raid.fx.shell({ x: d.x, y: 0.5, z: d.z }, d.r * 0.8, d.r * 1.5, 0.45, this.e.def!.color, 2.4); this.raid.debris.burst({ x: d.x, y: 2, z: d.z }, 14, [this.e.def!.color, '#dfe8ff'], 6); this.raid.hear('crack', d.x, d.z); this.raid.shake(0.5); this.drop(); this.e.expose(); }
  }
  /** Whether the dome stands between a point and this spot. */
  parts(from: { x: number; z: number }, to: { x: number; z: number }) { return !!this.dome && this.dome.covers(to) && !this.dome.covers(from); }
  private drop() { if (this.dome) { this.raid.scene.remove(this.dome.group); this.dome.dispose(); } this.dome = null; }
  private melt() { if (this.ring) { this.raid.scene.remove(this.ring.mesh); for (const m of this.ring.mesh.children as THREE.Mesh[]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } } this.ring = null; }
  /** Whatever he was up to is off. The floor stays hot. */
  halt() { this.cast = null; this.lines = []; this.drop(); this.melt(); this.night = -1; this.dark = 0; this.next = Math.max(this.next, 3); }
  end() { this.halt(); if (this.floor) { this.raid.scene.remove(this.floor); this.floor.geometry.dispose(); this.floor.material.dispose(); } this.floor = null; this.hot = null; }
}
