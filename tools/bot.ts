import * as THREE from 'three';
import { sound } from '../src/audio';
import { APOTHEM, sideDir } from '../src/gfx/rooms';
import type { Input } from '../src/input';
import { SKILL_KEYS, USE } from '../src/keys';
import type { Enemy } from '../src/raid/enemy';
import { Flyer } from '../src/raid/flyer';
import type { Prop } from '../src/raid/props';
import { Raid } from '../src/raid/raid';
import { sees } from '../src/raid/world';
import { PART_SLOTS } from '../src/rules/armor';
import { NPC_BASES, SKILL_IDS, T, WEAPONS } from '../src/rules/data';
import { gear, newGame, playerLevel, type GameState, type RaidResult } from '../src/rules/economy';
import { dps } from '../src/rules/loot';
import { baseSpec, type RaidSpec } from '../src/rules/raidspec';

/**
 * Plays a raid through the keyboard and mouse state, the way a middling player would: turns at a human
 * speed, aims with a shaky hand, reacts late, dodges some shots. Used to balance the game; never shipped.
 * In the dev server's console: const b = await import('/tools/bot.ts'); b.play(spec, hm)
 */
export class Bot {
  private target: Enemy | null = null; private since = 0; private strafe = 1; private strafeT = 0; private path: { x: number; z: number }[] = []; private repath = 0; private nx = 0; private ny = 0; private stuck = 0; private last = { x: 0, z: 0 }; private judged = new WeakSet<object>(); private spot: { x: number; z: number } | null = null; private press = 0;
  constructor(private raid: Raid, private input: Input, private hand = { shake: 0.028, react: 0.28, dodge: 0.35, turn: 5.5 }) {}
  private key(code: string) { this.input.down.add(code); this.input.pressed.add(code); }

