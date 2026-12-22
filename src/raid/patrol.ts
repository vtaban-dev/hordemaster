import * as THREE from 'three';
import { sideDir, APOTHEM } from '../gfx/rooms';
import { T } from '../rules/data';
import { Enemy } from './enemy';
import type { Raid, RoomState } from './raid';
import { sees } from './world';

const Q = T.patrol, turned = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))), rnd = (a: number, b: number) => a + Math.random() * (b - a);
export interface Beat { points: { x: number; z: number }[]; yaw: number }

/** What a mutant does until it knows about the player: walks its beat, looks around, wonders about what it sees. */
export class Watch {
  /** How sure it is that somebody is there; at 1 it knows. */ notice = 0; gaze: number; private wake = -1; private rest = rnd(0, 2.5); private at = 0; private t = rnd(0, 6);
  constructor(private beat: Beat) { this.gaze = beat.yaw; }
  /** Something made it look up: a shot nearby, a mate that shouts. It knows after `t` seconds. */
  rouse(t: number) { if (this.wake < 0 || t < this.wake) this.wake = t; }
  /** One moment on the beat. Returns how fast it walks. */
  update(e: Enemy, raid: Raid, dt: number, inView: boolean): number {
    const p = raid.player, dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz), low = p.wantCrouch, moving = Math.hypot(p.vx, p.vz) > 1; this.t += dt;
    const sight = inView && d < (low ? Q.sightLow : Q.sight) && turned(e.yaw, to) < Q.cone, near = moving && d < (low ? Q.hearLow : p.sprint > 0.5 ? Q.hearRun : Q.hearWalk);
    this.notice = THREE.MathUtils.clamp(this.notice + (sight ? (d < 5 ? 2 : Q.rate * (1 - d / (Q.sight * 1.5))) * (low ? 0.45 : 1) : near ? 0.9 : -0.3) * dt, 0, 1);
    if (this.wake > 0 && (this.wake -= dt) <= 0) { e.alert(false); return 0; }
    if (this.notice >= 1) { e.alert(true); return 0; }
    if (this.notice > 0.3 || this.wake > 0) { e.halt(); this.gaze = to; this.rest = 1.2; return 0; } // stops and stares
    if (this.beat.points.length < 2) { this.gaze = this.beat.yaw + Math.sin(this.t * 0.45) * 0.85; return 0; }
    if (e.walking) { if (Math.hypot(e.vx, e.vz) > 0.4) this.gaze = Math.atan2(e.vx, e.vz); return Q.walk; }
    if ((this.rest -= dt) > 0) return 0;
    this.at = (this.at + 1) % this.beat.points.length; this.rest = rnd(1.4, 3.4); const n = this.beat.points[this.at]; e.stroll(n.x, n.z); return Q.walk;
  }
}

/** Puts the crew of a calm room on its beats, away from the way in. */
export function post(raid: Raid, r: RoomState) {
  const { room } = r, n = sideDir(room.spec.links[0].side), gate = { x: room.x + n.x * (APOTHEM - 2), z: room.z + n.z * (APOTHEM - 2) }, off = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
  const cells = room.nav.freeCells.filter(c => off(c, gate) > 12), taken: { x: number; z: number }[] = [], reach = (c: { x: number; z: number }) => room.nav.path(c.x, c.z, gate.x, gate.z).length > 0;
  const choose = (ok: (c: { x: number; z: number }) => boolean, score: (c: { x: number; z: number }) => number) => { let best = null as { x: number; z: number } | null, top = -Infinity; for (let i = 0; i < 60; i++) { const c = cells[Math.floor(Math.random() * cells.length)], s = score(c); if (s > top && ok(c) && reach(c)) { best = c; top = s; } } return best; };
  for (const u of room.spec.waves.flat()) for (let i = 0; i < u.count; i++) {
    const still = u.role === 'Sniper', at = choose(c => taken.every(t => off(t, c) > 7), c => still ? off(c, gate) + rnd(0, 5) : rnd(0, 1)) ?? cells.find(reach) ?? gate; taken.push(at);
    const points = [at]; if (!still) for (let k = 0; k < 2; k++) { const c = choose(q => points.every(t => off(t, q) > 4 && off(t, q) < 13), () => Math.random()); if (c) points.push(c); }
    const yaw = still ? Math.atan2(gate.x - at.x, gate.z - at.z) : rnd(-Math.PI, Math.PI), e = new Enemy(raid, u.role, u.level, room, { x: at.x, z: at.z, ox: at.x, oz: at.z }).place(at.x, at.z, yaw); e.beat = { points, yaw }; e.settle(); raid.enemies.push(e);
  }
}

const unaware = (raid: Raid) => raid.enemies.filter(e => e.watch && !e.dead);
/** A bang that can be heard as far as `r`; partitions swallow some of it. */
export function noise(raid: Raid, x: number, z: number, r: number) { for (const e of unaware(raid)) if (Math.hypot(e.x - x, e.z - z) < r * (e.room.spec.mood === 'maze' ? 0.6 : 1)) e.watch!.rouse(rnd(0.2, 0.6)); }
/** One goes down. Whoever stands near and looks that way sees it. */
export function witness(raid: Raid, dead: Enemy) {
  for (const e of unaware(raid)) { const dx = dead.x - e.x, dz = dead.z - e.z, d = Math.hypot(dx, dz); if (e !== dead && e.room === dead.room && d < Q.witness && turned(e.yaw, Math.atan2(dx, dz)) < Q.cone && sees(e.eye, { x: dead.x, y: 1, z: dead.z }, e.room.solids)) e.watch!.rouse(rnd(0.5, 1)); }
}
/** The mutant close enough in front of the hero, with its back turned, to take down without a sound. */
export function prey(raid: Raid): Enemy | null {
  const p = raid.player; let best: Enemy | null = null, near = Q.reach;
  for (const e of unaware(raid)) { const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz); if (d < near && turned(p.yaw, Math.atan2(dx, dz)) < 1 && turned(e.yaw, Math.atan2(-dx, -dz)) > 1.35) { near = d; best = e; } }
  return best;
}
