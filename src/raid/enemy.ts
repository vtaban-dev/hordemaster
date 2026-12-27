import * as THREE from 'three';
import { sound } from '../audio';
import { figureHeight, figureScale, floats, Rig, type Figure, type Pose } from '../gfx/characters';
import type { Room, Spawn } from '../gfx/rooms';
import { isFlyer, isKin, mutant, T, type FlyRole, type Role } from '../rules/data';
import { damageTaken, mutantDR } from '../rules/combat';
import { insider, type BossBody, type BossDef, type Moves } from '../rules/bosses';
import { SPECIALS, type SpecialId } from '../rules/specials';
import { reactor } from '../gfx/outfit';
import { Wings, type Body } from '../gfx/flyers';
import type { Air } from './air';
import { chips, fan, Table } from './games';
import { Powers } from './powers';
import type { Raid } from './raid';
import { noise, witness, Watch, type Beat } from './patrol';
import { sees, stride } from './world';

const M = T.mutants, GUN: Partial<Record<Role, string | null>> = { Grunt: 'BalancedSMG_Mk1', Flusher: 'BalancedMG_Mk1', Support: 'BalancedPistol_Mk1', Sniper: 'LightRifle_Mk1', Shield: 'BalancedPistol_Mk1', Bomber: null, Splitter: 'BalancedSMG_Mk1', Tanker: 'LightShotgun_Mk1', Dealer: null, Imp: null, Boss: null };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const angle = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
/** Somebody or something a mutant goes for: the player, a mutant of the other side, or the stack of goods. */
export interface Foe { x: number; z: number; vx: number; vz: number; feet: number; crouch: number; readonly alive: boolean }
type Mode = 'enter' | 'think' | 'move' | 'hide' | 'shoot' | 'charge' | 'aim' | 'wind';

/** A boss in the middle of a trick: which one, for how long, from where to where, and how far along. */
interface Stunt { id: 'dig' | 'blink' | 'dead'; t: number; x: number; z: number; to: { x: number; z: number }; stage: number; puff: number }
const EARTH = ['#8a6a48', '#5d4a3a', '#b08a5c'], STILL = { vx: 0, vz: 0, crouch: 0, pitch: 0, aim: 0, sprint: 0, reload: 0, roll: 0, throwing: 0 };

/** One mutant: body, health and the small decision tree of its role. */
export class Enemy {
  readonly rig: Body; readonly height: number; readonly scale: number; readonly maxHp: number; readonly name: string;
  hp: number; x: number; z: number; yaw: number; private turning = 0; crouch = 0; dead = false; freeze = 0; /** Cold from the cryo gun; at 1 the mutant freezes. */ chill = 0; burn = 0; burnDps = 0; hurtAt = -9; mode: Mode = 'enter'; healing: Enemy | null = null; windup = 0;
  vx = 0; vz = 0; /** How far off the ground. */ feet = 0; /** Who it is after right now. */ foe: Foe; /** Came for the goods, not for a fight. */ greedy = false; private idle = false;
  private timer = 0; private shots = 0; private cool = 0; private path: { x: number; z: number }[] = []; private repath = 0; private stuck = 0; protected seen = false; private look = Math.random() * 0.25; protected summon = 6; private lob = 3; private swing = 0; private wantCrouch = false; private bursts = 0;
  private readonly speed: number; private readonly damage: number; private readonly meta: number; readonly dr: number; private readonly accuracy: number; private readonly gap: number; private readonly base: ReturnType<typeof mutant>;

