/** All sound effects are synthesised here; only the two music tracks are files. */
export type Sfx = 'shield' | 'ping' | 'engine' | 'pistol' | 'smg' | 'shotgun' | 'ar' | 'rifle' | 'mg' | 'enemy' | 'laser' | 'hit' | 'head' | 'kill' | 'hurt' | 'reload' | 'loaded' | 'empty' | 'swap' | 'door' | 'alarm'
  | 'boom' | 'frost' | 'fire' | 'heal' | 'rage' | 'throw' | 'coin' | 'loot' | 'rare' | 'chest' | 'step' | 'dodge' | 'spawn' | 'slam' | 'click' | 'ok' | 'no' | 'level' | 'clear' | 'tick' | 'beam' | 'collect' | 'build';

class Sound {
  private ctx: AudioContext | null = null; private out!: GainNode; private noise!: AudioBuffer;
  private track: HTMLAudioElement | null = null; private trackName = ''; private last = new Map<Sfx, number>();
  music = 0.5; sfx = 0.8;

  /** Browsers only allow sound after a click or key. */
  unlock() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const c = this.ctx = new AudioContext(), comp = c.createDynamicsCompressor();
    this.out = c.createGain(); this.out.gain.value = this.sfx; comp.threshold.value = -16; comp.ratio.value = 5; this.out.connect(comp).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (this.track) void this.track.play().catch(() => undefined);
  }
  volumes(music: number, sfx: number) { this.music = music; this.sfx = sfx; if (this.out) this.out.gain.value = sfx; if (this.track) this.track.volume = music * 0.55; }
  playMusic(name: 'raid' | 'base') {
    if (name === this.trackName) return;
    this.trackName = name; this.track?.pause();
    const t = this.track = new Audio(`${import.meta.env.BASE_URL}audio/${name}.mp3`); t.loop = true; t.volume = this.music * 0.55; if (this.ctx) void t.play().catch(() => undefined);
  }

  private tone(type: OscillatorType, f0: number, f1: number, t: number, len: number, vol: number, to: AudioNode) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g).connect(to); o.start(t); o.stop(t + len + 0.02);
  }
  private hiss(kind: BiquadFilterType, f0: number, f1: number, t: number, len: number, vol: number, to: AudioNode, q = 0.8) {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = kind; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(f).connect(g).connect(to); s.start(t, Math.random() * 0.8); s.stop(t + len + 0.02);
  }

  /** `dist` in metres, `pan` from -1 (left) to 1 (right). */
  play(name: Sfx, dist = 0, pan = 0) {
    const c = this.ctx; if (!c || this.sfx <= 0) return;
    const now = c.currentTime; if (now - (this.last.get(name) ?? -1) < 0.028) return; this.last.set(name, now);
    const g = c.createGain(), p = c.createStereoPanner(); g.gain.value = 1 / (1 + dist * 0.09); p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); g.connect(p).connect(this.out);
    const t = now + 0.001, r = 0.95 + Math.random() * 0.1;
    const gun = (body: number, len: number, bright: number, vol: number) => { this.hiss('lowpass', bright, 300, t, len, vol, g); this.tone('triangle', body * r, body * 0.28, t, len * 0.8, vol * 0.9, g); this.hiss('highpass', 3000, 5000, t, 0.03, vol * 0.5, g); };
    const notes = (fs: number[], step: number, type: OscillatorType = 'triangle', vol = 0.22, len = 0.2) => fs.forEach((f, i) => this.tone(type, f, f, t + i * step, len, vol, g));
    switch (name) {
      case 'pistol': gun(230, 0.14, 5200, 0.42); break;
      case 'smg': gun(260, 0.09, 6400, 0.34); break;
      case 'ar': gun(190, 0.13, 5000, 0.42); break;
      case 'mg': gun(140, 0.14, 4000, 0.46); break;
      case 'shotgun': gun(120, 0.3, 3600, 0.65); this.tone('square', 900, 500, t + 0.24, 0.04, 0.06, g); break;
      case 'rifle': gun(150, 0.42, 7000, 0.62); break;
      case 'enemy': gun(320, 0.08, 3000, 0.2); break;
      case 'laser': this.tone('sawtooth', 1500, 140, t, 0.28, 0.25, g); this.hiss('bandpass', 3000, 600, t, 0.2, 0.25, g); break;
      case 'hit': this.tone('square', 780 * r, 520, t, 0.035, 0.07, g); break;
      case 'head': this.tone('square', 1500, 900, t, 0.06, 0.1, g); this.tone('sine', 2300, 2300, t, 0.12, 0.09, g); break;
      case 'kill': this.tone('triangle', 500, 160, t, 0.16, 0.2, g); this.hiss('lowpass', 900, 200, t, 0.18, 0.25, g); break;
      case 'hurt': this.tone('sawtooth', 190, 80, t, 0.16, 0.2, g); this.hiss('lowpass', 1200, 200, t, 0.12, 0.3, g); break;
      case 'reload': this.hiss('bandpass', 2200, 1400, t, 0.05, 0.4, g, 3); this.hiss('bandpass', 1300, 1700, t + 0.16, 0.06, 0.35, g, 3); break;
      case 'loaded': this.hiss('bandpass', 1900, 2600, t, 0.05, 0.5, g, 4); this.tone('square', 420, 300, t, 0.04, 0.08, g); break;
      case 'empty': this.hiss('bandpass', 3200, 2600, t, 0.03, 0.3, g, 5); break;
      case 'swap': this.hiss('bandpass', 1500, 2400, t, 0.09, 0.3, g, 2); break;
      case 'door': this.hiss('lowpass', 500, 1400, t, 0.5, 0.4, g); this.tone('sawtooth', 70, 120, t, 0.45, 0.13, g); this.hiss('bandpass', 700, 300, t + 0.48, 0.12, 0.5, g); break;
      case 'alarm': for (let i = 0; i < 3; i++) { this.tone('sawtooth', 520, 690, t + i * 0.32, 0.26, 0.1, g); } break;
      case 'boom': this.hiss('lowpass', 2600, 60, t, 0.9, 1, g); this.tone('sine', 110, 28, t, 0.7, 0.9, g); break;
      case 'slam': this.hiss('lowpass', 900, 50, t, 0.6, 0.8, g); this.tone('sine', 80, 25, t, 0.6, 1, g); break;
      case 'shield': this.tone('sine', 140, 720, t, 0.5, 0.3, g); this.tone('triangle', 280, 1440, t + 0.05, 0.5, 0.12, g); this.hiss('bandpass', 600, 4200, t, 0.55, 0.22, g); break;
      case 'ping': this.tone('sine', 1900 * r, 900, t, 0.16, 0.12, g); this.hiss('highpass', 5000, 2500, t, 0.06, 0.12, g); break;
      case 'frost': this.hiss('highpass', 1200, 7000, t, 0.7, 0.3, g); notes([1900, 2500, 3100, 2700], 0.05, 'sine', 0.09, 0.4); break;
      case 'fire': this.hiss('lowpass', 500, 3000, t, 0.55, 0.6, g); this.tone('sawtooth', 90, 200, t, 0.4, 0.12, g); break;
      case 'heal': notes([523, 659, 784, 1046], 0.06, 'sine', 0.18, 0.35); break;
      case 'rage': this.tone('sawtooth', 70, 260, t, 0.6, 0.28, g); this.hiss('lowpass', 300, 2600, t, 0.6, 0.4, g); break;
      case 'throw': case 'dodge': this.hiss('bandpass', 600, 1700, t, 0.2, 0.4, g, 1.4); break;
      case 'coin': notes([1180 * r, 1770 * r], 0.045, 'triangle', 0.09, 0.09); break;
      case 'collect': notes([660, 880, 1100, 1320], 0.05, 'triangle', 0.14, 0.14); break;
      case 'loot': notes([587, 880], 0.08, 'triangle', 0.2, 0.22); break;
      case 'rare': notes([523, 784, 1046, 1568], 0.09, 'sawtooth', 0.09, 0.5); break;
      case 'chest': this.hiss('bandpass', 500, 1500, t, 0.18, 0.5, g, 2); notes([440, 660, 880, 1320], 0.07, 'triangle', 0.17, 0.3); break;
      case 'step': this.hiss('lowpass', 420 * r, 150, t, 0.07, 0.13, g); break;
      case 'spawn': this.hiss('bandpass', 400, 1300, t, 0.35, 0.3, g); this.tone('sine', 160, 320, t, 0.3, 0.14, g); break;
      case 'click': this.tone('square', 680, 460, t, 0.035, 0.07, g); break;
      case 'ok': notes([520, 780], 0.06, 'triangle', 0.16, 0.13); break;
      case 'no': notes([220, 165], 0.09, 'square', 0.08, 0.12); break;
      case 'build': this.hiss('lowpass', 700, 80, t, 0.3, 0.7, g); notes([330, 440, 660], 0.09, 'triangle', 0.15, 0.2); break;
      case 'level': notes([392, 523, 659, 784, 1046], 0.1, 'sawtooth', 0.1, 0.5); break;
      case 'clear': notes([392, 587, 784], 0.1, 'triangle', 0.22, 0.4); break;
      case 'tick': this.tone('square', 980, 980, t, 0.04, 0.07, g); break;
      case 'engine': this.hiss('lowpass', 180, 700, t, 2.6, 0.7, g); this.hiss('bandpass', 420, 1500, t + 0.2, 2.2, 0.18, g); this.tone('sawtooth', 46, 88, t, 2.4, 0.16, g); break;
      case 'beam': this.tone('sine', 220, 1400, t, 1.4, 0.25, g); this.hiss('highpass', 900, 6000, t, 1.4, 0.2, g); break;
    }
  }
}
export const sound = new Sound();