  step(dt: number) {
    const { raid, input } = this, p = raid.player; if (raid.choice) { raid.pickBoost(Math.floor(Math.random() * raid.choice.cards.length)); return; } input.down.clear(); input.buttons.clear(); if (raid.state !== 'play') { this.path = []; return; }
    const h = this.hand, k = Math.exp(-dt * 2.2), s = Math.sqrt(1 - k * k) * h.shake; this.nx = this.nx * k + gauss() * s; this.ny = this.ny * k + gauss() * s; this.since += dt; this.strafeT -= dt; this.repath -= dt; this.press -= dt;
    const eye = { x: p.x, y: 1.5, z: p.z }, foes = raid.enemies.filter(e => !e.dead && !e.away && !e.air?.up), seen = foes.filter(e => sees(eye, { x: e.x, y: e.up(0.6), z: e.z }, raid.solids)), near = (e: { x: number; z: number }) => Math.hypot(e.x - p.x, e.z - p.z);
    seen.sort((a, b) => near(a) - near(b)); if (!this.target || this.target.dead || !seen.includes(this.target)) { const t = seen[0] ?? null; if (t !== this.target) this.since = 0; this.target = t; }
    const t = this.target; if (this.strafeT < 0) { this.strafe = -this.strafe; this.strafeT = 0.6 + Math.random() * 1.2; }
    let go: { x: number; z: number } | null = null;
    if (t) {
      // the crosshair is the camera's, so aim from there
      const e = t.headAt(new THREE.Vector3()), c = raid.camera.position, d = near(t), y = d < 9 || t.flies ? e.y : t.up(0.62), flat = Math.hypot(e.x - c.x, e.z - c.z), dir = raid.camera.getWorldDirection(new THREE.Vector3());
      const wy = turn(Math.atan2(dir.x, dir.z), Math.atan2(e.x - c.x, e.z - c.z)) + this.nx, wp = Math.atan2(y - c.y, flat) - Math.asin(dir.y) + this.ny; this.look(wy, wp, dt);
      if (d > 7 && raid.gun.w.pellets === 1) input.buttons.add(2);
      if (this.since > h.react && Math.abs(wy) < 0.05 + 0.5 / d) input.buttons.add(0);
      const want = raid.gun.w.pellets > 1 ? 6 : 11, away = d < want - 3 ? -1 : d > want + 4 ? 1 : 0, ux = (t.x - p.x) / d, uz = (t.z - p.z) / d;
      go = { x: p.x + ux * away * 3 + uz * this.strafe * 2.5, z: p.z + uz * away * 3 - ux * this.strafe * 2.5 };
      if ((p.reload > 0 || p.hp < p.maxHp * 0.35) && !this.spot) this.spot = raid.room.room.covers.filter(q => !seen.some(f => sees({ x: q.x, y: 1.2, z: q.z }, { x: f.x, y: 1.4, z: f.z }, raid.solids))).sort((a, b) => near(a) - near(b))[0] ?? null;
      this.skills(seen, foes, near);
    }
    if (this.spot && raid.time - this.last0 > 9) this.spot = null; // nobody hides for ever
    if (this.spot) { if ((p.reload <= 0 && p.hp > p.maxHp * 0.6) || near(this.spot) < 0.8) this.spot = p.hp < p.maxHp * 0.5 && raid.time - this.last0 < 6 ? this.spot : null; else { go = this.walk(this.spot); } } else this.last0 = raid.time;
    if (!go) go = this.errand(foes); go = this.tricks(go, foes, near);
    const q = seen.length ? undefined : this.cooler(); if (q && !go && (this.aimed += dt) > 4) this.aimed = -2; if (q && this.aimed < 0) { this.aimed += dt; go = this.walk(q.at); } // something the camera looks past stops the shots
    if (q && !go) { const c = raid.camera.position, dir = raid.camera.getWorldDirection(new THREE.Vector3()), dx = q.at.x - c.x, dz = q.at.z - c.z, wy = turn(Math.atan2(dir.x, dir.z), Math.atan2(dx, dz)); this.look(wy, Math.atan2(1.3 - c.y, Math.hypot(dx, dz)) - Math.asin(dir.y), dt); if (Math.abs(wy) < 0.08) input.buttons.add(0); }
    if (go) this.steer(go, !!t, dt);
    // a shot that is about to hit: sometimes seen in time
    for (const q of raid.incoming) { if (this.judged.has(q)) continue; const dx = p.x - q.at.x, dz = p.z - q.at.z, l = Math.hypot(dx, dz); if (l < 7 && (dx * q.dir.x + dz * q.dir.z) / l > 0.97) { this.judged.add(q); if (p.dodgeCd <= 0 && Math.random() < h.dodge * (q.splash ? 2 : 0.5)) this.key('AltLeft'); } }
    // guns: dry means the next one
    if (!raid.gun.ammo && !raid.gun.reserve) this.key('NextGun');
    if (raid.near && this.press < 0) { this.press = 0.5; const worst = Math.min(...raid.slots.filter(x => x).map(x => dps(x!.item))); if (dps(raid.near.item) > worst) { const n = raid.slots.findIndex(x => x && dps(x.item) === worst); if (raid.slot === n || raid.slots.filter(x => x).length < raid.holsters) this.key(USE); else this.key('NextGun'); } }
  }
  /** The bigger tricks of the bosses, about as well as somebody who has seen them once or twice. */
  private tricks(go: { x: number; z: number } | null, foes: Enemy[], near: (e: { x: number; z: number }) => number) {
    const { raid, hand: h } = this, p = raid.player, w = raid.powers, boss = foes.find(e => e.role === 'Boss'); if (raid.victim && this.press < 0) { this.press = 0.6; this.key(USE); }
    const dazed = foes.find(e => e.dazed > 0 && near(e) < 8); if (dazed) go = this.walk(dazed);
    // a shadow on the floor: out of the ring, and a roll at the last moment
    for (const f of raid.enemies) if (f instanceof Flyer && f.menace) { const d = near(f); if (f.kind !== 'Canary' && d < 3.2) { const k = d > 0.1 ? 4 / d : 0; go = { x: f.x + (p.x - f.x) * k + (k ? 0 : 4), z: f.z + (p.z - f.z) * k }; } else if (f.kind === 'Canary' && f.up(0.5) < 2.8 && d < 5 && !this.judged.has(f)) { this.judged.add(f); if (Math.random() < h.dodge + 0.25 && p.dodgeCd <= 0) this.key('AltLeft'); } } else if (f instanceof Flyer) this.judged.delete(f);
    if (boss && w) {
      const d = near(boss), ring = w.ring; if (ring && !this.judged.has(ring)) { const off = Math.hypot(p.x - ring.x, p.z - ring.z) - ring.r; if (off < 2.2) { this.judged.add(ring); if (Math.random() < h.dodge + 0.4) this.key('Space'); } }
      if (w.lines.length) { const n = w.lines.length, a0 = Math.atan2(w.lines[0].b.x - w.lines[0].a.x, w.lines[0].b.z - w.lines[0].a.z), a = Math.atan2(p.x - boss.x, p.z - boss.z), g = Math.PI * 2 / n, to = a0 + (Math.floor((a - a0) / g) + 0.5) * g, r = Math.max(6, d); go = { x: boss.x + Math.sin(to) * r, z: boss.z + Math.cos(to) * r }; }
      else if (w.dome && d > 3.4) go = this.walk(boss);
    }
    if (boss && boss.exposed > 0.6 && !w?.lines.length) go = this.walk({ x: boss.x - Math.sin(boss.yaw) * 4, z: boss.z - Math.cos(boss.yaw) * 4 });
    const hot = w?.hot; if (hot && Math.hypot(p.x - hot.x, p.z - hot.z) > hot.r - 1) go = this.walk({ x: hot.x + (p.x - hot.x) * 0.5, z: hot.z + (p.z - hot.z) * 0.5 });
    const t = boss?.table; if (t?.hot(p.x, p.z)) { const { x, z } = boss!.room, r = Math.max(5, Math.hypot(p.x - x, p.z - z)), a = Math.atan2(p.x - x, p.z - z), to = [0.2, -0.2, 0.4, -0.4, 0.6, -0.6, 0.8, -0.8].map(k => ({ x: x + Math.sin(a + k) * r, z: z + Math.cos(a + k) * r })).find(q => !t.hot(q.x, q.z)); if (to) go = this.walk(to); }
    return go;
  }
  private cooler(): Prop | undefined { const p = this.raid.player; return this.raid.props.filter(q => q.kind === 'cooler' && !q.dead).sort((a, b) => Math.hypot(a.at.x - p.x, a.at.z - p.z) - Math.hypot(b.at.x - p.x, b.at.z - p.z))[0]; }
  private last0 = 0; /** Seconds of shooting at the same machine. */ private aimed = 0;
  private look(yaw: number, pitch: number, dt: number) { const { raid, input } = this, sens = 0.0021 * raid.sensitivity * (raid.camera.fov / 68), cap = this.hand.turn * dt, g = Math.min(1, dt * 11), c = (v: number) => Math.max(-cap, Math.min(cap, v * g)); input.dx = -c(yaw) / sens; input.dy = -c(pitch) / sens; }
  /** Turns a wanted direction into W A S D. */
  private steer(to: { x: number; z: number }, fighting: boolean, dt: number) {
    const { raid, input } = this, p = raid.player, dx = to.x - p.x, dz = to.z - p.z, l = Math.hypot(dx, dz); if (l < 0.15) return;
    if (!fighting) { this.look(turn(p.yaw, Math.atan2(dx, dz)), -p.pitch, dt); if (l > 1) input.down.add('ShiftLeft'); }
    const f = (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / l, r = (-dx * Math.cos(p.yaw) + dz * Math.sin(p.yaw)) / l; if (f > 0.38) input.down.add('KeyW'); if (f < -0.38) input.down.add('KeyS'); if (r > 0.38) input.down.add('KeyD'); if (r < -0.38) input.down.add('KeyA');
    const moved = Math.hypot(p.x - this.last.x, p.z - this.last.z); this.last = { x: p.x, z: p.z }; if (moved < dt * 0.8) { if ((this.stuck += dt) > 0.7) { this.stuck = 0; this.path = []; this.repath = 0; this.strafe = -this.strafe; if (p.dodgeCd <= 0) this.key('AltLeft'); } } else this.stuck = 0;
  }
  private walk(to: { x: number; z: number }) { const { raid } = this, p = raid.player, nav = raid.room.room.nav; if (this.repath <= 0) { this.repath = 0.5; this.path = nav.path(p.x, p.z, to.x, to.z); } while (this.path.length > 1 && Math.hypot(this.path[0].x - p.x, this.path[0].z - p.z) < 0.7) this.path.shift(); return this.path[0] ?? to; }
  /** Nobody in sight: hunt, loot, go on, go home. */
  private errand(foes: Enemy[]): { x: number; z: number } | null {
    const { raid } = this, p = raid.player, r = raid.room, near = (e: { x: number; z: number }) => Math.hypot(e.x - p.x, e.z - p.z), g = raid.gun;
    const shift = raid.night; if (shift?.calm) { // spends the break shopping: powers first, then guns and help
      const m = (['power', 'turret', 'crate', 'shock'] as const).map(k => shift.machines.find(x => x.kind === k)!).find(x => shift.scrap >= shift.price(x.kind) && !shift.left[x.kind]); if (m) { if (shift.deal?.kind === m.kind && this.press < 0) { this.press = 0.6; this.key(USE); } return near(m) < 2 ? null : this.walk({ x: m.x + (r.room.x - m.x) * 0.12, z: m.z + (r.room.z - m.z) * 0.12 }); } }
    if (r.state === 'fight') { const q = this.cooler(); if (q) { const to = { x: q.at.x + (p.x - q.at.x) / near(q.at), y: 1.3, z: q.at.z + (p.z - q.at.z) / near(q.at) }; return near(q.at) > 9 || !sees({ x: p.x, y: 1.5, z: p.z }, to, raid.solids) || !sees(raid.camera.position, to, raid.solids) ? this.walk(q.at) : null; } if (r.overload >= 0) return this.walk(r.room.covers.filter(c => Math.hypot(c.x - r.room.x, c.z - r.room.z) > 11).sort((a, b) => near(a) - near(b))[0]); const e = [...foes].sort((a, b) => near(a) - near(b))[0]; return e ? this.walk(e) : null; }
    if (g.ammo < g.w.magazine * 0.6) this.key('KeyR'); const c = r.room.chest; if (c && !r.looted && raid.cur) { const h = c.lid.parent!.rotation.y; return this.walk({ x: c.x + Math.sin(h) * 1.5, z: c.z + Math.cos(h) * 1.5 }); }
    const haul = raid.rooms.find(x => x.room.haul && x.state === 'clear'), next = raid.rooms.findIndex(x => x.state === 'idle');
    if (next < 0 && haul === r) return this.walk(r.room.haul!);
    // a tree of rooms: the door that leads towards the goal
    const goal = next < 0 ? raid.rooms.indexOf(haul!) : next, way = this.route(raid.cur, goal), d = raid.doors.find(x => (x.a === way && x.b === raid.cur) || (x.b === way && x.a === raid.cur)); if (!d) return null;
    if (near(d) > 3.4 && [0, 1, 2, 3, 4, 5].every(k => { const n = sideDir(k); return (p.x - r.room.x) * n.x + (p.z - r.room.z) * n.z < APOTHEM - 1; })) { const back = 2.6 / Math.hypot(d.x - r.room.x, d.z - r.room.z); return this.walk({ x: d.x + (r.room.x - d.x) * back, z: d.z + (r.room.z - d.z) * back }); }
    const o = raid.rooms[way].room, l = Math.hypot(o.x - p.x, o.z - p.z), dx = (o.x - r.room.x), dz = (o.z - r.room.z), L = Math.hypot(dx, dz), side = (p.x - r.room.x) * dz / L - (p.z - r.room.z) * dx / L; return { x: p.x + (o.x - p.x) / l * 3 - dz / L * side, z: p.z + (o.z - p.z) / l * 3 + dx / L * side };
  }
  private route(from: number, to: number) { const seen = new Map([[from, -1]]), q = [from]; for (const n of q) for (const d of this.raid.doors) { const o = d.a === n ? d.b : d.b === n ? d.a : -1; if (o >= 0 && !seen.has(o)) { seen.set(o, n); q.push(o); } } let n = to; while (seen.get(n) !== from && seen.get(n) !== undefined && seen.get(n) !== -1) n = seen.get(n)!; return n; }
  private skills(seen: Enemy[], foes: Enemy[], near: (e: Enemy) => number) {
    if (this.press > 0) return; const { raid } = this, p = raid.player, ok = (id: string) => { const k = raid.skills.find(x => x.id === id); return !!k && k.ready <= raid.time && p.sta >= k.cost; }, use = (n: number) => { this.press = 0.7; this.key(SKILL_KEYS[SKILL_IDS[n - 1]]); };
    const close = foes.filter(e => near(e) < 9).length, d = near(seen[0]);
    if (p.hp < p.maxHp * 0.45 && ok('heal')) use(1); else if (close >= 3 && ok('frost')) use(3); else if (seen.length >= 3 && p.hp < p.maxHp * 0.75 && ok('shield')) use(6); else if (seen.length >= 2 && d > 7 && ok('grenade')) use(2); else if (seen.length >= 3 && d > 7 && ok('fire')) use(4); else if (seen.length >= 3 && ok('rage')) use(5); else if (seen.length >= 2 && ok('dive')) use(8);
  }
}
const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283 * Math.random());

