import * as THREE from 'three';
import { bombShape } from '../gfx/flyers';
import type { Wings } from '../gfx/flyers';
import { inkMaterial } from '../gfx/ink';
import type { Room, Spawn } from '../gfx/rooms';
import { T, type FlyRole } from '../rules/data';
import { Enemy } from './enemy';
import type { Raid } from './raid';
import { pushOut, rayWorld, sees, type Solid } from './world';

const F = T.mutants.fly, WIDE = 13.5, rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** Where somebody else holds it: under a boss, around one, or on the floor as a cage. Null lets go of it. */
export type Hold = (f: Flyer) => { x: number; y: number; z: number };
type Mode = 'climb' | 'fly' | 'warn' | 'dive' | 'down' | 'act';

/** Something in the air. Hits, fire, frost and the end of it are those of every mutant; what is its own is how it gets about and what it does to whoever is below. */
export class Flyer extends Enemy {
  private state: Mode = 'climb'; private clock = 0; private readonly side = Math.random() < 0.5 ? -1 : 1; private around = Math.random() * 6.28; private vy = 0; private to = { x: 0, y: 0, z: 0 }; private wait = rnd(1, 2.5); private armed = true; /** Dives left in this attack. */ private bites = 0; private zapAt = -9; private landed = false; private spin = rnd(-7, 7); private readonly tall: Solid[];
  constructor(raid: Raid, readonly kind: FlyRole, level: number, room: Room, spawn: Pick<Spawn, 'x' | 'z' | 'ox' | 'oz'>, public hold: Hold | null = null) {
    super(raid, kind, level, room, spawn); this.feet = 1.2; this.tall = room.solids.filter(s => s.y1 > 3.2); this.wings.root.position.y = this.feet;
  }
  private get wings() { return this.rig as Wings; }
  get mid() { return this.feet + this.height / 2; }
  override get eye() { return { x: this.x, y: this.mid, z: this.z }; }
  override get radius() { return F[this.kind].wide; }
  override get top() { return this.feet + this.height; }
  override headAt(out: THREE.Vector3) { return out.set(this.x, this.mid, this.z); }
  /** About to do something to whoever is below. */ get menace() { return !this.dead && !this.hold && (this.state === 'warn' || this.state === 'dive'); }
  /** Taken out of the game without a fight. */ vanish() { if (this.dead) return; this.dead = true; this.wings.fallTime = 9; this.rig.root.visible = false; }

  override hurt(raw: number, dir: { x: number; z: number }, head: boolean, blast = false, byGuard = false) {
    const d = super.hurt(raw, dir, head, blast, byGuard); if (d && this.kind === 'Jelly' && (this.dead || this.raid.time - this.zapAt > F.Jelly.arcEvery)) this.leak(); return d;
  }
  /** Shot at, it lets go of some of its charge into the nearest mutants. */
  private leak() {
    const { raid } = this, J = F.Jelly; this.zapAt = raid.time; const from = new THREE.Vector3(this.x, this.mid, this.z), near = raid.enemies.filter(e => !e.dead && !e.away && !e.flies && e.role !== 'Boss' && Math.hypot(e.x - this.x, e.z - this.z) < J.arc).slice(0, this.dead ? 4 : 2); if (!near.length) return;
    raid.hear('zap', this.x, this.z); for (const e of near) { const to = new THREE.Vector3(e.x, e.up(0.6), e.z), m = from.clone().lerp(to, 0.5).add(new THREE.Vector3(rnd(-0.5, 0.5), rnd(-0.3, 0.3), rnd(-0.5, 0.5))); for (const [a, b] of [[from, m], [m, to]]) { raid.fx.tracer(a, b, '#8af4ff', 0.12); raid.fx.tracer(a, b, '#ffffff', 0.04); } raid.fx.spark(to, '#8af4ff'); raid.report(e, e.hurt(e.maxHp * J.share * (this.dead ? 2 : 1) / (1 - e.dr), { x: e.x - this.x, z: e.z - this.z }, false, true), false); }
  }

