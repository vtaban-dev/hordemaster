import * as THREE from 'three';
import { sound } from '../audio';
import type { Machine } from '../gfx/machines';
import { BOSS_EVERY, MACHINES, priceOf, SCRAP, type MachineKind, type Night } from '../rules/night';
import { rollWeapon } from '../rules/loot';
import type { Enemy } from './enemy';
import type { Raid } from './raid';
import { sees } from './world';

const BREAK = 13, JAM = 0.13;
export interface Deal { kind: MachineKind; name: string; note: string; cost: number; ok: boolean }
/** The rounds, the scrap and the machines of a Night Shift. The raid runs the fighting. */
export class NightShift {
  scrap = 0; /** The machine in reach, and what it asks. */ deal: Deal | null = null; onWave: () => void = () => undefined;
  private bought: Record<MachineKind, number> = { crate: 0, power: 0, shock: 0, turret: 0 }; readonly left: Record<MachineKind, number> = { crate: 0, power: 0, shock: 0, turret: 0 }; private tick = 0; private lid = 0; private aim: Enemy | null = null; private recoil = 0;
  constructor(private raid: Raid, readonly night: Night) {}
  get rule() { return this.night.rule.id; }
  get machines(): Machine[] { return this.raid.rooms[1].room.machines; }
  /** Between two waves: nobody about, and the next ones not let out yet. */
  get calm() { const r = this.raid.room; return !this.raid.alive && r.next > 0.05 && r.queue.length > 0; }
  get survived() { return Math.max(0, this.raid.rooms[1].wave - 1); }
  price(k: MachineKind) { return priceOf(k, this.bought[k]); }
  /** What a hit is worth under tonight's rule. */
  hit(head: boolean) { const p = this.raid.player; return this.rule === 'heads' ? head ? 1.4 : 0.5 : this.rule === 'glass' ? 2 : this.rule === 'moon' && p.air ? 1.8 : 1; }

