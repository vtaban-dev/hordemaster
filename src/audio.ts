import type { Clip } from './sound/dsp';
import { SR } from './sound/dsp';
import type { Loop, Sfx } from './sound/effects';
import type { Rendered } from './sound/worker';

export type { Sfx };
type Song = 'base' | 'calm' | 'fight';
type Place = 'open' | 'room';
interface Bank { takes: AudioBuffer[]; gain: number; wet: number; next: number }
interface Running { src: AudioBufferSourceNode; gain: GainNode }

const buffer = (c: Clip) => { const b = new AudioBuffer({ length: c.l.length, numberOfChannels: 2, sampleRate: SR }); b.copyToChannel(c.l, 0); b.copyToChannel(c.r, 1); return b; };

/** The mixer. `sound/` makes the recordings when the page opens; this plays them, places them in the world and gives them the echo of the room. */
class Sound {
  private ctx: AudioContext | null = null; private bus!: GainNode; private tune!: GainNode; private duck!: GainNode; private echo!: Record<Place, GainNode>;
  private bank = new Map<string, Bank>(); private loops = new Map<string, AudioBuffer>(); private running = new Map<string, Running>(); private last = new Map<Sfx, number>();
  private song: 'raid' | 'base' | '' = ''; private place: Place = 'open'; private hot = false; private ship = { d: 0, t: 0, pitch: 1 };
  music = 0.5; sfx = 0.8;