  override update(dt: number) {
    const { raid, wings: w } = this; if (this.dead) { this.dim(dt); this.tumble(dt); return; } if (!this.smoulder(dt)) return; this.clock += dt; this.wait -= dt;
    if (this.hold) { const h = this.hold(this); this.x = h.x; this.z = h.z; this.feet = h.y; this.show(dt); return; }
    if (this.freeze > 0) { w.beat = 0; this.vy -= 20 * dt; this.feet += this.vy * dt; if (this.feet <= 0.1) { this.feet = 0.1; this.hp = 0; this.die({ x: 0, z: 0 }, false); return; } this.show(dt); return; } // ice does not fly
    const p = raid.player, dx = p.x - this.x, dz = p.z - this.z, dist = Math.hypot(dx, dz), awake = p.alive && raid.state === 'play', K = F[this.kind], clear = awake && sees(this.eye, { x: p.x, y: p.feet + 1.2, z: p.z }, raid.solids); w.beat = 1; w.rage = 0;
    if (this.state === 'climb') { this.steer(this.room.x + (this.x - this.room.x) * 0.72, this.room.z + (this.z - this.room.z) * 0.72, K.high, K.speed, dt, false); if (this.feet > K.high - 0.6) this.state = 'fly'; }
    else if (this.kind === 'Canary' || this.kind === 'Shark') this.diver(dt, dist, clear);
    else if (this.kind === 'Intern') this.intern(dt, dx, dz, dist, clear);
    else this.jelly(dt, dist, clear);
    if (!this.dead) { const want = this.state === 'dive' ? Math.atan2(this.vx, this.vz) : Math.hypot(this.vx, this.vz) > 2.5 && (this.kind === 'Canary' || this.kind === 'Shark') && this.state !== 'warn' ? Math.atan2(this.vx, this.vz) : Math.atan2(dx, dz), off = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += off * (1 - Math.exp(-dt * 8)); this.show(dt); }
  }
  private show(dt: number) {
    const w = this.wings, r = w.root, s = Math.sin(this.yaw), c = Math.cos(this.yaw), ahead = this.vx * s + this.vz * c, aside = this.vx * c - this.vz * s; w.lean += ((this.state === 'dive' ? 0.75 : this.state === 'down' ? 0.9 : ahead * 0.045) - w.lean) * Math.min(1, dt * 9); w.bank += (-aside * 0.06 - w.bank) * Math.min(1, dt * 7); r.position.set(this.x, this.mid, this.z); r.rotation.y = this.yaw; w.update({ dt });
  }
  /** Gathers speed towards a point in the air, around what is taller than its way, and clear of the others up there. */
  private steer(x: number, z: number, y: number, speed: number, dt: number, bound = true) {
    const ax = x - this.x, az = z - this.z, l = Math.hypot(ax, az), v = Math.min(speed, l * 2.5); let wx = l > 0.01 ? ax / l * v : 0, wz = l > 0.01 ? az / l * v : 0;
    for (const e of this.raid.enemies) if (e !== this && e.flies && !e.dead) { const bx = this.x - e.x, bz = this.z - e.z, d = Math.hypot(bx, bz); if (d < 2 && d > 0.01) { wx += bx / d * (2 - d) * 2.5; wz += bz / d * (2 - d) * 2.5; } }
    const k = 1 - Math.exp(-dt * 3.2); this.vx += (wx - this.vx) * k; this.vz += (wz - this.vz) * k; this.x += this.vx * dt; this.z += this.vz * dt; this.feet += (y + Math.sin(this.raid.time * 2.3 + this.around) * 0.18 - this.feet) * (1 - Math.exp(-dt * 2.4));
    if (!bound) return; pushOut(this, this.radius + 0.1, this.tall); const ox = this.x - this.room.x, oz = this.z - this.room.z, far = Math.hypot(ox, oz); if (far > WIDE) { this.x = this.room.x + ox / far * WIDE; this.z = this.room.z + oz / far * WIDE; }
  }
  /** Only one at a time comes for the hero, with a pause in between. */
  private turn() { const { raid } = this; if (this.wait > 0 || raid.time < raid.skyAt) return false; raid.skyAt = raid.time + F.pause; return true; }
  private next(state: Mode) { this.state = state; this.clock = 0; }

