import * as THREE from 'three';
import { sound } from '../audio';
import { Canyon, LEDGE, roadAt, roadYaw } from '../gfx/canyon';
import { REST, Rig } from '../gfx/characters';
import { Debris } from '../gfx/debris';
import { factionOf, type Faction } from '../gfx/factions';
import { Fx } from '../gfx/fx';
import { env, inkMaterial, motes } from '../gfx/ink';
import { Kit } from '../gfx/kit';
import type { Pipeline } from '../gfx/pipeline';
import { release } from '../gfx/release';
import { mix, Ship } from '../gfx/ship';
import { buggy, copter, OURS, outpost, ram, rocket, truck, turret, type Coat, type Vehicle } from '../gfx/vehicles';
import type { Input } from '../input';
import { touch } from '../mobile';
import { RES, type Cost } from '../rules/data';
import { lookOf, type GameState } from '../rules/economy';
import { placeOf, type Approach, type RaidSpec } from '../rules/raidspec';
import { el } from '../ui/dom';
import type { Hud } from '../ui/hud';

type Kind = 'raider' | 'ram' | 'post' | 'truck' | 'copter' | 'ace';
type V3 = [number, number, number];
/** What the ride leaves the raid with: how whole the vehicle is, 0 to 1, and what was shot down on the way. */
export interface Arrival { hull: number; kills: number; loot: Cost }
interface Call { t: number; say?: string; foes: { kind: Kind; from: V3; to: V3; then?: V3 }[] }
/** `spots` are the places that can be hit: middle, radius, and how much more they take. */
interface Make { hp: number; share: number; pull: number; spots: { at: V3; r: number; k: number }[] }
interface Foe { kind: Kind; hp: number; v: Vehicle | null; root: THREE.Group; gunner: Rig | null; at: THREE.Vector3; to: THREE.Vector3; then: THREE.Vector3 | null; vel: THREE.Vector3; age: number; cool: number; burst: number; flash: number; dead: number; spin: number; phase: number }
interface Rocket { mesh: THREE.Mesh; at: THREE.Vector3; vel: THREE.Vector3; hp: number; age: number }

