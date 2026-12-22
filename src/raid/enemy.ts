import * as THREE from 'three';
import { sound } from '../audio';
import { figureHeight, figureScale, Rig, type Pose } from '../gfx/characters';
import type { Room, Spawn } from '../gfx/rooms';
import { mutant, T, type Role } from '../rules/data';
import { damageTaken, mutantDR } from '../rules/combat';
import type { Raid } from './raid';
import { sees } from './world';

const M = T.mutants, GUN: Record<Role, string | null> = { Grunt: 'BalancedSMG_Mk1', Flusher: 'BalancedMG_Mk1', Support: 'BalancedPistol_Mk1', Sniper: 'LightRifle_Mk1', Boss: null };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const angle = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
type Mode = 'enter' | 'think' | 'move' | 'hide' | 'shoot' | 'charge' | 'aim' | 'wind';

/** One mutant: body, health and the small decision tree of its role. */
export class Enemy {
  readonly rig: Rig; readonly height: number; readonly scale: number; readonly maxHp: number; readonly name: string;
  hp: number; x: number; z: number; yaw: number; crouch = 0; dead = false; freeze = 0; /** Cold from the cryo gun; at 1 the mutant freezes. */ chill = 0; burn = 0; burnDps = 0; hurtAt = -9; mode: Mode = 'enter'; healing: Enemy | null = null; windup = 0;
  private vx = 0; private vz = 0; private timer = 0; private shots = 0; private cool = 0; private path: { x: number; z: number }[] = []; private repath = 0; private stuck = 0; private seen = false; private look = Math.random() * 0.25; private summon = 6; private lob = 3; private swing = 0; private wantCrouch = false; private bursts = 0;
  private readonly speed: number; private readonly damage: number; private readonly meta: number; readonly dr: number; private readonly accuracy: number; private readonly gap: number; private readonly base: ReturnType<typeof mutant>;

  constructor(private raid: Raid, readonly role: Role, readonly level: number, readonly room: Room, spawn: Spawn) {
    const boss = role === 'Boss', m = this.base = mutant(boss ? 'Grunt' : role, level), B = M.boss;
    this.rig = new Rig(role); this.rig.setWeapon(GUN[role], Math.min(4, level - 1)); this.scale = figureScale(role); this.height = figureHeight(role);
    this.maxHp = this.hp = m.health * (boss ? B.healthScale : 1); this.speed = boss ? B.speed : m.speed * M.speedScale; this.damage = m.damage / m.level * (1 + M.damageGrowth * (m.level - 1)) * M.damageScale * (boss ? B.damageScale : 1);
    this.meta = m.meta; this.dr = mutantDR(m.meta, raid.level); this.accuracy = m.accuracy; this.gap = 1 / m.rate; this.name = boss ? 'The Foreman' : m.name;
    this.x = spawn.x + (spawn.ox - spawn.x) * 0.2; this.z = spawn.z + (spawn.oz - spawn.z) * 0.2; this.yaw = Math.atan2(spawn.ox - spawn.x, spawn.oz - spawn.z);
    this.path = [{ x: spawn.ox, z: spawn.oz }]; this.rig.root.position.set(this.x, 0, this.z); this.rig.root.rotation.y = this.yaw; raid.scene.add(this.rig.root);
  }
  get eye() { return { x: this.x, y: (1.5 - this.crouch * 0.55) * this.scale, z: this.z }; }
  headAt(out: THREE.Vector3) { return this.rig.head.localToWorld(out.set(0, 0.14, 0.02)); }
  get radius() { return (this.role === 'Boss' ? 0.4 : this.role === 'Flusher' ? 0.46 : 0.36) * this.scale; }
  get top() { return this.height * (1 - this.crouch * 0.28) * 0.86; }