  /** Circles, screams, dives at where the hero stands, and lies there if the hero does not. A shark turns round once and tries again before that. */
  private diver(dt: number, dist: number, clear: boolean) {
    const { raid, wings: w } = this, p = raid.player, shark = this.kind === 'Shark', K = shark ? F.Shark : F.Canary;
    if (this.state === 'fly') {
      this.around += dt * this.side * K.speed / K.ring; this.steer(p.x + Math.sin(this.around) * K.ring, p.z + Math.cos(this.around) * K.ring, K.high, K.speed, dt);
      if (clear && dist < 12 && this.turn()) { this.next('warn'); this.bites = shark ? 2 : 1; raid.hear(shark ? 'growl' : 'screech', this.x, this.z); }
    } else if (this.state === 'warn') {
      w.rage = 1; w.beat = 1.7; this.rig.mat.fx.uFlashAmount.value = 0.25 + Math.sin(this.clock * 34) * 0.25; this.steer(this.x, this.z, (this.bites === 1 && shark ? 1.6 : K.high) + 0.5, 1, dt);
      if (this.clock >= (this.bites === 1 && shark ? F.Shark.again : K.warn)) { this.bites--; this.to = { x: p.x + p.vx * 0.22, y: 0.35, z: p.z + p.vz * 0.22 }; raid.telegraph(this.to.x, this.to.z, K.hit, Math.hypot(this.to.x - this.x, this.to.z - this.z, this.feet) / K.dive); this.next('dive'); raid.hear(shark ? 'whoosh' : 'flutter', this.x, this.z); }
    } else if (this.state === 'dive') {
      w.beat = 0; const d = new THREE.Vector3(this.to.x - this.x, this.to.y - this.mid, this.to.z - this.z), l = d.length(), step = K.dive * dt; d.divideScalar(l || 1); this.vx = d.x * K.dive; this.vz = d.z * K.dive;
      const dome = raid.shield, wall = rayWorld(this.eye, d, step + 0.3, raid.solids) < step + 0.3, stopped = !!dome && !dome.covers(this) && dome.covers({ x: this.x + d.x * (step + 0.4), z: this.z + d.z * (step + 0.4) }) && this.mid < dome.r;
      if (!stopped && !wall) { this.x += d.x * step; this.z += d.z * step; this.feet += d.y * step; } if (stopped) dome!.ripple(this.eye);
      if (p.dodge <= 0 && Math.hypot(p.x - this.x, p.feet + 0.9 - this.mid, p.z - this.z) < K.hit) { raid.hurtPlayer(this.power * K.blow, this.metaOf, this.x, this.z); raid.hear('slam', this.x, this.z); this.wait = rnd(2, 3.5); this.vx *= 0.3; this.vz *= 0.3; this.next('climb'); }
      else if (stopped || wall || l <= step + 0.15) { if (this.bites > 0) { this.next('warn'); raid.hear('growl', this.x, this.z); raid.fx.add({ at: { x: this.x, y: 0.1, z: this.z }, size: 0.5, end: 1.5, life: 0.35, sprite: 'puff', color: '#cfc6b4' }); } else this.crash(); }
    } else { // head first in the floor
      w.beat = 0; this.vx *= Math.exp(-dt * 6); this.vz *= Math.exp(-dt * 6); this.feet += (0.02 - this.feet) * Math.min(1, dt * 14); this.dazed = K.dazed - this.clock; if (Math.random() < dt * 24) { const a = raid.time * 5 + Math.floor(Math.random() * 3) * 2.094; raid.fx.add({ at: { x: this.x + Math.cos(a) * 0.4, y: this.top + 0.15, z: this.z + Math.sin(a) * 0.4 }, size: 0.13, end: 0.05, life: 0.22, sprite: 'star', color: '#ffd23c', glow: 2 }); }
      if (this.clock >= K.dazed) { this.dazed = 0; this.wait = rnd(1.5, 3); this.next('climb'); raid.hear(shark ? 'growl' : 'flutter', this.x, this.z); }
    }
  }
  private crash() { const { raid } = this; this.next('down'); raid.hear('plop', this.x, this.z); this.feathers(6); raid.fx.add({ at: { x: this.x, y: 0.1, z: this.z }, size: 0.5, end: 1.5, life: 0.35, sprite: 'puff', color: '#cfc6b4' }); raid.tip(this.kind === 'Shark' ? 'dazed shark' : 'dazed bird', 'It missed. Hit it while it lies there'); }
  private feathers(n: number) { for (let i = 0; i < n; i++) this.raid.fx.add({ at: { x: this.x, y: this.mid, z: this.z }, vel: { x: rnd(-2.4, 2.4), y: rnd(1, 3), z: rnd(-2.4, 2.4) }, drag: 2.4, g: 2.5, size: 0.11, end: 0.06, life: 1.1, sprite: 'shard', color: this.kind === 'Shark' ? (i % 2 ? '#8fa3c8' : '#ffc02e') : i % 2 ? '#ffd12e' : '#fff0a8', spin: 4 }); }

