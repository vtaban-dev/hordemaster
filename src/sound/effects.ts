import { add, brown, type Clip, decay, drive, filter, glide, looped, metal, noise, norm, pluck, ring, type Rnd, saw, shape, sig, type Sig, sine, SR, Tape, tri } from './dsp';

/** Every sound effect of the game, as a recipe. `takes` are variations so repeats never sound copied; `gain` is the level in the mix, `wet` how much of it goes to the echo of the place. */
export interface Effect { make: (rnd: Rnd, take: number) => Clip; takes?: number; gain: number; wet?: number }

/* ---------- parts ---------- */
const band = (sec: number, f: number, q: number, tau: number, rnd: Rnd, f1 = f) => norm(decay(filter(noise(sec, rnd), 'band', f, q, f1), tau));
const air = (sec: number, f0: number, f1: number, tau: number, rnd: Rnd, attack = 0.004) => norm(decay(filter(filter(noise(sec, rnd), 'low', f0, 0.6, f1), 'high', 60), tau, attack));
const thump = (f0: number, f1: number, drop: number, tau: number) => decay(glide(tau * 6, f0, f1, drop), tau, 0.001);
/** Air rushing past: rises and falls. */
const rush = (sec: number, f0: number, f1: number, rnd: Rnd, top = 0.4, q = 0.9) => norm(shape(filter(noise(sec, rnd), 'band', f0, q, f1), [0, 0], [sec * top, 1], [sec, 0]));
/** Motor of a door or ramp: a whine that spins up and stops. */
const servo = (sec: number, f: number, rnd: Rnd) => { const s = sig(sec); let p = 0; for (let i = 0; i < s.length; i++) { const t = i / SR / sec; p += f * (0.55 + 0.45 * Math.min(1, t * 5) - 0.25 * Math.max(0, t - 0.85) * 6) * (1 + 0.012 * Math.sin(i / SR * 130)) / SR; s[i] = saw(p) * 0.5 + saw(p * 2.02) * 0.25 + tri(p * 5.01) * 0.3; } return norm(shape(add(filter(filter(s, 'low', 1500), 'high', 90), norm(filter(noise(sec, rnd), 'band', 900, 1.2)), 0, 0.25), [0, 0], [0.04, 1], [sec - 0.07, 0.85], [sec, 0])); };
const hiss = (sec: number, rnd: Rnd, f = 4200) => norm(shape(filter(filter(noise(sec, rnd), 'high', 1400), 'band', f, 0.5, f * 0.5), [0, 0], [0.012, 1], [sec * 0.3, 0.4], [sec, 0]));
/** Bits of stone and iron raining down. */
const debris = (sec: number, n: number, rnd: Rnd) => { const s = sig(sec); for (let i = 0; i < n; i++) { const at = Math.pow(rnd(), 1.5) * sec * 0.85; add(s, band(0.05, 700 + rnd() * 3200, 2.5, 0.006 + rnd() * 0.012, rnd), at, (0.3 + rnd() * 0.7) * (1 - at / sec)); } return s; };
const clack = (f: number, rnd: Rnd) => add(metal(0.09, f, 0.014, rnd), band(0.03, f * 1.3, 0.8, 0.005, rnd), 0, 0.8);

