import { describe, expect, it } from 'vitest';
import { NPC_BASES } from '../src/rules/data';
import { boxSolid, cylSolid, NavGrid, stride } from '../src/raid/world';
import { maze } from '../src/rules/maze';
import { rng } from '../src/rules/rng';
import { baseSpec, rivalBases } from '../src/rules/raidspec';

describe('a base with ups and downs', () => {
  const spec = (name: string) => baseSpec(NPC_BASES.find(b => b.name === name)!);
  it('goes from corridors to finale with one locked fight on the way', () => {
    const r = spec('Miners 2').rooms; expect(r.map(x => x.mood ?? x.type)).toEqual(['pad', 'maze', 'forge', 'quiet', 'yard', 'hq']);
    expect(r.filter(x => x.goal).map(x => x.type)).toEqual(['forge']); expect(r[3].waves).toEqual([]); expect(r[1].waves.flat().reduce((n, u) => n + u.count, 0)).toBeLessThanOrEqual(5);
    r.slice(1).forEach((x, i) => expect(x.links.some(l => l.to === i)).toBe(true));
  });
  it('has corridors that lead from any gate to any other', () => {
    for (let i = 0; i < 60; i++) for (const to of [1, 2, 3]) for (const shape of ['winding', 'ring', 'dens'] as const) { const m = maze(rng(i), 0, to, shape); expect(m.cells).toHaveLength(19); expect(m.cells.every(c => c.far >= 0)).toBe(true); expect(m.way, shape).toBeGreaterThanOrEqual({ winding: 7, ring: 2, dens: 3 }[shape]); }
  });
  it('finds a way through a wide open floor in no time', () => {
    const nav = new NavGrid(0, 0, [], 17, 0.55, 0.5), t = performance.now(); for (let i = 0; i < 50; i++) expect(nav.path(-13, -i / 10, 13, i / 9).length).toBeGreaterThan(20); expect(performance.now() - t).toBeLessThan(1500);
  });
  it('stops a dodge at a partition, however slow the frames are', () => { for (let a = -1.2; a <= 1.2; a += 0.1) { const wall = [boxSolid(0, 0, 0, 40, 0.3, 4)], p = { x: 0, z: 2 }; for (let i = 0; i < 30; i++) stride(p, Math.sin(a) * 0.95, -Math.cos(a) * 0.95, 0.42, wall); expect(p.z).toBeGreaterThan(0.7); } });
  it('gives no way into a pocket', () => { const ring = Array.from({ length: 12 }, (_, i) => cylSolid(Math.cos(i * Math.PI / 6) * 2, Math.sin(i * Math.PI / 6) * 2, 0.6, 2)), nav = new NavGrid(0, 0, ring, 17, 0.55, 0.5); expect(nav.free(0, 0)).toBe(false); expect(nav.free(8, 0)).toBe(true); });
  it('gives every base the same rhythm: corridors, then the first fight, and a breather before the last', () => {
    for (const b of [...NPC_BASES, ...Array.from({ length: 200 }, (_, i) => rivalBases(1 + i % 12, i)).flat()]) {
      const r = baseSpec(b, !NPC_BASES.includes(b)).rooms, moods = r.map(x => x.mood); const first = moods.indexOf(undefined, 1); expect(moods[1], b.name).toBe('maze'); expect(first, b.name).toBeLessThanOrEqual(3); expect(r[first].goal, b.name).toBe('overload');
      if (b !== NPC_BASES[0] && b.name !== 'Miners 2') expect(moods.at(-2), b.name).toBe('quiet'); expect(r.at(-1)!.type).toBe('hq'); expect(r.at(-1)!.goal).toBeUndefined(); expect(r.length).toBeLessThanOrEqual(12);
      expect(new Set(r.map(x => `${x.q},${x.r}`)).size, b.name).toBe(r.length); if (b.name !== 'Miners 2') expect(r.filter(x => !x.mood && x.type !== 'pad').map(x => x.waves.length)).toEqual(b.rooms.filter(x => !x.mood).map(x => x.waves.length));
    }
  });
});
