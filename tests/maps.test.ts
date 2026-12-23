import { expect, test } from 'vitest';
import { arena, PLANS } from '../src/rules/arena';
import { NPC_BASES } from '../src/rules/data';
import { LOOK_IDS, LOOKS, lookOf } from '../src/rules/looks';
import { baseSpec } from '../src/rules/raidspec';
import { rng } from '../src/rules/rng';
import table from '../src/data/looks.json';

test('every base has a look of its own, and every name in the table is one', () => {
  expect(Object.keys(table.bases)).toEqual(expect.arrayContaining(NPC_BASES.map(b => b.name))); for (const id of [...Object.values(table.bases), ...table.rivals]) expect(LOOK_IDS).toContain(id);
  const looks = NPC_BASES.map(b => LOOKS[lookOf(b.name)]); expect(new Set(looks).size).toBe(NPC_BASES.length);
  looks.slice(1).forEach((l, i) => { expect(l.floor.pattern + l.floor.a, NPC_BASES[i + 1].name).not.toBe(looks[i].floor.pattern + looks[i].floor.a); expect(l.wall.pattern).not.toBe(looks[i].wall.pattern); });
});
test('a new visit finds other rooms with the same crew and the same loot', () => {
  for (const b of NPC_BASES) { const one = baseSpec(b, false, 11), two = baseSpec(b, false, 12), what = (s: typeof one) => s.rooms.map(r => [r.type, r.mood, r.goal, r.waves, r.loot]); expect(what(one)).toEqual(what(two)); expect(what(one)).toEqual(what(baseSpec(b))); expect(one.seed).not.toBe(two.seed); expect(baseSpec(b, false, 11)).toEqual(one); expect(new Set(one.rooms.map(r => `${r.q},${r.r}`)).size).toBe(one.rooms.length); }
});
test('both halves of an arena get the same cover', () => {
  for (const plan of PLANS) for (let i = 0; i < 40; i++) for (const p of [arena(rng(i), plan, i % 6)]) { expect(p.length, plan).toBeGreaterThanOrEqual(6); const count = new Map<string, number>(); for (const x of p) { const k = `${x.kind}${Math.hypot(x.x, x.z).toFixed(2)}`; count.set(k, (count.get(k) ?? 0) + 1); } for (const [k, n] of count) expect(n, `${plan} ${k}`).toBeGreaterThanOrEqual(k.endsWith('0.00') ? 1 : 2); }
});