  /** Applies damage after the level formula; returns what was really taken. */
  hurt(raw: number, dir: { x: number; z: number }, head: boolean): number {
    if (this.dead) return 0;
    const d = damageTaken(raw, this.dr) * (head ? T.player.headshot : 1) * (this.freeze > 0 ? 1.25 : 1); this.hp -= d; this.hurtAt = this.raid.time; this.rig.hit(); this.rig.mat.fx.uFlashAmount.value = 0.75; this.seen = true;
    if (this.hp <= 0) this.die(dir, head); return d;
  }
  private die(dir: { x: number; z: number }, head: boolean) {
    const iced = this.freeze > 0 && this.role !== 'Boss'; this.dead = true; this.freeze = 0; if (iced) this.rig.root.visible = false; this.rig.die(new THREE.Vector3(dir.x * rnd(2, 4), rnd(1.5, 3), dir.z * rnd(2, 4)), head && this.role !== 'Boss'); this.raid.onKill(this, head, iced, dir);
  }

  private go(x: number, z: number) { this.path = this.room.nav.path(this.x, this.z, x, z); this.repath = rnd(0.5, 0.9); return this.path.length > 0; }
  /** Best free cover: hidden from the player, at a useful distance, not already taken. */
  private findCover(min: number, max: number) {
    const p = this.raid.player; let best: { x: number; z: number; low: boolean } | null = null, score = Infinity;
    for (const c of this.room.covers) {
      const dp = Math.hypot(c.x - p.x, c.z - p.z), dm = Math.hypot(c.x - this.x, c.z - this.z); if (dp < min || dp > max) continue;
      if (this.raid.enemies.some(e => e !== this && !e.dead && e.goal && Math.hypot(e.goal.x - c.x, e.goal.z - c.z) < 1.4)) continue;
      const s = dm + Math.abs(dp - (min + max) / 2) * 0.5 + rnd(0, 4); if (s >= score) continue;
      if (sees({ x: c.x, y: 0.7, z: c.z }, { x: p.x, y: 1.5, z: p.z }, this.room.solids)) continue;
      best = c; score = s;
    }
    return best;
  }
  goal: { x: number; z: number; low: boolean } | null = null;
  private farSpot() {
    const p = this.raid.player, cells = this.room.nav.freeCells; let best = null as { x: number; z: number } | null, score = -1;
    for (let i = 0; i < 26; i++) { const c = cells[Math.floor(Math.random() * cells.length)], d = Math.hypot(c.x - p.x, c.z - p.z); if (d < 11) continue; const s = d - Math.hypot(c.x - this.x, c.z - this.z) * 0.35 + (sees({ ...c, y: 1.5 }, { x: p.x, y: 1.4, z: p.z }, this.room.solids) ? 14 : 0); if (s > score) { score = s; best = c; } }
    return best;
  }

  private fire(spread = 1) {
    const p = this.raid.player, from = this.rig.muzzleWorld(new THREE.Vector3()), t = Math.hypot(p.x - from.x, p.z - from.z) / M.projectileSpeed;
    const to = new THREE.Vector3(p.x + p.vx * t * 0.45, p.feet + (p.crouch > 0.5 ? 0.75 : 1.2), p.z + p.vz * t * 0.45).sub(from).normalize(), s = (1 - this.accuracy) * 0.13 * spread;
    to.x += rnd(-s, s); to.y += rnd(-s, s) * 0.7; to.z += rnd(-s, s); to.normalize();
    this.raid.shoot({ at: from, dir: to, speed: M.projectileSpeed, damage: this.damage, meta: this.meta, color: this.role === 'Support' ? '#6dff4a' : '#ff5a2a', size: 1, splash: 0, gravity: 0 });
    this.rig.recoil(0.6); this.raid.fx.muzzle(from, to, 0.75, '#ff8a3c'); this.raid.hear('enemy', this.x, this.z);
  }

