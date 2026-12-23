import * as THREE from 'three';
import { throne } from '../gfx/flyers';
import type { AirId } from '../rules/bosses';
import { T, type FlyRole } from '../rules/data';
import type { Enemy } from './enemy';
import { Flyer } from './flyer';
import type { Raid } from './raid';
import { sees } from './world';

const K = T.mutants.air, EASE = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const TIPS: Record<AirId, string> = { cage: 'Shoot the cage before it opens', lift: 'His drones carry him. Shoot them down', coils: 'The coils hold him up. Shoot them' }, SAY: Record<AirId, string> = { cage: 'Shoot the cage', lift: 'Shoot the drones', coils: 'Shoot the coils' };
/** What a big boss does with the space above him: at some shares of his health he brings a cage full of birds, or takes off himself. */
export class Air {
  /** What has to be shot, or is left of it. */ crew: Flyer[] = []; /** Off the ground, where nothing hurts him. */ up = false;
  private t = 0; private on = false; private falling = false; private v = 0; private readonly at: number[]; private chair: THREE.Mesh | null = null;
  constructor(private raid: Raid, private e: Enemy, private readonly id: AirId) { this.at = [...K[id].at]; }
  get say() { return this.crew.length ? SAY[this.id] : ''; }
  /** What is in the cage. */ private get pet(): FlyRole { return this.e.body === 'Roulette' ? 'Shark' : 'Canary'; }
  /** Arms in the air, 0 to 1. */ get raise() { return this.on && this.t < 0.9 ? Math.min(1, this.t * 4) : 0; }
  /** Starts it when his health is down to the next mark. `free`: nothing else keeps him busy. */
  act(free: boolean) { const { e } = this; if (!free || this.on || !this.at.length || e.hp > e.maxHp * this.at[0]) return; while (this.at.length && e.hp <= e.maxHp * this.at[0]) this.at.shift(); this.start(); }

