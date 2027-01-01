import { describe, expect, it } from 'vitest';
import { NPC_BASES } from '../src/rules/data';
import { grant, newGame, researchSkill, startUpgrade, tick, upgradeGun, upgradePart } from '../src/rules/economy';
import { jobFacts, progress, setOut } from '../src/rules/facts';
import { baseSpec } from '../src/rules/raidspec';

describe('The game in words for the reports', () => {
  it('tells a first attack, another try and a base raided again apart', () => {
    const s = newGame(0), b = NPC_BASES[0], go = () => setOut(s, baseSpec(b, false, 1));
    expect(go()).toMatchObject({ mode: 'base', base: 'Miners 1', base_number: 1, reason: 'first', attempt: 1, wins_before: 0 });
    expect(go()).toMatchObject({ reason: 'retry', attempt: 2, upgraded_since: false });
    s.weapons.find(w => w.uid === s.equipped[0])!.level = 5; expect(go()).toMatchObject({ reason: 'retry', attempt: 3, upgraded_since: true });
    s.cleared[b.name] = 1; expect(go()).toMatchObject({ reason: 'replay', attempt: 4, wins_before: 1, upgraded_since: false });
  });
  it('names what a job works on and the level it leads to, before and after', () => {
    const s = newGame(0); grant(s, { metal: 1e6, machinery: 1e6, chemical: 1e6, mineral: 1e6 }); for (const b of s.buildings) if (b.type !== 'hq' && b.type !== 'pad') b.level = 3;
    const hq = s.buildings.find(b => b.type === 'hq')!, run = (no: string | null) => { expect(no).toBeNull(); const j = Object.values(s.jobs)[0], before = jobFacts(s, j); tick(s, 1e12); expect(jobFacts(s, j, true)).toEqual(before); return before; };
    expect(run(startUpgrade(s, hq, 0))).toEqual({ type: 'building', item: 'hq', to_level: 2 });
    const gun = s.weapons[0]; expect(run(upgradeGun(s, gun.uid, 0))).toEqual({ type: 'gun', item: gun.alias, to_level: 2 });
    const part = s.parts[0]; expect(run(upgradePart(s, part.uid, 0))).toEqual({ type: 'armor', item: `${part.suit} ${part.slot}`, to_level: 2 });
    const p = progress(s); expect(p).toMatchObject({ yard: 2, bases: 0, last_base: 'none' }); expect(p.armor_levels).toBeGreaterThan(4); const had = s.skills.grenade ?? 0; expect(run(researchSkill(s, 'grenade', 0))).toEqual({ type: 'skill', item: 'grenade', to_level: had + 1 });
  });
});