  /** Keeps away while it takes out the next bomb, then comes over the hero and lets go. */
  private intern(dt: number, dx: number, dz: number, dist: number, clear: boolean) {
    const { raid, wings: w } = this, p = raid.player, K = F.Intern; w.beat = 1.1; if (this.wait < 0.8) this.armed = true;
    if (this.state === 'fly') {
      const come = this.wait <= 0 && clear, a = Math.atan2(-dx, -dz) + this.side * 0.35; if (come) this.steer(p.x + p.vx * 0.3, p.z + p.vz * 0.3, K.high, K.speed * 1.25, dt); else this.steer(p.x + Math.sin(a) * K.ring, p.z + Math.cos(a) * K.ring, K.high, K.speed, dt);
      if (come && dist < 0.9 && this.turn()) { this.next('warn'); raid.hear('rotor', this.x, this.z); raid.telegraph(this.x, this.z, K.blast, K.warn + Math.sqrt(2 * this.feet / 16)); this.to = { x: this.x, y: 0, z: this.z }; }
    } else { // stands still in the air, then the claw opens
      w.rage = 0.6; this.vx = this.vz = 0; this.x += (this.to.x - this.x) * Math.min(1, dt * 9); this.z += (this.to.z - this.z) * Math.min(1, dt * 9); this.rig.mat.fx.uFlashAmount.value = Math.sin(this.clock * 26) > 0 ? 0.3 : 0;
      if (this.clock >= K.warn) { this.armed = false; this.wait = K.reload; this.next('fly'); const mesh = new THREE.Mesh(bombShape(), inkMaterial(false)); mesh.position.set(this.x, this.feet, this.z); raid.shoot({ at: new THREE.Vector3(this.x, this.feet - 0.1, this.z), dir: new THREE.Vector3(0, -1, 0), speed: 0.5, damage: this.power * K.blow, meta: this.metaOf, color: '#ff4a2a', size: 1, splash: K.blast, gravity: 16, mesh }); raid.hear('whistle', this.x, this.z); }
    }
    if (w.load) w.load.visible = this.armed;
  }

