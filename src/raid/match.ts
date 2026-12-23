import { sound } from '../audio';
import { sideDir } from '../gfx/rooms';
import { MATCH, type Match, type Unit } from '../rules/match';
import { Enemy } from './enemy';
import type { Raid } from './raid';

export const TEAM = { us: '#4cc3ff', them: '#ff3c3c' };
/** One of the seven who play along, and when they are back on their feet. */
interface Seat extends Unit { ours: boolean; body: Enemy | null; back: number }
/** Two teams, the score and everybody's way back into the fight. The raid runs the fighting. */
export class TeamFight {
  us = 0; them = 0; /** How often the hero went down. */ deaths = 0; /** Seconds since it was decided, or -1. */ private over = -1; private seats: Seat[]; private last = 99;
  constructor(private raid: Raid, match: Match) { const seat = (ours: boolean) => (u: Unit): Seat => ({ ...u, ours, body: null, back: 0 }); this.seats = [...match.us.map(seat(true)), ...match.them.map(seat(false))]; }
  get decided() { return this.over >= 0; }
  /** Out of time with the same score: whoever scores next has it. */
  get sudden() { return !this.decided && this.raid.clock <= 0; }

  start() {
    const r = this.raid, room = r.rooms[1]; r.cur = 1; room.seen = true; room.state = 'fight'; room.help = 0; r.solids = room.room.solids; r.clock = MATCH.seconds; this.enter(r.player); for (const s of this.seats) this.seat(s);
  }
  /** Somewhere free in a team's own end of the field, away from the other team. */
  spot(ours: boolean) {
    const r = this.raid, room = r.rooms[1].room, n = sideDir(room.spec.links[0].side), k = ours ? 1 : -1, foes: { x: number; z: number; alive: boolean }[] = ours ? r.enemies : [r.player, ...r.allies], mates: typeof foes = ours ? [r.player, ...r.allies] : r.enemies;
    const end = room.nav.freeCells.filter(c => ((c.x - room.x) * n.x + (c.z - room.z) * n.z) * k > 9), near = (all: typeof foes, c: { x: number; z: number }) => Math.min(30, ...all.filter(f => f.alive).map(f => Math.hypot(f.x - c.x, f.z - c.z)));
    let best = end[0], score = -Infinity; for (let i = 0; i < 16; i++) { const c = end[Math.floor(Math.random() * end.length)], s = near(foes, c) + Math.min(3, near(mates, c)) * 4; if (s > score) { score = s; best = c; } } return { x: best.x, z: best.z, yaw: Math.atan2(room.x - best.x, room.z - best.z) };
  }
  /** Puts the hero on their end of the field. */
  enter(p: Raid['player']) { const at = this.spot(true); p.x = at.x; p.z = at.z; p.yaw = at.yaw; }
  private seat(s: Seat) {
    const r = this.raid, room = r.rooms[1].room, at = this.spot(s.ours), e = new Enemy(r, s.role, s.level, room, { x: at.x, z: at.z, ox: at.x, oz: at.z }, s.ours).place(at.x, at.z, at.yaw); r.push(e, 0.5); r.ring(e, s.ours ? TEAM.us : TEAM.them); (s.ours ? r.allies : r.enemies).push(e); s.body = e;
    r.fx.shell({ x: at.x, y: 1, z: at.z }, 0.3, 2.6, 0.45, s.ours ? TEAM.us : TEAM.them, 1.8);
  }
  /** A mutant of either side is down. */
  down(e: Enemy) { const ring = e.rig.root.children.at(-1); if (ring) ring.visible = false; const s = this.seats.find(x => x.body === e); if (s) { s.body = null; s.back = this.raid.time + MATCH.respawn; } this.score(!e.guard); }
  score(ours: boolean) {
    if (this.decided) return; const r = this.raid, before = Math.sign(this.us - this.them), sudden = this.sudden; if (ours) this.us++; else this.them++; const now = Math.sign(this.us - this.them), left = MATCH.goal - Math.max(this.us, this.them);
    if (left <= 0 || sudden) { this.finish(); return; }
    if (now && now !== before && this.us + this.them > 4) { r.hud.toast(now > 0 ? 'You take the lead' : 'They take the lead', now > 0 ? 'good' : 'warn', 1.8); sound.play(now > 0 ? 'ping' : 'no'); } else if (left === 3) { r.hud.toast(now > 0 ? 'Three to go' : 'They need only three', now > 0 ? 'good' : 'warn', 1.8); }
  }
  private finish() { const r = this.raid, won = this.us > this.them; this.over = 0; r.player.safe = Infinity; r.hud.banner(won ? 'You win' : 'You lose', `${this.us} : ${this.them}`); sound.play(won ? 'clear' : 'fail'); }

  update(dt: number) {
    const r = this.raid; if (this.decided) { this.over += dt; if (this.over > 2.4) r.end(this.us > this.them); return; }
    for (const s of this.seats) if (!s.body && r.time > s.back) this.seat(s);
    if (r.clock > 0) return; r.clock = 0; if (this.us !== this.them) this.finish(); else if (this.last) { this.last = 0; r.hud.banner('Sudden death', 'The next kill wins'); sound.play('alarm'); }
  }
}