export interface Run extends RaidResult { taken: number; clockLeft: number; rounds: number; stuck: boolean }
interface Dev { s: GameState; pipe: ConstructorParameters<typeof Raid>[2]; input: Input; hud: ConstructorParameters<typeof Raid>[4] }
/** One raid without pictures, as fast as the machine allows. */
export function play(spec: RaidSpec, s: GameState, hm: Dev, hand?: ConstructorParameters<typeof Bot>[2]): Run {
  for (const k of ['play', 'engine', 'playMusic', 'heat', 'space'] as const) (sound as unknown as Record<string, () => void>)[k] = () => undefined;
  let out: RaidResult | null = null; const raid = new Raid(spec, s, hm.pipe, hm.input, hm.hud), bot = new Bot(raid, hm.input, hand); raid.onEnd = r => { out = r; }; raid.skip(); const dt = 1 / 30; let n = 0, taken = 0, hp = raid.player.hp, clock = raid.clock;
  for (; n < 30 * 900 && !out; n++) { bot.step(dt); raid.update(dt); hm.input.endFrame(); if (raid.ride) { clock = raid.clock; raid.skip(); } taken += Math.max(0, hp - raid.player.hp); hp = raid.player.hp; }
  const r: Run = { ...(out ?? { name: spec.name, win: false, drill: false, rival: false, xp: 0, loot: {}, weapons: [], kills: raid.kills, headshots: raid.headshots, streak: raid.streak.best, seconds: n / 30, rooms: raid.cleared, deaths: 0 }), deaths: T.raid.resurrections - raid.lives, taken: taken / raid.player.maxHp, clockLeft: clock, rounds: n, stuck: !out };
  raid.dispose(); return r;
}