  update(dt: number) {
    const { raid, rig } = this, p = raid.player, fx = rig.mat.fx; this.swing = Math.max(0, this.swing - dt * 2.6);
    fx.uFlashAmount.value *= Math.exp(-dt * 18); fx.uFreeze.value += ((this.freeze > 0 ? 1 : 0) - fx.uFreeze.value) * Math.min(1, dt * 10); fx.uThreat.value = raid.dying * 0.92; fx.uBurn.value = this.burn > 0 ? 0.7 + Math.sin(raid.time * 20) * 0.2 : 0;
    if (this.dead) { rig.update({ vx: 0, vz: 0, crouch: 0, pitch: 0, aim: 0, sprint: 0, reload: 0, roll: 0, throwing: 0, dt }); if (rig.fallTime > 6) rig.root.position.y = -(rig.fallTime - 6) * 0.5; return; }
    if (this.burn > 0) { this.burn -= dt; if (Math.random() < dt * 14) raid.fx.add({ at: { x: this.x + rnd(-0.3, 0.3), y: rnd(0.4, this.height), z: this.z + rnd(-0.3, 0.3) }, vel: { x: 0, y: 1.8, z: 0 }, size: 0.16, end: 0.03, life: 0.4, sprite: 'puff', color: '#ff8a1f', glow: 1.7 }); this.hp -= this.burnDps * dt; if (this.hp <= 0) { this.die({ x: 0, z: 0 }, false); return; } }
    if (this.freeze > 0) { this.freeze -= dt; return; }

    const dx = p.x - this.x, dz = p.z - this.z, dist = Math.hypot(dx, dz), alive = p.alive; this.look -= dt; this.cool -= dt; this.timer -= dt; this.repath -= dt;
    if (this.look < 0) { this.look = 0.2; this.seen = alive && sees(this.eye, { x: p.x, y: p.feet + 1.35 - p.crouch * 0.5, z: p.z }, raid.solids); }
    this.healing = null; let speed = this.speed, aim = 0;
    if (this.mode === 'enter') { if (!this.path.length) this.mode = 'think'; }
    else if (!alive) { this.path = []; this.mode = 'think'; }
    else if (this.role === 'Boss') speed = this.boss(dt, dist);
    else if (this.role === 'Sniper') aim = this.scout(dt, dist);
    else {
      if (this.role === 'Support') this.heal(dt);
      const melee = this.role === 'Grunt' && dist < M.closeRange && this.seen && raid.enemies.filter(e => e.mode === 'charge' && !e.dead).length < M.maxChasers;
      if (melee && this.mode !== 'charge') { this.mode = 'charge'; this.repath = 0; }
      switch (this.mode) {
        case 'think': {
          if (this.role === 'Flusher') { this.mode = 'move'; this.goal = null; break; }
          const far = this.role === 'Support', c = this.findCover(far ? 10 : 6, far ? 24 : 15); this.goal = c;
          if (c && this.go(c.x, c.z)) this.mode = 'move'; else { this.mode = 'shoot'; this.shots = 0; } this.wantCrouch = false; break;
        }
        case 'move':
          if (this.role === 'Flusher') { // walks at you, gun first, and never hides
            if (this.repath <= 0) { if (dist > 5 || !this.seen) this.go(p.x, p.z); else this.path = []; }
            if (this.seen) { aim = 1; this.volley(5, 1.1); speed *= 0.62; }
          } else { if (this.seen && this.cool <= 0 && raid.token(this)) { this.fire(1.8); this.cool = this.gap * 1.6; } if (!this.path.length) { this.mode = 'hide'; this.wantCrouch = !!this.goal?.low; this.timer = rnd(M.coverTime[0], M.coverTime[1]) * 0.55; } }
          break;
        case 'hide': if (this.timer <= 0) { this.mode = 'shoot'; this.shots = 0; this.wantCrouch = false; this.timer = 0.35; this.bursts++; } break;
        case 'shoot':
          aim = 1;
          if (!this.seen) { if (this.timer < -0.8) this.mode = this.bursts % 2 ? 'think' : 'hide'; }
          else if (this.timer <= 0 && this.cool <= 0 && raid.token(this)) { this.fire(); this.cool = this.gap; if (++this.shots >= (this.role === 'Support' ? 2 : 4)) { this.cool = this.base.burstDelay; if (this.bursts % 3 === 0 || !this.goal) this.mode = 'think'; else { this.mode = 'hide'; this.wantCrouch = !!this.goal.low; this.timer = rnd(M.coverTime[0], M.coverTime[1]) * 0.6; } } }
          break;
        case 'charge':
          speed *= 1.35; if (this.repath <= 0) this.go(p.x, p.z);
          if (dist < M.meleeRange) { this.path = []; if (this.cool <= 0) { this.cool = 1.1; this.swing = 1; raid.hurtPlayer(this.damage * M.meleeDamageScale, this.meta, this.x, this.z); } } else if (dist > M.closeRange * 1.7) this.mode = 'think';
      }
    }

    // walk the path
    let wx = 0, wz = 0; const next = this.path[0];
    if (next && this.mode !== 'wind') { const ax = next.x - this.x, az = next.z - this.z, l = Math.hypot(ax, az); if (l < 0.45) this.path.shift(); else { wx = ax / l; wz = az / l; } }
    for (const e of raid.enemies) if (e !== this && !e.dead) { const ax = this.x - e.x, az = this.z - e.z, l = Math.hypot(ax, az), r = this.radius + e.radius + 0.35; if (l < r && l > 0.01) { wx += ax / l * (r - l) * 2; wz += az / l * (r - l) * 2; } }
    const k = 1 - Math.exp(-dt * 9), ox = this.x, oz = this.z; this.vx += (wx * speed - this.vx) * k; this.vz += (wz * speed - this.vz) * k; const pos = { x: this.x + this.vx * dt, z: this.z + this.vz * dt };
    if (this.mode !== 'enter') raid.push(pos, this.radius); this.x = pos.x; this.z = pos.z;
    const real = Math.hypot(this.x - ox, this.z - oz) / Math.max(dt, 1e-4); if (next && real < speed * 0.2) { if ((this.stuck += dt) > 0.9) { this.stuck = 0; this.path = []; if (this.mode === 'enter' || this.mode === 'move') this.mode = 'think'; } } else this.stuck = 0;
    const facing = this.mode === 'enter' || (!this.seen && real > 0.5) ? Math.atan2(this.vx, this.vz) : Math.atan2(dx, dz); this.yaw += angle(this.yaw, facing) * (1 - Math.exp(-dt * (this.role === 'Boss' ? 5 : 11)));
    this.crouch += ((this.wantCrouch && this.mode === 'hide' ? 1 : 0) - this.crouch) * (1 - Math.exp(-dt * 10));
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), pose: Pose = { vx: this.vx * c - this.vz * s, vz: this.vx * s + this.vz * c, crouch: this.crouch, pitch: 0, aim, sprint: 0, reload: 0, roll: 0, throwing: this.role === 'Boss' ? (this.mode === 'wind' ? Math.min(1, this.windup * 1.5) : this.swing) : 0, strike: this.role === 'Boss' ? 0 : this.swing, dt };
    rig.root.position.set(this.x, 0, this.z); rig.root.rotation.y = this.yaw; rig.update(pose);
  }

  private volley(n: number, spread: number) { if (this.cool > 0 || !this.raid.token(this)) return; this.fire(spread); this.cool = this.gap; if (++this.shots >= n * 2) { this.shots = 0; this.cool = this.base.burstDelay * 0.8; } }

  private heal(dt: number) {
    let best: Enemy | null = null, low = 0.999;
    for (const e of this.raid.enemies) if (!e.dead && e !== this && Math.hypot(e.x - this.x, e.z - this.z) < M.healRange && e.hp / e.maxHp < low && sees(this.eye, e.eye, this.room.solids)) { low = e.hp / e.maxHp; best = e; }
    if (best) { best.hp = Math.min(best.maxHp, best.hp + best.maxHp * M.healPerSec * dt); this.healing = best; }
  }

  /** Finds a long view, shows a red line for a moment, fires once, and runs when you get close. */
  private scout(dt: number, dist: number): number {
    if (dist < M.sniperFlee && this.mode !== 'move') { const c = this.farSpot(); if (c) { this.go(c.x, c.z); this.mode = 'move'; } }
    if (this.mode === 'think') { if (this.seen && dist > M.sniperFlee) { this.mode = 'aim'; this.windup = 0; this.timer = 0.6; } else { const c = this.farSpot(); if (c && this.go(c.x, c.z)) this.mode = 'move'; } }
    else if (this.mode === 'move') { if (!this.path.length) this.mode = 'think'; }
    else if (this.mode === 'aim') {
      if (!this.seen) { this.windup = 0; if (this.timer < -1.5) this.mode = 'think'; return 1; }
      if (this.timer > 0) return 1; this.windup += dt / M.sniperAim;
      if (this.windup >= 1) {
        const p = this.raid.player, from = this.rig.muzzleWorld(new THREE.Vector3()), to = new THREE.Vector3(p.x, p.feet + (p.crouch > 0.5 ? 0.75 : 1.2), p.z).sub(from).normalize();
        this.raid.shoot({ at: from, dir: to, speed: M.projectileSpeed * 2.4, damage: this.damage, meta: this.meta, color: '#ff2a3c', size: 1.8, splash: 0, gravity: 0 }); this.rig.recoil(1.6); this.raid.fx.muzzle(from, to, 1.3, '#ff4a4a'); this.raid.hear('laser', this.x, this.z); this.windup = 0; this.timer = rnd(1.4, 2.4); if (Math.random() < 0.45) this.mode = 'think';
      }
    }
    return 1;
  }

  private boss(dt: number, dist: number): number {
    const B = M.boss, { raid } = this, p = raid.player; this.summon -= dt; this.lob -= dt;
    if (this.mode === 'wind') {
      this.windup += dt / B.slamWindup; if (this.windup < 1) return 0; this.mode = 'think'; this.windup = 0; this.cool = 2.2; this.swing = 0.4;
      raid.fx.shell({ x: this.x, y: 0.1, z: this.z }, 0.5, B.slamRadius, 0.45, '#ff7a1f', 2); raid.fx.explode(new THREE.Vector3(this.x, 0.2, this.z), 2.4); raid.shake(0.9); raid.hear('slam', this.x, this.z);
      if (dist < B.slamRadius && p.dodge <= 0 && p.feet < 0.3) raid.hurtPlayer(this.damage * 2.6, this.meta, this.x, this.z); return 0;
    }
    if (dist < 4.6 && this.cool <= 0) { this.mode = 'wind'; this.windup = 0; raid.telegraph(this.x, this.z, B.slamRadius, B.slamWindup); return 0; }
    if (this.summon <= 0) { this.summon = B.summonEvery; raid.summon('Grunt', Math.max(1, this.level - 1), 3); this.swing = 1; }
    if (this.lob <= 0 && dist > 7 && this.seen) {
      this.lob = 2.6; this.swing = 1; const from = new THREE.Vector3(this.x, 3, this.z), t = Math.max(0.55, dist / 17), g = 15;
      const v = new THREE.Vector3((p.x + p.vx * t * 0.5 - from.x) / t, (0.2 - from.y + 0.5 * g * t * t) / t, (p.z + p.vz * t * 0.5 - from.z) / t), sp = v.length(); raid.telegraph(p.x + p.vx * t * 0.5, p.z + p.vz * t * 0.5, 2.8, t);
      raid.shoot({ at: from, dir: v.divideScalar(sp), speed: sp, damage: this.damage * 1.5, meta: this.meta, color: '#ff8a1f', size: 5, splash: 2.8, gravity: g }); sound.play('throw', dist);
    }
    this.mode = 'move'; if (this.repath <= 0) this.go(p.x, p.z); if (dist < 3.2) this.path = []; return B.speed * (this.hp < this.maxHp * 0.4 ? 1.5 : 1);
  }
}