/* ---------- guns ---------- */
interface Gun { crack: number; blast: [f: number, q: number, tau: number, gain: number][]; thump: [f0: number, f1: number, drop: number, tau: number, gain: number]; tail: [sec: number, from: number, to: number, gain: number]; drive: number; dull: number; clacks?: [at: number, f: number, gain: number][] }
/** Crack, body, kick in the chest, then the shot rolling away through the place, and the action of the gun on top. */
function gun(g: Gun, rnd: Rnd): Clip {
  const k = 0.95 + rnd() * 0.1, last = Math.max(0, ...(g.clacks ?? []).map(c => c[0] + 0.12)), tape = new Tape(Math.max(g.tail[0], last)), dry = sig(Math.max(0.16, g.blast[0][2] * 7));
  add(dry, norm(decay(filter(noise(0.04, rnd), 'high', 1500), 0.0028, 0.0001)), 0, g.crack); for (const [f, q, tau, gain] of g.blast) add(dry, band(tau * 7, f * k, q, tau * (0.93 + rnd() * 0.14), rnd), 0.0004, gain);
  const [f0, f1, drop, tau, low] = g.thump; // the body is pushed hard by itself, so small speakers carry the shot; the kick goes under it
  filter(filter(drive(norm(dry), g.drive * 1.5), 'low', g.dull, 0.6), 'peak', 1500, 0.6, 1500, 1, 5); norm(dry); add(dry, thump(f0 * k, f1 * k, drop, tau), 0.0006, low * 0.42); norm(dry);
  tape.put(dry); const [sec, a, b, gain] = g.tail; tape.wide(() => norm(decay(filter(filter(noise(sec, rnd), 'low', a, 0.6, b, sec * 0.6), 'high', 90), sec / 4.5, 0.009)), 0.004, gain);
  const slap = filter(dry.slice() as Sig, 'low', 1900); tape.put(slap, 0.031 + rnd() * 0.006, gain * 0.5, -0.7); tape.put(slap, 0.047 + rnd() * 0.008, gain * 0.42, 0.75); if (sec > 0.5) tape.put(filter(slap.slice() as Sig, 'low', 900), 0.11, gain * 0.34, -0.3);
  for (const [at, f, v] of g.clacks ?? []) tape.put(clack(f * (0.97 + rnd() * 0.06), rnd), at, v, 0.15); return tape.done(0.95, 1.25);
}
const PISTOL: Gun = { crack: 0.9, blast: [[250, 0.8, 0.03, 0.85], [780, 0.9, 0.02, 0.8], [2100, 0.8, 0.01, 0.55]], thump: [200, 64, 0.024, 0.05, 1], tail: [0.5, 3200, 350, 0.2], drive: 3, dull: 9000, clacks: [[0.052, 2500, 0.13]] };
const SMG: Gun = { crack: 0.75, blast: [[310, 0.8, 0.021, 0.85], [960, 0.9, 0.014, 0.8], [2700, 0.8, 0.007, 0.5]], thump: [220, 78, 0.018, 0.038, 0.95], tail: [0.32, 3400, 500, 0.15], drive: 2.8, dull: 9500, clacks: [[0.036, 3000, 0.13]] };
const RIFLE_AUTO: Gun = { crack: 0.95, blast: [[185, 0.8, 0.038, 0.95], [600, 0.9, 0.026, 0.9], [1850, 0.8, 0.013, 0.6]], thump: [175, 54, 0.028, 0.066, 1.15], tail: [0.65, 3500, 300, 0.23], drive: 3.4, dull: 9000, clacks: [[0.05, 2200, 0.12]] };
const MACHINE: Gun = { crack: 0.85, blast: [[145, 0.8, 0.045, 1], [470, 0.9, 0.03, 0.9], [1500, 0.8, 0.014, 0.6]], thump: [150, 45, 0.03, 0.08, 1.3], tail: [0.6, 2900, 260, 0.22], drive: 3.8, dull: 8000, clacks: [[0.042, 1600, 0.17]] };
const SHOTGUN: Gun = { crack: 0.9, blast: [[112, 0.7, 0.075, 1.05], [400, 0.8, 0.05, 1], [1400, 0.7, 0.026, 0.7]], thump: [140, 38, 0.04, 0.13, 1.35], tail: [1.1, 2700, 200, 0.32], drive: 4, dull: 8000, clacks: [[0.3, 1150, 0.3], [0.325, 1900, 0.2], [0.44, 1420, 0.34], [0.455, 2300, 0.2]] };
const SNIPER: Gun = { crack: 1.25, blast: [[128, 0.7, 0.07, 1], [470, 0.8, 0.046, 0.95], [1950, 0.7, 0.022, 0.85]], thump: [160, 36, 0.04, 0.14, 1.25], tail: [1.7, 4200, 180, 0.38], drive: 4, dull: 11000, clacks: [[0.46, 2100, 0.2], [0.6, 1500, 0.24], [0.625, 2600, 0.15]] };
const MUTANT: Gun = { crack: 0.5, blast: [[270, 1, 0.026, 0.9], [820, 1.1, 0.017, 0.8], [1700, 0.9, 0.009, 0.4]], thump: [240, 90, 0.02, 0.035, 0.8], tail: [0.4, 2200, 400, 0.2], drive: 2.6, dull: 5200 };

/* ---------- voices ---------- */
/** A mutant's throat: rough pitch, three resonances that move as the mouth shuts. */
function growl(sec: number, f: number, rnd: Rnd, open = 1, fall = 0.7): Sig {
  const s = sig(sec), k = 0.9 + rnd() * 0.25; let p = 0, j = 0, jt = 0; for (let i = 0; i < s.length; i++) { if (!(i % 260)) jt = rnd() * 2 - 1; j += (jt - j) * 0.01; const t = i / s.length; p += f * k * (1 + 0.25 * Math.sin(Math.min(1, t * 2.2) * Math.PI) - (1 - fall) * t + j * 0.35) / SR; const x = p % 1; s[i] = (x < 0.35 ? Math.sin(x / 0.35 * Math.PI) : -0.25) * (0.75 + 0.25 * Math.sin(p * Math.PI)) + (rnd() * 2 - 1) * 0.22; }
  const out = sig(sec); for (const [a, b, q, g] of [[640 * open, 380, 4, 1], [1180 * open, 820, 5, 0.75], [2500, 2100, 5, 0.3]] as const) add(out, norm(filter(s.slice() as Sig, 'band', a * k, q, b * k)), 0, g); add(out, norm(filter(s.slice() as Sig, 'low', 190)), 0, 0.6);
  return norm(shape(drive(norm(out), 2.4), [0, 0], [0.03, 1], [sec * 0.55, 0.8], [sec, 0]));
}

