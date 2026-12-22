import { describe, expect, it } from 'vitest';
import { NPC_BASES } from '../src/rules/data';
import { applyRaid, newGame, plunder, starsOf, STAR_GOLD, type RaidResult } from '../src/rules/economy';
import { revengeSpec, rivalBases } from '../src/rules/raidspec';

const raid = (o: Partial<RaidResult>): RaidResult => ({ name: NPC_BASES[0].name, win: true, drill: false, rival: false, xp: 0, loot: {}, weapons: [], kills: 0, headshots: 0, streak: 0, seconds: 999, rooms: 2, deaths: 1, ...o });

describe('stars', () => {
  it('pays each star once and keeps what was won', () => {
    const s = newGame(0), gold = s.res.gold;
    applyRaid(s, raid({})); expect(starsOf(s, NPC_BASES[0].name)).toBe(1); expect(s.res.gold).toBe(gold + STAR_GOLD);
    const o = applyRaid(s, raid({ deaths: 0, seconds: 20 })); expect(o.stars).toEqual({ now: 7, fresh: 6 }); expect(o.parts.some(p => p.rarity >= 2)).toBe(true);
    applyRaid(s, raid({})); expect(starsOf(s, NPC_BASES[0].name)).toBe(7); expect(s.res.gold).toBe(gold + 3 * STAR_GOLD);
  });
  it('counts a base cleared before stars existed as one star', () => { const s = newGame(0); s.cleared[NPC_BASES[0].name] = 2; expect(starsOf(s, NPC_BASES[0].name)).toBe(1); expect(applyRaid(s, raid({})).stars!.fresh).toBe(0); });
  it('earns nothing for a lost raid', () => { const s = newGame(0); applyRaid(s, raid({ win: false, deaths: 0, seconds: 5 })); expect(starsOf(s, NPC_BASES[0].name)).toBe(0); });
});

describe('revenge', () => {
  it('follows a beaten rival, and ends with the defence', () => {
    const s = newGame(0), rival = rivalBases(1, s.rivalSeed)[0]; applyRaid(s, raid({ name: rival.name, rival: true })); expect(s.revenge!.name).toBe(rival.name);
    const spec = revengeSpec(s.revenge!, s.seed); expect(spec.rooms[1].waves.length).toBeGreaterThanOrEqual(3);
    applyRaid(s, raid({ name: rival.name, defend: true })); expect(s.revenge).toBeUndefined(); expect(s.cleared[rival.name]).toBe(1);
  });
  it('costs a tenth of the stock when lost, never gold', () => {
    const s = newGame(0); s.res.metal = 1000; s.revenge = rivalBases(1, 1)[0]; const gold = s.res.gold, o = applyRaid(s, raid({ name: 'x', win: false, defend: true }));
    expect(o.lost!.metal).toBe(100); expect(s.res.metal).toBe(900); expect(s.res.gold).toBe(gold); expect(plunder(s).metal).toBe(90);
  });
});
