import { add, type Clip, decay, drive, filter, glide, metal, noise, norm, pluck, ring, type Rnd, saw, shape, sig, type Sig, SR, Tape } from './dsp';
import { chord } from './effects';

/** The music, played by the game itself: a stomping desert riff for raids and a slow one for the base. All in E minor. */
const E1 = 41.203, note = (semi: number, octave = 0) => E1 * Math.pow(2, octave + semi / 12);

const kick = (rnd: Rnd) => norm(drive(add(decay(glide(0.5, 165, 44, 0.03), 0.13, 0.001), decay(filter(noise(0.02, rnd), 'high', 2000), 0.003), 0, 0.35), 1.8));
const snare = (rnd: Rnd) => { const s = sig(0.5); add(s, norm(decay(filter(filter(noise(0.45, rnd), 'high', 700), 'peak', 1900, 0.8, 1900, 1, 6), 0.075)), 0, 0.8); add(s, ring(0.3, [[186, 0.8, 0.06], [331, 0.5, 0.04]], rnd)); return norm(drive(norm(s), 2)); };
const hat = (rnd: Rnd, open = false) => norm(decay(filter(noise(open ? 0.35 : 0.07, rnd), 'high', 7200), open ? 0.09 : 0.016));
const shaker = (rnd: Rnd) => norm(shape(filter(noise(0.09, rnd), 'band', 5600, 0.8), [0, 0], [0.03, 1], [0.09, 0]));
const stomp = (rnd: Rnd) => { const s = sig(0.6); add(s, decay(glide(0.5, 105, 38, 0.05), 0.12, 0.002)); add(s, norm(decay(filter(noise(0.4, rnd), 'low', 900), 0.05)), 0, 0.6); return norm(drive(norm(s), 2.2)); };
const cymbal = (rnd: Rnd) => norm(decay(filter(noise(2, rnd), 'high', 3800), 0.45, 0.001));
const bass = (f: number, sec: number, rnd: Rnd) => { const s = pluck(sec, f, 0.45, 0.9, rnd); let p = 0; const b = sig(sec); for (let i = 0; i < b.length; i++) { p += f / SR; b[i] = saw(p); } add(s, decay(filter(b, 'low', 700, 1, 260, 0.2), sec), 0, 0.55); return norm(shape(filter(drive(norm(s), 2.6), 'low', 1500), [0, 1], [sec - 0.03, 0.9], [sec, 0])); };
/** Clean, wiry desert guitar with a slow shiver. */
const twang = (f: number, sec: number, rnd: Rnd, bend = 0) => {
  const s = pluck(sec + 0.1, f, 0.16, 1.5, rnd, 0.11), out = sig(sec); for (let i = 0; i < out.length; i++) { const t = i / SR, at = i + (0.0016 * (1 - Math.cos(t * 31)) * Math.min(1, t * 2) + bend * 0.004 * Math.exp(-t / 0.05)) * SR, k = Math.floor(at), fr = at - k; out[i] = (s[k] ?? 0) * (1 - fr) + (s[k + 1] ?? 0) * fr; }
  filter(filter(out, 'peak', 2600, 1, 2600, 1, 6), 'low', 5400); return norm(shape(drive(norm(out), 1.6), [0, 1], [sec - 0.05, 0.8], [sec, 0]));
};
/** Singing lead: a plucked string pushed hard. */
const lead = (f: number, sec: number, rnd: Rnd) => { const s = twang(f, sec, rnd, 1); add(s, twang(f * 1.004, sec, rnd), 0, 0.6); return norm(shape(filter(filter(drive(norm(s), 9), 'low', 3600, 0.8), 'high', 180), [0, 1], [sec - 0.05, 1], [sec, 0])); };
const pad = (f: number, sec: number) => { const s = sig(sec); for (const d of [0.996, 1, 1.0045]) { let p = d; for (let i = 0; i < s.length; i++) { p += f * d / SR; s[i] += saw(p); } } return norm(shape(filter(filter(s, 'low', 520, 0.8), 'low', 900), [0, 0], [sec * 0.35, 1], [sec * 0.7, 0.9], [sec, 0])); };

/** A strip of `bars` bars counted in sixteenths; tails run round to the start, so it loops without a seam. */
class Song {
  readonly step: number; readonly tape: Tape;
  constructor(bpm: number, readonly bars: number) { this.step = 60 / bpm / 4; this.tape = new Tape(bars * 16 * this.step); }
  at(s: Sig, bar: number, step: number, gain: number, pan = 0, late = 0) { this.tape.put(s, (bar * 16 + step) * this.step + late, gain, pan, true); }
  echo(s: Sig, bar: number, step: number, gain: number, pan = 0) { this.at(s, bar, step, gain, pan); const d = filter(s.slice() as Sig, 'low', 2200); this.at(d, bar, step + 3, gain * 0.36, -0.7); this.at(d, bar, step + 6, gain * 0.2, 0.7); this.at(d, bar, step + 9, gain * 0.1, -0.5); }
}

