import { describe, expect, it } from 'vitest';
import { BUILDINGS, NPC_BASES, T } from '../src/rules/data';
import { buyOffer, marketOf, newGame, speedUpCost, storageCap, stored, type Job } from '../src/rules/economy';
import { baseSpec, reachOf, rivalBases, sumOf, totalLoot, winGold } from '../src/rules/raidspec';

const haul = (i: number, wins = 0) => sumOf(totalLoot(baseSpec(NPC_BASES[i], false, 0, wins)));
describe('what a raid is worth', () => {
  it('pays more for coming back, and the guards are ready for it', () => {
    NPC_BASES.forEach((b, i) => {
      const heads = (w: number) => baseSpec(b, false, 0, w).rooms.flatMap(r => r.waves.flat()).reduce((n, u) => n + u.count, 0);
      expect(haul(i, 1) / haul(i), b.name).toBeCloseTo(T.raid.again.loot[1], 1); expect(haul(i, 2) / haul(i)).toBeCloseTo(T.raid.again.loot[2], 1); expect(haul(i, 9)).toBe(haul(i, 2));
      expect(heads(1)).toBeGreaterThan(heads(0)); expect(heads(2)).toBeGreaterThan(heads(1)); expect(baseSpec(b, false, 0, 1).boss!.powers!.length).toBeGreaterThanOrEqual(baseSpec(b).boss!.powers?.length ?? 0);
    });
  });
  it('never lets rivals run away from the road, whatever level the player has', () => {
    for (let i = 0; i < NPC_BASES.length; i++) { const cleared = Object.fromEntries(NPC_BASES.slice(0, i).map(b => [b.name, 1])), reach = reachOf(cleared); for (const b of rivalBases(60, i, reach)) { const got = sumOf(totalLoot(baseSpec(b, true))) / reach.haul; expect(got).toBeGreaterThan(1.1); expect(got).toBeLessThan(1.9); expect(b.level).toBeLessThanOrEqual(NPC_BASES[i].level + 2); } }
  });
});
describe('what a base makes', () => {
  it('fills up in hours, and never past its store', () => {
    const s = newGame(0), forge = s.buildings.find(b => b.type === 'forge')!, l = BUILDINGS.forge[0]; expect(stored(forge, 0)).toBe(l.capacity); forge.since = 0; expect(stored(forge, 6e4)).toBeLessThan(l.capacity / 5); expect(stored(forge, 9e9)).toBe(l.capacity);
    for (const x of BUILDINGS.forge.slice(2)) { const hours = x.capacity / x.perHour; expect(hours).toBeGreaterThanOrEqual(1); expect(hours).toBeLessThanOrEqual(4); }
  });
  it('asks more for every level, but never several times what the one before cost', () => {
    for (const all of Object.values(BUILDINGS)) for (let i = 3; i < all.length; i++) { const now = sumOf(all[i].cost), was = sumOf(all[i - 1].cost); expect(now).toBeGreaterThan(was); if (all === BUILDINGS.hq) expect(now / was).toBeLessThan(3.5); }
    // the store has room for the next level of the yard
    for (let i = 1; i < 9; i++) { const s = newGame(0); s.buildings.push({ id: 90, type: 'silo', q: 9, r: 9, rot: 0, level: i, since: 0, guards: {} }); expect(storageCap(s)).toBeGreaterThanOrEqual(BUILDINGS.hq[i].cost.metal!); }
  });
});
describe('gold', () => {
  it('pays more for every star, and never enough to skip everything and empty the market too', () => {
    const b = NPC_BASES[3], pay = [0, 1, 2].map(w => winGold(baseSpec(b, false, 0, w))); expect(pay[1]).toBeGreaterThan(pay[0]); expect(pay[2]).toBeGreaterThan(pay[1]); expect(winGold(baseSpec(b, false, 0, 9))).toBe(pay[2]);
    expect(pay[0]).toBeLessThan(T.economy.market.gold['2'] / 4);
  });
  it('makes long waits cheaper by the minute', () => { const job = (min: number) => speedUpCost({ end: min * 6e4 } as Job, 0); expect(job(1)).toBe(2); expect(job(600)).toBeLessThan(300); expect(job(600)).toBeGreaterThan(job(60)); });
  it('buys each thing on the market once a day', () => {
    const s = newGame(0); s.res.gold = 2000; expect(buyOffer(s, 7, 0)).toBeTruthy(); s.cleared[T.economy.market.after] = 1; const o = marketOf(s, 7); expect(o).toEqual(marketOf(s, 7)); expect(o.every(x => x.rarity >= 2)).toBe(true);
    const had = s.weapons.length; expect(buyOffer(s, 7, 0)).toBeNull(); expect(s.weapons.length).toBe(had + 1); expect(s.res.gold).toBe(2000 - o[0].gold); expect(buyOffer(s, 7, 0)).toMatch(/Sold/); expect(marketOf(s, 8)[0].sold).toBe(false); s.res.gold = 0; expect(buyOffer(s, 8, 1)).toBe('Not enough gold');
  });
});
