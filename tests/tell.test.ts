import { describe, expect, it } from 'vitest';
import { died, errorName, machine, visitId } from '../src/tell';

describe('What the game tells its makers', () => {
  it('knows a phone, a tablet and a computer', () => {
    const kind = (ua: string, fingers: number, w: number, h: number) => { const m = machine(ua, fingers, w, h); return `${m.$device_type} ${m.$os} ${m.$browser}`; };
    expect(kind('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Version/19.0 Mobile/15E148 Safari/604.1', 5, 390, 844)).toBe('Mobile iOS Safari');
    expect(kind('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/19.0 Safari/605.1.15', 5, 820, 1180)).toBe('Tablet iOS Safari');
    expect(kind('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/143.0.0.0 Safari/537.36', 0, 1512, 982)).toBe('Desktop Mac OS X Chrome');
    expect(kind('Mozilla/5.0 (Linux; Android 10; K) Chrome/143.0.0.0 Mobile Safari/537.36', 5, 412, 915)).toBe('Mobile Android Chrome');
    expect(kind('Mozilla/5.0 (Linux; Android 10; K) Chrome/143.0.0.0 Safari/537.36', 5, 800, 1280)).toBe('Tablet Android Chrome');
    expect(kind('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0', 10, 1920, 1080)).toBe('Desktop Windows Microsoft Edge');
  });
  it('numbers a visit by its time', () => { const id = visitId(1_700_000_000_000); expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/); expect(parseInt(id.replaceAll('-', '').slice(0, 12), 16)).toBe(1_700_000_000_000); });
  it('names our own errors and where they happened', () => {
    const home = 'https://a.io', stack = 'TypeError: x\n    at f (https://a.io/game/assets/index-Ab1_.js:3:4567)';
    expect(errorName({ message: 'x is  not a function', stack }, home)).toBe('x is not a function @ index-Ab1_.js:3:4567');
    expect(errorName({ message: 'failed https://a.io/?who=me now', stack: '' }, home, 'https://a.io/m.js:1:2')).toBe('failed now @ m.js:1:2');
  });
  it('leaves out what is not ours', () => {
    expect(errorName({ message: 'boom', stack: 'at chrome-extension://abc/x.js:1:1' }, 'https://a.io')).toBeNull(); expect(errorName({ message: 'Script error.' }, 'https://a.io', ':0:0')).toBeNull(); expect(errorName(null, 'https://a.io')).toBeNull();
  });
  it('tells a page that died from one still open in another tab', () => {
    const m = { tab: 'a', at: 1000, where: 'raid 07' }; expect(died(null, 'a', 0)).toBe(false); expect(died(m, 'a', 2000)).toBe(true); expect(died(m, 'b', 2000)).toBe(false); expect(died(m, 'b', 90_000)).toBe(true);
  });
});