type Riff = [step: number, semi: number, len: number][]; // len 0: palm mute
const A1: Riff = [[0, 0, 3], [3, 0, 0], [4, 0, 0], [6, 3, 2], [8, 0, 0], [9, 0, 0], [10, 5, 2], [12, 0, 0], [13, 6, 1], [14, 5, 1], [15, 3, 1]];
const A2: Riff = [[0, 0, 3], [3, 0, 0], [4, 0, 0], [6, 3, 2], [8, 0, 0], [9, 0, 0], [10, -2, 3], [13, 0, 0], [14, -2, 2]];
const B = [8, 8, 10, 10, 0, 0, 3, 5];
/** Lead over the last eight bars: [bar, step, semitones above E, sixteenths]. */
const SOLO: [number, number, number, number][] = [[0, 0, 12, 6], [0, 6, 15, 4], [0, 10, 17, 6], [1, 2, 15, 3], [1, 5, 12, 3], [1, 8, 10, 8], [2, 0, 12, 4], [2, 4, 15, 4], [2, 8, 17, 3], [2, 11, 18, 2], [2, 13, 17, 3], [3, 0, 15, 6], [3, 6, 12, 10], [4, 0, 19, 6], [4, 6, 17, 4], [4, 10, 15, 6], [5, 0, 17, 4], [5, 4, 15, 4], [5, 8, 12, 8], [6, 0, 10, 4], [6, 4, 12, 4], [6, 8, 15, 4], [6, 12, 17, 4], [7, 0, 18, 3], [7, 3, 17, 3], [7, 6, 15, 2], [7, 8, 12, 8]];

/** Two layers of the same length: `calm` always plays, `fight` comes in with the mutants. */
function raid(rnd: Rnd): Record<string, Clip> {
  const calm = new Song(112, 24), fight = new Song(112, 24), len = (n: number) => n * calm.step, K = [kick(rnd), kick(rnd)], S = [snare(rnd), snare(rnd), snare(rnd)], H = Array.from({ length: 6 }, () => hat(rnd)), O = hat(rnd, true), P = stomp(rnd), Z = Array.from({ length: 4 }, () => shaker(rnd)), C = cymbal(rnd), M = metal(0.7, 310, 0.09, rnd);
  const cache = new Map<string, Sig>(), keep = (id: string, make: () => Sig) => { let s = cache.get(id); if (!s) cache.set(id, s = make()); return s; };
  const gtr = (bar: number, step: number, semi: number, n: number, v: number) => { const id = `${semi}/${n}/${Math.floor(rnd() * 2)}`; if (!cache.has(`${id}l`)) { const [l, r] = chord(note(semi, 1), n ? len(n) + 0.03 : 0.17, rnd, !n); cache.set(`${id}l`, l); cache.set(`${id}r`, r); } fight.at(cache.get(`${id}l`)!, bar, step, v, -0.85); fight.at(cache.get(`${id}r`)!, bar, step, v, 0.85, 0.006); };
  for (let bar = 0; bar < 24; bar++) {
    const b = bar >= 8 && bar < 16, riff = bar % 2 ? A2 : A1, root = B[bar - 8] ?? 0;
    // the part that is always there: stomps, shaker, bass, a lonely guitar
    calm.at(P, bar, 0, 0.8); calm.at(P, bar, 8, 0.55); calm.at(P, bar, 11, 0.3); calm.at(M, bar, 4, 0.13, 0.4); calm.at(M, bar, 12, 0.17, 0.4); for (let i = 0; i < 16; i++) calm.at(Z[i % 4], bar, i, i % 4 === 2 ? 0.14 : 0.07, -0.35);
    if (b) for (let i = 0; i < 16; i += 2) calm.at(keep(`b${root}`, () => bass(note(root > 5 ? root - 12 : root), len(2), rnd)), bar, i, i % 8 ? 0.36 : 0.48); else for (const [s, n, l] of riff) calm.at(keep(`b${n}/${l}`, () => bass(note(n), len(l || 1), rnd)), bar, s, 0.48);
    if (bar % 4 === 0) for (const [s, n] of [[0, 12], [3, 15], [6, 17], [10, 15]]) calm.echo(keep(`t${n}`, () => twang(note(n, 2), 1.4, rnd, 1)), bar, s, 0.2, 0.25); if (bar % 4 === 2) for (const [s, n] of [[0, 10], [6, 12]]) calm.echo(keep(`t${n}`, () => twang(note(n, 2), 1.4, rnd, 1)), bar, s, 0.2, 0.25);
    // the fight
    for (const s of b ? [0, 3, 8, 10] : [0, 3, 6, 10, 13]) fight.at(K[s % 2], bar, s, 0.75); fight.at(S[bar % 3], bar, 4, 0.62); fight.at(S[(bar + 1) % 3], bar, 12, 0.62); if (bar % 8 === 7) for (let i = 8; i < 16; i++) if (i !== 12) fight.at(S[i % 3], bar, i, 0.24 + (i - 8) * 0.045, (i - 12) * 0.08);
    for (let i = 0; i < 16; i += b ? 2 : 1) fight.at(i === 14 ? O : H[i % 6], bar, i, i % 4 ? 0.09 : 0.17, 0.3); if (bar % 8 === 0) fight.at(C, bar, 0, 0.34, -0.3);
    if (b) { gtr(bar, 0, root > 5 ? root - 12 : root, 6, 0.3); gtr(bar, 6, root > 5 ? root - 12 : root, 2, 0.28); for (const s of [8, 9, 10, 12, 13]) gtr(bar, s, root > 5 ? root - 12 : root, 0, 0.3); gtr(bar, 14, root > 5 ? root - 12 : root, 2, 0.28); } else for (const [s, n, l] of riff) gtr(bar, s, n, l, 0.31);
  }
  for (const [bar, s, n, l] of SOLO) fight.echo(lead(note(n, 2), len(l) + 0.08, rnd), bar + 16, s, 0.24, 0.1);
  return { calm: calm.tape.done(0.85, 1.3, true), fight: fight.tape.done(0.85, 1.6, true) };
}

