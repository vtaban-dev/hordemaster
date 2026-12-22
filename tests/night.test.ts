import { describe, expect, it } from 'vitest';
import { applyRaid, clockIn, newGame, nightLeft, type RaidResult } from '../src/rules/economy';
import { BOSS_EVERY, dayOf, LAST_WAVE, nightGold, nightSpec, nightWaves, PRIZE_WAVE, ruleOf, RULES, tonight } from '../src/rules/night';

const night = (day: number) => ({ day, rule: ruleOf(day) });
const result = (day: number, survived: number): RaidResult => ({ name: 'Night Shift', win: false, drill: false, rival: false, xp: 50, loot: {}, weapons: [], kills: 20, headshots: 3, streak: 4, seconds: 300, rooms: 0, deaths: 1, night: { day, survived, wave: survived + 1 } });

describe('Night Shift', () => {
  it('is the same night for everybody and another one tomorrow', () => {
    expect(nightSpec(night(20000))).toEqual(nightSpec(night(20000))); expect(nightWaves(night(20001))).not.toEqual(nightWaves(night(20000)));
    expect(new Set(RULES.map((_, i) => ruleOf(20000 + i).id)).size).toBe(RULES.length);
  });
  it('turns over at local midnight', () => {
    const late = new Date(2026, 11, 22, 23, 59).getTime(); expect(dayOf(late + 2 * 60000)).toBe(dayOf(late) + 1); expect(dayOf(new Date(2026, 11, 22, 0, 1).getTime())).toBe(dayOf(late)); expect(tonight(late).day).toBe(dayOf(late));
  });
  it('brings a boss every fifth wave and grows', () => {
    const w = nightWaves(night(20002)), size = (i: number) => w[i].reduce((n, u) => n + u.count, 0); expect(w).toHaveLength(LAST_WAVE);
    w.forEach((units, i) => { expect(units.some(u => u.role === 'Boss')).toBe((i + 1) % BOSS_EVERY === 0); expect(units.every(u => u.count > 0 && u.level >= 1 && u.level <= 5)).toBe(true); }); expect(size(11)).toBeGreaterThan(size(0) * 2);
  });
  it('counts once a day, and only from the first finished wave on', () => {
    const s = newGame(0), gold = s.res.gold; expect(applyRaid(s, result(100, 0)).night?.gold).toBe(0); expect(s.res.gold).toBe(gold); expect(nightLeft(s, 100)).toBe(true);
    clockIn(s, 100); expect(nightLeft(s, 100)).toBe(false); expect(applyRaid(s, result(100, 4)).night).toEqual({ gold: nightGold(4, 1), row: 1, record: true }); expect(s.res.gold).toBe(gold + nightGold(4, 1)); expect(nightLeft(s, 101)).toBe(true); expect(s.cleared).toEqual({});
  });
  it('pays more for nights in a row and starts over after a gap', () => {
    const s = newGame(0); for (const d of [10, 11, 12]) { clockIn(s, d); applyRaid(s, result(d, 3)); } expect(s.night!.row).toBe(3); expect(nightGold(3, 3)).toBeGreaterThan(nightGold(3, 1)); clockIn(s, 14); expect(applyRaid(s, result(14, 2)).night).toMatchObject({ row: 1, record: false }); expect(s.night!.best).toBe(4);
  });
  it('gives a rare part for ten waves', () => { const s = newGame(0), o = applyRaid(s, result(5, PRIZE_WAVE)); expect(o.parts).toHaveLength(1); expect(o.parts[0].rarity).toBeGreaterThanOrEqual(2); });
});
