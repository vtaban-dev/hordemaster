import { expect, test } from 'vitest';
import { boxSolid, cylSolid, NavGrid, outline, pushOut, rayWorld } from '../src/raid/world';

test('a machine that narrows upwards stops only the bullets that touch it', () => {
  const s = [{ ...cylSolid(0, 0, 3.4, 9), rings: outline([0, 3.6], [1.2, 2.5], [5, 2.5]) }], shot = (x: number, y: number) => rayWorld({ x, y, z: -10 }, { x: 0, y: 0, z: 1 }, 40, s);
  expect(shot(3, 1.5)).toBe(40); expect(shot(3, 0.3)).toBeLessThan(10); expect(shot(0, 1.5)).toBeCloseTo(7.5); expect(shot(0, 6)).toBe(40);
  const p = { x: 3.5, z: 0 }; pushOut(p, 0.4, s); expect(p.x).toBeCloseTo(3.8); // the feet still go round the foot of it
});
test('rays from every side meet a ring where its edge is', () => {
  const s = [{ ...cylSolid(5, -3, 2, 4), rings: outline([0, 2], [4, 2]) }], plain = [cylSolid(5, -3, 2, 4)];
  for (let i = 0; i < 200; i++) { const a = i * 0.7, o = { x: 5 + Math.cos(a) * 9, y: 0.2 + i % 7 * 0.6, z: -3 + Math.sin(a) * 9 }, b = a + Math.PI + (i % 9 - 4) * 0.07, y = (i % 5 - 2) * 0.1, l = Math.hypot(1, y), d = { x: Math.cos(b) / l, y: y / l, z: Math.sin(b) / l }; expect(rayWorld(o, d, 30, s)).toBeCloseTo(rayWorld(o, d, 30, plain), 5); }
  expect(rayWorld({ x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, 30, [boxSolid(4, 0, 0, 1, 1, 2, 1.2)])).toBe(30);
});
test('somebody pressed against a thin wall is led round it, not through it', () => {
  const wall = boxSolid(0, 0, 0, 0.15, 5, 3), nav = new NavGrid(0, 0, [wall], 17, 0.55, 0.5);
  for (const x of [-0.56, -0.4, 0.4, 0.56]) for (const z of [-3, -1.3, 0, 2.2]) expect(Math.sign(nav.path(x, z, -x * 20, z)[0].x)).toBe(Math.sign(x));
});
