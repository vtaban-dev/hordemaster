import { expect, test } from 'vitest';
import csv from '../src/data/combat_test_cases.csv?raw';
import { parseCsv } from '../src/rules/csv';
import { clampDR, mutantDR, playerDR } from '../src/rules/combat';
import { BUILDINGS, levelOf, NPC_BASES, QUESTS, SKILLS, TECHS, WEAPONS } from '../src/rules/data';
import { autoRotate, isValid, links, makeTerrain } from '../src/rules/layout';
import * as eco from '../src/rules/economy';
import { deserialize, newGame, serialize } from '../src/rules/economy';
import { itemName, POWER_IDS, POWERS, prizes, specialWeapon, stats } from '../src/rules/loot';
import { firstGuard, guide } from '../src/ui/guide';
import { approach, baseSpec, playerSpec, rivalBases } from '../src/rules/raidspec';

test('damage formula matches every row of the 2014 Attack Test sheet', () => {
  const rows = parseCsv(csv);
  expect(rows).toHaveLength(12);
  for (const r of rows) {
    const m = mutantDR(+r.mutant_meta_level, +r.player_level), p = playerDR(+r.armor_defense_rating, +r.mutant_meta_level);
    expect(m).toBeCloseTo(+r.mutant_dr, 4);
    expect(p).toBeCloseTo(+r.player_dr, 4);
    expect(Math.ceil(+r.mutant_health / (+r.weapon_damage * (1 - m)) - 1e-9)).toBe(+r.hits_to_kill_mutant);
    expect(Math.ceil(+r.player_health / (+r.mutant_damage * (1 - p)) - 1e-9)).toBe(+r.hits_to_kill_player);
  }
  expect(clampDR(1.4)).toBe(0.8);
  expect(clampDR(-0.3)).toBe(0.05);
});

test('tables load', () => {
  expect(WEAPONS).toHaveLength(42);
  expect(NPC_BASES).toHaveLength(25);
  expect(NPC_BASES.every(b => b.rooms.at(-1)!.type === 'hq')).toBe(true);
  expect(Object.values(SKILLS).every(s => s.length === 5)).toBe(true);
  expect(BUILDINGS.hq).toHaveLength(10);
  expect(levelOf(0).level).toBe(1);
  expect(levelOf(1500).level).toBe(3);
  for (const q of QUESTS) {
    if (q.type === 'raid' && q.target !== 'Drill') expect(NPC_BASES.some(b => b.name === q.target), q.name).toBe(true);
    if (q.type === 'research') expect(TECHS.some(t => t.alias === q.target), q.name).toBe(true);
  }
});

test('gates must meet, and every room must reach the pad', () => {
  const s = eco.newGame(0);
  expect(isValid(s.buildings)).toBe(true);
  const lone = { id: 99, type: 'silo' as const, q: 3, r: -3, rot: 0 };
  expect(isValid([...s.buildings, lone])).toBe(false);
  const terrain = makeTerrain(s.seed, s.buildings);
  const spots = [...terrain].filter(k => {
    const [q, r] = k.split(',').map(Number);
    return !s.buildings.some(b => b.q === q && b.r === r) && autoRotate(s.buildings, { ...lone, q, r }, terrain) !== null;
  });
  expect(spots.length).toBeGreaterThan(2);
});

test('building, producing, collecting and quests', () => {
  const s = eco.newGame(0);
  const forge = s.buildings.find(b => b.type === 'forge')!;
  eco.tick(s, 60_000);
  expect(eco.stored(forge, 60_000)).toBeCloseTo(500);
  s.quest = 1;
  const before = s.res.metal;
  eco.collect(s, forge, 60_000);
  expect(s.res.metal).toBeGreaterThan(before);
  expect(eco.questDone(s)).toBe(true);
  expect(eco.claimQuest(s)).not.toBeNull();
  expect(s.quest).toBe(2);
  // cannot pay
  s.res.metal = 0;
  expect(eco.startUpgrade(s, s.buildings.find(b => b.type === 'hq')!, 60_000)).toMatch(/Not enough/);
  // job finishes on time, once
  s.res.metal = s.res.machinery = 5000;
  expect(eco.startUpgrade(s, s.buildings.find(b => b.type === 'hq')!, 0)).toBeNull();
  eco.tick(s, 1000);
  expect(eco.levelOfType(s, 'hq')).toBe(1);
  eco.tick(s, 1e6);
  expect(eco.levelOfType(s, 'hq')).toBe(2);
});