/** Damage a round does is 1, so health here counts rounds. */
const MAKES: Record<Kind, Make> = {
  raider: { hp: 15, share: 0.03, pull: 1.5, spots: [{ at: [0, 1.1, 0.5], r: 1.25, k: 1 }, { at: [0, 1.1, -1.4], r: 1.1, k: 1 }, { at: [0, 2.6, -1.3], r: 0.75, k: 1.6 }] },
  ram: { hp: 7, share: 0.02, pull: 1.7, spots: [{ at: [0, 1, 0.2], r: 1.25, k: 1 }] },
  post: { hp: 12, share: 0.03, pull: 0, spots: [{ at: [0, 6.2, 0], r: 1.5, k: 1 }, { at: [0, 0.8, -2.4], r: 1.3, k: 4 }] },
  truck: { hp: 65, share: 0.12, pull: 0.9, spots: [{ at: [0, 2.6, 2.5], r: 1.7, k: 0.8 }, { at: [0, 2.6, -0.6], r: 1.8, k: 1 }, { at: [0, 2.4, -3.8], r: 1.25, k: 2.2 }] },
  copter: { hp: 12, share: 0.03, pull: 1.2, spots: [{ at: [0, 0, 0], r: 1.5, k: 1 }] },
  ace: { hp: 52, share: 0.12, pull: 0.9, spots: [{ at: [0, 0, 0], r: 2.3, k: 1 }] },
};
/** The two rides. Places are metres right of the road, up, and ahead of the vehicle. */
const RIDES: Record<Approach, { speed: number; time: number; height: number; script: Call[] }> = {
  buggy: { speed: 25, time: 45, height: 0, script: [
    { t: 1.6, say: 'Raiders ahead', foes: [{ kind: 'raider', from: [-4, 0, 95], to: [-4.5, 0, 24] }, { kind: 'raider', from: [4, 0, 110], to: [4.5, 0, 31] }] },
    { t: 8, say: 'Shoot the barrels', foes: [{ kind: 'post', from: [-8.8, 0, 130], to: [0, 0, 0] }] },
    { t: 12, say: 'Rams! Stop them before they hit', foes: [{ kind: 'ram', from: [-3, 0, 90], to: [-4, 0, 26] }, { kind: 'ram', from: [3, 0, 100], to: [4.5, 0, 32] }] },
    { t: 17.5, say: 'They come from behind', foes: [{ kind: 'raider', from: [-4, 0, -60], to: [-6, 0, -11], then: [-5, 0, 20] }, { kind: 'raider', from: [4, 0, -72], to: [6, 0, -14], then: [5, 0, 26] }] },
    { t: 24, foes: [{ kind: 'post', from: [8.8, 0, 130], to: [0, 0, 0] }, { kind: 'ram', from: [0, 0, 95], to: [0, 0, 28] }] },
    { t: 28.5, say: 'Road train. Hit the fuel at its back', foes: [{ kind: 'truck', from: [0, 0, 100], to: [0, 0, 27] }] },
    { t: 35, foes: [{ kind: 'ram', from: [-4, 0, -60], to: [-6, 0, -16] }, { kind: 'raider', from: [5, 0, 100], to: [6, 0, 19] }] },
  ] },
  gunship: { speed: 31, time: 44, height: 13, script: [
    { t: 1.6, say: 'Copters ahead', foes: [{ kind: 'copter', from: [-8, 10, 110], to: [-7, 7, 30] }, { kind: 'copter', from: [8, 6, 125], to: [8, 5, 36] }] },
    { t: 7.5, say: 'Rocket posts on the cliffs', foes: [{ kind: 'post', from: [-LEDGE, 0, 150], to: [0, 0, 0] }, { kind: 'post', from: [LEDGE, 0, 190], to: [0, 0, 0] }] },
    { t: 14, say: 'They come from behind', foes: [{ kind: 'copter', from: [-6, 12, -80], to: [-9, 7, -18], then: [-9, 6, 28] }, { kind: 'copter', from: [6, 8, -90], to: [9, 6, -20], then: [8, 8, 32] }, { kind: 'copter', from: [0, 16, -100], to: [0, 10, -26], then: [0, 11, 38] }] },
    { t: 23, foes: [{ kind: 'post', from: [LEDGE, 0, 150], to: [0, 0, 0] }, { kind: 'copter', from: [-9, 10, 110], to: [-8, 5, 28] }] },
    { t: 28, say: 'That one has armor', foes: [{ kind: 'ace', from: [0, 14, 120], to: [0, 8, 32] }] },
    { t: 34, foes: [{ kind: 'copter', from: [9, 8, 110], to: [10, 5, 24] }, { kind: 'copter', from: [-9, 8, -80], to: [-10, 6, -14] }] },
  ] },
};
/** The weather and the hour: how bright sky, sun and air are, how far one sees, and what blows by. */
const SKIES = {
  clear: { sky: 1, low: 1, sun: 3.4, tint: '#ffe2bc', hemi: 1.35, near: 60, far: 290, blow: 0 },
  storm: { sky: 0.75, low: 0.95, sun: 2.3, tint: '#ffd9a8', hemi: 1.5, near: 22, far: 150, blow: 1 },
  night: { sky: 0.3, low: 0.42, sun: 1.9, tint: '#a9c4ff', hemi: 0.95, near: 50, far: 260, blow: 0 },
  noon: { sky: 1.35, low: 1.12, sun: 3.9, tint: '#fff6e2', hemi: 1.5, near: 90, far: 380, blow: 0 },
};
const HOURS: (keyof typeof SKIES)[] = ['clear', 'night', 'storm', 'noon'];
const RATE = 14, ROUND = { bullet: 1.7, rocket: 8, ram: 15 }, START = 40, FINISH = 2.6;
/** Seconds of holding the trigger until the barrels need a rest, and how fast they cool. */
const HEAT = 5, COOL = 0.55;

/** The way to a base, from behind a gun. The vehicle drives itself; everything that wants to stop it has to be shot. Everything moves in the vehicle's own frame, `at` metres right, up and ahead of it, and is laid along the winding road when it is drawn. */
export class Convoy {
  onEnd: (a: Arrival) => void = () => undefined; t = 0; hull = 100; kills = 0;
  private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(68, 1, 0.1, 420); private fx = new Fx(); /** What travels with the vehicle: flashes, tracers. */ private near = new Fx(); private debris = new Debris(); private air = motes();
  private sun = new THREE.DirectionalLight('#ffe2bc', 3.4); private hemi = new THREE.HemisphereLight('#dfe8ff', '#c8a878', 1.35); private flash = new THREE.PointLight('#ffb43c', 0, 16, 1.8);
  private lamp = new THREE.PointLight('#ffd9a0', 0, 60, 1.2); private weather: (typeof SKIES)['clear']; private flip: number; private canyon: Canyon; private f: Faction; private coat: Coat; private car: Vehicle | null = null; private ship: Ship | null = null; private gun = turret(OURS); private hero: Rig; private deck = new THREE.Group();
  private foes: Foe[] = []; private rockets: Rocket[] = []; private calls: Call[]; private s = START; private base = new THREE.Vector3(); private was = new THREE.Vector3(); private yaw = 0; private pitch = 0; private zoom = 0; private heat = 0; private jam = false; private cool = 0; private spin = 0; private kick = 0; private shake = 0; private hurt = 0; private over = -1; private sent = false; private tokens = 1; private loot: Cost = {}; private pool: Cost = {}; private taps = 0; private said = 0;
  private ui: HTMLElement; private $: Record<string, HTMLElement> = {}; private arrows: HTMLElement[] = []; private ray = { o: new THREE.Vector3(), d: new THREE.Vector3() };

