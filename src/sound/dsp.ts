/** Building blocks for the sounds: plain arithmetic on samples, no browser needed, so tests can render and measure them. */
export const SR = 44100;
export type Sig = Float32Array<ArrayBuffer>;
export type Rnd = () => number;
export interface Clip { l: Sig; r: Sig }

export const TAU = Math.PI * 2;
export const sig = (sec: number): Sig => new Float32Array(Math.max(1, Math.round(sec * SR)));
export function seeded(seed: number): Rnd { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const noise = (sec: number, rnd: Rnd) => { const s = sig(sec); for (let i = 0; i < s.length; i++) s[i] = rnd() * 2 - 1; return s; };
/** Noise that leans to the lows, like fire and engines. */
export const brown = (sec: number, rnd: Rnd) => { const s = sig(sec); let y = 0; for (let i = 0; i < s.length; i++) { y = y * 0.985 + (rnd() * 2 - 1) * 0.17; s[i] = y; } return s; };

export type Pass = 'low' | 'high' | 'band' | 'peak';
/** Second order filter, in place. `f1` and `time` make it slide. `gain` (dB) is only for 'peak'. */
export function filter(s: Sig, kind: Pass, f0: number, q = 0.707, f1 = f0, time = s.length / SR, gain = 0): Sig {
  let b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const set = (f: number) => {
    const w = TAU * Math.min(SR * 0.46, Math.max(8, f)) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = Math.pow(10, gain / 40); let a0 = 1 + al; a1 = -2 * c; a2 = 1 - al;
    if (kind === 'low') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (kind === 'high') { b1 = -(1 + c); b0 = b2 = -b1 / 2; } else if (kind === 'band') { b0 = al; b1 = 0; b2 = -al; } else { b0 = 1 + al * A; b1 = a1; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
    b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  };
  set(f0); const slide = f1 !== f0, ratio = f1 / f0;
  for (let i = 0; i < s.length; i++) { if (slide && !(i & 31)) set(f0 * Math.pow(ratio, Math.min(1, i / SR / time))); const x = s[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; s[i] = y; }
  return s;
}
/** Sharp start, natural fall. */
export function decay(s: Sig, tau: number, attack = 0.0004): Sig { const end = Math.min(s.length, Math.round(0.006 * SR)); for (let i = 0; i < s.length; i++) { const t = i / SR; s[i] *= Math.min(1, t / attack) * Math.exp(-t / tau) * Math.min(1, (s.length - i) / end); } return s; }
/** Straight lines between [seconds, level] points. */
export function shape(s: Sig, ...p: [number, number][]): Sig { let k = 0; for (let i = 0; i < s.length; i++) { const t = i / SR; while (k < p.length - 2 && t > p[k + 1][0]) k++; const [t0, v0] = p[k], [t1, v1] = p[Math.min(k + 1, p.length - 1)]; s[i] *= t <= t0 ? v0 : t >= t1 ? v1 : v0 + (v1 - v0) * (t - t0) / (t1 - t0); } return s; }
export function peak(s: Sig) { let m = 0; for (let i = 0; i < s.length; i++) m = Math.max(m, Math.abs(s[i])); return m; }
export function norm(s: Sig, to = 1): Sig { const k = to / (peak(s) || 1); for (let i = 0; i < s.length; i++) s[i] *= k; return s; }
/** Soft clipping: makes things dense and loud. */
export function drive(s: Sig, k: number): Sig { const n = Math.tanh(k); for (let i = 0; i < s.length; i++) s[i] = Math.tanh(s[i] * k) / n; return s; }
export function add(to: Sig, s: Sig, at = 0, gain = 1): Sig { const o = Math.round(at * SR); for (let i = Math.max(0, -o); i < s.length && i + o < to.length; i++) to[i + o] += s[i] * gain; return to; }

export const sine = (p: number) => Math.sin(p * TAU), saw = (p: number) => 2 * (p % 1) - 1, tri = (p: number) => 4 * Math.abs((p % 1) - 0.5) - 1;
/** A tone that falls or climbs from f0 to f1, `tau` seconds to get most of the way. */
export function glide(sec: number, f0: number, f1: number, tau: number, wave = sine): Sig { const s = sig(sec); let p = 0; for (let i = 0; i < s.length; i++) { p += (f1 + (f0 - f1) * Math.exp(-i / SR / tau)) / SR; s[i] = wave(p); } return s; }
/** Struck object: a handful of partials that die at their own speed. */
export function ring(sec: number, partials: [number, number, number][], rnd: Rnd): Sig { const s = sig(sec); for (const [f, a, tau] of partials) { const w = TAU * f / SR, p = rnd() * TAU; for (let i = 0; i < s.length; i++) s[i] += Math.sin(w * i + p) * a * Math.exp(-i / SR / tau) * Math.min(1, i / 30); } return s; }
/** Clank of a metal thing whose lowest note is `base`. */
export function metal(sec: number, base: number, tau: number, rnd: Rnd): Sig {
  const s = ring(sec, [1, 1.59, 2.14, 2.65, 3.46, 4.3, 5.5, 6.9].map((m, i) => [base * m * (0.97 + rnd() * 0.06), (0.5 + rnd() * 0.5) / (1 + i * 0.3), tau / (1 + i * 0.45)]), rnd);
  return norm(decay(add(norm(s), decay(filter(noise(0.012, rnd), 'high', 1800), 0.003), 0, 0.7), sec, 0.0003));
}
/** Plucked string. `damp` 0..1 is how fast the shine goes, `tau` how long the note rings. */
export function pluck(sec: number, f: number, damp: number, tau: number, rnd: Rnd, pick = 0.18): Sig {
  const s = sig(sec), N = SR / f - damp * 0.5, size = Math.ceil(N) + 2, buf = new Float32Array(size), burst = Math.floor(N), loss = Math.exp(-1 / (f * tau)); let w = 0, last = 0, lp = 0;
  const raw = new Float32Array(burst); for (let i = 0; i < burst; i++) { lp += (rnd() * 2 - 1 - lp) * 0.65; raw[i] = lp; } const comb = Math.floor(burst * pick);
  for (let i = 0; i < s.length; i++) {
    const a = w - N + size * 2, k = Math.floor(a), fr = a - k, y = buf[k % size] * (1 - fr) + buf[(k + 1) % size] * fr, v = (y * (1 - damp * 0.5) + last * damp * 0.5) * loss + (i < burst ? raw[i] - (i >= comb ? raw[i - comb] : 0) : 0);
    last = y; buf[w] = v; w = (w + 1) % size; s[i] = v;
  }
  return norm(filter(s, 'high', 30));
}

/** A stereo recording being put together. */
export class Tape implements Clip {
  l: Sig; r: Sig;
  constructor(readonly sec: number) { this.l = sig(sec); this.r = sig(sec); }
  /** `pan` -1..1. `wrap` lets a tail run on at the start, for loops. */
  put(s: Sig, at = 0, gain = 1, pan = 0, wrap = false): this {
    const a = (pan + 1) * Math.PI / 4, gl = gain * Math.cos(a) * Math.SQRT2, gr = gain * Math.sin(a) * Math.SQRT2, o = Math.round(at * SR), n = this.l.length;
    for (let i = 0; i < s.length; i++) { let k = i + o; if (k >= n) { if (!wrap) break; k %= n; } if (k < 0) continue; this.l[k] += s[i] * gl; this.r[k] += s[i] * gr; } return this;
  }
  /** Two different takes, left and right: this is what makes noise sound wide. */
  wide(make: () => Sig, at = 0, gain = 1, spread = 0.85, wrap = false): this { return this.put(make(), at, gain * 0.7, -spread, wrap).put(make(), at, gain * 0.7, spread, wrap); }
  /** Cleans the lows, glues, sets the level and closes the end. */
  done(level = 0.9, push = 0, loop = false): Clip {
    for (const c of [this.l, this.r]) if (!loop) filter(c, 'high', 26);
    let k = 1 / (Math.max(peak(this.l), peak(this.r)) || 1); if (push) { const n = Math.tanh(push); for (const c of [this.l, this.r]) for (let i = 0; i < c.length; i++) c[i] = Math.tanh(c[i] * k * push) / n; k = 1 / (Math.max(peak(this.l), peak(this.r)) || 1); }
    const end = Math.min(this.l.length, Math.round(0.02 * SR)); for (const c of [this.l, this.r]) for (let i = 0; i < c.length; i++) c[i] *= k * level * (loop ? 1 : Math.min(1, (c.length - 1 - i) / end)); return this;
  }
}
/** A seamless loop: whatever runs past the end is faded over the start. */
export function looped(sec: number, make: (sec: number) => Sig, over = 0.6): Sig { const long = make(sec + over), s = sig(sec), n = Math.round(over * SR); s.set(long.subarray(0, s.length)); for (let i = 0; i < n && s.length + i < long.length; i++) { const k = i / n; s[i] = long[i] * Math.sqrt(k) + long[s.length + i] * Math.sqrt(1 - k); } return s; }
