import { expect, test } from 'vitest';
import { type Effect, EFFECTS } from '../src/sound/effects';
import { seeded } from '../src/sound/dsp';

test('every effect is audible, never clips and ends quietly', () => {
  for (const [name, e] of Object.entries(EFFECTS) as [string, Effect][]) for (const c of [e.make(seeded(1), 0)]) for (const s of [c.l, c.r]) {
    let top = 0; for (const v of s) { if (!Number.isFinite(v)) throw new Error(`${name} has a broken sample`); top = Math.max(top, Math.abs(v)); }
    expect(top, name).toBeGreaterThan(0.2); expect(top, name).toBeLessThanOrEqual(1); expect(Math.abs(s[s.length - 1]), name).toBeLessThan(0.01);
  }
});
