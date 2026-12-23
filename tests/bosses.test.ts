import { describe, expect, it } from 'vitest';
import { BOSSES, CHAMPIONS, rivalBoss, type BossDef } from '../src/rules/bosses';
import { NPC_BASES, T } from '../src/rules/data';
import { baseSpec } from '../src/rules/raidspec';

const all = [...Object.values(BOSSES), ...Object.values(CHAMPIONS)], load = (b: BossDef) => (b.powers?.length ?? 0) + +!!b.floor, road = NPC_BASES.map(b => baseSpec(b).boss!);

describe('what bosses can do', () => {
  it('starts plain, gets harder along the road and never piles everything on one of them', () => {
    expect(load(road[0]) + load(road[1])).toBe(0); expect(load(road.at(-1)!)).toBeGreaterThan(1);
    for (const b of all) { expect(b.powers?.length ?? 0).toBeLessThanOrEqual(2); expect(new Set(b.powers).size).toBe(b.powers?.length ?? 0); }
    const half = road.length >> 1, sum = (x: BossDef[]) => x.reduce((n, b) => n + load(b), 0); expect(sum(road.slice(half))).toBeGreaterThan(sum(road.slice(0, half)));
  });
  it('shows every power somewhere on the road', () => { expect(new Set(road.flatMap(b => b.powers ?? []))).toEqual(new Set(['dome', 'wave', 'volley', 'dark'])); expect(road.some(b => b.floor)).toBe(true); });
  it('gives rivals more with their level, and always the same', () => {
    for (const n of ['Rustjaw', 'Kessel', 'Pike', 'Moss']) { expect(load(rivalBoss(n, 2))).toBe(0); expect(rivalBoss(n, 5).powers).toHaveLength(1); expect(rivalBoss(n, 9).powers).toHaveLength(2); expect(rivalBoss(n, 9)).toEqual(rivalBoss(n, 9)); }
  });
  it('leaves a way out of each of them', () => {
    const K = T.mutants.powers, P = T.player, air = 2 * 6.9 / 17.5;
    expect(K.wave.wide * 1.4 / K.wave.speed).toBeLessThan(Math.min(P.dodgeTime, air) * 0.8); // a jump or a dodge lasts longer than the ice takes to pass
    expect(2 * Math.PI * 7 / K.volley.rockets - 0.8).toBeGreaterThan(1); // seven metres away there is more than a metre between two rockets
    expect(K.dark.life).toBeLessThan(8); expect(K.floor.safe).toBeGreaterThan(9);
  });
});
describe('team play', () => {
  it('puts somebody who heals behind a Doorman, further along', () => {
    const waves = NPC_BASES.slice(6).flatMap(b => baseSpec(b).rooms).flatMap(r => r.waves).filter(w => w.some(u => u.role === 'Shield')); expect(waves.length).toBeGreaterThan(0);
    expect(waves.filter(w => w.some(u => u.role === 'Support')).length).toBeGreaterThan(waves.length / 2); for (const w of waves) for (const u of w) expect(u.count).toBeGreaterThan(0);
  });
});
