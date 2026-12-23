import { touch } from './mobile';
import { type Loop, LOOPS, type Sfx, SFX } from './sounds';

export type { Sfx };
type Song = 'raid' | 'base';
type Place = 'open' | 'room';
interface Running { src: AudioBufferSourceNode; gain: GainNode }

const file = (name: string) => `${import.meta.env.BASE_URL}audio/${name}.mp3`;

/** The mixer. The recordings are in `public/audio`; this loads and plays them, places them in the world and gives them the echo of the room. */
class Sound {
  private ctx: AudioContext | null = null; private master!: GainNode; private quiet = false; private off = 0; private bus!: GainNode; private tune!: GainNode; private duck!: GainNode; private echo!: Record<Place, GainNode>; private tone!: BiquadFilterNode;
  private bank = new Map<Sfx, { takes: AudioBuffer[]; next: number }>(); private loops = new Map<Loop, AudioBuffer>(); private running = new Map<Loop, Running>(); private last = new Map<Sfx, number>();
  private song: Song | '' = ''; private place: Place = 'open'; private hot = false; private rush = 0; private ship = { d: 0, t: 0, pitch: 1 };
  music = 0.5; sfx = 0.8;
  /** 1 is normal time. In slow motion everything already playing and everything new drags with it. */
  private drag = 1;
  slow(time: number) {
    const k = 0.5 + 0.5 * time; if (Math.abs(k - this.drag) < 0.004 && (k < 1 || this.drag === 1)) return; this.drag = k; const c = this.ctx; if (!c) return;
    for (const [name, r] of this.running) if (name !== 'rumble' && name !== 'roar' && name !== 'buggy' && name !== 'boat') r.src.playbackRate.setTargetAtTime(k, c.currentTime, 0.05);
  }

  constructor() {
    const decoder = new OfflineAudioContext(2, 1, 44100), load = async (name: string) => { const r = await fetch(file(name)); if (!r.ok) throw new Error(`${name}: ${r.status}`); return decoder.decodeAudioData(await r.arrayBuffer()); }, lost = (e: unknown) => console.warn('Sound not loaded', e);
    for (const [name, [takes]] of Object.entries(SFX) as [Sfx, number[]][]) { const b = { takes: [] as AudioBuffer[], next: 0 }; this.bank.set(name, b); for (let i = 0; i < takes; i++) load(`${name}-${i}`).then(c => b.takes.push(c), lost); }
    for (const name of Object.keys(LOOPS) as Loop[]) load(name).then(c => { this.loops.set(name, c); this.mood(); }, lost);
  }

