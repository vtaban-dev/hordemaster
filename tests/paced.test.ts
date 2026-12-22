import { describe, expect, it } from 'vitest';
import { NPC_BASES } from '../src/rules/data';
import { baseSpec } from '../src/rules/raidspec';

describe('a base with ups and downs', () => {
  const spec = (name: string) => baseSpec(NPC_BASES.find(b => b.name === name)!);
  it('goes from patrol to finale with one locked fight on the way', () => {
    const r = spec('Miners 2').rooms; expect(r.map(x => x.mood ?? x.type)).toEqual(['pad', 'patrol', 'forge', 'quiet', 'yard', 'hq']);
    expect(r.filter(x => x.goal).map(x => x.type)).toEqual(['forge']); expect(r[3].waves).toEqual([]); expect(r[1].waves.flat().reduce((n, u) => n + u.count, 0)).toBeLessThanOrEqual(4);
    r.slice(1).forEach((x, i) => expect(x.links.some(l => l.to === i)).toBe(true));
  });
  it('leaves every other base as it was', () => { for (const b of NPC_BASES) if (b.name !== 'Miners 2') { const r = baseSpec(b).rooms; expect(r.some(x => x.mood)).toBe(false); expect(r.map(x => !!x.goal)).toEqual(r.map((x, i) => i % 2 === 1 && x.type !== 'hq')); } });
});