  /** The wave is over and the next one stands in line. Returns the seconds until it comes. */
  next(wave: number) {
    if (wave === 1) return 7; const done = wave - 1, pay = 25 + done * 5, p = this.raid.player; this.earn(pay); this.raid.hud.banner(`Wave ${done} done`, `+${pay} scrap`); sound.play('clear'); this.raid.supply(p.x, p.z, 4); p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.5); this.onWave(); return BREAK;
  }
  earn(n: number) { this.scrap += Math.round(n * (this.rule === 'dark' ? 1.4 : 1)); }
  killed(e: Enemy, head: boolean) {
    this.earn(SCRAP[e.role] + (head ? 4 : 0)); if (this.rule !== 'chain' || e.role === 'Boss') return;
    const r = this.raid, p = r.player, at = new THREE.Vector3(e.x, e.height * 0.5, e.z), d = Math.hypot(p.x - e.x, p.z - e.z); r.fx.explode(at, 2, '#7dff5a'); r.hear('boom', e.x, e.z); r.blast(at, 3.2, e.maxHp * 0.55 / (1 - e.dr), e); if (d < 2.8) r.hurtPlayer(p.maxHp * 0.14, 1, e.x, e.z);
  }

  update(dt: number) {
    const r = this.raid, p = r.player, room = r.rooms[1].room; this.deal = null; let near = 2.7;
    for (const m of this.machines) {
      const { kind, head } = m, i = MACHINES[kind], cost = this.price(kind), on = this.left[kind] > 0, d = Math.hypot(m.x - p.x, m.z - p.z); if (this.left[kind] > 0) this.left[kind] = Math.max(0, this.left[kind] - dt);
      if (d < near && p.alive) { near = d; this.deal = { kind, name: i.name, note: on ? `Running, ${Math.ceil(this.left[kind])} s` : i.text, cost, ok: !on && this.scrap >= cost }; }
      if (kind === 'crate') { head.rotation.y = r.time * 1.6; head.position.y = 2.1 + Math.sin(r.time * 2.2) * 0.1; head.visible = this.lid <= 0; } if (kind === 'shock') { head.rotation.y += dt * (on ? 16 : 0.8); head.scale.setScalar(on ? 1.12 + Math.sin(r.time * 40) * 0.05 : 1); }
      if (kind === 'turret') this.gun(m, dt, on);
    }
    const c = room.chest; this.lid -= dt; if (c) c.lid.rotation.x = THREE.MathUtils.damp(c.lid.rotation.x, this.lid > 0 ? -1.9 : 0, 9, dt);
    if (this.left.shock > 0) this.shock(dt, room.x, room.z);
  }
  private shock(dt: number, x: number, z: number) {
    const r = this.raid; for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * 15; r.fx.add({ at: { x: x + Math.cos(a) * d, y: 0.12, z: z + Math.sin(a) * d }, vel: { x: 0, y: 2 + Math.random() * 3, z: 0 }, size: 0.16, end: 0.02, life: 0.25, sprite: 'shard', color: '#8fe8ff', glow: 2.4, spin: 9 }); }
    if ((this.tick -= dt) > 0) return; this.tick = 0.5; r.flash.position.set(x, 2, z); r.flash.intensity = 60;
    for (const e of [...r.enemies]) if (!e.dead) { r.fx.spark(new THREE.Vector3(e.x, e.height * 0.4, e.z), '#8fe8ff'); this.burn(e, 0.065); } if (r.alive) r.hear('zap', r.player.x + 6, r.player.z);
  }
  private burn(e: Enemy, share: number) { this.raid.report(e, e.hurt(e.maxHp * share * (e.role === 'Boss' ? 0.09 : 1) / (1 - e.dr), { x: 0, z: 0 }, false, true), false); }
  private gun(m: Machine, dt: number, on: boolean) {
    const r = this.raid, from = new THREE.Vector3(m.x, 2.6, m.z), h = m.head, seen = (e: Enemy) => !e.dead && !e.away && Math.hypot(e.x - m.x, e.z - m.z) < 26 && sees(from, { x: e.x, y: e.height * 0.7, z: e.z }, r.solids); this.recoil = Math.max(0, this.recoil - dt * 5);
    if (!on) { h.rotation.x = THREE.MathUtils.damp(h.rotation.x, 0.35, 4, dt); return; }
    if (!this.aim || !seen(this.aim)) this.aim = r.enemies.filter(seen).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0] ?? null; if (!this.aim) return;
    const e = this.aim, to = new THREE.Vector3(e.x, e.height * 0.65, e.z).sub(from), want = Math.atan2(to.x, to.z) - m.group.rotation.y - h.rotation.y, off = Math.atan2(Math.sin(want), Math.cos(want)); h.rotation.y += off * (1 - Math.exp(-dt * 10)); h.rotation.x = -Math.atan2(to.y, Math.hypot(to.x, to.z));
    if (Math.abs(off) > 0.15 || this.recoil > 0) return; this.recoil = 1.1; const d = to.clone().normalize(), muzzle = from.clone().addScaledVector(d, 1.35); r.fx.tracer(muzzle, from.clone().add(to), '#ffb04a', 0.05); r.fx.muzzle(muzzle, d, 1); r.hear('smg', m.x, m.z); this.burn(e, 0.075);
  }

  buy() {
    const d = this.deal, r = this.raid; if (!d) return; if (!d.ok) { sound.play('no'); r.hud.toast(this.left[d.kind] > 0 ? 'Already running' : `Costs ${d.cost} scrap`, 'warn'); return; }
    if (d.kind === 'crate' && this.lid > 0) return; this.scrap -= d.cost; this.bought[d.kind]++; const c = r.rooms[1].room, m = this.machines.find(x => x.kind === d.kind)!;
    if (d.kind === 'power') r.offerNow(); else if (d.kind !== 'crate') { this.left[d.kind] = MACHINES[d.kind].seconds; sound.play(d.kind === 'shock' ? 'shield' : 'loaded'); r.hud.toast(`${d.name} on`, 'good'); r.shake(0.3); }
    else {
      this.lid = 2.2; r.hear('chest', m.x, m.z); r.fx.add({ at: { x: m.x, y: 1, z: m.z }, size: 0.8, end: 1.8, life: 0.25, sprite: 'star', color: '#ffd23c', glow: 2 }); const l = Math.hypot(c.x - m.x, c.z - m.z), ux = (c.x - m.x) / l, uz = (c.z - m.z) / l;
      if (Math.random() < JAM && this.bought.crate > 1) { r.hud.toast('Occupied', 'warn'); r.hatch('Splitter', Math.min(5, 1 + Math.floor(this.survived / 3)), m.x + ux * 2.2, m.z + uz * 2.2, Math.atan2(ux, uz)); return; }
      r.lay(rollWeapon(Math.random, 0, r.level + Math.floor(this.survived / 2), this.survived >= 8 ? 2 : 1), m.x + ux * 2.1, m.z + uz * 2.1);
    }
  }
  /** Which horde master's boss comes this time. */
  get boss() { return Math.floor(this.raid.rooms[1].wave / BOSS_EVERY + 2) % 3; }
}
