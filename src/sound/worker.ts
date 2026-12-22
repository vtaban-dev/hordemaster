import { type Clip, type Rnd, seeded } from './dsp';
import { type Effect, EFFECTS, LOOPS } from './effects';
import { SONGS } from './score';

/** Renders every sound once, off the main thread. Short effects go first: they are needed first. */
export type Rendered = { kind: 'effect'; name: string; takes: Clip[]; gain: number; wet: number } | { kind: 'loop'; name: string; clip: Clip };
const post = (m: Rendered) => { const clips = m.kind === 'effect' ? m.takes : [m.clip]; (self as unknown as { postMessage(m: Rendered, t: Transferable[]): void }).postMessage(m, clips.flatMap(c => [c.l.buffer, c.r.buffer])); };
const plain = (c: Clip): Clip => ({ l: c.l, r: c.r });
let seed = 7; const rnd = (): Rnd => seeded(seed += 101);
for (const [name, e] of Object.entries(EFFECTS) as [string, Effect][]) post({ kind: 'effect', name, gain: e.gain, wet: e.wet ?? 0, takes: Array.from({ length: e.takes ?? 1 }, (_, i) => plain(e.make(rnd(), i))) });
for (const [name, make] of Object.entries(LOOPS)) post({ kind: 'loop', name, clip: plain(make(rnd())) });
for (const make of Object.values(SONGS)) for (const [name, clip] of Object.entries(make(rnd()))) post({ kind: 'loop', name, clip: plain(clip) });
