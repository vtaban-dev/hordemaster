import { describe, expect, it } from 'vitest';
import { Pace, STEPS } from '../src/gfx/pace';
/** Plays `seconds` with a machine whose frame time depends on the step. */
const play = (p: Pace, seconds: number, cost: (step: number) => number) => { for (let t = 0; t < seconds;) { const dt = cost(p.step); p.frame(dt); t += dt; } return p.step; };
describe('picture quality', () => {
  it('stays best on a machine that keeps up', () => expect(play(new Pace(), 120, () => 1 / 60)).toBe(0));
  it('ignores a single hitch', () => { const p = new Pace(); play(p, 5, () => 1 / 60); p.frame(3); expect(play(p, 5, () => 1 / 60)).toBe(0); });
  it('drops in a slow stretch and comes all the way back', () => { const p = new Pace(); expect(play(p, 12, () => 1 / 22)).toBe(STEPS.length - 1); expect(play(p, 60, () => 1 / 60)).toBe(0); });
  it('is content with 30 frames where only 30 are asked for', () => { const p = new Pace(); for (let i = 0; i < 1800; i++) p.frame(1 / 30, 30); expect(p.step).toBe(0); for (let i = 0; i < 300; i++) p.frame(1 / 15, 30); expect(p.step).toBeGreaterThan(1); });
  it('stays sharp when the browser holds 30 frames', () => { const p = new Pace(); play(p, 20, () => 1 / 30); expect(play(p, 60, () => 1 / 30)).toBe(0); });
  it('settles where a weak machine keeps up, trying higher ever less often', () => { const p = new Pace(), slow = (s: number) => s < 3 ? 1 / 35 : 1 / 60; play(p, 120, slow); let up = 0; for (let t = 0, was = p.step; t < 240;) { const dt = slow(p.step); p.frame(dt); t += dt; if (p.step < was) up++; was = p.step; } expect(up).toBeLessThanOrEqual(5); });
});