  constructor(private pipe: Pipeline, private input: Input, private hud: Hud, private state: GameState, readonly spec: RaidSpec, readonly how: Approach) {
    const R = RIDES[how]; this.f = factionOf(spec); this.coat = { main: this.f.paint, trim: this.f.trim, light: this.f.accent, hull: this.f.wall }; const n = placeOf(spec), lap = Math.floor(n / 3) + (how === 'gunship' ? 2 : 0); this.weather = SKIES[HOURS[lap % 4]]; this.flip = lap % 2 ? -1 : 1; this.canyon = new Canyon(this.f, START + R.speed * R.time + 26, lap); this.calls = [...R.script];
    for (const r of spec.rooms) for (const k of RES) if (r.loot[k]) this.pool[k] = (this.pool[k] ?? 0) + r.loot[k]!;
    this.hero = new Rig('hero', lookOf(state)); this.hero.setWeapon('BalancedMG_Mk1'); this.hero.lendHands(); this.deck.add(this.gun.root, this.hero.root);
    if (how === 'buggy') { this.car = buggy(OURS, false); this.car.body.add(this.deck); this.deck.position.copy(this.car.deck); this.scene.add(this.car.root); } else { this.ship = new Ship(); this.ship.group.add(this.deck); this.deck.position.set(0.3, 4.62, 0); this.deck.rotation.y = -Math.PI / 2; this.scene.add(this.ship.group); }
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); Object.assign(this.sun.shadow.camera, { left: -26, right: 26, top: 34, bottom: -20, near: 1, far: 90 }); this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.canyon.group, this.fx.group, this.near.group, this.debris.mesh, this.air, this.sun, this.sun.target, this.hemi, this.flash, this.lamp);
    this.ui = el('div', 'drive', `<div class="way"><strong>${spec.name}</strong><div><i data-k="done"></i><b data-k="here"></b></div><small data-k="left"></small></div><p class="say" data-k="say"></p><div class="hull"><span>${how === 'buggy' ? 'Buggy' : 'Gunship'}</span><div class="bar hp"><i data-k="lag"></i><b data-k="hull"></b><span data-k="num"></span></div></div><div class="tip" data-k="tip">${touch ? 'Swipe to aim, hold to fire' : '<kbd>Mouse</kbd>Aim<kbd>LMB</kbd>Fire<kbd>RMB</kbd>Zoom'}</div>`);
    for (const e of this.ui.querySelectorAll<HTMLElement>('[data-k]')) this.$[e.dataset.k!] = e; for (let i = 0; i < 6; i++) { const a = el('div', 'threat', '<i></i>'); this.ui.append(a); this.arrows.push(a); } hud.el.before(this.ui); hud.gunner(true); sound.playMusic('raid'); this.place(0); this.was.copy(this.base); this.view(1);
  }
  get speed() { return RIDES[this.how].speed; }
  /** How well the gunner does so far, for the player who drives on early. */ get arrival(): Arrival { return { hull: Math.max(0, this.hull) / 100, kills: this.kills, loot: Object.fromEntries(Object.entries(this.loot).map(([k, v]) => [k, Math.round(v!)])) }; }
  private done() { if (this.sent) return; this.sent = true; this.onEnd(this.arrival); }
  private say(text: string) { const e = this.$.say; e.textContent = text; e.className = 'say'; void e.offsetWidth; e.className = 'say on'; this.said = 2.6; }

  /* ---------- the vehicle ---------- */
  /** From the vehicle's frame to the world. */
  private world(p: { x: number; y: number; z: number }, out = new THREE.Vector3()) { const z = this.s + p.z; return out.set(roadAt(z) - p.x, this.base.y + p.y, z); }
  private place(dt: number) {
    const t = this.t, h = RIDES[this.how].height, yaw = roadYaw(this.s), turn = roadYaw(this.s + 14) - yaw; this.base.set(roadAt(this.s), h, this.s);
    if (this.car) { const c = this.car, bump = Math.sin(t * 11) * 0.025 + Math.sin(t * 17.3) * 0.02; c.root.position.copy(this.base); c.root.rotation.y = yaw; c.body.position.y = bump + Math.abs(this.kick) * 0.01; c.body.rotation.set(Math.sin(t * 7.1) * 0.012, 0, turn * 0.22 + Math.sin(t * 8.7) * 0.012); for (const w of c.wheels) w.rotation.x += dt * this.speed / 0.62; if (dt && Math.random() < 0.7) for (const s of [-1, 1]) this.fx.add({ at: { x: this.base.x + s * 1.3 - Math.sin(yaw) * 2, y: 0.25, z: this.base.z - 2 }, vel: { x: s * 1.2, y: 1 + Math.random(), z: 4 }, drag: 1.4, size: 0.3, end: 1.5 + Math.random(), life: 0.9, sprite: 'puff', color: this.f.land.dust[+(s > 0)] }); }
    else if (this.ship) { this.base.y += Math.sin(t * 0.9) * 0.7; this.ship.hover(this.base, yaw + Math.PI / 2, -turn * 1.6, t); }
    if (dt) sound.engine(this.car ? 0.7 + Math.sin(t * 0.8) * 0.2 : 0.8, 5, this.car ? 'buggy' : 'ship');
  }
  /** Behind and beside the gunner, over the gun. */
  private view(k: number) {
    const c = this.cam, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), d = this.ray.d.set(sy * cp, sp, cy * cp), eye = this.deck.getWorldPosition(this.ray.o); eye.y += 2.15; eye.x += -cy * mix(0.95, 0.6, this.zoom); eye.z += sy * mix(0.95, 0.6, this.zoom);
    const back = mix(3.3, 1.5, this.zoom), j = this.shake * 0.12; c.position.copy(eye).addScaledVector(d, -back); c.position.y = Math.max(c.position.y, 0.8); c.position.x += (Math.random() - 0.5) * j; c.position.y += (Math.random() - 0.5) * j; c.lookAt(this.aim.copy(eye).addScaledVector(d, 60)); c.fov = mix(68, 44, this.zoom) + this.kick * 0.6; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); c.updateMatrixWorld(); if (k) this.ray.o.copy(c.position);
  }
  private aim = new THREE.Vector3();

  /* ---------- those who want to stop it ---------- */
  private send(call: Call) {
    if (call.say) { this.say(call.say); sound.play('alarm', 0, 0, 1, 0, 0.5); }
    const tough = 1 + this.spec.level * 0.05;
    for (const x of call.foes) {
      const c = this.coat, air = this.how === 'gunship', v = x.kind === 'raider' ? buggy(c, true) : x.kind === 'ram' ? ram(c) : x.kind === 'truck' ? truck(c) : x.kind === 'post' ? null : copter(c, x.kind === 'ace'), root = v?.root ?? outpost(c); let gunner: Rig | null = null;
      if (x.kind === 'raider' || x.kind === 'post' || x.kind === 'truck') { gunner = new Rig(x.kind === 'truck' ? 'Flusher' : 'Grunt'); gunner.setWeapon(x.kind === 'raider' ? 'BalancedSMG_Mk1' : 'BalancedMG_Mk1'); if (v) { v.body.add(gunner.root); gunner.root.position.copy(v.deck); if (x.kind === 'truck') gunner.root.position.z = 0.6; } else { root.add(gunner.root); gunner.root.position.set(0, 5.24, 0); } }
      const at = new THREE.Vector3(...x.from); at.x *= this.flip; if (x.kind === 'post' && air) { const up = this.canyon.ledge(this.s + at.z); at.y = Math.max(-2, up - 0.4) - RIDES[this.how].height; if (up < -2) { const k = new Kit(); k.tube([[-40, 6, 6], [-18, 3.6, 3.6], [-9, 4.2, 4.2], [0, 3.2, 3.2]], { color: this.f.land.rock[0] }, 8, false); const m = new THREE.Mesh(k.build(), inkMaterial(true)); root.add(m); } } const turned = (v: V3) => new THREE.Vector3(v[0] * this.flip, v[1], v[2]);
      this.foes.push({ kind: x.kind, hp: MAKES[x.kind].hp * tough, v, root, gunner, at, to: turned(x.to), then: x.then ? turned(x.then) : null, vel: new THREE.Vector3(), age: 0, cool: 1.2 + Math.random(), burst: 0, flash: 0, dead: -1, spin: Math.random() < 0.5 ? -1 : 1, phase: Math.random() * 6 }); this.scene.add(root);
    }
  }
  private move(e: Foe, dt: number): boolean {
    e.age += dt; e.flash = Math.max(0, e.flash - dt * 9); const air = e.kind === 'copter' || e.kind === 'ace', M = MAKES[e.kind];
    if (e.dead >= 0) { // what is left of it tumbles away behind
      e.dead += dt; e.vel.y -= 13 * dt; e.vel.z = -this.speed * (air ? 0.35 : 0.7); e.at.addScaledVector(e.vel, dt); const ground = -this.base.y + 0.3; if (e.at.y < ground) { if (air && e.vel.y < -3) { this.bang(this.world(e.at), 4); e.at.y = -99; } e.at.y = Math.max(e.at.y, ground); e.vel.y = Math.abs(e.vel.y) * 0.35; } if (e.kind !== 'post') { e.root.rotation.z += e.spin * dt * 5; e.root.rotation.y += dt * 2.4; } else e.root.rotation.z += e.spin * dt * 1.1;
      this.world(e.at, e.root.position); if (Math.random() < 0.6) this.fx.add({ at: e.root.position, vel: { x: 0, y: 2, z: 0 }, size: 0.5, end: 1.6, life: 0.8, sprite: 'puff', color: Math.random() < 0.4 ? '#ff8a2a' : '#3a3540' }); return e.dead < 2.2 && e.at.y > -90;
    }
    if (e.kind === 'post') { e.at.z -= this.speed * dt; if (e.at.z < -70) return false; }
    else {
      if (e.then && e.age > 7) { e.to = e.then; e.then = null; }
      if (e.kind === 'ram' && e.age > 3.4) { const d = Math.hypot(e.at.x, e.at.z), k = Math.min(22, 9 + (e.age - 3.4) * 7); e.vel.x += (-e.at.x / d * k - e.vel.x) * dt * 4; e.vel.z += (-e.at.z / d * k - e.vel.z) * dt * 4; if (d < 2.9) { this.harm(ROUND.ram, e.at); this.fall(e, false); return true; } }
      else { const w = M.pull, sway = e.age * 0.8 + e.phase, tx = e.to.x + Math.sin(sway) * (air ? 2.4 : 1.1), ty = e.to.y + (air ? Math.sin(sway * 1.3) * 1.5 : 0), tz = e.to.z + Math.sin(sway * 0.7) * 3; e.vel.x += ((tx - e.at.x) * w * w - e.vel.x * 2 * w) * dt; e.vel.y += ((ty - e.at.y) * w * w - e.vel.y * 2 * w) * dt; e.vel.z += ((tz - e.at.z) * w * w - e.vel.z * 2 * w) * dt; e.vel.z = THREE.MathUtils.clamp(e.vel.z, -34, 34); }
      if (this.over >= 0) e.vel.z -= 22 * dt; e.at.addScaledVector(e.vel, dt); if (!air) e.at.y = 0;
    }
    const r = e.root, p = this.world(e.at, r.position), yaw = roadYaw(this.s + e.at.z), jolt = e.flash * 0.05;
    if (air) { const to = Math.atan2(this.base.x - p.x, this.base.z - p.z), near = e.at.length() < 60; r.rotation.set(near ? 0.12 : 0.3, near ? to : yaw, e.vel.x * 0.04 + jolt); e.v!.rotor!.rotation.y += dt * 26; }
    else if (e.v) { r.rotation.y = yaw - Math.atan2(e.vel.x, this.speed + e.vel.z); e.v.body.position.y = Math.sin(e.age * 12 + e.phase) * 0.03; e.v.body.rotation.z = jolt + Math.sin(e.age * 8) * 0.014; for (const w of e.v.wheels) w.rotation.x += dt * (this.speed + e.vel.z) / e.v.r; if (Math.random() < 0.4) this.fx.add({ at: { x: p.x, y: 0.3, z: p.z - 2 }, vel: { x: Math.random() * 2 - 1, y: 1, z: 5 }, drag: 1.4, size: 0.35, end: 1.6, life: 0.8, sprite: 'puff', color: this.f.land.dust[0] }); }
    else r.rotation.y = yaw;
    if (e.gunner) { const g = e.gunner; g.root.rotation.y = Math.atan2(this.base.x - p.x, this.base.z - p.z) - r.rotation.y; g.update({ ...REST, aim: 1, crouch: 0.15, dt }); g.mat.fx.uFlashAmount.value = e.flash * 0.5; }
    if (this.over < 0) this.attack(e, dt, p); return true;
  }
  private attack(e: Foe, dt: number, p: THREE.Vector3) {
    if (e.kind === 'ram' || e.at.z < -45 || e.at.z > 75) return; e.cool -= dt; if (e.cool > 0) return; const air = this.how === 'gunship', rocketeer = e.kind === 'truck' || e.kind === 'ace' || (air && e.kind === 'post');
    if (rocketeer) { if (this.rockets.length > 2) return; e.cool = e.kind === 'post' ? 3.4 : 2.3; const from = p.clone(); from.y += e.kind === 'truck' ? 4.4 : e.kind === 'post' ? 6.6 : 0; const m = rocket(); this.scene.add(m); const at = e.at.clone(); at.y += from.y - p.y; this.rockets.push({ mesh: m, at, vel: new THREE.Vector3((Math.random() - 0.5) * 12, 7, -Math.sign(at.z) * 4), hp: 1.5, age: 0 }); sound.play('throw', p.distanceTo(this.base), 0, 0.7); return; }
    if (!e.burst) { if (this.tokens < 1) { e.cool = 0.3; return; } this.tokens--; e.burst = 5; }
    e.burst--; e.cool = e.burst ? 0.12 : 1.5 + Math.random() * 1.2;
    const from = e.gunner ? e.gunner.muzzleWorld(new THREE.Vector3()) : p.clone(), hit = Math.random() < 0.42, to = this.base.clone().add(new THREE.Vector3((Math.random() - 0.5) * (hit ? 1.4 : 7), hit ? 1.2 + Math.random() * 1.6 : 2 + Math.random() * 4, (Math.random() - 0.5) * 3)); this.near.tracer(from, to, '#ff5a2a', 0.07); this.near.muzzle(from, to.clone().sub(from).normalize(), 1.6, '#ff8a3c'); e.gunner?.recoil(0.5); sound.play('enemy', p.distanceTo(this.base) * 0.6);
    if (hit) { this.harm(ROUND.bullet, null); this.near.spark(to, '#ffd88a'); }
  }
  private harm(n: number, from: THREE.Vector3 | null) { if (this.over >= 0) return; this.hull -= n; this.hurt = Math.min(1, this.hurt + n / 14); this.shake = Math.min(1.4, this.shake + n * 0.07); sound.play(n > 4 ? 'slam' : 'ping'); if (from) this.bang(this.world(from), 2.4); if (this.hull <= 0) { this.hull = 0; this.over = 0; this.say(this.car ? 'The buggy is wrecked. On foot from here' : 'Going down. Hold on'); this.bang(this.base.clone().setY(this.base.y + 1.4), 4); sound.play('fail'); } }
  private bang(at: THREE.Vector3, r: number) { this.fx.explode(at, r); this.debris.burst(at, 7, [this.f.paint, this.f.wall, '#2a2f46'], 7); this.shake = Math.min(1.2, this.shake + 0.35); this.flash.position.copy(at); this.flash.intensity = 120; sound.play('boom', at.distanceTo(this.base) * 0.7); }
  private fall(e: Foe, mine: boolean) {
    e.dead = 0; e.vel.set(e.spin * 3, 6, 0); this.bang(this.world(e.at).setY(this.world(e.at).y + 1.2), e.kind === 'truck' || e.kind === 'ace' ? 6.5 : 3.6); if (e.kind === 'truck' || e.kind === 'ace') for (let i = 0; i < 4; i++) this.fx.explode(this.world(e.at).add(new THREE.Vector3(Math.random() * 6 - 3, 1 + Math.random() * 3, Math.random() * 8 - 4)), 3);
    if (!mine) return; this.kills++; this.hud.mark('kill'); sound.play('kill'); sound.play('collect'); for (const k of RES) if (this.pool[k]) this.loot[k] = (this.loot[k] ?? 0) + this.pool[k]! * MAKES[e.kind].share;
  }

  /* ---------- the gun ---------- */
  /** What a round along the crosshair meets. `more` widens everything, for thumbs. */
  private meets(more: number) {
    const { o, d } = this.ray, v = new THREE.Vector3(), c = new THREE.Vector3(); let best: { e: Foe | Rocket; t: number; k: number } | null = null;
    const test = (e: Foe | Rocket, r: number, k: number) => { v.copy(c).sub(o); const t = v.dot(d); if (t < 4 || t > 170) return; const off = v.addScaledVector(d, -t).length(); if (off < r + more * Math.min(1, t / 25) && (!best || t < best.t)) best = { e, t, k }; };
    for (const e of this.foes) if (e.dead < 0) for (const s of MAKES[e.kind].spots) test(e, s.r, (c.set(...s.at).applyAxisAngle(UP, e.root.rotation.y).add(e.root.position), s.k)); for (const r of this.rockets) { c.copy(r.mesh.position); test(r, 0.95, 1); }
    return best as { e: Foe | Rocket; t: number; k: number } | null;
  }
  private shoot(dt: number, aimed: ReturnType<Convoy['meets']>) {
    const i = this.input, auto = touch && !!this.state.settings.autoFire && !!aimed, on = (i.buttons.has(0) || auto) && !this.jam && this.over < 0; this.cool -= dt; this.spin += ((on ? 34 : 0) - this.spin) * Math.min(1, dt * 7); this.gun.barrels.rotation.z += this.spin * dt;
    this.heat = THREE.MathUtils.clamp(this.heat + (on ? dt / HEAT : -dt * COOL), 0, 1); if (this.heat >= 1) { this.jam = true; sound.play('empty'); } if (this.jam && this.heat < 0.25) this.jam = false;
    if (!on || this.cool > 0) return; this.cool = Math.max(0, this.cool) + 1 / RATE; if (!touch) i.clicked.clear();
    const tip = this.gun.barrels.localToWorld(this.gun.tip.clone()), { o, d } = this.ray, ground = d.y < 0 && this.how === 'buggy' ? Math.min(150, -o.y / d.y) : 150, far = aimed ? aimed.t : ground, at = o.clone().addScaledVector(d, far).add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.012 * far));
    this.near.tracer(tip, at, '#ffd88a', 0.055); this.near.muzzle(tip, d, 1.5); this.flash.position.copy(tip); this.flash.intensity = Math.max(this.flash.intensity, 30); this.kick = 1; this.shake = Math.max(this.shake, 0.16); this.hero.recoil(0.25); if (this.taps++ % 2 === 0) sound.play('mg', 0, 0, 1.12, 0, 0.75);
    if (aimed) { this.near.spark(at, '#ffd88a'); const e = aimed.e; e.hp -= aimed.k; if ('kind' in e) { e.flash = 1; if (e.hp <= 0) this.fall(e, true); else this.hud.mark(aimed.k > 1.2 ? 'head' : 'hit'); if (this.taps % 3 === 0) sound.play('hit'); } } else if (far < 149) this.fx.spark(at, this.f.land.dust[0]);
  }
  private fly(r: Rocket, dt: number): boolean {
    r.age += dt; const goal = new THREE.Vector3(0, this.how === 'buggy' ? 1.6 : 3, 0).sub(r.at), d = goal.length(), k = Math.min(1, Math.max(0, r.age - 0.35)); r.vel.lerp(goal.normalize().multiplyScalar(15), Math.min(1, dt * 2.6 * k)); r.at.addScaledVector(r.vel, dt); const was = r.mesh.position.clone(); this.world(r.at, r.mesh.position); r.mesh.lookAt(r.mesh.position.clone().add(this.world(r.at.clone().addScaledVector(r.vel, 0.1)).sub(r.mesh.position)));
    this.fx.add({ at: was.lengthSq() ? was : r.mesh.position, size: 0.22, end: 0.6, life: 0.7, sprite: 'puff', color: '#d8d2c8' }); this.fx.add({ at: r.mesh.position, size: 0.28, life: 0.05, color: '#ff8a2a', glow: 2, add: true });
    if (r.hp > 0 && d > 2.4 && r.age < 12) return true; if (r.hp <= 0) this.bang(r.mesh.position.clone(), 1.8); else this.harm(ROUND.rocket, r.at); this.scene.remove(r.mesh); r.mesh.geometry.dispose(); return false;
  }

  update(dt: number) {
    const i = this.input, R = RIDES[this.how]; this.t += dt; this.s += this.speed * dt * (this.over >= 0 && this.hull <= 0 ? Math.max(0.15, 1 - this.over * 0.5) : 1); sound.space('open'); sound.heat(true);
    while (this.calls.length && this.t >= this.calls[0].t) this.send(this.calls.shift()!);
    if (this.over < 0 && this.t > R.time - FINISH) { this.over = 0; if (this.hull > 0) { this.say(this.car ? 'There is the gate. Hold on' : 'There is their base'); sound.play('clear'); } }
    if (this.over >= 0) { this.over += dt; if (this.over > FINISH - 0.35) this.done(); }
    this.zoom += ((i.buttons.has(2) ? 1 : 0) - this.zoom) * Math.min(1, dt * 11); const sens = 0.0021 * this.state.settings.sensitivity * (this.cam.fov / 68); this.yaw -= i.dx * sens; this.pitch = THREE.MathUtils.clamp(this.pitch - i.dy * sens, -0.75, 0.85);
    this.place(dt); this.canyon.update(this.s); const go = this.base.clone().sub(this.was); this.was.copy(this.base); this.near.carry(go); this.tokens = Math.min(2, this.tokens + dt * (0.55 + Math.min(0.35, this.spec.level * 0.03)));
    this.foes = this.foes.filter(e => { if (this.move(e, dt)) return true; this.scene.remove(e.root); e.gunner?.dispose(); release(e.root); return false; }); this.rockets = this.rockets.filter(r => this.fly(r, dt));
    // the gun points where the crosshair does
    const heading = roadYaw(this.s), turn = this.yaw - heading; this.gun.turn.rotation.y = turn; this.gun.tilt.rotation.x = -this.pitch * 0.92; this.gun.tilt.position.z = 0.86 - this.kick * 0.05; this.hero.root.rotation.y = turn; this.hero.update({ ...REST, aim: 1, crouch: 0.12, pitch: -this.pitch, dt }); this.kick = Math.max(0, this.kick - dt * 12); this.shake *= Math.exp(-dt * 5); this.hurt *= Math.exp(-dt * 3); this.flash.intensity *= Math.exp(-dt * 16);
    (this.car?.root ?? this.ship!.group).updateMatrixWorld(true); this.view(1); let aimed = this.meets(touch ? 0.8 : 0.15);
    if (touch && this.over < 0) { const near = aimed ?? this.meets(3.2); if (near) this.help(near.e, dt); aimed ??= null; } this.shoot(dt, aimed);
    if (this.weather.blow && !this.canyon.dark(this.s)) { const snow = this.f.id === 'mecha', c = this.cam.position; for (let j = 0; j < 2; j++) this.fx.add({ at: { x: c.x + (Math.random() - 0.5) * 34, y: c.y + Math.random() * 12 - 3, z: c.z + 6 + Math.random() * 40 }, vel: { x: -9 * this.flip, y: -2.5, z: -6 }, size: snow ? 0.07 : 0.05, end: 0.05, life: 1.3, color: snow ? '#ffffff' : this.f.land.dust[j], glow: snow ? 0.8 : 0.3 }); }
    this.fx.update(dt); this.near.update(dt); this.debris.update(dt); this.meters(dt);
  }
  /** A thumb gets a little pull towards what it is almost on. */
  private help(e: Foe | Rocket, dt: number) { const p = ('kind' in e ? e.root.position.clone().setY(e.root.position.y + (e.kind === 'post' ? 6 : 1.2)) : e.mesh.position.clone()).sub(this.ray.o), yaw = Math.atan2(p.x, p.z) - this.yaw, pitch = Math.atan2(p.y, Math.hypot(p.x, p.z)) - this.pitch, k = Math.min(1, dt * 3.2); this.yaw += Math.atan2(Math.sin(yaw), Math.cos(yaw)) * k; this.pitch += pitch * k; }
  private meters(dt: number) {
    const R = RIDES[this.how], k = Math.min(1, this.t / R.time), $ = this.$; $.done.style.transform = `scaleX(${k})`; $.here.style.left = `${k * 100}%`; $.left.textContent = `${Math.max(0, Math.ceil((R.time - this.t) * R.speed / 10) * 10)} m`; const h = `scaleX(${this.hull / 100})`; $.hull.style.transform = h; $.lag.style.transform = h; $.num.textContent = String(Math.ceil(this.hull)); if (this.said > 0 && (this.said -= dt) <= 0) $.say.className = 'say'; $.tip.classList.toggle('off', this.t > 7);
    const cross = this.hud.el.querySelector<HTMLElement>('.cross')!; cross.style.setProperty('--s', `${12 + this.kick * 5}px`); cross.style.setProperty('--r', `${this.heat * 360}deg`); this.hud.el.classList.toggle('hot', this.jam);
    // arrows at the rim for whoever is out of sight
    let n = 0; const v = new THREE.Vector3(); for (const e of [...this.rockets, ...this.foes]) { if ('kind' in e && (e.dead >= 0 || Math.abs(e.at.z) > 70 || (e.kind === 'post' && e.at.z < 0))) continue; if (n >= this.arrows.length) break; v.copy('kind' in e ? e.root.position : e.mesh.position).project(this.cam); const behind = v.z > 1; if (!behind && Math.abs(v.x) < 0.94 && Math.abs(v.y) < 0.94) continue; const p = 'kind' in e ? e.root.position : e.mesh.position, a = Math.atan2(p.x - this.cam.position.x, p.z - this.cam.position.z) - this.yaw, side = -Math.sin(a), up = Math.cos(a), arrow = this.arrows[n++]; arrow.className = 'kind' in e ? 'threat on' : 'threat on hot'; arrow.style.transform = `rotate(${Math.atan2(side, up)}rad)`; } for (; n < this.arrows.length; n++) this.arrows[n].className = 'threat';
  }
  render(dt: number) {
    const u = this.pipe.look.uniforms, land = this.f.land, b = this.base, w = this.weather, cave = this.canyon.dark(this.s), day = 1 - cave, dim = Math.max(cave, w.sky < 0.5 ? 0.7 : 0); this.sun.color.set(w.tint); this.sun.intensity = w.sun * (0.22 + day * 0.78); this.hemi.intensity = w.hemi * (0.55 + day * 0.45); this.lamp.position.set(roadAt(b.z + 11), b.y + 4, b.z + 11); this.lamp.intensity = dim * 110;
    this.sun.position.set(b.x - 14, b.y + 34, b.z - 8); this.sun.target.position.set(b.x, b.y, b.z + 9); this.air.position.set(b.x, b.y, b.z); (this.air.material as THREE.ShaderMaterial).uniforms.uTime.value = this.t;
    env.uEnvAccent.value.set(this.f.accent); env.uEnvLamp.value.set('#ffe6c4'); env.uEnvSky.value.set('#6b9eff').lerp(new THREE.Color(land.skyLow), 0.4).multiplyScalar(Math.min(1, w.low) * (0.4 + day * 0.6)); env.uEnvGround.value.set(land.bounce); u.uFog.value.set(land.fog).multiplyScalar(w.low).lerp(CAVE, cave * 0.75); u.uFogNear.value = w.near * (1 - cave * 0.4); u.uFogFar.value = w.far * (1 - cave * 0.35); u.uFine.value = 1; u.uAiry.value = 0; u.uFogMax.value = 0.9; u.uSkyTop.value.set(land.skyTop).multiplyScalar(w.sky); u.uSkyLow.value.set(land.skyLow).multiplyScalar(w.low); u.uHurt.value = this.hurt * 0.5; this.pipe.render(this.scene, this.cam, dt);
  }
  dispose() { this.ui.remove(); this.hud.gunner(false); this.pipe.look.uniforms.uHurt.value = 0; this.fx.clear(); this.near.clear(); for (const e of this.foes) e.gunner?.dispose(); this.hero.dispose(); release(this.scene); }
}
const UP = new THREE.Vector3(0, 1, 0), CAVE = new THREE.Color('#4a3a52');