  constructor() {
    const w = new Worker(new URL('./sound/worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<Rendered>) => { const m = e.data; if (m.kind === 'effect') this.bank.set(m.name, { takes: m.takes.map(buffer), gain: m.gain, wet: m.wet, next: 0 }); else { this.loops.set(m.name, buffer(m.clip)); this.mood(); } if (m.kind === 'loop' && m.name === 'fight') w.terminate(); };
  }

  /** Browsers only allow sound after a click or key. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const c = this.ctx = new AudioContext({ latencyHint: 'interactive' }), gain = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, squeeze = (threshold: number, ratio: number, attack: number, release: number, to: AudioNode) => { const n = c.createDynamicsCompressor(); n.threshold.value = threshold; n.ratio.value = ratio; n.knee.value = 6; n.attack.value = attack; n.release.value = release; n.connect(to); return n; };
    const limit = squeeze(-3, 20, 0.001, 0.08, c.destination); this.bus = gain(this.sfx, squeeze(-12, 3, 0.004, 0.16, limit)); this.tune = gain(this.level, limit); this.duck = gain(1, this.tune);
    const hall = (sec: number, bright: number, early: number, level: number) => { const n = c.createConvolver(), b = c.createBuffer(2, sec * c.sampleRate, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let y = 0; for (let i = 0; i < d.length; i++) { const t = i / c.sampleRate, k = bright * Math.exp(-t * 2.2 / sec) + 0.03; y += (Math.random() * 2 - 1 - y) * k; d[i] = y * Math.exp(-t * 6 / sec) * Math.min(1, t / early); } for (let i = 0; i < 7; i++) d[Math.floor((early * 0.4 + Math.random() * early * 2.2) * c.sampleRate)] += (Math.random() - 0.5) * 0.9; } n.buffer = b; n.connect(this.bus); return gain(level, n); };
    this.echo = { room: hall(1.5, 0.55, 0.012, 1), open: hall(2.6, 0.22, 0.09, 0.7) }; this.mood();
  }
  private get level() { return this.music * 0.8; }
  volumes(music: number, sfx: number) { this.music = music; this.sfx = sfx; if (this.ctx) { this.tune.gain.value = this.level; this.bus.gain.value = sfx; } }

  /* ---------- things that keep going ---------- */
  playMusic(name: 'raid' | 'base') { if (name === this.song) return; this.song = name; this.hot = false; this.mood(); }
  /** The fight layer of the raid music. */
  heat(on: boolean) { if (on === this.hot) return; this.hot = on; this.mood(); }
  /** Where the listener is: under the sky or inside. */
  space(p: Place) { if (p === this.place) return; this.place = p; this.mood(); }
  private mood() {
    if (!this.ctx) return; const raid = this.song === 'raid', want: [Song | Loop, number, number][] = [['base', this.song === 'base' ? 1.5 : 0, 1.2], ['calm', raid ? 0.8 : 0, 0.8], ['fight', raid && this.hot ? 0.95 : 0, this.hot ? 0.12 : 1.4], ['wind', this.place === 'open' ? 0.16 : 0, 0.5], ['room', this.place === 'room' ? 0.2 : 0, 0.5]];
    // both raid layers start together and stay in step
    if (raid && !this.running.has('calm') && this.loops.has('calm') && this.loops.has('fight')) { const at = this.ctx.currentTime + 0.06; this.start('calm', this.duck, at); this.start('fight', this.duck, at); }
    if (!raid) { this.stop('calm'); this.stop('fight'); } else this.stop('base');
    for (const [name, v, tau] of want) { const music = name === 'base' || name === 'calm' || name === 'fight'; if (!this.running.has(name) && v > 0 && !(music && raid)) this.start(name, music ? this.duck : this.bus); this.running.get(name)?.gain.gain.setTargetAtTime(v, this.ctx.currentTime, tau / 3); }
  }
  private start(name: Song | Loop, to: AudioNode, at = 0) { const c = this.ctx!, b = this.loops.get(name); if (!b) return; const src = c.createBufferSource(), gain = c.createGain(); src.buffer = b; src.loop = true; gain.gain.value = 0; src.connect(gain).connect(to); src.start(at); this.running.set(name, { src, gain }); }
  private stop(name: Song | Loop) { const r = this.running.get(name); if (!r) return; this.running.delete(name); const t = this.ctx!.currentTime; r.gain.gain.setTargetAtTime(0, t, 0.3); r.src.stop(t + 2); }

  /** The ship's engines, told every frame while it flies: `power` 0..1.3, metres away. Falls silent by itself when nobody tells it any more. */
  engine(power: number, dist: number) {
    const c = this.ctx; if (!c) return; const t = c.currentTime, s = this.ship, dt = t - s.t; if (dt < 0.03) return;
    const v = dt < 0.3 ? (dist - s.d) / dt : 0; s.pitch += (Math.max(0.8, Math.min(1.25, 1 / (1 + v / 170))) - s.pitch) * Math.min(1, dt * 6); s.d = dist; s.t = t; const near = 1 / (1 + dist * 0.045);
    for (const [name, v, rate] of [['rumble', 0.8 * near, 0.7 + power * 0.35], ['roar', 0.52 * near * power, 0.62 + power * 0.42], ['whine', 0.13 * near * near, 0.55 + power * 0.5]] as const) {
      if (!this.running.has(name)) { const p = c.createStereoPanner(), send = c.createGain(); send.gain.value = 0.25; p.connect(this.bus); p.connect(send).connect(this.echo.open); this.start(name, p); } const r = this.running.get(name); if (!r) continue;
      const g = r.gain.gain; g.cancelScheduledValues(t); g.setTargetAtTime(power > 0.02 ? v : 0, t, power > 0.02 ? 0.07 : 0.28); g.setTargetAtTime(0, t + 0.25, 0.2); r.src.playbackRate.setTargetAtTime(rate * s.pitch, t, 0.12);
    }
  }

  /** `dist` in metres, `pan` from -1 (left) to 1 (right), `rate` is pitch and speed, `delay` in seconds. */
  play(name: Sfx, dist = 0, pan = 0, rate = 1, delay = 0) {
    const c = this.ctx, b = this.bank.get(name); if (!c || !b || this.sfx <= 0) return;
    const now = c.currentTime; if (now - (this.last.get(name) ?? -1) < 0.028) return; this.last.set(name, now);
    b.next = (b.next + 1 + Math.floor(Math.random() * Math.max(1, b.takes.length - 1))) % b.takes.length;
    const src = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), send = c.createGain(), near = 1 / (1 + dist * 0.075); src.buffer = b.takes[b.next]; src.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
    let head: AudioNode = src; if (dist > 3) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = Math.max(700, 17000 * Math.exp(-dist * 0.055)); head = src.connect(f); } // air swallows the highs
    g.gain.value = b.gain * near; send.gain.value = b.wet * Math.min(1.8, 0.8 + dist * 0.05); p.pan.value = Math.max(-0.85, Math.min(0.85, pan)); head.connect(g).connect(p).connect(this.bus); p.connect(send).connect(this.echo[this.place]); src.start(now + delay);
    if (name === 'boom' || name === 'slam' || name === 'roar' || name === 'touchdown') { const d = this.duck.gain, k = 1 - 0.6 * near; d.cancelScheduledValues(now); d.setTargetAtTime(k, now, 0.02); d.setTargetAtTime(1, now + 0.25, 0.35); }
  }
}
export const sound = new Sound();
