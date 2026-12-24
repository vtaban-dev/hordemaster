import { SKILL_KEYS } from '../keys';
import type { Button } from '../pad';
import type { Raid } from './raid';

/** One thing to learn: what to press, what for, and the control to light up. */
export interface Lesson { id: string; keys: string[]; pad: (Button | 'ls' | 'rs')[]; text: string; touch: string; mark: string }
interface Drill extends Lesson { /** Before the door, where nobody shoots back; the others wait until they are of use. */ calm?: true; when: (r: Raid) => boolean; done: (r: Raid, c: Coach) => boolean }

const used = (r: Raid, id: string) => (r.skills.find(k => k.id === id)?.ready ?? 0) > r.time, can = (r: Raid, id: string) => r.skills.some(k => k.id === id && k.ready <= r.time && r.player.sta >= k.cost);
/** Two of them side by side, in reach of a throw. */
const bunch = (r: Raid) => { const near = r.enemies.filter(e => !e.dead && Math.hypot(e.x - r.player.x, e.z - r.player.z) < 15); return near.some(a => near.some(b => a !== b && Math.hypot(a.x - b.x, a.z - b.z) < 4)); };
export const LESSONS: Drill[] = [
  { id: 'move', calm: true, keys: ['W A S D'], pad: ['ls'], text: 'Walk around', touch: 'Drag to walk', mark: '.stick', when: () => true, done: (_, c) => c.walked > 3 },
  { id: 'look', calm: true, keys: ['Mouse'], pad: ['rs'], text: 'Look around', touch: 'Swipe to look', mark: '', when: () => true, done: (_, c) => c.turned > 1.2 },
  { id: 'fire', calm: true, keys: ['LMB'], pad: ['r2'], text: 'Fire a few rounds', touch: 'Hold to fire', mark: '.tb.fire', when: () => true, done: (_, c) => c.shots > 2 },
  { id: 'dodge', calm: true, keys: ['Alt'], pad: ['circle'], text: 'Dodge. Nothing hits you while you roll', touch: 'Tap to dodge', mark: '.tb.dodge', when: () => true, done: r => r.player.dodge > 0 },
  { id: 'heal', keys: [SKILL_KEYS.heal.slice(3)], pad: ['l1'], text: 'First Aid brings your health back', touch: 'Tap to heal', mark: `[data-tap=${SKILL_KEYS.heal}]`, when: r => r.player.hp < r.player.maxHp * 0.5 && can(r, 'heal'), done: r => used(r, 'heal') },
  { id: 'reload', keys: ['R'], pad: ['square'], text: 'Reload before it runs dry', touch: 'Tap to reload', mark: '.arms .ammo', when: r => r.gun.ammo > 0 && r.gun.ammo < r.gun.w.magazine * 0.35 && r.player.reload <= 0, done: r => r.player.reload > 0 },
  { id: 'grenade', keys: [SKILL_KEYS.grenade.slice(3)], pad: ['r1'], text: 'They stand close. Throw a grenade', touch: 'Throw a grenade', mark: `[data-tap=${SKILL_KEYS.grenade}]`, when: r => can(r, 'grenade') && bunch(r), done: r => used(r, 'grenade') },
  { id: 'head', keys: ['RMB'], pad: ['l2'], text: 'Aim, and go for the head', touch: 'Aim at the head', mark: '.tb.aim', when: r => r.alive > 0 && r.kills > 1, done: (r, c) => r.headshots > c.heads },
];

/** Teaches the first raid by doing. It never holds the player up: walking through the door ends the calm lessons. `taught` is saved with the game. */
export class Coach {
  now: Lesson | null = null; walked = 0; turned = 0; shots = 0; heads = 0;
  private yaw: number | null = null; private ammo = 0; private t = 0; /** The name of the base has the screen to itself first. */ private rest = 2.8;
  constructor(private taught: string[]) {}
  /** The clock of the raid waits while the first lessons run. */
  holds(r: Raid) { return !r.cur && LESSONS.some(l => l.calm && !this.taught.includes(l.id)); }
  update(r: Raid, dt: number) {
    const p = r.player, g = r.gun; this.walked += Math.hypot(p.vx, p.vz) * dt; if (this.yaw !== null) this.turned += Math.abs(p.yaw - this.yaw); this.yaw = p.yaw; if (g.ammo < this.ammo) this.shots++; this.ammo = g.ammo;
    const l = this.now as Drill | null;
    if (l) {
      this.t += dt; const done = l.done(r, this);
      // in a fight nobody reads for long, and a lesson that lost its point is dropped until it has one again
      if (done || (l.calm ? r.cur > 0 : this.t > 8)) { this.taught.push(l.id); this.end(r, done); } else if (!l.calm && this.t > 2 && !l.when(r)) this.end(r, false);
      return;
    }
    if ((this.rest -= dt) > 0) return;
    const next = LESSONS.find(x => !this.taught.includes(x.id) && (x.calm ? !r.cur : r.room.state === 'fight') && x.when(r)); if (!next) return;
    this.now = next; this.t = this.walked = this.turned = this.shots = 0; this.heads = r.headshots; r.hud.coach(next);
  }
  private end(r: Raid, done: boolean) { this.now = null; this.rest = done ? 0.9 : 0.5; r.hud.coach(null, done); }
}