test('a save survives a round trip and a broken save does not crash the game', () => {
  const s = eco.newGame(5);
  expect(eco.deserialize(eco.serialize(s))).toEqual(s);
  expect(eco.deserialize('{"v":1,"nope":')).toBeNull();
  expect(eco.deserialize('{"v":0}')).toBeNull();
});

test('the way in changes from base to base', () => {
  expect(NPC_BASES.slice(0, 5).map(b => approach(baseSpec(b)))).toEqual([null, 'buggy', 'gunship', 'boat', null]);
  expect(approach(playerSpec(eco.newGame(0)))).toBeNull();
});
test('the first guard is one step away at any time', () => {
  const s = eco.newGame(0); expect(firstGuard(s)).toEqual({ type: 'build', target: 'mutantlab', goal: 1 });
  s.buildings.push({ ...s.buildings[1], id: 99, type: 'mutantlab' }); expect(firstGuard(s).type).toBe('mutant');
  s.mutants.Grunt = 1; expect(firstGuard(s).type).toBe('guard'); expect(guide(s, { type: 'raid', target: 'Drill' })[0].at).toContain('guard+');
  s.buildings[1].guards.Grunt = 1; expect(guide(s, { type: 'raid', target: 'Drill' })[0].at).toContain('drill');
});

test('raid specs are connected and end at the HQ', () => {
  for (const b of [...NPC_BASES, ...rivalBases(6, 42)]) {
    const spec = baseSpec(b);
    expect(isValidSpec(spec), b.name).toBe(true);
  }
  const s = eco.newGame(0);
  const drill = playerSpec(s);
  expect(isValidSpec(drill)).toBe(true);
  expect(drill.rooms.length).toBe(s.buildings.length);
  expect(links(s.buildings[0], s.buildings).length).toBeGreaterThan(0);
});

function isValidSpec(spec: ReturnType<typeof baseSpec>) {
  const seen = new Set([0]), queue = [0];
  while (queue.length) for (const l of spec.rooms[queue.shift()!].links) if (!seen.has(l.to)) { seen.add(l.to); queue.push(l.to); }
  const cells = new Set(spec.rooms.map(r => `${r.q},${r.r}`));
  return spec.rooms[0].type === 'pad' && seen.size === spec.rooms.length && cells.size === spec.rooms.length
    && spec.rooms.filter(r => r.type === 'hq').length === 1
    && spec.rooms.every(r => r.links.every(l => spec.rooms[l.to].links.some(b => b.side === (l.side + 3) % 6)));
}

test('special guns keep their power, name and price through a save', () => {
  for (const p of POWER_IDS) { const w = specialWeapon(p, 1), s = newGame(0); expect(itemName(w)).toBe(POWERS[p].name); expect(stats(w).damage).toBeGreaterThan(0); s.weapons.push({ ...w, uid: 99 }); expect(deserialize(serialize(s))!.weapons.at(-1)!.power).toBe(p); }
});
test('every base has a machine to blow up, never in the last room or in a drill', () => {
  for (const b of [...NPC_BASES, ...rivalBases(1, 1), ...rivalBases(9, 5)]) { const rooms = baseSpec(b).rooms; expect(rooms.some(r => r.goal), b.name).toBe(true); expect(rooms.find(r => r.type === 'hq')!.goal).toBeUndefined(); }
  expect(playerSpec(newGame(0)).rooms.some(r => r.goal)).toBe(false);
});
test('job chests give the missing powers first, then newer guns', () => {
  const r = () => 0.5, all = prizes(r, [], 1, true); expect(all.map(w => w.power)).toEqual(POWER_IDS); expect(prizes(r, all.slice(0, 2), 1, false).map(w => w.power)).toEqual(['toss']);
  const later = prizes(r, all, 9, true); expect(later).toHaveLength(1); expect(stats(later[0]).meta).toBeGreaterThan(stats(all.find(w => w.power === later[0].power)!).meta);
});
test('a base from before the quests were rebalanced starts over', () => {
  const s = newGame(0); expect(deserialize(serialize(s))).toEqual(s); expect(deserialize(JSON.stringify({ ...s, v: 1 }))).toBeNull();
});


test('every base can be laid out anew any number of times', () => {
  for (const b of NPC_BASES) for (let roll = 0; roll < 400; roll++) { const at = baseSpec(b, false, roll, roll % 3).rooms.map(r => `${r.q},${r.r}`); expect(new Set(at).size).toBe(at.length); }
});