const HOME = [0, 0, 3, 5, 0, 0, -2, 0, 8, 8, 3, 3, 5, -2, 0, 0];
const TUNE: [number, number, number, number][] = [[0, 0, 12, 8], [0, 8, 15, 4], [0, 12, 17, 12], [1, 8, 15, 8], [2, 0, 19, 8], [2, 8, 17, 4], [2, 12, 15, 4], [3, 0, 17, 14], [4, 0, 12, 8], [4, 8, 10, 4], [4, 12, 12, 12], [6, 0, 14, 6], [6, 6, 12, 6], [6, 12, 10, 4], [7, 0, 12, 14], [8, 0, 20, 8], [8, 8, 19, 4], [8, 12, 15, 12], [10, 0, 19, 6], [10, 6, 17, 6], [10, 12, 15, 4], [11, 0, 14, 12], [12, 0, 17, 8], [12, 8, 12, 8], [13, 0, 14, 8], [13, 8, 10, 6], [14, 0, 12, 24]];
function base(rnd: Rnd): Record<string, Clip> {
  const s = new Song(78, 16), len = (n: number) => n * s.step, P = stomp(rnd), Z = [shaker(rnd), shaker(rnd), shaker(rnd)], M = metal(1, 420, 0.16, rnd), brush = norm(decay(filter(noise(0.25, rnd), 'band', 2100, 0.6), 0.05, 0.006));
  HOME.forEach((root, bar) => {
    s.at(P, bar, 0, 0.5); s.at(P, bar, 10, 0.26); s.at(brush, bar, 4, 0.13, 0.2); s.at(brush, bar, 12, 0.15, 0.2); for (let i = 0; i < 16; i += 2) s.at(Z[i % 3], bar, i, i % 4 ? 0.075 : 0.04, -0.4); if (bar % 4 === 3) s.at(M, bar, 14, 0.06, 0.6);
    const low = root > 5 ? root - 12 : root; for (const [st, n] of [[0, 6], [6, 2], [10, 4], [14, 2]]) s.at(bass(note(low), len(n), rnd), bar, st, st ? 0.3 : 0.42);
    const minor = root === 0 || root === 5; for (const [n, pan] of [[0, -0.6], [minor ? 3 : 4, 0.6], [7, 0]]) s.at(pad(note(root + n, 2), len(20)), bar, 0, 0.085, pan);
    [0, 7, 12, minor ? 15 : 16, 12, 7].forEach((n, i) => s.at(twang(note(low + n, 2), 1.3, rnd), bar, [0, 3, 6, 8, 11, 14][i], 0.11, -0.5));
  });
  for (const [bar, st, n, l] of TUNE) s.echo(twang(note(n, 3), len(l) + 0.4, rnd, 1), bar, st, 0.27, 0.2);
  return { base: s.tape.done(0.8, 1.1, true) };
}
export const SONGS = { base, raid };