/** A player of this level with guns, skills and armor to match. */
export function player(level: number, suit: string, partLevel: number, rarity = 0): GameState {
  const s = newGame(0); while (playerLevel(s) < level) s.xp += 100; const gun = (cls: string) => WEAPONS.filter(w => w.cls === cls && w.playerLevel <= level).sort((a, b) => b.meta - a.meta)[0];
  s.weapons = ['SMG', 'Shotgun', 'MG', 'Pistol'].map(gun).filter(x => x).slice(0, 2).map((w, i) => ({ uid: 900 + i, alias: w.alias, rarity: Math.min(2, level >> 1), mods: { damage: [0, 0.1, 0.2][Math.min(2, level >> 1)] } })); s.equipped = [900, 901, null, null].map((x, i) => i < s.weapons.length ? x : null);
  s.skills = Object.fromEntries((['heal', 'grenade', 'frost', 'fire', 'rage', 'shield', 'mine'] as const).slice(0, 2 + level).map(k => [k, Math.min(5, 1 + (level >> 2))])); s.skills.dive = 1;
  s.parts = PART_SLOTS.map((slot, i) => ({ uid: 800 + i, slot, suit, level: partLevel, rarity })); s.worn = Object.fromEntries(PART_SLOTS.map((x, i) => [x, 800 + i])) as GameState['worn']; return s;
}
export { baseSpec, gear, NPC_BASES };