  constructor(protected raid: Raid, readonly role: Role, readonly level: number, readonly room: Room, spawn: Pick<Spawn, 'x' | 'z' | 'ox' | 'oz'>, /** Fights on the player's side. */ readonly guard = false, /** Climbed out of this boss. */ shell: Enemy | null = null, /** One with a name (rules/specials.ts). */ readonly special: SpecialId | null = null) {
    this.foe = raid.player;
    const boss = role === 'Boss', fly = isFlyer(role) ? M.fly[role] : null, kin = isKin(role) ? M.kin[role] : fly, m = this.base = mutant(boss || isKin(role) || isFlyer(role) ? 'Grunt' : role, level), B = M.boss, def = this.def = shell ? insider(shell.def!) : boss ? raid.boss : null, champ = def?.champ, soft = champ ? M.champion : null, body = def?.body ?? role, size = champ?.size ?? 1, late = Math.max(0, raid.spec.level - B.late.after), extra = special ? SPECIALS[special] : null, grown = extra?.look.champ!.size ?? size;
    if (fly) { this.rig = new Wings(role as FlyRole); this.scale = 1; this.height = fly!.tall; } else { this.rig = new Rig(body as Figure, undefined, extra?.look ?? def ?? undefined); this.rig.setWeapon((champ && def.moves === 'gun' ? GUN.Flusher : GUN[role]) ?? null, Math.min(4, level - 1)); this.scale = figureScale(body as Figure) * grown; this.height = figureHeight(body as Figure) * grown; } this.body = body;
    this.maxHp = this.hp = shell ? shell.maxHp * M.tricks.inside : m.health * (boss ? B.healthScale * (soft ? soft.health + soft.perLevel * (raid.spec.level - 1) : 1 + late * B.late.health) * (def?.moves === 'spark' ? B.sparkHealth : 1) : kin?.health ?? 1) * (extra ? M.special.health : 1) * raid.tough; this.speed = boss ? B.speed * (shell ? M.tricks.insiderSpeed : 1) : m.speed * M.speedScale * (kin?.speed ?? 1) * (extra?.speed ?? 1); this.damage = m.damage / m.level * (1 + M.damageGrowth * (m.level - 1)) * M.damageScale * (boss ? B.damageScale * (soft?.damage ?? 1 + late * B.late.damage) : guard ? raid.match ? T.raid.match.mateDamage : T.raid.defend.guardDamage : 1) * (extra ? M.special.damage : 1) * raid.bite;
    this.breaks = boss && !shell ? def!.acts ? def!.acts.slice(1).map((_, i, a) => 1 - (i + 1) / (a.length + 1)) : [...(soft ?? B).breaks] : []; this.rounds = this.breaks.length; if (shell) { this.summon = Infinity; this.spent = true; } this.meta = m.meta; this.dr = mutantDR(m.meta, raid.level); this.accuracy = m.accuracy; this.gap = 1 / m.rate; this.name = def ? def.name : extra?.name ?? kin?.name ?? m.name;
    this.x = spawn.x + (spawn.ox - spawn.x) * 0.2; this.z = spawn.z + (spawn.oz - spawn.z) * 0.2; this.yaw = Math.atan2(spawn.ox - spawn.x, spawn.oz - spawn.z);
    this.path = [{ x: spawn.ox, z: spawn.oz }]; this.rig.root.position.set(this.x, 0, this.z); this.rig.root.rotation.y = this.yaw; raid.scene.add(this.rig.root);
    if (extra) raid.ring(this, extra.look.color); if (boss && !shell) { this.core = reactor(this.rig.chest as THREE.Mesh); if (def!.powers?.length || def!.floor) raid.powers = this.powers = new Powers(raid, this); if (def!.moves === 'wheel' || def!.acts?.includes('wheel')) this.table = new Table(raid, this); if (def!.air) this.air = raid.airOf(this, def!.air); }
  }
  /** The floor of the one who plays roulette. */ table: Table | null = null; private readonly rounds: number;
  /** His way of fighting right now; some have another one after every break. */ get moves(): Moves { const { acts, moves } = this.def!; return acts?.[Math.min(acts.length - 1, this.rounds - this.breaks.length)] ?? moves; }
  /** In the middle of an attack that takes a while. */ get busy() { return this.salvo > 0 || this.reeling > 0 || !!this.table?.on; }
  /** The bigger tricks of a boss of the later bases. */ private powers: Powers | null = null; get power() { return this.damage; } get metaOf() { return this.meta; }
  /** What he does with the space above him. */ air: Air | null = null; /** Leaves the ground, or never touches it. */ get flies() { return isFlyer(this.role); } /** Height in the world of a share of its body. */ up(k: number) { return this.feet + this.height * k; }
  /** The reactor on a boss's back: its lid, and the seconds it stays open after a big attack. */ private core: ReturnType<typeof reactor> | null = null; exposed = 0; private closed = 0;
  /** The attack has cost him: he stands there bent over, with his back open. */
  expose(sure = false) { if (!this.core || this.air?.up || this.exposed > 0 || (!sure && this.raid.time < this.closed) || this.stunt || this.armored > 0 || this.dead) return; this.exposed = M.weak.open; this.path = []; this.mode = 'think'; this.salvo = this.windup = 0; this.raid.hear('vent', this.x, this.z); this.raid.tip('weak', 'The back is open. Shoot the reactor'); }
  private shut() { if (this.exposed <= 0) return; this.exposed = 0; this.closed = this.raid.time + M.weak.every; this.cool = Math.max(this.cool, 0.4); }
  weakAt(out: THREE.Vector3) { return this.core!.glow.getWorldPosition(out); } get weakSize() { return M.weak.size * this.scale; }
  /** Hurt a lot within a moment: dazed, and open to be finished by hand. */ dazed = 0; private rattle = 0;
  private daze() { this.dazed = M.daze.seconds; this.rattle = 0; this.path = []; this.mode = 'think'; this.wantCrouch = false; this.windup = this.swing = 0; this.raid.onDazed(this); }
  /** The hero's own hands end it. */ finishOff(dir: { x: number; z: number }) { if (this.dead) return; this.hp = 0; this.dazed = 0; this.die(dir, true); }
  /** The Doorman this one hides behind, and its place in the row. */ private lead: Enemy | null = null; private rank = 0;
  /** Somebody with a name eggs it on. */ private hyped = false;
  readonly body: Role | BossBody; /** Who this is, for a boss. */ readonly def: BossDef | null; /** Doorman: seconds the door stays aside, and what it has soaked up. Short Fuse: seconds to the bang, or -1. */ private open = 0; private soak = 0; private fuse = -1; private blink = 5; private salvo = 0; private aiming = 0;
  /** Stands a mutant in the open, without a door to come through. */
  place(x: number, z: number, yaw: number) { this.x = x; this.z = z; this.yaw = yaw; this.path = []; this.mode = 'think'; this.rig.root.position.set(x, 0, z); return this; }
  get alive() { return !this.dead; } /** Seconds since it last had the hero in sight, while it knows about them. */ lost = 0; /** Has the hero in sight, and knows it. */ get onto() { return !this.dead && !this.watch && this.seen; }
  /** While it has one, this mutant does not know about the player. */ watch: Watch | null = null; beat: Beat | null = null; /** When it found out. */ alertAt = -9;
  /** Back to the beat, as if nothing had happened. */
  /** Moves by somebody else's plan, for a scene. */
  act(x: number, z: number, yaw: number, pose: Pose, t: number) { this.x = x; this.z = z; this.yaw = yaw; this.rig.root.position.set(x, floats(this.body) ? 0.42 + Math.sin(t * 1.7) * 0.12 : 0, z); this.rig.root.rotation.y = yaw; this.rig.update(pose); }
  settle() { if (!this.beat) return; this.watch = new Watch(this.beat); this.path = []; this.mode = 'think'; this.goal = null; this.wantCrouch = false; this.windup = 0; }
  /** It knows. With `shout`, so does everybody in earshot. */
  alert(shout: boolean) { if (!this.watch) return; this.watch = null; this.alertAt = this.raid.time; this.path = []; this.mode = 'think'; this.cool = Math.max(this.cool, 0.5); if (shout) noise(this.raid, this.x, this.z, T.patrol.shout * (this.room.spec.mood === 'patrol' ? 0.45 : 1)); this.raid.spotted(this); }
  get walking() { return this.path.length > 0; } stroll(x: number, z: number) { this.go(x, z); } halt() { this.path = []; }
  /** Thrown back by a blow, along (x, z). A boss hardly feels it. */
  stagger(x: number, z: number) { if (this.dead || this.role === 'Boss') return; this.vx = x * 8; this.vz = z * 8; this.swing = this.windup = 0; this.cool = Math.max(this.cool, 0.9); }
  /** From behind, without a sound. */
  takeDown(dir: { x: number; z: number }) { this.hp = 0; this.die(dir, false, false, true); }
  private get mates() { return this.guard ? this.raid.allies : this.raid.enemies; }
  get eye() { return { x: this.x, y: this.feet + (1.5 - this.crouch * 0.55) * this.scale, z: this.z }; }
  headAt(out: THREE.Vector3) { return this.rig.head.localToWorld(out.set(0, 0.14, 0.02)); }
  get radius() { return (this.role === 'Boss' ? 0.4 : this.role === 'Flusher' || this.role === 'Splitter' || this.role === 'Tanker' ? 0.46 : 0.36) * this.scale; }
  get top() { return this.feet + this.height * (1 - this.crouch * 0.28) * 0.86; }

  /** Seconds a boss still shrugs everything off. */ armored = 0; /** Shares of his health at which a boss armors up, the next one first. */ readonly breaks: number[];
  /** Takes the health away. No single hit takes much of a boss, and at every break he armors up, so the best gun still has to fight him. */
  private wound(d: number, weak = false): number {
    if (this.role !== 'Boss') { this.hp -= d; return d; } if (this.armored > 0 || this.away || this.air?.up) return 0;
    const floor = (this.breaks[0] ?? 0) * this.maxHp; d = Math.min(d, this.maxHp * M.boss.mostPerHit * (weak ? M.weak.times : 1));
    if (floor && this.hp - d <= floor) { d = this.hp - floor; this.hp = floor; this.breaks.shift(); if (this.def!.acts) { this.salvo = this.reeling = 0; this.lob = 1.5; } this.armorUp(); } else if (d >= this.hp && !this.spent && (this.def!.rises || this.def!.inside)) this.playDead(); else this.hp -= d; return d;
  }
  private armorUp() {
    const { raid, x, z } = this; this.armored = M.boss.armored; this.freeze = this.burn = this.chill = 0; this.shut(); this.summon = 0; this.swing = 1.3; const at = { x, y: this.height * 0.5, z }, color = this.def!.color;
    raid.fx.shell(at, 0.6, this.height * 1.7, 0.5, color, 2.4); raid.fx.add({ at: { x, y: 0.08, z }, size: 1, end: 9, life: 0.5, sprite: 'ring', color, glow: 2, flat: true, add: true }); raid.shake(0.8); raid.hear('slam', x, z); raid.hear('shield', x, z);
  }
  /** Applies damage after the level formula; returns what was really taken. A blast goes round a Doorman's door and throws it aside; bullets from the front stop there. */
  hurt(raw: number, dir: { x: number; z: number }, head: boolean, blast = false, byGuard = false, /** Into the open reactor. */ weak = false): number {
    if (this.dead) return 0; const asleep = !!this.watch; if (asleep) raw *= T.patrol.ambush;
    if (this.role === 'Shield' && this.freeze <= 0 && this.dazed <= 0) {
      if (blast) this.open = M.guardOpen;
      else if (this.open <= 0 && (dir.x * Math.sin(this.yaw) + dir.z * Math.cos(this.yaw)) / (Math.hypot(dir.x, dir.z) || 1) < -0.3) { this.alert(true); this.rig.hit(); this.soak += raw; if (this.soak > this.maxHp * M.guardSoak) { this.soak = 0; this.open = M.guardOpen; this.raid.hear('slam', this.x, this.z); } return 0; }
    }
    if (this.away) return 0; const back = this.role === 'Tanker' && !blast && (dir.x * Math.sin(this.yaw) + dir.z * Math.cos(this.yaw)) / (Math.hypot(dir.x, dir.z) || 1) > 0.35; if (back) { raw *= M.tanker.tank; this.raid.fx.blood(new THREE.Vector3(this.x - Math.sin(this.yaw) * 0.5, this.up(0.6), this.z - Math.cos(this.yaw) * 0.5), new THREE.Vector3(-Math.sin(this.yaw), 0.3, -Math.cos(this.yaw)), 4, '#8dff4a'); }
    const d = this.wound(damageTaken(raw, this.dr) * (head ? T.player.headshot : 1) * (this.freeze > 0 ? 1.25 : 1) * (weak ? M.weak.times : 1), weak); this.hurtAt = this.raid.time; if (!d) return 0; this.rig.hit(); this.rig.mat.fx.uFlashAmount.value = 0.75; this.seen = true;
    if (this.hp <= 0) this.die(dir, head, byGuard); else if (asleep) this.alert(true);
    else if (this.role !== 'Boss' && this.role !== 'Imp' && this.role !== 'Bomber' && !this.flies && !this.guard && this.dazed <= 0 && this.freeze <= 0 && (this.rattle += d / this.maxHp) >= M.daze.share && this.raid.mayDaze) this.daze(); return d;
  }
  protected die(dir: { x: number; z: number }, head: boolean, byGuard = false, quiet = false) {
    const iced = this.freeze > 0 && this.role !== 'Boss'; this.dead = true; this.powers?.end(); this.air?.end(); this.table?.end(); this.exposed = 0; if (this.role === 'Tanker' && !iced) this.raid.spill(this.x, this.z, M.tanker.burst, this); witness(this.raid, this, quiet); this.freeze = 0; if (iced) this.rig.root.visible = false; if (!iced && (this.role === 'Splitter' || this.special === 'split')) this.raid.split(this); this.rig.die(new THREE.Vector3(dir.x * rnd(2, 4), rnd(1.5, 3), dir.z * rnd(2, 4)), head && this.role !== 'Boss'); if (this.guard) this.raid.onGuardDown(this, dir); else this.raid.onKill(this, head, iced, dir, byGuard); if (!iced && this.role === 'Bomber') this.raid.bang(this);
  }