  private add(kind: FlyRole, x: number, z: number, hold: (f: Flyer) => { x: number; y: number; z: number }) { const { raid, e } = this, f = new Flyer(raid, kind, e.level, e.room, { x, z, ox: x, oz: z }, hold); this.crew.push(f); raid.enemies.push(f); return f; }
  private start() {
    const { raid, e, id } = this; this.on = true; this.t = 0; this.v = 0; this.falling = false; raid.tip(`air ${id}`, TIPS[id]);
    if (id === 'cage') { const p = raid.player, near = (c: { x: number; z: number }) => Math.hypot(c.x - e.x, c.z - e.z), all = e.room.nav.freeCells.filter(c => near(c) > 3 && near(c) < 9 && Math.hypot(c.x - p.x, c.z - p.z) > 5), good = all.filter(c => sees({ x: c.x, y: 1.2, z: c.z }, { x: p.x, y: p.feet + 1.4, z: p.z }, raid.solids)), s = (good.length ? good : all.length ? all : [e])[Math.floor(Math.random() * (good.length || all.length || 1))]; raid.telegraph(s.x, s.z, 1.4, K.cage.drop); this.add('Cage', s.x, s.z, () => ({ x: s.x, z: s.z, y: 0.05 + 9 * (1 - Math.min(1, this.t / K.cage.drop) ** 2) })); return; }
    this.up = true; const n = id === 'lift' ? 4 : 3, turn = (i: number) => i / n * Math.PI * 2 + (id === 'lift' ? e.yaw + Math.PI / 4 : raid.time * 1.6);
    for (let i = 0; i < n; i++) this.add(id === 'lift' ? 'Intern' : 'Coil', e.x, e.z, () => { const a = turn(i), r = id === 'lift' ? 1.75 : 2.1, come = 1 - EASE(this.t / 0.9), y = id === 'lift' ? e.feet + e.height * 0.98 + 0.5 + come * 5 : e.feet + e.height * 0.35 + Math.sin(raid.time * 2 + i * 2) * 0.25 + come * 5; return { x: e.x + Math.sin(a) * (r + come * 2), z: e.z + Math.cos(a) * (r + come * 2), y }; });
    if (id === 'lift' && e.body === 'Chairman') { this.chair = throne(); this.chair.position.set(0, 1.15, -0.35); this.chair.scale.setScalar(0.01); e.rig.root.add(this.chair); } raid.hear(id === 'lift' ? 'hoist' : 'jelly', e.x, e.z); raid.hud.banner(e.name, e.def!.aloft!);
  }
  /** Runs whatever he does meanwhile. */
  update(dt: number) {
    if (!this.on) return; const { raid, e, id } = this; this.t += dt; const had = this.crew.length; this.crew = this.crew.filter(f => !f.dead);
    if (id === 'cage') {
      const c = this.crew[0]; if (!c) { this.on = false; if (had) { raid.hud.toast(this.pet === 'Shark' ? 'No sharks today' : 'No birds today', 'good'); raid.hear('crack', e.x, e.z); } return; }
      if (this.t >= K.cage.drop && this.t - dt < K.cage.drop) { raid.hear('cage', c.x, c.z); raid.shake(0.4); raid.fx.add({ at: { x: c.x, y: 0.1, z: c.z }, size: 0.8, end: 3, life: 0.4, sprite: 'puff', color: '#cfc6b4' }); }
      if (this.t < K.cage.open) return; const { x, z } = c; c.vanish(); this.crew = []; this.on = false; raid.debris.burst({ x, y: 1, z }, 10, ['#e8591c', '#8b97b4', '#1a2034'], 5); raid.hear(this.pet === 'Shark' ? 'growl' : 'screech', x, z);
      for (let i = Math.max(0, T.mutants.fly.most - raid.flying); i > 0; i--) { const a = i * 2.1; raid.enemies.push(new Flyer(raid, this.pet, e.level, e.room, { x: x + Math.sin(a), z: z + Math.cos(a), ox: x + Math.sin(a) * 2, oz: z + Math.cos(a) * 2 })); } return;
    }
    const ox = e.x - e.room.x, oz = e.z - e.room.z, off = Math.hypot(ox, oz); if (off < K.clear) { const go = Math.min(K.clear - off, dt * 3.5) / (off || 1); e.x += (off ? ox : 1) * go; e.z += oz * go; } // the big lamp hangs in the middle
    const high = K[id].high; if (this.chair) this.chair.scale.setScalar(1.9 * EASE(this.t / 0.7) || 0.01);
    if (!this.falling) { e.feet = high * EASE((this.t - 0.9) / 1.5); if (!this.crew.length || this.t > K.last) { this.falling = true; for (const f of this.crew) f.vanish(); } }
    else { this.v += 24 * dt; e.feet = Math.max(0, e.feet - this.v * dt); if (!e.feet) this.land(); }
  }
  private land() {
    const { raid, e } = this, won = !this.crew.length; this.stop(); raid.push(e, e.radius); raid.fx.explode(new THREE.Vector3(e.x, 0.3, e.z), 2.6); raid.fx.shell({ x: e.x, y: 0.1, z: e.z }, 0.5, 5, 0.45, e.def!.color, 2); raid.debris.burst({ x: e.x, y: 0.6, z: e.z }, 16, ['#a8182a', '#ffb52e', '#39425e'], 7); raid.shake(1); raid.hear('erupt', e.x, e.z); if (won) { raid.hud.toast('Down he comes', 'good'); e.expose(true); }
  }
  private stop() { this.on = this.up = this.falling = false; this.e.feet = 0; if (this.chair) { this.e.rig.root.remove(this.chair); (this.chair.material as THREE.Material).dispose(); this.chair = null; } }
  end() { for (const f of this.crew) f.vanish(); this.crew = []; this.stop(); }
  /** What ties him to the crew. */ get wires(): { a: THREE.Vector3; b: THREE.Vector3; color: string; wide: number }[] { const { e } = this; if (!this.up || this.t < 0.7) return []; return this.crew.filter(f => !f.dead).map(f => ({ a: new THREE.Vector3(f.x, f.feet + (this.id === 'lift' ? 0.1 : 0.7), f.z), b: new THREE.Vector3(e.x + (f.x - e.x) * (this.id === 'lift' ? 0.35 : 0.12), e.feet + e.height * (this.id === 'lift' ? 0.42 : 0.55), e.z + (f.z - e.z) * (this.id === 'lift' ? 0.35 : 0.12)), color: this.id === 'lift' ? '#ffb02e' : '#8af4ff', wide: this.id === 'lift' ? 0.04 : 0.09 + Math.random() * 0.06 })); }
}