/** Plays each row [base, player level, suit, part level] n times without blocking the page; read `done` when it is filled. */
export const done: string[] = [];
export async function measure(rows: [number, number, string, number][], n: number, hm: Dev) {
  const { port1, port2 } = new MessageChannel(), breathe = () => new Promise<void>(ok => { port1.onmessage = () => ok(); port2.postMessage(0); }); done.length = 0;
  for (const [at, level, name, part] of rows) {
    const suit = `${name}_Mk1`, s = player(level, suit, part), spec = baseSpec(NPC_BASES[at]), runs: Run[] = []; for (let i = 0; i < n; i++) { runs.push(play(spec, s, hm)); await breathe(); }
    const avg = (f: (r: Run) => number) => runs.reduce((a, r) => a + f(r), 0) / n; done.push(`${spec.name} p${level} ${name}${part} def${gear(s).defense.toFixed(0)}: win ${Math.round(avg(r => +r.win) * 100)}% deaths ${avg(r => r.deaths).toFixed(1)} hurt ${avg(r => r.taken).toFixed(1)} ${avg(r => r.seconds).toFixed(0)}s left ${avg(r => r.clockLeft).toFixed(0)}s${runs.some(r => r.stuck) ? ' STUCK' : ''}`);
  }
  done.push('end');
}