  /** Drifts after the hero and empties itself on whoever is under it. */
  private jelly(dt: number, dist: number, clear: boolean) {
    const { raid, wings: w } = this, p = raid.player, K = F.Jelly;
    if (this.state === 'fly') { this.steer(p.x, p.z, K.high, K.speed, dt); if (clear && dist < K.near && this.turn()) { this.next('warn'); raid.hear('jelly', this.x, this.z); raid.telegraph(this.x, this.z, K.blast, K.warn); this.to = { x: this.x, y: 0, z: this.z }; } }
    else {
      w.beat = 2.4; w.rage = this.clock / K.warn; this.vx = this.vz = 0; this.rig.mat.fx.uFlashAmount.value = this.clock / K.warn * 0.5; if (Math.random() < dt * 22) raid.fx.add({ at: { x: this.x + rnd(-0.6, 0.6), y: this.feet, z: this.z + rnd(-0.6, 0.6) }, vel: { x: 0, y: -3, z: 0 }, size: 0.12, end: 0.02, life: 0.4, sprite: 'shard', color: '#8af4ff', glow: 2.2 });
      if (this.clock >= K.warn) { this.next('fly'); this.wait = K.reload; for (let i = 0; i < 3; i++) raid.fx.tracer(new THREE.Vector3(this.x, this.feet, this.z), new THREE.Vector3(this.x + rnd(-1, 1) * K.blast * 0.7, 0.05, this.z + rnd(-1, 1) * K.blast * 0.7), '#8af4ff', 0.16); raid.fx.shell({ x: this.x, y: 0.2, z: this.z }, 0.2, K.blast, 0.3, '#8af4ff', 2.2); raid.hear('zap', this.x, this.z); raid.shake(0.15); if (dist < K.blast && p.dodge <= 0 && !raid.shield?.covers(p)) raid.hurtPlayer(this.power * K.blow, this.metaOf, this.x, this.z); }
    }
  }

  /** Shot down: round and round until the floor, on whoever stands there. */
  private tumble(dt: number) {
    const { raid, wings: w } = this, r = w.root; w.beat = 0; w.fallTime += dt; if (!r.visible) return;
    if (this.landed) { if (w.fallTime > 6) r.position.y -= dt * 0.4; return; }
    this.vy -= 17 * dt; this.feet += this.vy * dt; this.vx *= Math.exp(-dt * 0.8); this.vz *= Math.exp(-dt * 0.8); this.x += this.vx * dt; this.z += this.vz * dt; pushOut(this, 0.3, this.tall); this.yaw += this.spin * dt; w.bank += this.spin * 0.7 * dt; w.lean = 0.5; w.update({ dt }); r.position.set(this.x, this.mid, this.z); r.rotation.y = this.yaw;
    if (Math.random() < dt * 40) raid.fx.add({ at: { x: this.x, y: this.mid, z: this.z }, vel: { x: 0, y: 0.6, z: 0 }, size: 0.2, end: 0.55, life: 0.6, sprite: 'puff', color: this.kind === 'Jelly' ? '#8af4ff' : '#4c4650', glow: this.kind === 'Jelly' ? 1.6 : 1 }); if (this.feet > 0.06) return;
    this.landed = true; this.feet = 0.06; r.position.y = this.feet + this.height * 0.36; const at = new THREE.Vector3(this.x, 0.3, this.z);
    if (this.kind === 'Canary' || this.kind === 'Shark' || this.kind === 'Jelly') { raid.hear('plop', this.x, this.z); if (this.kind !== 'Jelly') this.feathers(9); raid.fx.add({ at, size: 0.5, end: 1.5, life: 0.35, sprite: 'puff', color: '#cfc6b4' }); for (const e of raid.enemies) if (!e.dead && !e.away && !e.flies && Math.hypot(e.x - this.x, e.z - this.z) < F.land + e.radius) raid.report(e, e.hurt(e.maxHp * F.crush * (e.role === 'Boss' ? 0.05 : 1) / (1 - e.dr), { x: e.x - this.x, z: e.z - this.z }, false, true), false); }
    else { r.visible = false; raid.fx.explode(at, this.armed ? 2.2 : 1.4); raid.debris.burst(at, 8, ['#e8edf6', '#e8202e', '#39425e'], 5); raid.hear('boom', this.x, this.z); raid.shake(0.3); raid.wreck(at, this.armed ? F.Intern.blast : F.land, this.armed ? F.Intern.share : F.crush, null, F.Intern.own); }
  }
}
