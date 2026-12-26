import { describe, expect, it } from 'vitest';
import { BUILDINGS, NPC_BASES, QUESTS, T, TECHS, WEAPONS } from '../src/rules/data';
import { applyRaid, madeLevel, missing, newGame, ofType, plunder, produce, scrapValue, storageCap, stow, tick, yardFor, yardShort, type RaidResult } from '../src/rules/economy';
import { gunLevel, plain, power } from '../src/rules/loot';
import { baseSpec, climbOf, reachOf, revengeSpec, rivalBases, totalLoot } from '../src/rules/raidspec';
import { guide } from '../src/ui/guide';

const raid = (o: Partial<RaidResult>): RaidResult => ({ name: NPC_BASES[0].name, win: true, drill: false, rival: false, xp: 0, loot: {}, weapons: [], kills: 0, headshots: 0, streak: 0, deaths: 9, seconds: 9999, rooms: 1, ...o });
describe('a new gun', () => {
  const holding = (alias: string, level: number) => { const s = newGame(0); s.weapons.push({ ...plain(alias, level), uid: 900 }); return s; };
  it('starts a level below the one at hand, and its first upgrade passes it', () => {
    for (const [old, next] of [['BruteSMG_Mk1', 'HeavySMG_Mk2'], ['HeavySMG_Mk2', 'ExtendedSMG_Mk1'], ['BalancedAR_Mk1', 'HeavyAR_Mk1'], ['BalancedShotgun_Mk1', 'HeavyShotgun_Mk1']]) for (const level of [2, 3, 4]) {
      const at = madeLevel(holding(old, level), next), had = power(plain(old, level)); expect(at, next).toBe(level - 1); expect(power(plain(next, at)), next).toBeLessThanOrEqual(had); expect(power(plain(next, at + 1)), next).toBeGreaterThan(had);
    }
  });
  it('gets the last level too against a rare find, and starts at one without a gun of its kind', () => {
    const s = holding('BruteSMG_Mk1', 4); Object.assign(s.weapons.at(-1)!, { rarity: 4, mods: { damage: 0.55 } }); expect(madeLevel(s, 'HeavySMG_Mk2')).toBe(4); expect(madeLevel(s, 'BalancedAR_Mk1')).toBe(1); expect(madeLevel(s, 'BalancedSMG_Mk1')).toBe(3);
  });
  it('pays nothing back for the levels it came with', () => {
    const s = holding('LightShotgun_Mk1', 4); s.buildings.push({ ...s.buildings[0], id: 99, type: 'workshop', level: 5 }); s.xp = 1e6; s.techs = TECHS.map(t => t.alias); s.res.machinery = 1e7;
    expect(produce(s, 'BalancedShotgun_Mk1', 0)).toBeNull(); tick(s, 1e12); const made = s.weapons.at(-1)!; expect(gunLevel(made)).toBe(3); expect(scrapValue(made)).toBe(scrapValue({ ...made, level: 1, given: 0 }));
  });
  it('is a fifth stronger with every kind of research, or close to it', () => {
    for (const cls of ['SMG', 'Shotgun', 'Assault Rifle']) { const all = WEAPONS.filter(w => w.cls === cls), tiers = [...new Set(all.map(w => w.tech))].sort((a, b) => +a.slice(9) - +b.slice(9)).map(t => Math.max(...all.filter(w => w.tech === t).map(w => power(plain(w.alias))))); for (let i = 1; i < tiers.length; i++) expect(tiers[i] / tiers[i - 1], `${cls} ${i}`).toBeGreaterThan(1.18); }
  });
});
describe('the yard', () => {
  it('has to grow with the road, and never shuts a base again', () => {
    expect([1, 7, 8, 13, 17, 20, 23, 25].map(n => yardFor(n - 1))).toEqual([1, 1, 3, 4, 5, 6, 7, 7]); const s = newGame(0); expect(yardShort(s, 6)).toBe(0); expect(yardShort(s, 7)).toBe(3); ofType(s, 'hq')!.level = 3; expect(yardShort(s, 7)).toBe(0); expect(yardShort(s, 12)).toBe(4); s.cleared[NPC_BASES[12].name] = 1; expect(yardShort(s, 12)).toBe(0);
  });
  it('is asked for by a quest before the base that needs it is', () => {
    let level = 1; for (const q of QUESTS) { if (q.type === 'upgrade' && q.target === 'hq') level = q.goal; const at = NPC_BASES.findIndex(b => b.name === q.target); if (q.type === 'raid' && at >= 0 && yardFor(at) <= 5) expect(level, q.name).toBeGreaterThanOrEqual(yardFor(at)); }
  });
  it('shows the way to itself when a quest base is shut', () => { const s = newGame(0), hq = ofType(s, 'hq')!; expect(guide(s, { type: 'raid', target: NPC_BASES[8].name })[0].at).toContain(`"${hq.id}"`); });
});
describe('storage', () => {
  it('leaves behind what does not fit and touches nothing that is there', () => {
    const s = newGame(0), cap = storageCap(s); s.res.metal = cap - 100; s.res.machinery = cap + 5000; const gold = s.res.gold, o = applyRaid(s, raid({ loot: { metal: 300, machinery: 50, chemical: 20, gold: 7 } }));
    expect(s.res.metal).toBe(cap); expect(s.res.machinery).toBe(cap + 5000); expect(s.res.chemical).toBe(20); expect(s.res.gold).toBeGreaterThanOrEqual(gold + 7); expect(o.left).toEqual({ metal: 200, machinery: 50 });
    const had = { ...s.res }; expect(stow(s, { metal: 5 }, true)).toEqual({ metal: 5 }); expect(s.res).toEqual(had);
  });
  it('holds the price of everything the road asks for', () => {
    const silo = (hq: number) => T.economy.baseStorage + BUILDINGS.silo[hq - 1].storage; for (const l of BUILDINGS.hq.slice(1)) for (const v of Object.values(l.cost)) expect(v, `yard ${l.level}`).toBeLessThanOrEqual(silo(l.level - 1));
    for (const t of TECHS) expect(t.cost, t.alias).toBeLessThanOrEqual(silo(Math.max(1, t.labLevel)));
  });
  it('says so when the storage is too small for a price', () => { const s = newGame(0); expect(missing(s, { metal: 1e6 })).toBe('Needs a bigger Resource Silo'); s.res.metal = 0; expect(missing(s, { metal: 100 })).toBe('Not enough metal'); });
  it('pays for the yard of every gate with the silo of the level before', () => { for (const l of [5, 6, 7]) for (const v of Object.values(BUILDINGS.hq[l - 1].cost)) expect(v, `yard ${l}`).toBeLessThanOrEqual(T.economy.baseStorage + BUILDINGS.silo[l - 3].storage); });
  it('has room for a first visit once the yard is as far as the road wants it', () => { NPC_BASES.forEach((b, i) => { if (i < 7) return; for (const v of Object.values(totalLoot(baseSpec(b)))) expect(v, b.name).toBeLessThan(T.economy.baseStorage + BUILDINGS.silo[yardFor(i) - 1].storage); }); });
});
describe('rivals', () => {
  it('fight about as hard as the next base', () => {
    for (const n of [7, 13, 19]) { const done = Object.fromEntries(NPC_BASES.slice(0, n).map(b => [b.name, 1])), next = climbOf(NPC_BASES[n]), all = rivalBases(30, 5, reachOf(done)).map(b => climbOf(baseSpec(b, true))); expect(all[0]).toBeLessThan(next); expect(all[2]).toBeGreaterThan(all[0]); expect(all[2]).toBeLessThan(next * 1.15); }
  });
  it('come with more waves the further along the player is, and take a tenth', () => {
    const units = (level: number) => revengeSpec({ ...rivalBases(level, 3)[1], level }, 1).rooms[1].waves; expect(units(9).length).toBeGreaterThan(units(1).length); const s = newGame(0); s.res.metal = 1000; expect(plunder(s).metal).toBe(100);
  });
});
