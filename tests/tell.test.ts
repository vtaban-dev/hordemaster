import { describe, expect, it } from 'vitest';
import { address, died, errorName } from '../src/tell';

describe('What the game tells its makers', () => {
  it('sends a name and a screen, and nothing else', () => {
    const u = new URL(address('horde', 'base 07 won', '390,844,3')); expect(u.origin + u.pathname).toBe('https://horde.goatcounter.com/count'); expect([...u.searchParams.keys()].sort()).toEqual(['e', 'p', 'rnd', 's']); expect(u.searchParams.get('p')).toBe('base 07 won');
  });
  it('names our own errors and where they happened', () => {
    const home = 'https://a.io', stack = 'TypeError: x\n    at f (https://a.io/game/assets/index-Ab1_.js:3:4567)';
    expect(errorName({ message: 'x is  not a function', stack }, home)).toBe('error x is not a function @ index-Ab1_.js:3:4567');
    expect(errorName({ message: 'failed https://a.io/?who=me now', stack: '' }, home, 'https://a.io/m.js:1:2')).toBe('error failed now @ m.js:1:2');
  });
  it('leaves out what is not ours', () => {
    expect(errorName({ message: 'boom', stack: 'at chrome-extension://abc/x.js:1:1' }, 'https://a.io')).toBeNull(); expect(errorName({ message: 'Script error.' }, 'https://a.io', ':0:0')).toBeNull(); expect(errorName(null, 'https://a.io')).toBeNull();
  });
  it('tells a page that died from one still open in another tab', () => {
    const m = { tab: 'a', at: 1000, where: 'raid 07' }; expect(died(null, 'a', 0)).toBe(false); expect(died(m, 'a', 2000)).toBe(true); expect(died(m, 'b', 2000)).toBe(false); expect(died(m, 'b', 90_000)).toBe(true);
  });
});