  private go(x: number, z: number) { this.path = this.room.nav.path(this.x, this.z, x, z); this.repath = rnd(0.5, 0.9); return this.path.length > 0; }
  /** Best free cover: hidden from the player, at a useful distance, not already taken. */
  private findCover(min: number, max: number) {
    const p = this.foe; let best: { x: number; z: number; low: boolean } | null = null, score = Infinity;
    for (const c of this.room.covers) {
      const dp = Math.hypot(c.x - p.x, c.z - p.z), dm = Math.hypot(c.x - this.x, c.z - this.z); if (dp < min || dp > max) continue;
      if (this.raid.bodies.some(e => e !== this && !e.dead && e.goal && Math.hypot(e.goal.x - c.x, e.goal.z - c.z) < 1.4)) continue;
      const s = dm + Math.abs(dp - (min + max) / 2) * 0.5 + rnd(0, 4); if (s >= score) continue;
      if (sees({ x: c.x, y: 0.7, z: c.z }, { x: p.x, y: 1.5, z: p.z }, this.room.solids)) continue;
      best = c; score = s;
    }
    return best;
  }
  goal: { x: number; z: number; low: boolean } | null = null;
  private farSpot() {
    const p = this.foe, cells = this.room.nav.freeCells; let best = null as { x: number; z: number } | null, score = -1;
    for (let i = 0; i < 26; i++) { const c = cells[Math.floor(Math.random() * cells.length)], d = Math.hypot(c.x - p.x, c.z - p.z); if (d < 11) continue; const s = d - Math.hypot(c.x - this.x, c.z - this.z) * 0.35 + (sees({ ...c, y: 1.5 }, { x: p.x, y: 1.4, z: p.z }, this.room.solids) ? 14 : 0); if (s > score) { score = s; best = c; } }
    return best;
  }

  private fire(spread = 1) {
    if (this.role === 'Dealer') { const D = M.dealer, f = this.foe; this.swing = 1; fan(this.raid, this, f.x + f.vx * 0.25, f.z + f.vz * 0.25, D.cards, D.gap, D.speed, this.damage * D.blow * (this.hyped ? M.special.lift : 1)); return; }
    const p = this.foe, from = this.rig.muzzleWorld(new THREE.Vector3()), t = Math.hypot(p.x - from.x, p.z - from.z) / M.projectileSpeed;
    const to = new THREE.Vector3(p.x + p.vx * t * 0.45, p.feet + (p.crouch > 0.5 ? 0.75 : 1.2), p.z + p.vz * t * 0.45).sub(from).normalize(), s = (1 - this.accuracy) * 0.13 * spread;
    to.x += rnd(-s, s); to.y += rnd(-s, s) * 0.7; to.z += rnd(-s, s); to.normalize();
    this.raid.shoot({ at: from, dir: to, speed: M.projectileSpeed, damage: this.damage * (this.hyped ? M.special.lift : 1), meta: this.meta, color: this.guard ? '#5fc8ff' : this.role === 'Support' ? '#6dff4a' : '#ff5a2a', size: 1, splash: 0, gravity: 0 }, this.guard);
    this.rig.recoil(0.6); this.raid.fx.muzzle(from, to, 0.75, '#ff8a3c'); this.raid.hear('enemy', this.x, this.z);
  }

