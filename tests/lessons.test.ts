import { describe, expect, it } from 'vitest';
import { deserialize, newGame, serialize } from '../src/rules/economy';
import { Coach } from '../src/raid/coach';
import type { Raid } from '../src/raid/raid';

const world = () => ({ cur: 0, time: 0, kills: 0, headshots: 0, alive: 0, skills: [], room: { state: 'clear' }, gun: { ammo: 30, w: { magazine: 30 } }, player: { vx: 0, vz: 0, yaw: 0, dodge: 0, reload: 0, hp: 100, maxHp: 100, sta: 100 }, hud: { coach: () => undefined } });
describe('lessons', () => {
  it('are for new bases only', () => { const s = newGame(0); expect(s.taught).toEqual([]); delete s.taught; expect(deserialize(serialize(s))!.taught).toBeUndefined(); });
  it('go one by one as each is done, and hold the clock until the last calm one', () => {
    const w = world(), r = w as unknown as Raid, taught: string[] = [], c = new Coach(taught), run = (n: number) => { for (let i = 0; i < n; i++) c.update(r, 0.1); };
    run(30); expect(c.now!.id).toBe('move'); run(100); expect(taught).toEqual([]); w.player.vx = 5; run(8); w.player.vx = 0; expect(taught).toEqual(['move']); expect(c.holds(r)).toBe(true);
    run(12); expect(c.now!.id).toBe('look'); w.player.yaw = 2; run(12); expect(c.now!.id).toBe('fire'); for (let i = 0; i < 3; i++) { w.gun.ammo--; run(1); } run(12); w.player.dodge = 1; run(1); expect(taught).toEqual(['move', 'look', 'fire', 'dodge']); expect(c.holds(r)).toBe(false);
  });
  it('never hold up somebody who walks straight in', () => { const w = world(), r = w as unknown as Raid, c = new Coach([]); for (let i = 0; i < 10; i++) c.update(r, 0.1); w.cur = 1; expect(c.holds(r)).toBe(false); c.update(r, 0.1); for (let i = 0; i < 20; i++) c.update(r, 0.1); expect(c.now).toBeNull(); });
});