/* ---------- tones ---------- */
const bell = (f: number, sec: number, rnd: Rnd) => norm(ring(sec, [[f, 1, sec * 0.28], [f * 2.0, 0.45, sec * 0.18], [f * 3.01, 0.22, sec * 0.1], [f * 5.4, 0.1, sec * 0.04]], rnd));
const coin = (f: number, rnd: Rnd) => norm(ring(0.4, [[f, 1, 0.09], [f * 1.51, 0.7, 0.07], [f * 2.63, 0.5, 0.05], [f * 4.07, 0.3, 0.025]], rnd));
const chime = (notes: number[], step: number, rnd: Rnd, sec = 0.9) => { const t = new Tape(step * notes.length + sec); notes.forEach((f, i) => t.put(bell(f, sec, rnd), i * step, 0.8, (i % 2 ? 1 : -1) * 0.35)); return t; };
/** Overdriven guitar fifth, two takes left and right. */
export function chord(f: number, sec: number, rnd: Rnd, mute = false): [Sig, Sig] {
  const one = (d: number) => { const s = sig(sec); [1, 1.4983, 2].forEach((m, i) => add(s, pluck(sec, f * m * d, mute ? 0.75 : 0.35, mute ? 0.11 : 1.8, rnd), i * 0.004, i === 2 ? 0.6 : 1)); filter(norm(s), 'high', 90); drive(s, mute ? 7 : 11); filter(filter(filter(s, 'peak', 2300, 0.9, 2300, 1, 5), 'low', 4300, 0.8), 'low', 5200); return norm(shape(filter(s, 'high', 75), [0, 1], [sec - 0.03, 1], [sec, 0])); };
  return [one(0.998), one(1.0025)];
}
const crash = (sec: number, rnd: Rnd) => { const s = filter(noise(sec, rnd), 'high', 4200); add(s, ring(sec, Array.from({ length: 14 }, () => [2600 + rnd() * 6500, 0.09, sec * 0.25] as [number, number, number]), rnd)); return norm(decay(s, sec * 0.24, 0.001)); };
function sting(steps: [number, number, number][], rnd: Rnd, hit = true) { const end = Math.max(...steps.map(s => s[0] + s[2])), t = new Tape(end + 0.4); for (const [at, f, sec] of steps) { const [a, b] = chord(f, sec, rnd); t.put(a, at, 0.6, -0.7).put(b, at, 0.6, 0.7).put(decay(pluck(sec, f / 2, 0.6, 1, rnd), sec), at, 0.6).put(thump(150, 45, 0.03, 0.1), at, 0.8); } const last = steps.at(-1)!; if (hit) t.wide(() => crash(Math.min(1.6, last[2]), rnd), last[0], 0.3); return t; }

const boom = (rnd: Rnd, size = 1) => {
  const t = new Tape(2.6), d = sig(1.4); add(d, norm(decay(filter(noise(0.06, rnd), 'high', 900), 0.006, 0.0001)), 0, 0.8); add(d, norm(decay(filter(noise(1.4, rnd), 'low', 5200, 0.6, 90, 0.7), 0.24 * size, 0.001)), 0, 1); add(d, norm(decay(filter(brown(1.4, rnd), 'low', 260), 0.32 * size)), 0, 0.9); add(d, thump(120, 27, 0.07, 0.2 * size), 0.002, 0.8); drive(norm(d), 4.8); filter(filter(d, 'low', 7500), 'peak', 1200, 0.5, 1200, 1, 5);
  return t.put(norm(d)).wide(() => air(2.5, 2400, 110, 0.55, rnd, 0.03), 0.03, 0.45).wide(() => debris(1.8, 34, rnd), 0.16, 0.22).done(0.97, 1.3);
};

