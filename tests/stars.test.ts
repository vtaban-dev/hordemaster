import { describe, expect, it } from 'vitest';
import { NPC_BASES, T } from '../src/rules/data';
import { applyRaid, newGame, plunder, starsOf, type RaidResult } from '../src/rules/economy';
import { revengeSpec, rivalBases } from '../src/rules/raidspec';

const raid = (o: Partial<RaidResult>): RaidResult => ({ name: NPC_BASES[0].name, win: true, drill: false, rival: false, xp: 0, loot: {}, weapons: [], kills: 0, headshots: 0, streak: 0, seconds: 999, rooms: 2, deaths: 1, ...o });

describe('stars', () => {
  it('gives a star for every win up to three, and gold for every goal once', () => {
    const s = newGame(0), gold = s.res.gold;
    expect(applyRaid(s, raid({})).stars).toEqual({ now: 1, fresh: true }); expect(s.res.gold).toBe(gold);
    const o = applyRaid(s, raid({ deaths: 0, seconds: 20 })); expect(o.stars!.now).toBe(2); expect(o.goals).toEqual({ now: 3, fresh: 3 });
    const third = applyRaid(s, raid({ deaths: 0 })); expect(third.stars).toEqual({ now: 3, fresh: true }); expect(third.parts.some(p => p.rarity >= 2)).toBe(true); expect(s.res.gold).toBe(gold + 2 * T.economy.goldPerGoal); expect(applyRaid(s, raid({})).stars).toEqual({ now: 3, fresh: false });
  });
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
