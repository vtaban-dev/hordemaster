import { expect, test } from 'vitest';
import { gearOf, markOf, MAX_PART_LEVEL, PART_SLOTS, partStats, partUpgrade, type ArmorPart } from '../src/rules/armor';
import { ARMORS, ARMOR_MARKS } from '../src/rules/data';
import * as eco from '../src/rules/economy';

const set = (suit: string, level = 1): ArmorPart[] => PART_SLOTS.map((slot, uid) => ({ uid, slot, suit, level, rarity: 0 }));

test('a full set is worth its suit in the sheet, at every mark', () => {
  expect(ARMORS).toHaveLength(7);
  for (const a of ARMORS) {
    [1, 5, 9].forEach((level, i) => expect(gearOf(set(a.alias, level)).defense, `${a.alias} ${level}`).toBeCloseTo(ARMOR_MARKS[a.alias][i]));
    const g = gearOf(set(a.alias));
    expect(g.healthBonus).toBeCloseTo(a.healthBonus);
    expect(g.weaponSlots).toBe(Math.min(4, a.weaponSlots + 1));
  }
  expect([1, 4, 5, 8, 9].map(markOf)).toEqual([1, 1, 2, 2, 3]);
});

test('every level is better and dearer', () => {
  for (const a of ARMORS) for (const p of set(a.alias)) for (let level = 1; level < MAX_PART_LEVEL; level++) {
    expect(partStats({ ...p, level: level + 1 }).defense).toBeGreaterThan(partStats({ ...p, level }).defense);
    expect(gearOf([{ ...p, level: level + 1 }]).healthBonus).toBeGreaterThan(gearOf([{ ...p, level }]).healthBonus);
    expect(partUpgrade({ ...p, level: level + 1 }).cost).toBeGreaterThan(partUpgrade({ ...p, level }).cost);
  }
});

test('making, wearing, upgrading and scrapping a piece', () => {
  const s = eco.newGame(0), chest = eco.wornPart(s, 'chest'), before = eco.gear(s).defense;
  s.res.machinery = 5000;
  expect(eco.upgradePart(s, chest.uid, 0)).toBeNull();
  expect(s.res.machinery).toBe(5000 - 360);
  expect(eco.upgradePart(s, s.worn.legs, 0)).toMatch(/Busy/);
  eco.tick(s, 1e7);
  expect(chest.level).toBe(2);
  expect(eco.gear(s).defense).toBeGreaterThan(before);
  expect(eco.upgradePart(s, chest.uid, 0)).toMatch(/Workshop level 2/);
  expect(eco.scrapPart(s, chest.uid)).toMatch(/Take it off/);
  // made in the workshop once its tech is known
  expect(eco.produce(s, 'BalancedProtection_Mk1:helmet', 0)).toBe('Owned');
  expect(eco.produce(s, 'Restoration_Mk1:helmet', 0)).toMatch(/Ceramic Plating/);
  s.techs.push('Research_B'); s.xp = 5000; s.res.machinery = 5000;
  const old = s.worn.helmet;
  expect(eco.produce(s, 'Restoration_Mk1:helmet', 0)).toBeNull();
  eco.tick(s, 1e7);
  const made = s.parts.at(-1)!, health = eco.maxHealth(s);
  expect(made).toMatchObject({ slot: 'helmet', suit: 'Restoration_Mk1', level: 1 });
  expect(eco.wear(s, made.uid)).toBeNull();
  expect(eco.maxHealth(s)).toBeGreaterThan(health);
  expect(eco.lookOf(s)).toMatchObject({ helmet: { suit: 'Restoration_Mk1', level: 1 }, chest: { suit: 'BalancedProtection_Mk1' } });
  const bank = s.res.machinery;
  expect(eco.scrapPart(s, old)).toBeNull();
  expect(s.res.machinery).toBeGreaterThan(bank);
});

test('a chestplate with fewer holsters puts the extra weapon away', () => {
  const s = eco.newGame(0);
  s.parts.push({ uid: 900, slot: 'chest', suit: 'KineticAttack_Mk1', level: 1, rarity: 0 });
  const old = s.worn.chest;
  eco.wear(s, 900);
  expect(eco.weaponSlots(s)).toBe(4);
  expect(eco.equip(s, 3, 10)).toBeNull();
  eco.wear(s, old);
  expect(s.equipped[3]).toBeNull();
  expect(s.equipped.some(x => x !== null)).toBe(true);
});

test('raids bring pieces home and never lose one', () => {
  const s = eco.newGame(0), raid = (name: string, win = true) => eco.applyRaid(s, { name, win, drill: false, rival: false, xp: 100, loot: {}, weapons: [], kills: 0, headshots: 0, streak: 0, deaths: 1, seconds: 1, rooms: 1 });
  const first = raid('Miners 1');
  expect(first.parts).toHaveLength(1);
  expect(first.parts[0].rarity).toBeGreaterThan(0);
  expect(raid('Miners 2', false).parts).toHaveLength(0);
  let found = 0; for (let i = 0; i < 200; i++) { const o = raid('Miners 1'); found += o.parts.length + o.scrapped; }
  expect(found).toBeGreaterThan(40); expect(found).toBeLessThan(120);
  expect(s.parts.length).toBe(eco.partBag(s));
  expect(new Set([...s.parts.map(p => p.uid), ...s.weapons.map(w => w.uid)]).size).toBe(s.parts.length + s.weapons.length);
});

test('a save with whole suits becomes a save with pieces', () => {
  const { parts, worn, ...rest } = eco.newGame(0);
  const s = eco.deserialize(JSON.stringify({ ...rest, nextId: 50, armors: ['BalancedProtection_Mk1', 'Restoration_Mk1'], armor: 'Restoration_Mk1' }))!;
  expect(parts).toHaveLength(4); expect(worn.chest).toBeGreaterThan(0);
  expect(s.parts).toHaveLength(8);
  expect(s.nextId).toBe(58);
  expect(eco.gear(s).defense).toBeCloseTo(12.6);
  expect('armor' in s).toBe(false);
  expect(eco.deserialize(eco.serialize(s))).toEqual(s);
});
