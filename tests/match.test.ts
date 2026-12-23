import { expect, test } from 'vitest';
import { arena, PLANS } from '../src/rules/arena';
import { applyRaid, newGame, type RaidResult } from '../src/rules/economy';
import { LOOKS } from '../src/rules/looks';
import { matchSpec } from '../src/rules/match';
import { approach, atHome } from '../src/rules/raidspec';
import { rng } from '../src/rules/rng';

test('a team fight is four against four, with the same crew on both sides', () => {
  const looks = new Set<string>();
  for (let roll = 1; roll < 200; roll++) { const s = matchSpec(1 + roll % 9, roll), { us, them, look } = s.match!; expect(us.length).toBe(3); expect(them.length).toBe(4); expect(them.slice(0, 3)).toEqual(us); expect(LOOKS[look].land).toBeTruthy(); looks.add(look); }
  expect(looks.size).toBeGreaterThan(5); const s = matchSpec(3, 7); expect(atHome(s)).toBe(true); expect(approach(s)).toBeNull(); expect(matchSpec(3, 7)).toEqual(s);
});
test('both ends of the field get the same cover', () => {
  for (const plan of PLANS) for (let n = 0; n < 30; n++) { const all = arena(rng(n), plan, 3, 6, true); for (let i = 0; i < all.length; i += 2) { expect(all[i + 1].x).toBeCloseTo(-all[i].x); expect(all[i + 1].z).toBeCloseTo(-all[i].z); expect(all[i + 1].kind).toBe(all[i].kind); } }
});
test('a won match pays, but takes no base and earns no stars', () => {
  const s = newGame(0), had = s.res.gold, r: RaidResult = { name: 'Team Fight', win: true, drill: false, rival: false, xp: 300, loot: { gold: 40 }, weapons: [], kills: 9, headshots: 1, streak: 3, seconds: 90, rooms: 0, deaths: 2, match: { us: 20, them: 14 } };
  const out = applyRaid(s, r); expect(s.res.gold).toBe(had + 40); expect(s.xp).toBe(300); expect(s.cleared).toEqual({}); expect(out.stars).toBeUndefined(); expect(s.revenge).toBeUndefined();
});