  /** Browsers only allow sound after a click or key. */
  unlock() {
    if (this.ctx) { if (this.quiet) this.rest(false); else if (this.ctx.state !== 'running') void this.ctx.resume(); return; }
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.rest(true); else this.hold = 0; });
    if (touch) { // the earliest signs that a phone is about to put the page away: the system takes the finger over for its own swipe, then the window loses the focus
      const hush = (ms: number) => { this.hold = performance.now() + ms; this.rest(true); }, back = () => { this.hold = 0; };
      addEventListener('touchcancel', () => hush(900), { capture: true, passive: true }); addEventListener('blur', () => hush(Infinity)); addEventListener('pagehide', () => hush(Infinity)); addEventListener('focus', back); addEventListener('pageshow', back); addEventListener('touchstart', back, { capture: true, passive: true });
    }
    const c = this.ctx = new AudioContext({ latencyHint: 'interactive' }), gain = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, squeeze = (threshold: number, ratio: number, attack: number, release: number, to: AudioNode) => { const n = c.createDynamicsCompressor(); n.threshold.value = threshold; n.ratio.value = ratio; n.knee.value = 6; n.attack.value = attack; n.release.value = release; n.connect(to); return n; };
    const limit = squeeze(-3, 20, 0.001, 0.08, this.master = gain(1, c.destination)); this.bus = gain(this.sfx, squeeze(-12, 3, 0.004, 0.16, limit)); this.tune = gain(this.level, limit); this.duck = gain(1, this.tune);
    const hall = (sec: number, bright: number, early: number, level: number) => { const n = c.createConvolver(), b = c.createBuffer(2, sec * c.sampleRate, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let y = 0; for (let i = 0; i < d.length; i++) { const t = i / c.sampleRate, k = bright * Math.exp(-t * 2.2 / sec) + 0.03; y += (Math.random() * 2 - 1 - y) * k; d[i] = y * Math.exp(-t * 6 / sec) * Math.min(1, t / early); } for (let i = 0; i < 7; i++) d[Math.floor((early * 0.4 + Math.random() * early * 2.2) * c.sampleRate)] += (Math.random() - 0.5) * 0.9; } n.buffer = b; n.connect(this.bus); return gain(level, n); };
    this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.Q.value = 0.4; this.tone.frequency.value = 20000; this.tone.connect(this.duck);
    this.echo = { room: hall(1.5, 0.55, 0.012, 1), open: hall(2.6, 0.22, 0.09, 0.7) }; this.mood();
  }
  /** Until when, on the page's clock, a phone stays silent. */ private hold = 0;
  /** Silence while nobody is at the game. A page that freezes in the middle of a sound leaves its last moment ringing like a stuck key, so the zeros have to reach the speaker first: it fades, and only then the sound engine stops. While the page is hidden nothing may wake it. */
  rest(on: boolean) {
    const c = this.ctx, fast = touch || document.hidden; if (!c || on === this.quiet || (!on && (document.hidden || performance.now() < this.hold))) return; this.quiet = on; clearTimeout(this.off); const g = this.master.gain, t = c.currentTime;
    g.cancelScheduledValues(t); g.setTargetAtTime(on ? 0 : 1, t, on ? fast ? 0.004 : 0.08 : 0.06); if (on) this.off = window.setTimeout(() => void c.suspend(), fast ? 120 : 500); else void c.resume();
  }
  private get level() { return this.music * 0.8; }
  volumes(music: number, sfx: number) { this.music = music; this.sfx = sfx; if (this.ctx) { this.tune.gain.value = this.level; this.bus.gain.value = sfx; } }

  /* ---------- things that keep going ---------- */
  playMusic(name: Song) { if (name === this.song) return; this.song = name; this.hot = false; this.mood(); }
  /** A fight opens the raid music up, and a row of kills (`rush`, 0 to 1) pushes it further; between fights it plays muffled and lower. */
  heat(on: boolean, rush = 0) { if (on === this.hot && rush === this.rush) return; this.hot = on; this.rush = rush; this.mood(); }
  /** Where the listener is: under the sky or inside. */
  space(p: Place) { if (p === this.place) return; this.place = p; this.mood(); }
  /** Near death the music sinks under water, 0 to 1. */
  private low = 0;
  dull(k: number) { k = Math.round(k * 12) / 12; if (k === this.low) return; this.low = k; this.mood(); }
  /** The alarm of a base, 0 to 1. */
  private wail = 0;
  siren(k: number) { if (k === this.wail) return; this.wail = k; this.mood(); }
  private mood() {
    const c = this.ctx; if (!c) return; const t = c.currentTime;
    const raid = this.song === 'raid', open = !raid || this.hot, want: [Loop, number, number][] = [['music-base', this.song === 'base' ? 1.6 : 0, 0.4], ['music-raid', raid ? (this.hot ? 1 + this.rush * 0.45 : 0.6) : 0, this.hot ? 0.05 : 0.45], ['wind', this.place === 'open' ? 0.3 : 0, 0.17], ['room', this.place === 'room' ? 0.32 : 0, 0.17], ['siren', this.wail * 0.3, this.wail ? 0.12 : 0.5]];
    for (const [name, v, tau] of want) {
      const music = name.startsWith('music'); if (!this.running.has(name) && v > 0) this.start(name, music ? this.tone : this.bus); const r = this.running.get(name); if (!r) continue;
      r.gain.gain.setTargetAtTime(v, t, tau); if ((music || name === 'siren') && !v) { this.running.delete(name); r.src.stop(t + 3); }
    }
    this.tone.frequency.setTargetAtTime(open ? 20000 * Math.pow(0.028, this.low) : 1100, t, open && !this.low ? 0.05 : 0.45);
  }
  private start(name: Loop, to: AudioNode) { const c = this.ctx!, b = this.loops.get(name); if (!b) return; const src = c.createBufferSource(), gain = c.createGain(); src.buffer = b; src.loop = true; src.loopStart = 0.08; src.loopEnd = 0.08 + LOOPS[name]; gain.gain.value = 0; src.connect(gain).connect(to); src.start(0, 0.08); this.running.set(name, { src, gain }); }

  /** The engines of the ship, the buggy or the boat, told every frame while they run: `power` 0..1.3, metres away. Falls silent by itself when nobody tells it any more. */
  engine(power: number, dist: number, of: 'ship' | 'buggy' | 'boat' = 'ship') {
    const c = this.ctx; if (!c) return; const t = c.currentTime, s = this.ship, dt = t - s.t; if (dt < 0.03) return;
    const v = dt < 0.3 ? (dist - s.d) / dt : 0; s.pitch += (Math.max(0.8, Math.min(1.25, 1 / (1 + v / 170))) - s.pitch) * Math.min(1, dt * 6); s.d = dist; s.t = t; const near = 1 / (1 + dist * 0.045);
    const set: [Loop, number, number][] = of !== 'ship' ? [[of, 0.75 * near, 0.8 + power * 0.25]] : [['rumble', 1.1 * near, 0.75 + power * 0.25], ['roar', 1.1 * near * power, 0.72 + power * 0.28]];
    for (const [name, v, rate] of set) {
      if (!this.running.has(name)) { const p = c.createStereoPanner(), send = c.createGain(); send.gain.value = 0.25; p.connect(this.bus); p.connect(send).connect(this.echo.open); this.start(name, p); } const r = this.running.get(name); if (!r) continue;
      const g = r.gain.gain; g.cancelScheduledValues(t); g.setTargetAtTime(power > 0.02 ? v : 0, t, power > 0.02 ? 0.07 : 0.28); g.setTargetAtTime(0, t + 0.25, 0.2); r.src.playbackRate.setTargetAtTime(rate * s.pitch, t, 0.12);
    }
  }

  /** `dist` in metres, `pan` from -1 (left) to 1 (right), `rate` is pitch and speed, `delay` in seconds. */
  play(name: Sfx, dist = 0, pan = 0, rate = 1, delay = 0, loud = 1) {
    const c = this.ctx, b = this.bank.get(name); if (!c || !b?.takes.length || this.sfx <= 0) return;
    const [, gain, wet] = SFX[name], now = c.currentTime; if (now - (this.last.get(name) ?? -1) < 0.028) return; this.last.set(name, now);
    b.next = (b.next + 1 + Math.floor(Math.random() * Math.max(1, b.takes.length - 1))) % b.takes.length;
    const src = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), send = c.createGain(), near = 1 / (1 + dist * 0.075); src.buffer = b.takes[b.next]; src.playbackRate.value = rate * this.drag * (0.97 + Math.random() * 0.06);
    let head: AudioNode = src; if (dist > 3) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = Math.max(700, 17000 * Math.exp(-dist * 0.055)); head = src.connect(f); } // air swallows the highs
    g.gain.value = gain * near * loud; send.gain.value = wet * Math.min(1.8, 0.8 + dist * 0.05); p.pan.value = Math.max(-0.85, Math.min(0.85, pan)); head.connect(g).connect(p).connect(this.bus); p.connect(send).connect(this.echo[this.place]); src.start(now + delay);
    if (name === 'boom' || name === 'blast' || name === 'slam' || name === 'roar' || name === 'touchdown') { const d = this.duck.gain, k = 1 - 0.6 * near; d.cancelScheduledValues(now); d.setTargetAtTime(k, now, 0.02); d.setTargetAtTime(1, now + 0.25, 0.35); }
  }
}
export const sound = new Sound();
