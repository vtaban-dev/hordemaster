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
  private peek = Math.random(); /** Seconds of the alarm it has been running about, or -1. */ private hunt = -1;
  constructor(private beat: Beat) { this.gaze = beat.yaw; }
  /** Something made it look up: a shot nearby, a mate that shouts. It knows after `t` seconds. */
  rouse(t: number) { if (this.wake < 0 || t < this.wake) this.wake = t; }
  /** One moment on the beat. Returns how fast it walks. */
  update(e: Enemy, raid: Raid, dt: number, inView: boolean): number {
    const p = raid.player, dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz), low = p.wantCrouch, alarm = raid.alarmIn(e.room) > 0, moving = Math.hypot(p.vx, p.vz) > 1; this.t += dt;
    const sight = inView && d < (low ? Q.sightLow : Q.sight) && turned(e.yaw, to) < Q.cone, near = moving && d < (low ? Q.hearLow : p.sprint > 0.5 ? Q.hearRun : Q.hearWalk);
    this.notice = THREE.MathUtils.clamp(this.notice + (sight ? (d < 5 ? 2 : Q.rate * (1 - d / (Q.sight * 1.5))) * (low ? 0.45 : 1) * (alarm ? 1.5 : 1) : near ? 0.9 : -0.3) * dt, 0, 1);
    if (this.wake > 0 && (this.wake -= dt) <= 0) { e.alert(false); return 0; }
    if (this.notice >= 1) { e.alert(true); return 0; }
    if ((this.peek -= dt) < 0) { this.peek = 0.35; const body = alarm ? null : raid.enemies.find(o => o.dead && o.room === e.room && o.rig.root.visible && o.rig.fallTime < 7 && notices(e, o, Q.body)); if (body) raid.raiseAlarm(e.room, body); }
    if (!alarm) this.hunt = -1; else if (this.notice < 0.55 && !(this.wake > 0)) return this.search(e, raid, dt);
    if (this.notice > 0.3 || this.wake > 0) { e.halt(); this.gaze = to; this.rest = 1.2; return 0; } // stops and stares
    if (this.beat.points.length < 2) { this.gaze = this.beat.yaw + Math.sin(this.t * 0.45) * 0.85; return 0; }
    if (e.walking) { if (Math.hypot(e.vx, e.vz) > 0.4) this.gaze = Math.atan2(e.vx, e.vz); return Q.walk; }
    if ((this.rest -= dt) > 0) return 0;
    this.at = (this.at + 1) % this.beat.points.length; this.rest = rnd(1.4, 3.4); const n = this.beat.points[this.at]; e.stroll(n.x, n.z); return Q.walk;
  }
  /** The alarm is on: runs from corner to corner, a look around at each, now and then past the place where it happened. */
  private search(e: Enemy, raid: Raid, dt: number): number {
    if (this.hunt < 0) { this.hunt = 0; this.rest = rnd(0.1, 0.7); e.halt(); this.gaze = Math.atan2(raid.alarmAt.x - e.x, raid.alarmAt.z - e.z); } this.hunt += dt;
    if (e.walking) { if (Math.hypot(e.vx, e.vz) > 0.4) this.gaze = Math.atan2(e.vx, e.vz); return Q.run; }
    if ((this.rest -= dt) > 0) { this.gaze += Math.sin(this.hunt * 3 + this.at) * dt * 2.6; return 0; }
    this.rest = rnd(0.25, 0.9); this.at++; const cells = e.room.nav.freeCells, by = Math.random() < 0.3 ? raid.alarmAt : e; for (let i = 0; i < 14; i++) { const c = cells[Math.floor(Math.random() * cells.length)], d = Math.hypot(c.x - by.x, c.z - by.z); if (d < (by === e ? 13 : 5) && d > (by === e ? 5 : 1)) { e.stroll(c.x, c.z); break; } }
    return Q.run;
  }
}

/** Puts the crew of a calm room on its beats, away from the way in. */
export function post(raid: Raid, r: RoomState) {
  const { room } = r, n = sideDir(room.spec.links[0].side), gate = { x: room.x + n.x * (APOTHEM - 2), z: room.z + n.z * (APOTHEM - 2) }, off = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
  const cells = room.nav.freeCells.filter(c => off(c, gate) > 12), taken: { x: number; z: number }[] = [];
  const choose = (ok: (c: { x: number; z: number }) => boolean, score: (c: { x: number; z: number }) => number) => { let best = null as { x: number; z: number } | null, top = -Infinity; for (let i = 0; i < 60; i++) { const c = cells[Math.floor(Math.random() * cells.length)], s = score(c); if (s > top && ok(c)) { best = c; top = s; } } return best; };
  for (const u of room.spec.waves.flat()) for (let i = 0; i < u.count; i++) {
    const still = u.role === 'Sniper', at = choose(c => taken.every(t => off(t, c) > 7), c => still ? off(c, gate) + rnd(0, 5) : rnd(0, 1)) ?? cells[0] ?? gate; taken.push(at);
    const points = [at]; if (!still) for (let k = 0; k < 2; k++) { const c = choose(q => points.every(t => off(t, q) > 4 && off(t, q) < 13), () => Math.random()); if (c) points.push(c); }
    const yaw = still ? Math.atan2(gate.x - at.x, gate.z - at.z) : rnd(-Math.PI, Math.PI), e = new Enemy(raid, u.role, u.level, room, { x: at.x, z: at.z, ox: at.x, oz: at.z }).place(at.x, at.z, yaw); e.beat = { points, yaw }; e.settle(); raid.enemies.push(e);
  }
}

const unaware = (raid: Raid) => raid.enemies.filter(e => e.watch && !e.dead);
/** A bang that can be heard as far as `r`; partitions swallow some of it. */
export function noise(raid: Raid, x: number, z: number, r: number) { raid.stir(); for (const e of unaware(raid)) if (Math.hypot(e.x - x, e.z - z) < r * (e.room.spec.mood === 'maze' ? 0.6 : 1)) e.watch!.rouse(rnd(0.2, 0.6)); }
/** Whether one can see another lying there: in front of it, or right beside it. */
const notices = (e: Enemy, dead: Enemy, r: number) => { const dx = dead.x - e.x, dz = dead.z - e.z, d = Math.hypot(dx, dz); return d < r && (d < Q.startle || turned(e.yaw, Math.atan2(dx, dz)) < Q.cone) && sees(e.eye, { x: dead.x, y: 1, z: dead.z }, e.room.solids); };
/** One goes down. A shot sets off the alarm at once; without a sound, only somebody who sees it does. */
export function witness(raid: Raid, dead: Enemy, quiet: boolean) {
  const saw = unaware(raid).filter(e => e !== dead && e.room === dead.room && notices(e, dead, Q.witness)); for (const e of saw) e.watch!.rouse(rnd(0.5, 1)); if (!quiet || saw.length) raid.raiseAlarm(dead.room, dead);
}
/** The mutant close enough in front of the hero, with its back turned, to take down without a sound. */
export function prey(raid: Raid): Enemy | null {
  const p = raid.player; let best: Enemy | null = null, near = Q.reach;
  for (const e of unaware(raid)) { const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz); if (d < near && turned(p.yaw, Math.atan2(dx, dz)) < 1 && turned(e.yaw, Math.atan2(-dx, -dz)) > 1.35) { near = d; best = e; } }
  return best;
}
