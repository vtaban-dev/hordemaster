import { describe, expect, it } from 'vitest';
import { BUTTONS, curve, SKILL_CAPS, way } from '../src/pad';
import { SKILL_IDS } from '../src/rules/data';
import { ahead, type Box } from '../src/ui/steer';

describe('controller', () => {
  it('rests in the middle, reaches full speed at the rim, and never goes past it', () => {
    expect(curve(0.08, -0.09)).toEqual({ x: 0, y: 0 }); const full = curve(1, 1, 1.9); expect(Math.hypot(full.x, full.y)).toBeCloseTo(1); expect(curve(0, -1).y).toBeCloseTo(-1);
    let last = 0; for (let x = 0.14; x <= 1; x += 0.02) { const now = curve(x, 0, 1.9).x; expect(now).toBeGreaterThan(last - 1e-9); last = now; }
  });
  it('knows the four ways of a stick', () => { expect([way(0.9, 0.2), way(-0.8, 0), way(0.1, 0.9), way(0, -0.7), way(0.3, 0.3)]).toEqual(['right', 'left', 'down', 'up', null]); });
  it('has a button for every skill, and no two alike', () => { const all = SKILL_IDS.map(id => SKILL_CAPS[id]); for (const c of all) expect(c.every(b => BUTTONS.includes(b))).toBe(true); expect(new Set(all.map(String)).size).toBe(all.length); });
  it('steps to what lies straight ahead, and back again', () => {
    const at = (x: number, y: number): Box => ({ left: x, right: x + 90, top: y, bottom: y + 60 }), grid = [0, 1, 2].flatMap(r => [0, 1, 2].map(c => ({ of: `${c}${r}`, box: at(c * 100, r * 70) }))), from = (id: string, go: 'left' | 'right' | 'up' | 'down') => ahead(grid.find(g => g.of === id)!.box, grid.filter(g => g.of !== id), go);
    expect(from('11', 'left')).toBe('01'); expect(from('11', 'right')).toBe('21'); expect(from('11', 'up')).toBe('10'); expect(from('11', 'down')).toBe('12'); expect(from('00', 'left')).toBeNull(); expect(from('22', 'down')).toBeNull();
  });
});
