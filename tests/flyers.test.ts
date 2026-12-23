import { describe, expect, it } from 'vitest';
import { BOSSES } from '../src/rules/bosses';
import { isFlyer, NPC_BASES, T } from '../src/rules/data';
import { baseSpec, flyerOf, rivalBases, revengeSpec, type RaidSpec } from '../src/rules/raidspec';

const flyers = (s: RaidSpec) => s.rooms.map(r => r.waves.map(w => w.filter(u => isFlyer(u.role)))), total = (s: RaidSpec) => flyers(s).flat(2).reduce((n, u) => n + u.count, 0);
describe('what flies', () => {
  it('stays away from the first two bases, comes alone in the third and is everywhere after it', () => { expect(NPC_BASES.slice(0, 2).map(b => total(baseSpec(b)))).toEqual([0, 0]); expect(total(baseSpec(NPC_BASES[2]))).toBe(1); for (const b of NPC_BASES.slice(3)) expect(total(baseSpec(b))).toBeGreaterThan(0); });
  it('belongs to the gang of the base', () => { for (const b of NPC_BASES) for (const u of flyers(baseSpec(b)).flat(2)) expect(u.role).toBe(flyerOf(b.faction, b.name)); });
  it('never waits on a patrol, and never more than three at once', () => { for (const b of NPC_BASES) { const s = baseSpec(b); flyers(s).forEach((waves, i) => { for (const w of waves) { if (s.rooms[i].mood) expect(w).toHaveLength(0); for (const u of w) { expect(u.count).toBeGreaterThan(0); expect(u.count).toBeLessThanOrEqual(T.mutants.fly.most); } } }); } });
  it('leaves the base of the player alone', () => { for (const b of rivalBases(12, 4)) expect(total(revengeSpec(b, 1))).toBe(0); });
  it('gives each of the three big bosses a trick above the ground, with time to answer it', () => { expect(new Set(Object.values(BOSSES).map(b => b.air))).toEqual(new Set(['cage', 'lift', 'coils'])); const F = T.mutants.fly, dodge = T.player.dodgeTime; for (const k of ['Canary', 'Intern', 'Jelly'] as const) expect(F[k].warn).toBeGreaterThan(dodge); expect(F.pause).toBeGreaterThan(1); });
});