export const EFFECTS = {
  /* guns */
  pistol: { make: r => gun(PISTOL, r), takes: 4, gain: 0.88, wet: 0.3 }, smg: { make: r => gun(SMG, r), takes: 6, gain: 0.76, wet: 0.24 }, ar: { make: r => gun(RIFLE_AUTO, r), takes: 6, gain: 0.9, wet: 0.28 }, mg: { make: r => gun(MACHINE, r), takes: 6, gain: 0.92, wet: 0.26 }, shotgun: { make: r => gun(SHOTGUN, r), takes: 3, gain: 1.2, wet: 0.4 }, rifle: { make: r => gun(SNIPER, r), takes: 3, gain: 1.2, wet: 0.5 }, enemy: { make: r => gun(MUTANT, r), takes: 5, gain: 0.5, wet: 0.4 },
  laser: { make: r => { const t = new Tape(0.9), s = sig(0.5); let p = 0, m = 0; for (let i = 0; i < s.length; i++) { const f = 190 + 2100 * Math.exp(-i / SR / 0.07); m += f * 1.41 / SR; p += f / SR; s[i] = Math.sin(p * 6.283 + Math.sin(m * 6.283) * 2.6); } return t.put(decay(drive(s, 2), 0.12)).put(thump(170, 50, 0.03, 0.09), 0, 0.9).wide(() => air(0.8, 5200, 400, 0.14, r), 0, 0.35).done(0.92, 1.2); }, takes: 3, gain: 0.6, wet: 0.45 },
  casing: { make: r => { const t = new Tape(0.6), f = 3600 + r() * 1400; let at = 0; for (let i = 0; i < 4; i++) { t.put(norm(ring(0.12, [[f, 1, 0.022], [f * 1.63, 0.8, 0.016], [f * 2.31, 0.5, 0.01]], r)), at, 0.8 / (1 + i * 0.9), r() - 0.5); at += 0.13 / (1 + i * 0.55) * (0.8 + r() * 0.4); } return t.done(0.8); }, takes: 5, gain: 0.07, wet: 0.35 },
  empty: { make: r => new Tape(0.15).put(clack(2600, r), 0, 0.8).put(clack(1700, r), 0.03, 0.4).done(0.8), takes: 2, gain: 0.3, wet: 0.1 },
  reload: { make: r => new Tape(0.75).put(clack(1500, r), 0, 0.8).put(rush(0.16, 900, 2200, r), 0.03, 0.3).put(rush(0.18, 1800, 700, r), 0.26, 0.25).put(clack(1050, r), 0.42, 1).put(thump(190, 90, 0.02, 0.03), 0.42, 0.8).done(0.85), takes: 3, gain: 0.45, wet: 0.12 },
  loaded: { make: r => new Tape(0.4).put(clack(1700, r), 0, 0.7).put(rush(0.07, 1600, 3200, r), 0.01, 0.3).put(clack(1250, r), 0.085, 1).put(clack(2700, r), 0.095, 0.5).put(thump(210, 80, 0.02, 0.035), 0.085, 0.9).done(0.88), takes: 3, gain: 0.52, wet: 0.16 },
  swap: { make: r => new Tape(0.4).put(rush(0.16, 500, 1900, r), 0, 0.6).put(clack(1350, r), 0.12, 0.9).put(clack(2200, r), 0.16, 0.45).done(0.8), takes: 3, gain: 0.38, wet: 0.12 },
  /* hits */
  hit: { make: r => new Tape(0.16).put(band(0.08, 900, 0.8, 0.012, r), 0, 0.9).put(thump(260, 110, 0.012, 0.018), 0, 0.9).put(band(0.03, 3400, 1, 0.004, r), 0, 0.5).done(0.85, 1.4), takes: 5, gain: 0.3, wet: 0.06 },
  head: { make: r => new Tape(0.5).put(band(0.05, 2600, 0.7, 0.007, r), 0, 0.9).put(thump(320, 120, 0.014, 0.03), 0, 0.9).put(norm(ring(0.45, [[1864, 1, 0.09], [2794, 0.6, 0.07], [4186, 0.35, 0.05]], r)), 0.004, 0.55).done(0.88, 1.2), takes: 3, gain: 0.4, wet: 0.14 },
  hurt: { make: r => new Tape(0.5).put(thump(150, 48, 0.03, 0.08), 0, 1.2).put(band(0.2, 420, 0.7, 0.04, r), 0, 1).put(metal(0.4, 330, 0.07, r), 0.004, 0.4).done(0.92, 2), takes: 4, gain: 0.6, wet: 0.12 },
  kill: { make: r => new Tape(1.1).put(growl(0.6 + r() * 0.25, 92, r, 1, 0.45), 0, 0.85).put(band(0.2, 520, 0.6, 0.035, r), 0, 0.8).put(thump(130, 42, 0.03, 0.09), 0.42, 0.9).put(band(0.2, 260, 0.7, 0.05, r), 0.42, 0.7).done(0.9, 1.3), takes: 6, gain: 0.5, wet: 0.3 },
  spawn: { make: r => new Tape(1.2).put(servo(0.34, 210, r), 0, 0.4).put(metal(0.5, 190, 0.09, r), 0.3, 0.55).put(growl(0.6, 74, r, 1.15, 0.9), 0.38, 0.95).done(0.88, 1.2), takes: 5, gain: 0.46, wet: 0.4 },
  roar: { make: r => new Tape(2.6).put(growl(2, 46, r, 1.2, 0.7), 0, 1).put(growl(1.9, 69, r, 0.95, 0.65), 0.04, 0.6, -0.4).wide(() => air(2.2, 1800, 200, 0.7, r, 0.2), 0.05, 0.3).done(0.96, 1.8), gain: 0.95, wet: 0.6 },
  ping: { make: r => new Tape(0.6).put(norm(ring(0.55, [[1320 * (0.9 + r() * 0.2), 1, 0.08], [2130, 0.6, 0.06], [3560, 0.4, 0.04]], r)), 0, 0.8).put(glide(0.2, 2400, 500, 0.04), 0, 0.3).put(band(0.05, 3000, 0.7, 0.008, r), 0, 0.7).done(0.85), takes: 4, gain: 0.34, wet: 0.3 },
  /* explosions and skills */
  boom: { make: r => boom(r), takes: 4, gain: 1.05, wet: 0.45 },
  slam: { make: r => new Tape(1.8).put(drive(norm(add(add(sig(0.9), thump(95, 26, 0.06, 0.2), 0, 1.4), norm(decay(filter(noise(0.8, r), 'low', 1400, 0.6, 80), 0.12)), 0, 0.9)), 3)).put(metal(1.2, 96, 0.28, r), 0.003, 0.35).wide(() => debris(1.3, 22, r), 0.08, 0.25).done(0.95, 1.2), takes: 3, gain: 0.9, wet: 0.4 },
  throw: { make: r => new Tape(0.45).put(norm(ring(0.12, [[3100, 1, 0.02], [4700, 0.6, 0.014]], r)), 0, 0.35).put(rush(0.32, 380, 1500, r), 0.05, 1).done(0.8), takes: 3, gain: 0.42, wet: 0.12 },
  dodge: { make: r => new Tape(0.5).put(rush(0.34, 260, 1000, r, 0.35, 0.7), 0, 1).put(band(0.2, 300, 0.7, 0.04, r), 0.27, 0.7).put(metal(0.15, 700, 0.02, r), 0.28, 0.16).done(0.82), takes: 3, gain: 0.42, wet: 0.1 },
  frost: { make: r => { const t = new Tape(2); t.put(thump(140, 40, 0.05, 0.16), 0, 0.9).wide(() => norm(decay(filter(noise(1.7, r), 'band', 900, 0.5, 6500, 0.5), 0.36, 0.02)), 0, 0.6); for (let i = 0; i < 26; i++) { const f = 2200 + r() * 5200; t.put(norm(ring(0.35, [[f, 1, 0.05], [f * 1.47, 0.6, 0.035]], r)), 0.05 + Math.pow(r(), 1.6) * 1.2, 0.1 + r() * 0.14, r() * 1.6 - 0.8); } return t.done(0.92, 1.1); }, takes: 2, gain: 0.72, wet: 0.45 },
  fire: { make: r => { const t = new Tape(1.6); t.wide(() => norm(shape(filter(brown(1.3, r), 'low', 500, 0.7, 2600, 0.35), [0, 0], [0.12, 1], [0.5, 0.6], [1.3, 0])), 0, 1).put(rush(0.6, 300, 1700, r, 0.3, 0.6), 0, 0.7).put(thump(120, 40, 0.05, 0.12), 0, 0.8).wide(() => debris(1.2, 60, r), 0.1, 0.14); return t.done(0.92, 1.5); }, takes: 2, gain: 0.72, wet: 0.35 },
  heal: { make: r => { const t = chime([523.3, 659.3, 784, 1046.5], 0.07, r, 1); return t.put(rush(0.7, 900, 3600, r, 0.5, 0.7), 0, 0.22).put(hiss(0.3, r), 0, 0.25).done(0.8); }, gain: 0.42, wet: 0.4 },
  rage: { make: r => { const [a, b] = chord(82.4, 1.3, r); return new Tape(1.8).put(a, 0.12, 0.6, -0.7).put(b, 0.12, 0.6, 0.7).put(growl(1.1, 58, r, 1.2, 1.1), 0, 0.8).put(thump(110, 35, 0.06, 0.2), 0.12, 1.1).done(0.95, 1.7); }, gain: 0.8, wet: 0.35 },
  shield: { make: r => { const t = new Tape(1.5), hum = sig(1.3); add(hum, glide(1.3, 70, 220, 0.16, saw)); add(hum, glide(1.3, 141, 443, 0.16, saw), 0, 0.6); return t.put(shape(filter(norm(hum), 'low', 400, 2, 2800, 0.3), [0, 0], [0.18, 1], [0.35, 0.6], [1.3, 0]), 0, 0.6).put(thump(160, 45, 0.04, 0.14), 0.16, 1).wide(() => rush(0.7, 600, 4200, r, 0.35, 0.8), 0, 0.4).put(bell(880, 1, r), 0.18, 0.25).done(0.9, 1.1); }, gain: 0.62, wet: 0.35 },
  /* the ship and the doors */
  whoosh: { make: r => { const t = new Tape(3.2); return t.wide(() => norm(shape(filter(brown(3, r), 'low', 300, 0.7, 2400, 1.2), [0, 0], [1.2, 1], [1.7, 0.55], [3, 0])), 0, 1).wide(() => rush(2.6, 500, 1500, r, 0.45, 0.6), 0.1, 0.5).done(0.92, 1.4); }, takes: 2, gain: 0.7, wet: 0.4 },
  touchdown: { make: r => { const t = new Tape(2.4); t.put(drive(norm(add(add(sig(0.9), thump(80, 30, 0.05, 0.16), 0, 1.3), band(0.5, 210, 0.6, 0.06, r), 0, 1)), 3)); for (const [at, f, g] of [[0, 128, 0.6], [0.07, 171, 0.45], [0.19, 146, 0.3]]) t.put(metal(1.2, f, 0.22, r), at, g, r() - 0.5); return t.put(shape(glide(0.5, 330, 120, 0.2, tri), [0, 0], [0.1, 0.5], [0.5, 0]), 0.1, 0.35).wide(() => hiss(1.5, r, 3300), 0.32, 0.45).done(0.95, 1.2); }, takes: 2, gain: 0.95, wet: 0.4 },
  ramp: { make: r => new Tape(1.7).put(clack(700, r), 0, 0.6).wide(() => hiss(0.5, r), 0, 0.4).put(servo(0.72, 165, r), 0.05, 0.75).put(metal(0.8, 155, 0.16, r), 0.78, 0.9).put(thump(120, 46, 0.03, 0.09), 0.78, 1.1).put(metal(0.4, 330, 0.06, r), 0.86, 0.3).done(0.92, 1.2), gain: 0.72, wet: 0.35 },
  rampup: { make: r => new Tape(1.6).put(servo(0.62, 195, r), 0, 0.75).put(metal(0.7, 190, 0.13, r), 0.62, 0.9).put(thump(130, 50, 0.03, 0.08), 0.62, 1).put(clack(900, r), 0.74, 0.7).wide(() => hiss(0.45, r, 5000), 0.72, 0.4).done(0.92, 1.2), gain: 0.72, wet: 0.35 },
  ignite: { make: r => new Tape(3).put(thump(90, 28, 0.08, 0.3), 0, 1.2).wide(() => norm(shape(filter(brown(2.8, r), 'low', 260, 0.7, 2800, 0.5), [0, 0], [0.09, 1], [0.9, 0.7], [2.8, 0])), 0, 1).wide(() => debris(1.6, 26, r), 0.1, 0.12).done(0.95, 2), gain: 0.9, wet: 0.45 },
  gate: { make: r => { const t = new Tape(2.6); return t.put(clack(520, r), 0, 0.9).put(metal(0.9, 88, 0.22, r), 0.02, 0.7).wide(() => hiss(0.7, r, 3000), 0.05, 0.4).put(servo(1.25, 92, r), 0.18, 0.85).put(shape(filter(brown(1.3, r), 'low', 180), [0, 0], [0.2, 1], [1.3, 0.4]), 0.18, 0.8).put(metal(1, 74, 0.26, r), 1.42, 1).put(thump(90, 32, 0.04, 0.15), 1.42, 1.3).done(0.95, 1.3); }, gain: 0.85, wet: 0.5 },
  lock: { make: r => new Tape(0.8).put(clack(620, r), 0, 0.8).put(metal(0.5, 240, 0.08, r), 0.09, 0.8).put(thump(130, 55, 0.03, 0.06), 0.09, 0.9).done(0.88), takes: 2, gain: 0.55, wet: 0.35 },
  door: { make: r => new Tape(1.1).wide(() => hiss(0.32, r, 3800), 0, 0.45).put(servo(0.4, 175 + r() * 20, r), 0.02, 0.7).put(metal(0.5, 165, 0.09, r), 0.4, 0.9).put(thump(125, 52, 0.03, 0.07), 0.4, 1).done(0.9, 1.2), takes: 3, gain: 0.52, wet: 0.35 },
  clank: { make: r => new Tape(0.35).put(metal(0.32, 260 + r() * 60, 0.045, r), 0, 0.7).put(thump(150, 75, 0.02, 0.03), 0, 0.9).done(0.85), takes: 5, gain: 0.36, wet: 0.25 },
  step: { make: r => new Tape(0.22).put(norm(decay(filter(noise(0.14, r), 'low', 620, 0.7, 160), 0.022, 0.002)), 0, 1).put(thump(115, 58, 0.02, 0.028), 0, 0.8).put(band(0.05, 2300, 0.8, 0.006, r), 0.012, 0.18).put(metal(0.09, 900 + r() * 300, 0.012, r), 0.02, 0.1).done(0.8), takes: 7, gain: 0.25, wet: 0.14 },
  alarm: { make: () => { const t = new Tape(1.9); for (let i = 0; i < 3; i++) { const s = sig(0.42); let p = 0; for (let k = 0; k < s.length; k++) { const u = k / s.length; p += (392 + 196 * Math.min(1, u * 1.6)) / SR; s[k] = saw(p) + saw(p * 1.006) * 0.8 + saw(p * 0.5) * 0.5; } t.put(shape(filter(filter(drive(norm(s), 2), 'band', 1100, 0.6), 'low', 3400), [0, 0], [0.02, 1], [0.36, 0.9], [0.42, 0]), i * 0.52, 1); } return t.done(0.85); }, gain: 0.34, wet: 0.6 },
  beam: { make: r => { const t = new Tape(2.6), s = sig(2.2); for (const [m, g] of [[1, 1], [1.5, 0.6], [2.01, 0.5], [3.02, 0.25]]) add(s, glide(2.2, 110 * m, 620 * m, 1.1), 0, g); return t.put(shape(norm(s), [0, 0], [0.5, 0.7], [1.7, 1], [2.2, 0]), 0, 0.6).wide(() => rush(2.2, 500, 5200, r, 0.75, 0.9), 0, 0.5).put(thump(110, 40, 0.05, 0.15), 0, 0.8).done(0.88); }, gain: 0.6, wet: 0.45 },
  /* loot and menus */
  coin: { make: r => new Tape(0.45).put(coin(2350 * (0.94 + r() * 0.12), r), 0, 0.8).put(coin(3140, r), 0.035, 0.45).done(0.8), takes: 5, gain: 0.16, wet: 0.12 },
  collect: { make: r => { const t = new Tape(0.9); for (let i = 0; i < 7; i++) t.put(coin(1900 + i * 210 + r() * 240, r), i * 0.045, 0.7, r() - 0.5); return t.put(thump(170, 80, 0.02, 0.04), 0, 0.6).done(0.82); }, takes: 3, gain: 0.34, wet: 0.15 },
  loot: { make: r => new Tape(0.9).put(clack(1200, r), 0, 0.6).put(bell(587.3, 0.7, r), 0.02, 0.6).put(bell(880, 0.7, r), 0.1, 0.6).done(0.82), gain: 0.4, wet: 0.25 },
  rare: { make: r => { const t = chime([392, 587.3, 784, 1174.7, 1568], 0.075, r, 1.3); return t.put(thump(110, 45, 0.05, 0.2), 0, 1).wide(() => rush(1.1, 1500, 7000, r, 0.4, 0.7), 0, 0.25).put(clack(1200, r), 0, 0.5).done(0.88); }, gain: 0.55, wet: 0.45 },
  chest: { make: r => { const t = new Tape(2); t.put(clack(800, r), 0, 0.8).wide(() => hiss(0.5, r), 0.05, 0.45).put(servo(0.3, 150, r), 0.06, 0.45).put(metal(0.5, 210, 0.08, r), 0.36, 0.7).put(thump(125, 55, 0.03, 0.07), 0.36, 0.8); [523.3, 784, 1046.5, 1568].forEach((f, i) => t.put(bell(f, 1, r), 0.4 + i * 0.07, 0.4, i % 2 ? 0.4 : -0.4)); return t.done(0.88); }, gain: 0.6, wet: 0.35 },
  click: { make: r => new Tape(0.08).put(clack(2300, r), 0, 0.7).put(thump(420, 210, 0.01, 0.01), 0, 0.6).done(0.7), takes: 3, gain: 0.26, wet: 0.03 },
  ok: { make: r => new Tape(0.6).put(clack(1700, r), 0, 0.5).put(bell(659.3, 0.4, r), 0.01, 0.6).put(bell(987.8, 0.5, r), 0.075, 0.6).done(0.8), gain: 0.34, wet: 0.12 },
  no: { make: r => new Tape(0.4).put(decay(filter(glide(0.16, 165, 150, 0.1, saw), 'low', 900), 0.06), 0, 0.9).put(decay(filter(glide(0.2, 124, 110, 0.1, saw), 'low', 800), 0.08), 0.11, 1).put(clack(500, r), 0, 0.4).done(0.8), gain: 0.36, wet: 0.08 },
  build: { make: r => new Tape(1.3).put(thump(105, 38, 0.04, 0.13), 0, 1.3).put(metal(0.9, 130, 0.16, r), 0, 0.6).wide(() => hiss(0.5, r), 0.12, 0.35).put(clack(950, r), 0.24, 0.6).put(clack(1250, r), 0.36, 0.7).put(bell(784, 0.7, r), 0.42, 0.35).done(0.92, 1.2), gain: 0.65, wet: 0.25 },
  tick: { make: r => new Tape(0.2).put(clack(1900, r), 0, 0.7).put(decay(glide(0.14, 990, 980, 0.1), 0.03), 0, 0.6).done(0.8), gain: 0.36, wet: 0.1 },
  level: { make: r => { const t = sting([[0, 110, 0.2], [0.2, 130.8, 0.2], [0.4, 164.8, 1.6]], r); [659.3, 987.8, 1318.5].forEach((f, i) => t.put(bell(f, 1.3, r), 0.42 + i * 0.08, 0.35)); return t.done(0.92, 1.4); }, gain: 0.72, wet: 0.3 },
  clear: { make: r => sting([[0, 98, 0.17], [0.18, 110, 0.17], [0.36, 82.4, 1.5]], r).done(0.93, 1.4), gain: 0.7, wet: 0.3 },
  fail: { make: r => sting([[0, 98, 0.4], [0.42, 87.3, 0.4], [0.84, 65.4, 1.8]], r, false).done(0.9, 1.3), gain: 0.65, wet: 0.35 },
} satisfies Record<string, Effect>;
export type Sfx = keyof typeof EFFECTS;

