import * as THREE from 'three';
import { sound } from '../audio';
import { floats, REST, type Pose, type Rig } from '../gfx/characters';
import type { Enemy } from './enemy';
import type { Raid } from './raid';
import { rayWorld } from './world';

/** The three shots, in seconds: he walks in, he shows what he can do, his name lands. */
const WALK = 1.3, SHOW = 2.75, END = 5.3;
/** Nobody skips by accident with a thumb that was still firing. */
const HELD = 1.5;
/** Where each shot is taken from: the turn away from straight ahead, and how high, in boss heights. */
const SHOTS = [[0.42, 0.09], [-0.3, 0.6], [0.16, 0.46]] as const;
const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

/** A boss does not just walk in. For five seconds the raid stands still and the camera is his. */
export class Entrance {
  private t = 0; private steps = 0; private shake = 0; private yaw: number; private face: number; private shots: { a: number; r: number }[]; private from: { x: number; z: number }; private to: { x: number; z: number };
  constructor(private raid: Raid, readonly boss: Enemy, door: { ox: number; oz: number }) {
    const r = boss.room, l = Math.hypot(r.x - door.ox, r.z - door.oz) || 1, ux = (r.x - door.ox) / l, uz = (r.z - door.oz) / l; this.from = { x: boss.x, z: boss.z }; this.to = { x: door.ox + ux * 0.8, z: door.oz + uz * 0.8 }; raid.push(this.to, boss.radius);
    this.yaw = this.face = Math.atan2(ux, uz); this.shots = SHOTS.map(([turn, y]) => this.sight(turn, y * boss.height));
    raid.hud.finale(true); sound.play('gate'); sound.play('alarm', 0, 0, 0.8, 0, 0.5);
  }
  /** The place nearest to the one asked for from which nothing stands before him, from knee to head and shoulder to shoulder. It looks from half the height, or a table under the lens would fill the picture. */
  private sight(turn: number, y: number) {
    const { x, z } = this.to, h = this.boss.height; let best = { a: this.yaw + turn, r: 0 }, score = -1;
    for (let i = 0; i < 17; i++) {
      const a = this.yaw + turn + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.14, dx = Math.sin(a), dz = Math.cos(a); let r = 6.4;
      for (const s of [-0.3, 0, 0.3]) for (const k of [0.16, 0.5, 0.85]) { const o = { x: x + dz * s * h, y: k * h, z: z - dx * s * h }, ex = dx * 6.4 - dz * s * h, ey = y * 0.5 - o.y, ez = dz * 6.4 + dx * s * h, l = Math.hypot(ex, ey, ez); r = Math.min(r, rayWorld(o, { x: ex / l, y: ey / l, z: ez / l }, l, this.boss.room.solids, false) - 0.35); }
      const w = r - Math.abs(a - this.yaw - turn) * 1.6; if (w > score) { score = w; best = { a, r }; }
    }
    return best;
  }
  /** Asked to get on with it. */
  skip() { if (this.t > HELD) this.t = END; }
  /** Moves the scene on by `dt` seconds. False once it is over. */
  update(dt: number): boolean {
    const { raid, boss } = this, before = this.t, t = this.t += dt; if (t >= END) { this.leave(); return false; }
    const passed = (at: number) => before < at && t >= at, still = t > SHOW + 0.42, slow = still ? 0.05 : 1, u = (t - WALK) / (SHOW - WALK), pose: Pose = { ...REST, dt: dt * slow };
    if (t < WALK) {
      const k = t / WALK, l = Math.hypot(this.to.x - this.from.x, this.to.z - this.from.z); boss.x = this.from.x + (this.to.x - this.from.x) * k; boss.z = this.from.z + (this.to.z - this.from.z) * k; pose.vz = Math.max(1.6, l / WALK);
      if (!floats(boss.body) && t > (this.steps + 0.6) * 0.42) { this.steps++; this.shake = 0.4; sound.play('slam', 0, 0, 1.25, 0, 0.45); raid.fx.add({ at: { x: boss.x, y: 0.15, z: boss.z }, size: 0.25, end: 0.7, life: 0.45, sprite: 'puff', color: '#8d8478' }); }
    } else { boss.x = this.to.x; boss.z = this.to.z; if (t < SHOW) this.show(u, passed, pose); else { pose.throwing = raid.boss.champ?.tool ? 0.42 : 1; pose.pitch = 0.12; } }
    if (passed(SHOW)) { sound.play('roar'); raid.hud.meet(raid.boss); this.shake = 1; } if (passed(SHOW + 0.42)) { sound.play('slam', 0, 0, 0.7); this.shake = 0.7; }
    const to = t < WALK ? this.yaw : this.shots[t < SHOW ? 1 : 2].a; this.face += Math.atan2(Math.sin(to - this.face), Math.cos(to - this.face)) * (1 - Math.exp(-dt * 9)); boss.act(boss.x, boss.z, this.face, pose, t); raid.fx.update(dt * slow); this.film(dt); return true;
  }
  /** What he is known for. */
  private show(u: number, passed: (at: number) => boolean, pose: Pose) {
    const { raid, boss } = this, at = (k: number) => passed(WALK + (SHOW - WALK) * k), v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), fwd = { x: Math.sin(this.face), z: Math.cos(this.face) };
    if (raid.boss.moves === 'gun') { // a sweep with the big gun, just past the lens
      pose.aim = u > 0.05 ? 1 : 0; pose.pitch = 0.1; for (let i = 0; i < 12; i++) if (at(0.28 + i * 0.05)) { const from = boss.rig.muzzleWorld(v(0, 0, 0)), a = this.face + 0.5 - i * 0.03, dir = v(Math.sin(a), 0.1, Math.cos(a)).normalize(); boss.rig.recoil(0.6); raid.fx.muzzle(from, dir, 1.7, '#ff9a3c'); raid.fx.tracer(from, from.clone().addScaledVector(dir, 12), '#ffb02e', 0.09); sound.play('enemy'); this.shake = Math.max(this.shake, 0.35); }
    } else if (raid.boss.moves === 'spark') { // calls the lightning down around himself
      pose.throwing = u < 0.8 ? 1.1 : 0.3; if (at(0.12)) { raid.fx.shell({ x: boss.x, y: 1.4, z: boss.z }, 0.3, 3, 0.5, '#8af4ff', 2.2); sound.play('laser'); }
      [[0.34, 1.9, -0.4], [0.5, -1.9, -0.2], [0.66, 0.4, 2]].forEach(([k, side, front]) => { if (at(k)) { raid.bolt(boss.x + fwd.z * side + fwd.x * front, boss.z - fwd.x * side + fwd.z * front, 1.5); sound.play('zap'); this.shake = 0.6; } });
    } else if (raid.boss.moves === 'wheel') { // lays the floor out as her table, and deals over the lens
      pose.throwing = u < 0.75 ? 1.2 : 0.3; boss.table!.show(u); for (let i = 0; i < 6; i++) if (at(0.3 + i * 0.09)) { const a = this.face + 0.5 - i * 0.2, from = v(boss.x + fwd.x * 0.6, boss.height * 0.6, boss.z + fwd.z * 0.6); raid.fx.tracer(from, from.clone().add(v(Math.sin(a) * 9, 1, Math.cos(a) * 9)), i % 2 ? '#ff3a54' : '#fff0d0', 0.12); sound.play('card'); } if (at(0.1)) sound.play('wheel');
    } else if (raid.boss.moves === 'reels') { // pulls his own arm, and three sevens come up
      pose.throwing = u < 0.12 ? 0 : u < 0.4 ? 1 : 0; const r = (boss.rig as Rig).reels!, run = (stop: number) => 3 + Math.max(0, stop - u) * 26; r.set(run(0.4), run(0.55), run(0.7)); if (at(0.12)) sound.play('reels'); if (at(0.4) || at(0.55)) sound.play('ding'); if (at(0.7)) { sound.play('jackpot'); this.shake = 0.8; const c = v(boss.x + fwd.x, boss.height * 0.35, boss.z + fwd.z); raid.debris.burst(c, 26, ['#ffc02e', '#ffe27a', '#e8ac24'], 6); raid.fx.shell(c, 0.3, 3, 0.4, '#ffc02e', 2); }
    } else { // both arms up, and down on the floor
      pose.throwing = u < 0.55 ? 1 : 0; if (at(0.62)) { const x = boss.x + fwd.x * 1.1, z = boss.z + fwd.z * 1.1; raid.fx.shell({ x, y: 0.1, z }, 0.5, 6, 0.5, '#ff7a1f', 2); raid.fx.explode(v(x, 0.2, z), 2.2); raid.debris.burst({ x, y: 0.4, z }, 12, ['#8a7a66', '#5c5044', '#ff8a2a'], 6); sound.play('slam'); sound.play('boom', 0, 0, 0.8, 0, 0.7); this.shake = 1.2; }
    }
  }
  private film(dt: number) {
    const { raid, boss, t } = this, c = raid.camera, h = boss.height, wide = Math.min(1, c.aspect / 1.9), n = t < WALK ? 0 : t < SHOW ? 1 : 2, { a: from, r: far } = this.shots[n], y = SHOTS[n][1] * h; let turn = 0, d = 1, look: number, off = 0, frame: number;
    if (!n) { look = h * (0.4 + smooth(t / WALK) * 0.12); d = 0.8; frame = h * 1.12; }
    else if (n === 1) { const k = (t - WALK) / (SHOW - WALK); turn = k * 0.06; look = h * 0.5; frame = h * (1.95 - k * 0.15); }
    else { const k = smooth((t - SHOW) / 0.4), on = (t - SHOW) / (END - SHOW); turn = on * -0.04; d = 1 - k * 0.12; look = h * 0.68; off = h * 0.42 * wide; frame = h * (1.65 - k * 0.3 - on * 0.08); } // the name goes where he is not
    const a = from + turn, r = Math.max(1.8, far * d), side = { x: Math.cos(a), z: -Math.sin(a) }, eye = { x: boss.x + Math.sin(a) * r, y, z: boss.z + Math.cos(a) * r }; this.shake *= Math.exp(-dt * 5); const j = this.shake * 0.07, q = t * 40;
    c.position.set(eye.x + Math.sin(q) * j, eye.y + Math.sin(q * 1.3 + 2) * j, eye.z + Math.sin(q * 1.7 + 1) * j); c.lookAt(boss.x - side.x * off, look, boss.z - side.z * off); c.fov = Math.min(80, 2 * Math.atan(frame / 2 / r) * 180 / Math.PI); c.near = 0.1; c.updateProjectionMatrix();
  }
  private leave() { this.boss.place(this.to.x, this.to.z, this.face); }
}