  /** The hit that killed him stops glowing, and so does the fire. */ protected dim(dt: number) { const fx = this.rig.mat.fx; fx.uFlashAmount.value *= Math.exp(-dt * 18); fx.uBurn.value *= Math.exp(-dt * 2); }
  /** Flash, frost and fire on the body. False once the fire has finished it. */
  protected smoulder(dt: number) {
    const { raid } = this, fx = this.rig.mat.fx;
    fx.uFlashAmount.value *= Math.exp(-dt * 18); fx.uFreeze.value += ((this.freeze > 0 ? 1 : 0) - fx.uFreeze.value) * Math.min(1, dt * 10); fx.uThreat.value = raid.dying * 0.92; fx.uBurn.value = this.burn > 0 ? 0.7 + Math.sin(raid.time * 20) * 0.2 : 0;
    if (this.burn > 0) { this.burn -= dt; if (Math.random() < dt * 14) raid.fx.add({ at: { x: this.x + rnd(-0.3, 0.3), y: this.feet + rnd(0.1, 1) * this.height, z: this.z + rnd(-0.3, 0.3) }, vel: { x: 0, y: 1.8, z: 0 }, size: 0.16, end: 0.03, life: 0.4, sprite: 'puff', color: '#ff8a1f', glow: 1.7 }); this.wound(this.burnDps * dt); if (this.hp <= 0) { this.die({ x: 0, z: 0 }, false); return false; } } return true;
  }
  update(dt: number) {
    const { raid, rig } = this, fx = rig.mat.fx; this.swing = Math.max(0, this.swing - dt * 2.6);
    if (this.dead) { this.dim(dt); rig.update({ vx: 0, vz: 0, crouch: 0, pitch: 0, aim: 0, sprint: 0, reload: 0, roll: 0, throwing: 0, dt }); if (rig.fallTime > 6) rig.root.position.y = -(rig.fallTime - 6) * 0.5; return; }
    if (!this.smoulder(dt)) return;
    if (this.armored > 0) { this.armored -= dt; this.freeze = 0; fx.uFlashAmount.value = 0.15 + Math.sin(raid.time * 16) * 0.1; if (Math.random() < dt * 9) raid.fx.shell({ x: this.x, y: this.height * 0.5, z: this.z }, this.height * 0.45, this.height * 0.62, 0.3, this.def!.color, 1.2); }
    this.powers?.update(dt); this.table?.update(dt); if (this.air) { this.air.update(dt); rig.root.position.y = this.feet + this.bob; } if (this.core) this.vent(dt);
    if (this.stunt) { this.perform(this.stunt, dt); return; }
    if (this.freeze > 0) { this.freeze -= dt; return; }
    this.rattle = Math.max(0, this.rattle - dt * M.daze.fade); if (this.dazed > 0) { this.reel(dt); return; }
    if (this.special && Math.random() < dt * 14) raid.fx.add({ at: { x: this.x + rnd(-0.5, 0.5), y: 0.15, z: this.z + rnd(-0.5, 0.5) }, vel: { x: 0, y: rnd(1.2, 2.4), z: 0 }, size: 0.15, end: 0.02, life: 0.7, sprite: 'puff', color: SPECIALS[this.special].look.color, glow: 1.9 });
    if (this.hyped && Math.random() < dt * 5) raid.fx.add({ at: { x: this.x + rnd(-0.3, 0.3), y: this.height * 0.8, z: this.z + rnd(-0.3, 0.3) }, vel: { x: 0, y: 1.4, z: 0 }, size: 0.13, end: 0.05, life: 0.6, sprite: 'plus', color: SPECIALS.lead.look.color, glow: 1.8 });

    this.look -= dt; const looks = this.look < 0; if (looks) { const f = raid.foeOf(this); this.idle = !f; if (f) this.foe = f; }
    const p = this.foe, dx = p.x - this.x, dz = p.z - this.z, dist = Math.hypot(dx, dz), alive = p.alive && !this.idle; this.cool -= dt; this.timer -= dt; this.repath -= dt;
    if (looks) { this.look = 0.2; this.seen = alive && sees(this.eye, { x: p.x, y: p.feet + 1.35 - p.crouch * 0.5, z: p.z }, raid.solids); }
    if (looks && !this.watch && this.role !== 'Boss') this.company(dist); this.lost = this.watch || this.seen ? 0 : this.lost + dt;
    if (this.role === 'Shield') { this.open = Math.max(0, this.open - dt); rig.guard = this.open > 0 ? 0 : 1; }
    this.healing = null; let speed = this.speed, aim = 0;
    this.air?.act(alive && this.mode !== 'enter' && this.mode !== 'wind' && !this.busy && this.exposed <= 0 && this.armored <= 0 && !this.powers?.busy);
    if (this.watch) speed = this.watch.update(this, raid, dt, this.seen);
    else if (this.mode === 'enter') { if (!this.path.length) this.mode = 'think'; }
    else if (!alive) { this.path = []; this.mode = 'think'; }
    else if (this.exposed > 0) { speed = 0; this.path = []; }
    else if (this.air?.up) speed = this.aloft(dt, dist);
    else if (this.powers?.act(dt, this.mode !== 'wind' && !this.busy && this.armored <= 0)) { speed = 0; this.path = []; this.mode = 'think'; }
    else if (this.role === 'Boss' && !this.air?.raise && this.trick(dt)) return;
    else if (this.role === 'Boss') { speed = this.fight(dt, dist); aim = this.aiming; }
    else if (this.role === 'Bomber') speed *= this.bomb(dt, dist);
    else if (this.role === 'Sniper') aim = this.scout(dt, dist);
    else {
      if (this.role === 'Support') this.heal(dt); if (this.lead) { speed *= this.hide(dist); aim = this.seen ? 1 : 0; }
      const rush = this.role === 'Imp' || this.greedy; if (rush && this.mode !== 'charge') { this.mode = 'charge'; this.repath = 0; }
      const melee = (this.role === 'Grunt' || this.role === 'Splitter') && dist < M.closeRange && this.seen && !this.lead && this.mates.filter(e => e.mode === 'charge' && !e.dead && !e.greedy).length < M.maxChasers;
      if (melee && this.mode !== 'charge') { this.mode = 'charge'; this.repath = 0; }
      const walks = this.role === 'Flusher' || this.role === 'Shield' || this.role === 'Tanker'; if (this.role === 'Tanker') this.drain(dt, dist);
      if (!this.lead) switch (this.mode) {
        case 'think': {
          if (walks) { this.mode = 'move'; this.goal = null; break; }
          const far = this.role === 'Support', c = this.findCover(far ? 10 : 6, far ? 24 : 15); this.goal = c;
          if (c && this.go(c.x, c.z)) this.mode = 'move'; else { this.mode = 'shoot'; this.shots = 0; } this.wantCrouch = false; break;
        }
        case 'move':
          if (walks) { // walks at you, gun first, and never hides
            if (this.repath <= 0) { if (dist > 5 || !this.seen) this.go(p.x, p.z); else this.path = []; }
            if (this.seen) { aim = 1; this.volley(this.role === 'Shield' ? 2 : 5, 1.1); speed *= this.role === 'Shield' ? 0.85 : 0.62; }
          } else { if (this.seen && this.cool <= 0 && raid.token(this)) { this.fire(1.8); this.cool = this.role === 'Dealer' ? M.dealer.pause : this.gap * 1.6; } if (!this.path.length) { this.mode = 'hide'; this.wantCrouch = !!this.goal?.low; this.timer = rnd(M.coverTime[0], M.coverTime[1]) * 0.55; } }
          break;
        case 'hide': if (this.timer <= 0) { this.mode = 'shoot'; this.shots = 0; this.wantCrouch = false; this.timer = 0.35; this.bursts++; } break;
        case 'shoot':
          aim = 1;
          if (!this.seen) { if (this.timer < -0.8) this.mode = this.bursts % 2 ? 'think' : 'hide'; }
          else if (this.timer <= 0 && this.cool <= 0 && raid.token(this)) { this.fire(); this.cool = this.gap; if (++this.shots >= (this.role === 'Dealer' ? 1 : this.role === 'Support' ? 2 : 4)) { this.cool = this.base.burstDelay; if (this.bursts % 3 === 0 || !this.goal) this.mode = 'think'; else { this.mode = 'hide'; this.wantCrouch = !!this.goal.low; this.timer = rnd(M.coverTime[0], M.coverTime[1]) * 0.6; } } }
          break;
        case 'charge':
          speed *= this.greedy ? 1.1 : 1.35; if (this.repath <= 0) this.go(p.x, p.z);
          if (dist < M.meleeRange) { this.path = []; if (this.cool <= 0) { this.cool = 1.1; this.swing = 1; raid.blow(this, this.damage * M.meleeDamageScale, this.meta); } } else if (dist > M.closeRange * 1.7 && !rush) this.mode = 'think';
      }
    }

    if (this.hyped) speed *= M.special.lift; this.walk(dt, speed, aim, dx, dz);
  }
  private walk(dt: number, speed: number, aim: number, dx: number, dz: number, bent = 0) {
    const { raid, rig } = this;
    // walk the path
    let wx = 0, wz = 0; const next = this.path[0];
    if (next && this.mode !== 'wind') { const ax = next.x - this.x, az = next.z - this.z, l = Math.hypot(ax, az); if (l < 0.45) this.path.shift(); else { wx = ax / l; wz = az / l; } }
    for (const e of raid.bodies) if (e !== this && !e.dead && !e.away) { const ax = this.x - e.x, az = this.z - e.z, l = Math.hypot(ax, az), r = this.radius + e.radius + 0.35; if (l < r && l > 0.01) { wx += ax / l * (r - l) * 2; wz += az / l * (r - l) * 2; } }
    const k = 1 - Math.exp(-dt * 6.5), ox = this.x, oz = this.z; this.vx += (wx * speed - this.vx) * k; this.vz += (wz * speed - this.vz) * k; const mx = this.vx * dt, mz = this.vz * dt;
    if (this.mode === 'enter') { this.x += mx; this.z += mz; } else stride(this, mx, mz, this.radius, raid.solids);
    const real = Math.hypot(this.x - ox, this.z - oz) / Math.max(dt, 1e-4); if (next && real < speed * 0.2) { if ((this.stuck += dt) > 0.9) { this.stuck = 0; this.path = []; if (this.mode === 'enter' || this.mode === 'move') this.mode = 'think'; } } else this.stuck = 0;
    const facing = this.watch ? this.watch.gaze : this.mode === 'enter' || (!this.seen && real > 0.5) ? Math.atan2(this.vx, this.vz) : Math.atan2(dx, dz); 
    const quick = this.role === 'Boss' ? this.exposed > 0 ? 0.35 : this.salvo && this.moves === 'gun' ? 1.9 : 5 : this.role === 'Shield' ? 1.7 : this.watch ? 4 : 8; this.turning += (angle(this.yaw, facing) * quick - this.turning) * (1 - Math.exp(-dt * quick * 3.6)); this.yaw += this.turning * dt; // a turn gathers speed and runs out
    this.crouch += ((this.wantCrouch && this.mode === 'hide' ? 1 : 0) - this.crouch) * (1 - Math.exp(-dt * 10));
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), pose: Pose = { vx: this.vx * c - this.vz * s, vz: this.vx * s + this.vz * c, crouch: Math.max(this.crouch, bent, this.air?.up && this.body === 'Chairman' ? 0.9 : 0, this.exposed > 0 ? 0.55 : 0), pitch: Math.max(bent, this.exposed > 0 ? 0.75 : 0), aim, sprint: this.watch && speed > 3 && real > 2 ? 0.7 : 0, reload: 0, roll: 0, throwing: this.role === 'Boss' ? (this.mode === 'wind' ? Math.min(1, this.windup * 1.5) : Math.max(this.powers?.raise ?? 0, this.air?.raise ?? 0, Math.min(1, this.swing))) : this.role === 'Dealer' ? Math.min(1, this.swing) : 0, strike: this.role === 'Boss' && this.body !== 'Imp' ? 0 : this.swing, dt };
    rig.root.position.set(this.x, this.feet + this.bob, this.z); rig.root.rotation.y = this.yaw; rig.update(pose);
  }

  private volley(n: number, spread: number) { if (this.cool > 0 || !this.raid.token(this)) return; this.fire(spread); this.cool = this.gap; if (++this.shots >= n * 2) { this.shots = 0; this.cool = this.base.burstDelay * 0.8; } }

  /** Bent over with stars round its head. It gets over it, or it does not. */
  private reel(dt: number) {
    const { raid, height } = this, t = raid.time, sway = Math.sin(t * 3.1); this.dazed -= dt; this.turning = 0; this.yaw += Math.cos(t * 2.3) * dt * 0.6; this.healing = null;
    if (Math.random() < dt * 26) { const a = t * 5 + Math.floor(Math.random() * 3) * 2.094; raid.fx.add({ at: { x: this.x + Math.cos(a) * 0.42, y: height * 0.9 + Math.sin(a * 2) * 0.05, z: this.z + Math.sin(a) * 0.42 }, size: 0.13, end: 0.05, life: 0.22, sprite: 'star', color: '#ffd23c', glow: 2 }); }
    this.vx = sway * 0.25; this.vz = Math.cos(t * 2.7) * 0.25; this.walk(dt, 0, 0, Math.sin(this.yaw), Math.cos(this.yaw), 0.55 + sway * 0.12); if (this.dazed <= 0) { this.cool = 0.5; this.look = 0; }
  }
  /** Who is around: somebody to hide behind, somebody who eggs the others on. */
  private company(dist: number) {
    const near = (e: Enemy, r: number) => e !== this && !e.dead && !e.watch && e.room === this.room && Math.hypot(e.x - this.x, e.z - this.z) < r, all = this.mates;
    this.hyped = this.special !== 'lead' && all.some(e => e.special === 'lead' && near(e, M.special.aura));
    const may = !this.guard && !this.greedy && !this.special && (this.role === 'Grunt' || this.role === 'Splitter' || this.role === 'Support') && (dist > M.closeRange || this.role === 'Support');
    if (this.lead && (!may || this.lead.dead || this.lead.dazed > 0 || !near(this.lead, 22))) { this.lead = null; this.mode = 'think'; }
    if (!may || this.lead) return; const row = (l: Enemy) => all.filter(e => e.lead === l && !e.dead);
    for (const l of all) if (l.role === 'Shield' && near(l, 16) && row(l).length < 3) { this.lead = l; const taken = row(l).filter(e => e !== this).map(e => e.rank); this.rank = this.role === 'Support' ? 2 : [0, 1, 2].find(n => !taken.includes(n)) ?? 2; this.goal = null; this.mode = 'move'; this.wantCrouch = false; this.repath = 0; break; }
  }
  /** Behind the Doorman, the door between it and the hero, with a shot over his shoulder now and then. */
  private hide(dist: number): number {
    const l = this.lead!, p = this.foe, dx = l.x - p.x, dz = l.z - p.z, d = Math.hypot(dx, dz) || 1, deep = 1.25 + (this.rank === 2 ? 1.3 : 0), side = this.rank === 2 ? 0 : this.rank ? 0.5 : -0.5, x = l.x + dx / d * deep + dz / d * side, z = l.z + dz / d * deep - dx / d * side, off = Math.hypot(x - this.x, z - this.z);
    if (off < 0.5) this.path = []; else if (this.repath <= 0 || !this.path.length) { if (!this.go(x, z)) this.path = [{ x: l.x, z: l.z }]; this.repath = 0.35; } if (off < 2 && this.seen && dist < 26) this.volley(this.role === 'Support' ? 1 : 2, 1.5); return off > 2 ? 1.5 : 0.95;
  }
  /** The lid on his back: shut, or open with the core glowing behind it. */
  private vent(dt: number) {
    const c = this.core!, on = this.exposed > 0, t = this.raid.time; if (on && (this.exposed -= dt) <= 0) { this.exposed = 0.001; this.shut(); }
    c.open(on, dt, t); if (on && Math.random() < dt * 22) { const at = this.weakAt(new THREE.Vector3()), s = Math.sin(this.yaw), k = Math.cos(this.yaw); this.raid.fx.add({ at, vel: { x: -s * 2 + rnd(-0.5, 0.5), y: rnd(1, 2.4), z: -k * 2 + rnd(-0.5, 0.5) }, drag: 1.5, size: 0.14, end: 0.5, life: 0.6, sprite: 'puff', color: Math.random() < 0.4 ? '#ffb02e' : '#e6ecf5', glow: Math.random() < 0.4 ? 1.8 : 1 }); }
  }

  private heal(dt: number) {
    let best: Enemy | null = null, low = 0.999;
    for (const e of this.mates) if (!e.dead && e !== this && Math.hypot(e.x - this.x, e.z - this.z) < M.healRange && e.hp / e.maxHp < low && sees(this.eye, e.eye, this.room.solids)) { low = e.hp / e.maxHp; best = e; }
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
        const p = this.foe, from = this.rig.muzzleWorld(new THREE.Vector3()), to = new THREE.Vector3(p.x, p.feet + (p.crouch > 0.5 ? 0.75 : 1.2), p.z).sub(from).normalize();
        this.raid.shoot({ at: from, dir: to, speed: M.projectileSpeed * 2.4, damage: this.damage, meta: this.meta, color: '#ff2a3c', size: 1.8, splash: 0, gravity: 0 }, this.guard); this.rig.recoil(1.6); this.raid.fx.muzzle(from, to, 1.3, '#ff4a4a'); this.raid.hear('laser', this.x, this.z); this.windup = 0; this.timer = rnd(1.4, 2.4); if (Math.random() < 0.45) this.mode = 'think';
      }
    }
    return 1;
  }

  /** Runs at you with the bomb and lights it when near. */
  private bomb(dt: number, dist: number): number {
    if (this.repath <= 0) this.go(this.foe.x, this.foe.z);
    if (this.fuse < 0) { if (dist < M.fuseAt && this.seen) { this.fuse = M.fuse; this.raid.hear('fuse', this.x, this.z); this.raid.telegraph(this.x, this.z, M.bangRadius, M.fuse); } return 1; }
    this.fuse -= dt; this.rig.mat.fx.uFlashAmount.value = Math.sin(this.fuse * 45) > 0 ? 0.8 : 0; if (this.fuse <= 0) this.die({ x: 0, z: 0 }, false); return 0.35;
  }

  /** The blow on the ground that the two heavy bosses share. Returns true while it lasts. */
  private stomp(dt: number, dist: number): boolean {
    if (this.air?.up) return false;
    const B = M.boss, { raid } = this, p = raid.player;
    if (this.mode === 'wind') {
      this.windup += dt / B.slamWindup; if (this.windup < 1) return true; this.mode = 'think'; this.windup = 0; this.cool = 2.2; this.swing = 0.4;
      raid.fx.shell({ x: this.x, y: 0.1, z: this.z }, 0.5, B.slamRadius, 0.45, '#ff7a1f', 2); raid.fx.explode(new THREE.Vector3(this.x, 0.2, this.z), 2.4); raid.shake(0.9); raid.hear('slam', this.x, this.z);
      if (dist < B.slamRadius && p.dodge <= 0 && !p.air) raid.hurtPlayer(this.damage * 2.6, this.meta, this.x, this.z); this.expose(); return true;
    }
    if (dist < 4.6 && this.cool <= 0) { this.mode = 'wind'; this.windup = 0; raid.telegraph(this.x, this.z, B.slamRadius, B.slamWindup); return true; }
    return false;
  }
  /** The boss of a single base throws half of what a big one does. */
  private few(n: number) { return this.def!.champ ? Math.ceil(n / 2) : n; }
  private get bob() { return floats(this.body) ? 0.42 + Math.sin(this.raid.time * 1.7) * 0.12 : 0; }
  /** Held up in the air he keeps shooting and drifts along, slowly. */
  private aloft(dt: number, dist: number) { this.look = Math.min(this.look, 0.2); return this.fight(dt, dist) * 0.35; }
  private fight(dt: number, dist: number): number { const m = this.moves; if (m !== 'gun') this.aiming = 0; return m === 'gun' ? this.chairman(dt, dist) : m === 'spark' ? this.ohm(dt, dist) : m === 'wheel' ? this.croupier(dt, dist) : m === 'reels' ? this.machine(dt, dist) : this.foreman(dt, dist); }
  /** Help comes running; the boss of a single base has little of it. */
  private call(role: Role, n: number) { this.raid.summon(this.def!.champ ? 'Grunt' : role, Math.max(1, this.level - 1), this.def!.champ ? 1 : n); }
  private chase(dist: number, stop: number) { const p = this.raid.player; this.mode = 'move'; if (this.repath <= 0) this.go(p.x, p.z); if (dist < stop && this.seen) this.path = []; return this.speed * this.wild * (this.hp < this.maxHp * 0.4 ? 1.5 : 1); }

  /** A long burst that he swings after you, then rockets from above, and Short Fuses to keep you moving. */
  private chairman(dt: number, dist: number): number {
    const C = M.chairman, { raid } = this, p = raid.player; this.summon -= dt; this.lob -= dt; this.aiming = this.salvo ? 1 : 0;
    if (this.salvo) {
      this.windup += dt; if (this.windup < C.spinUp || this.cool > 0) return M.boss.speed * 0.2; this.cool = 1 / C.rate; this.salvo--; if (!this.salvo) { this.lob = C.pause; this.expose(); }
      const from = this.rig.muzzleWorld(new THREE.Vector3()), far = Math.max(2, Math.hypot(p.x - from.x, p.z - from.z)), to = new THREE.Vector3(Math.sin(this.yaw) + rnd(-0.05, 0.05), (p.feet + (p.crouch > 0.5 ? 0.75 : 1.1) - from.y) / far + rnd(-0.03, 0.03), Math.cos(this.yaw) + rnd(-0.05, 0.05)).normalize();
      raid.shoot({ at: from, dir: to, speed: M.projectileSpeed, damage: this.damage * C.bullet, meta: this.meta, color: '#ffb02e', size: 1.3, splash: 0, gravity: 0 }); this.rig.recoil(0.5); raid.fx.muzzle(from, to, 1.3, '#ff9a3c'); raid.hear('enemy', this.x, this.z); return M.boss.speed * 0.2;
    }
    if (this.stomp(dt, dist)) return 0;
    if (this.summon <= 0) { this.summon = C.summonEvery; this.call('Bomber', 3); this.swing = 1; }
    if (this.lob <= 0 && this.seen) {
      if (this.bursts++ % 2) { this.swing = 1; this.lob = C.pause + 1; raid.hear('throw', this.x, this.z); for (let i = 0; i < this.few(C.rockets); i++) { const a = rnd(0, 6.28), r = i ? rnd(1.5, 6) : 0; raid.strikeAt(p.x + p.vx * 0.5 + Math.cos(a) * r, p.z + p.vz * 0.5 + Math.sin(a) * r, 2.7, 1.1 + i * 0.16, this.damage * 1.7, this.meta, 'rocket'); } }
      else { this.salvo = this.few(C.burst); this.windup = 0; this.cool = 0; raid.hear('swap', this.x, this.z); }
    }
    return this.chase(dist, 3.2);
  }

  /** Keeps his distance, throws rings of slow plasma to jump over or slip through, calls lightning after you, and is gone when you get close. */
  private ohm(dt: number, dist: number): number {
    const O = M.ohm, { raid } = this, p = raid.player; this.summon -= dt; this.lob -= dt; this.blink -= dt;
    if (!this.air?.up && (this.blink <= 0 || (dist < 4.5 && this.blink < O.blinkEvery - 2.2))) {
      const to = this.farSpot(); this.blink = O.blinkEvery; if (to) { this.start('blink', to); return 0; }
    }
    if (this.salvo && this.cool <= 0) { this.salvo--; this.cool = 0.34; raid.strikeAt(p.x + p.vx * 0.55, p.z + p.vz * 0.55, 2.1, O.boltDelay, this.damage * 1.6, this.meta, 'bolt'); if (!this.salvo) this.expose(); }
    if (this.summon <= 0) { this.summon = O.summonEvery; this.call('Splitter', 2); this.swing = 1; }
    if (this.lob <= 0 && !this.salvo && this.seen) {
      this.swing = 1.3; this.lob = O.pause * (this.hp < this.maxHp * 0.4 ? 0.65 : 1);
      if (this.bursts++ % 2 || this.air?.up) this.salvo = this.air?.up ? 3 : this.few(O.bolts); else { raid.fx.shell({ x: this.x, y: 0.8, z: this.z }, 0.3, 2.4, 0.4, '#8af4ff', 2); raid.hear('laser', this.x, this.z); const turn = rnd(0, 6.28); const orbs = this.few(O.orbs); for (let i = 0; i < orbs; i++) { const a = turn + i / orbs * 6.283; raid.shoot({ at: new THREE.Vector3(this.x + Math.sin(a), 0.62, this.z + Math.cos(a)), dir: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), speed: O.orbSpeed, damage: this.damage * 1.2, meta: this.meta, color: '#6ff2ff', size: 5, splash: 0, gravity: 0 }); } }
    }
    this.mode = 'move'; if (!this.path.length && this.repath <= 0) { this.repath = 2; const c = this.farSpot(); if (c) this.go(c.x, c.z); } return M.boss.speed * 0.8;
  }

  /** Has the floor played for, and deals cards while the light runs round. */
  private croupier(dt: number, dist: number): number {
    const W = M.wheel, { raid } = this, p = raid.player; this.summon -= dt; this.lob -= dt;
    if (this.summon <= 0) { this.summon = W.summonEvery; this.call('Dealer', 2); this.swing = 1; }
    if (this.table!.on) { if (this.cool <= 0 && this.seen) { this.cool = 1.7; this.swing = 1; fan(raid, this, p.x + p.vx * 0.2, p.z + p.vz * 0.2, 3, 0.2, W.cardSpeed, this.damage * W.card); } }
    else if (this.lob <= 0) { this.lob = W.pause; if (this.bursts++ % 3 < 2) { this.table!.spin(); this.swing = 1.6; this.cool = 1.2; } else this.salvo = 3; }
    else if (this.salvo && this.cool <= 0) { this.salvo--; this.cool = 0.5; this.swing = 1; const a = this.salvo % 2 ? W.cards : W.cards + 1; fan(raid, this, p.x, p.z, a, 0.17, W.cardSpeed, this.damage * W.card); if (!this.salvo) this.expose(); }
    this.mode = 'move'; if (!this.path.length && this.repath <= 0) { this.repath = 2; const c = this.farSpot(); if (c) this.go(c.x, c.z); } if (dist < 4) this.repath = Math.min(this.repath, 0.3); return M.boss.speed * this.wild * 0.75;
  }
  /** Pulls his arm; whatever stands in the three windows is what comes out of him. */
  private reeling = 0; private prize = 0; private pulls = 0;
  private machine(dt: number, dist: number): number {
    const R = M.reels, { raid } = this, p = raid.player, r = (this.rig as Rig).reels!, S = raid.time; this.summon -= dt; this.lob -= dt;
    if (this.reeling > 0) {
      const was = this.reeling, t = R.spin - (this.reeling -= dt), end = (k: number) => R.spin * (0.55 + k * 0.22), run = (k: number) => this.prize + Math.max(0, end(k) - t) * 9; r.set(run(0), run(1), run(2)); for (const k of [0, 1, 2]) if (R.spin - was < end(k) && t >= end(k)) raid.hear('ding', this.x, this.z); this.swing = t < 0.5 ? 1 : this.swing;
      if (this.reeling <= 0) this.payOut(); return 0;
    }
    if (this.salvo) { if (this.cool <= 0) { this.salvo--; this.cool = 0.42; fan(raid, this, p.x + p.vx * 0.3, p.z + p.vz * 0.3, 5, 0.15, M.wheel.cardSpeed, this.damage * R.card); if (!this.salvo) this.expose(); } return M.boss.speed * 0.3; }
    if (this.stomp(dt, dist)) return 0; if (this.summon <= 0) { this.summon = R.summonEvery; this.call('Bomber', 3); this.swing = 1; }
    if (this.lob <= 0 && this.seen) { this.pulls++; this.prize = this.pulls % 4 === 0 ? 3 : (this.prize + 1 + Math.floor(S * 7) % 2) % 3; this.reeling = R.spin; this.path = []; raid.hear('reels', this.x, this.z); raid.tip('reels', 'His chest shows what is coming: coins, rockets or cards. Sevens are yours'); return 0; }
    return this.chase(dist, 3.2);
  }
  private payOut() {
    const R = M.reels, { raid, x, z } = this, p = raid.player; this.lob = R.pause * (this.hp < this.maxHp * 0.4 ? 0.7 : 1);
    if (this.prize === 0) { const a = rnd(0, 6.28); raid.hear('coins', x, z); chips(raid, this, R.coins, a, R.coinSpeed, this.damage * R.coin); chips(raid, this, R.coins, a + Math.PI / R.coins, R.coinSpeed * 0.62, this.damage * R.coin); }
    else if (this.prize === 1) { this.swing = 1; raid.hear('volley', x, z); for (let i = 0; i < R.rockets; i++) { const a = rnd(0, 6.28), r = i ? rnd(1.5, 6) : 0; raid.strikeAt(p.x + p.vx * 0.5 + Math.cos(a) * r, p.z + p.vz * 0.5 + Math.sin(a) * r, 2.7, 1.1 + i * 0.15, this.damage * R.rocket, this.meta, 'rocket'); } }
    else if (this.prize === 2) this.salvo = R.deals;
    else { raid.hear('jackpot', x, z); raid.hud.banner('Jackpot', 'He has to pay. Shoot the reactor'); raid.shake(0.4); raid.payOut(x, z); this.expose(true); this.lob += 1; }
  }
  /** Tanker: leaves some of it on the floor wherever it walks. */
  private drain(dt: number, dist: number) { const K = M.tanker; if ((this.drip -= dt) > 0 || dist > K.near) return; this.drip = K.every; this.raid.spill(this.x, this.z, K.radius, this); }
  private drip = 1;

  /* ---------- what a boss does besides fighting ---------- */
  /** Out of reach for a moment: in the ground, between two places, or lying there as if it were over. Nothing hits it, sees it or marks it. */ away = false;
  /** Looks finished. */ get feigns() { return this.stunt?.id === 'dead'; }
  private stunt: Stunt | null = null; private trickIn = M.tricks.first; private spent = false; private wild = 1;
  private start(id: Stunt['id'], to = { x: this.x, z: this.z }) { this.stunt = { id, t: 0, x: this.x, z: this.z, to, stage: 0, puff: 0 }; this.path = []; this.vx = this.vz = this.windup = this.swing = 0; this.mode = 'think'; this.raid.hear(id === 'dig' ? 'dig' : id === 'blink' ? 'warp' : 'kill', this.x, this.z); }
  /** Starts the next trick when it is time, sooner if he cannot get at the hero. */
  private trick(dt: number): boolean {
    const id = this.def!.trick; if (!id) return false; this.trickIn -= dt * (this.lost > 2.5 ? 3 : 1); if (this.trickIn > 0 || this.powers?.dome || this.powers?.ring || this.mode === 'wind' || this.busy || this.armored > 0) return false;
    this.trickIn = this.body === 'Imp' ? M.tricks.insiderBlink : M.tricks[id]; const far = this.moves === 'gun' || this.moves === 'wheel';
    if (id === 'dig') this.start('dig'); else { const to = this.behind(far ? 8 : 3.5, far ? 14 : 6.5); if (!to) return false; this.start('blink', to); } return true;
  }
  /** Free ground between `min` and `max` metres from the hero, behind their back if there is any, with nothing in between. */
  private behind(min: number, max: number) {
    const p = this.raid.player; let best: { x: number; z: number } | null = null, score = Infinity;
    for (const c of this.room.nav.freeCells) { const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz); if (d < min || d > max || !sees({ ...c, y: 1.5 }, { x: p.x, y: p.feet + 1.4, z: p.z }, this.room.solids)) continue; const s = (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / d + rnd(0, 0.7); if (s < score) { score = s; best = c; } }
    return best;
  }
  private playDead() {
    const { raid, x, z } = this; this.spent = true; this.powers?.halt(); this.table?.end(); this.reeling = 0; this.shut(); this.hp = 1; this.freeze = this.burn = this.chill = this.salvo = this.aiming = 0; this.start('dead'); this.away = true;
    this.rig.die(new THREE.Vector3(rnd(-1, 1), 2.4, rnd(-1, 1)), false); raid.shake(1); raid.fx.explode(new THREE.Vector3(x, this.height * 0.7, z), 3); raid.fx.stain(x, z, 0.7 * this.scale, '#1d6b34'); raid.hear('boom', x, z);
  }
  /** Earth thrown up at a spot. */
  private dirt(x: number, z: number, n: number, force: number) {
    const { raid } = this; raid.debris.burst({ x, y: 0.15, z }, n, EARTH, force); for (let i = 0; i < n; i++) raid.fx.add({ at: { x: x + rnd(-0.6, 0.6), y: 0.25, z: z + rnd(-0.6, 0.6) }, vel: { x: rnd(-1, 1) * force * 0.5, y: rnd(0.4, 1) * force * 0.6, z: rnd(-1, 1) * force * 0.5 }, drag: 2.4, g: 3, size: 0.16, end: 0.5, life: 0.6, sprite: 'puff', color: EARTH[i % 3] });
  }
  private perform(s: Stunt, dt: number) {
    const { raid, rig } = this, K = M.tricks, p = raid.player, root = rig.root, full = this.def!.champ?.size ?? 1, once = (n: number, at: number) => s.stage === n && s.t >= at && !!++s.stage; s.t += dt; s.puff -= dt; let y = 0, thin = 1;
    if (s.id === 'dig') {
      const out = K.sink + K.under; this.yaw += dt * (s.t < K.sink ? 14 : 0); y = s.t < K.sink ? -((s.t / K.sink) ** 2) * this.height * 1.1 : s.t < out ? -this.height * 1.1 : -this.height * 1.1 * (1 - Math.min(1, (s.t - out) / 0.22)) + Math.sin(Math.min(1, (s.t - out) / 0.5) * Math.PI) * 1.5;
      this.away = s.t > K.sink * 0.6 && s.t < out; root.visible = s.t < K.sink || s.t >= out;
      if (s.t < K.sink) { if (s.puff <= 0) { s.puff = 0.08; this.dirt(this.x, this.z, 3, 4); } }
      else if (s.t < out) { // a ridge of earth runs after the hero, then stops where he will come up
        if (once(0, K.sink)) raid.fx.stain(s.x, s.z, this.radius * 2.6, '#1b1512');
        if (once(1, out - K.warn)) { s.to = this.behind(1.2, 4) ?? this.near(p); raid.telegraph(s.to.x, s.to.z, K.radius, K.warn); raid.hear('dig', s.to.x, s.to.z); }
        const to = s.stage > 1 ? s.to : p, dx = to.x - this.x, dz = to.z - this.z, l = Math.hypot(dx, dz), step = Math.min(l, dt * (s.stage > 1 ? Math.max(9, l / Math.max(0.1, out - s.t - 0.3)) : 9)); if (l > 0.01) { this.x += dx / l * step; this.z += dz / l * step; }
        if (s.puff <= 0) { s.puff = 0.07; this.dirt(this.x, this.z, 2, 2.6); raid.shake(0.05); }
      } else if (once(2, out)) {
        this.x = s.to.x; this.z = s.to.z; this.yaw = Math.atan2(p.x - this.x, p.z - this.z); this.dirt(this.x, this.z, 18, 8); raid.fx.stain(this.x, this.z, this.radius * 2.6, '#1b1512'); raid.fx.shell({ x: this.x, y: 0.1, z: this.z }, 0.5, K.radius, 0.4, '#c98a4a', 1.8); raid.shake(0.9); raid.hear('erupt', this.x, this.z);
        if (Math.hypot(p.x - this.x, p.z - this.z) < K.radius && p.dodge <= 0 && !p.air) raid.hurtPlayer(this.damage * K.blow, this.meta, this.x, this.z);
      }
      if (s.t > out + 0.5) this.finish();
    } else if (s.id === 'blink') {
      const back = K.charge + K.gone, c = this.moves === 'spark' ? '#8af4ff' : this.def!.color; thin = s.t < K.charge ? 1 - (s.t / K.charge) ** 3 * 0.9 : Math.min(1, 0.1 + (s.t - back) / 0.2); rig.mat.fx.uFlashAmount.value = 1 - thin; this.away = s.t > K.charge && s.t < back; root.visible = !this.away;
      const flash = (x: number, z: number) => { raid.fx.shell({ x, y: this.height * 0.5, z }, 0.3, this.height, 0.4, c, 2.4); raid.fx.add({ at: { x, y: this.height * 0.55, z }, size: 1.2, end: 3, life: 0.22, sprite: 'star', color: c, glow: 2 }); };
      if (once(0, K.charge)) { flash(this.x, this.z); raid.fx.add({ at: { x: s.to.x, y: 0.08, z: s.to.z }, size: this.radius * 4, end: this.radius * 1.4, life: K.gone, sprite: 'ring', color: c, glow: 2, flat: true, add: true }); }
      if (s.stage === 1 && s.puff <= 0) { s.puff = 0.05; raid.fx.add({ at: { x: s.to.x + rnd(-0.7, 0.7), y: 0.1, z: s.to.z + rnd(-0.7, 0.7) }, vel: { x: 0, y: 5, z: 0 }, size: 0.16, end: 0.03, life: 0.5, sprite: 'puff', color: c, glow: 2 }); }
      if (once(1, back)) { this.x = s.to.x; this.z = s.to.z; this.yaw = Math.atan2(p.x - this.x, p.z - this.z); flash(this.x, this.z); raid.hear('warp', this.x, this.z); }
      if (s.t > back + 0.25) this.finish();
    } else { // down, and quiet for a while; then something moves
      rig.update({ ...STILL, dt }); this.x = root.position.x; this.z = root.position.z; const hot = s.t - K.dead * 0.6; if (hot < 0) return;
      rig.mat.fx.uFlashAmount.value = 0.25 + Math.sin(s.t * 40) * 0.2; root.position.y = Math.abs(Math.sin(s.t * 23)) * 0.1; if (s.puff <= 0) { s.puff = 0.16; raid.shake(0.12); raid.fx.shell({ x: this.x, y: 0.5, z: this.z }, 0.4, this.height * 0.6, 0.35, this.def!.color, 1.6); }
      if (s.t < K.dead) return;
      if (this.def!.inside) { this.away = false; this.stunt = null; this.dead = true; this.powers?.end(); rig.mat.fx.uFlashAmount.value = 0; raid.crackOpen(this); return; }
      if (once(0, K.dead)) raid.hear('roar', this.x, this.z); if (!rig.rise(dt)) return;
      raid.push(this, this.radius); this.finish(); this.hp = this.maxHp * K.rises; this.breaks.length = 0; this.wild = K.wild; this.armorUp(); raid.hud.banner(this.name, 'Not dead yet'); return;
    }
    root.position.set(this.x, y + (floats(this.body) ? 0.42 : 0), this.z); root.rotation.y = this.yaw; root.scale.set(full * thin, full * (2 - thin), full * thin); if (this.stunt) rig.update({ ...STILL, throwing: s.id === 'dig' ? 1 : 0.4, dt });
  }
  private near(p: { x: number; z: number }) { const off = (c: { x: number; z: number }) => Math.hypot(c.x - p.x, c.z - p.z); return this.room.nav.freeCells.reduce((a, c) => off(c) < off(a) ? c : a); }
  private finish() { this.stunt = null; this.away = false; this.rig.root.visible = true; this.rig.root.scale.setScalar(this.def!.champ?.size ?? 1); this.cool = 0.35; this.lob = Math.max(this.lob, 0.8); this.look = 0; }

  private foreman(dt: number, dist: number): number {
    const B = M.boss, { raid } = this, p = raid.player; this.summon -= dt; this.lob -= dt; if (this.stomp(dt, dist)) return 0;
    if (this.summon <= 0) { this.summon = B.summonEvery; this.call('Grunt', 3); this.swing = 1; }
    if (this.lob <= 0 && dist > 7 && this.seen) {
      this.lob = 2.6; this.swing = 1; const from = new THREE.Vector3(this.x, 3, this.z), t = Math.max(0.55, dist / 17), g = 15;
      const v = new THREE.Vector3((p.x + p.vx * t * 0.5 - from.x) / t, (0.2 - from.y + 0.5 * g * t * t) / t, (p.z + p.vz * t * 0.5 - from.z) / t), sp = v.length(); raid.telegraph(p.x + p.vx * t * 0.5, p.z + p.vz * t * 0.5, 2.8, t);
      raid.shoot({ at: from, dir: v.divideScalar(sp), speed: sp, damage: this.damage * 1.5, meta: this.meta, color: '#ff8a1f', size: 5, splash: 2.8, gravity: g }); sound.play('throw', dist);
    }
    return this.chase(dist, 3.2);
  }
}