/* ---------- things that keep going ---------- */
/** `rumble`, `roar` and `whine` are the ship; the other two are the air of a place. */
export const LOOPS = {
  rumble: (r: Rnd) => new Tape(4).wide(() => looped(4, s => { const n = filter(brown(s, r), 'low', 130), m = filter(noise(s, r), 'low', 9); norm(m); for (let i = 0; i < n.length; i++) n[i] *= 0.75 + m[i] * 0.35; return norm(n); }), 0, 1, 0.6).done(0.9, 1.6, true),
  roar: (r: Rnd) => new Tape(4).wide(() => looped(4, s => { const n = norm(filter(noise(s, r), 'band', 420, 0.35)), c = noise(s, r); for (let i = 0; i < c.length; i++) c[i] = Math.pow(c[i], 9); norm(filter(filter(c, 'low', 1500), 'high', 200)); return norm(add(n, c, 0, 0.55)); }), 0, 1, 0.8).done(0.85, 1.5, true),
  whine: () => { const t = new Tape(4); [[412, 0.5], [823.5, 0.8], [1236, 0.35], [1647.25, 0.4], [2470.5, 0.16]].forEach(([f, g], n) => { const s = sig(4); for (let i = 0; i < s.length; i++) { const x = i / SR; s[i] = sine(f * x + 0.35 * Math.sin(x * Math.PI * (n % 2 ? 3 : 5))) * (0.85 + 0.15 * Math.sin(x * Math.PI * 7)); } t.put(s, 0, g, (n % 2 ? 1 : -1) * 0.3); }); return t.done(0.6, 0, true); },
  wind: (r: Rnd) => { const t = new Tape(12); for (const [f, k, pan] of [[240, 1, -0.6], [430, 2, 0.6], [760, 3, 0]]) t.put(looped(12, s => { const n = norm(filter(noise(s, r), 'band', f, 1.1)); for (let i = 0; i < n.length; i++) n[i] *= 0.45 + 0.4 * Math.sin((i / SR / 12 * k + k * 0.21) * Math.PI * 2); return n; }), 0, 1 / k, pan); return t.done(0.7, 0, true); },
  room: (r: Rnd) => { const t = new Tape(12).wide(() => looped(12, s => norm(filter(brown(s, r), 'low', 380))), 0, 0.7, 0.9); const h = sig(12); for (let i = 0; i < h.length; i++) { const x = i / SR; h[i] = sine(55 * x) + sine(110 * x) * 0.5 + sine(165.5 * x) * 0.18 + sine(220 * x) * 0.1; } t.put(norm(h), 0, 0.42); for (let i = 0; i < 5; i++) t.put(filter(metal(1.6, 130 + r() * 260, 0.35, r), 'low', 900), 1 + i * 2.2 + r(), 0.05 + r() * 0.06, r() * 1.6 - 0.8, true); return t.done(0.7, 0, true); },
};
export type Loop = keyof typeof LOOPS;