/** Pictures of rooms from the inside: one from the gate at eye level, one from high up in a corner. */
export function peek(types: RaidSpec['rooms'][number]['type'][], hm: Dev, faction = 'Miners', turnBy = 0) {
  const canvas = document.querySelector('canvas')!; return types.map(type => {
    const base = baseSpec(NPC_BASES[0]), rooms = [base.rooms[0], { ...base.rooms[1], type, waves: [], links: base.rooms[1].links.slice(0, 1) }], raid = new Raid({ ...base, faction, rooms }, newGame(0), hm.pipe, hm.input, hm.hud); raid.skip();
    const r = raid.rooms[1].room; raid.player.x = r.x - 11; raid.player.z = r.z + 1; raid.player.yaw = Math.PI / 2; for (let i = 0; i < 90; i++) { raid.update(1 / 30); hm.input.endFrame(); }
    const shot = (x: number, y: number, z: number, tx: number, ty: number, tz: number) => { const c = raid.camera, a = turnBy; const spin = (px: number, pz: number) => [px * Math.cos(a) - pz * Math.sin(a), px * Math.sin(a) + pz * Math.cos(a)]; const [cx, cz] = spin(x, z), [lx, lz] = spin(tx, tz); c.fov = 72; c.updateProjectionMatrix(); c.position.set(r.x + cx, y, r.z + cz); c.lookAt(r.x + lx, ty, r.z + lz); c.updateMatrixWorld(); hm.pipe.render(raid.scene, c, 1 / 60); return canvas.toDataURL('image/jpeg', 0.85); };
    const out = [shot(-14, 2.2, 0, 2, 2, 0), shot(-12, 7, 7, 2, 0.5, -1)]; raid.dispose(); return out;
  });
}

/** Plays the open raid to the end and keeps a picture of every `gap` seconds from the moment the haul goes up. */
export async function exit(hm: Dev & { raid: Raid | null; step(n: number, dt: number): void }, gap = 0.55) {
  const raid = hm.raid!, bot = new Bot(raid, hm.input), canvas = document.querySelector('canvas')!, out: string[] = [], log: string[] = []; let was = '', next = 0, t = 0; raid.skip();
  for (let i = 0; i < 30 * 600 && raid.state !== 'over'; i++) {
    if (raid.state !== was) log.push(`${was = raid.state} ${(i / 30).toFixed(1)}`); if (raid.state === 'play') { bot.step(1 / 30); raid.update(1 / 30); hm.input.endFrame(); continue; }
    if (raid.state === 'dead') { raid.update(1 / 30); continue; } hm.step(1, 1 / 30); t += 1 / 30; if (t >= next) { next += gap; out.push(canvas.toDataURL('image/jpeg', 0.8)); }
  } return { log, out };
}
