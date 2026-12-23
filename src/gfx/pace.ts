/** How much work a picture may cost, best first: contact shadows and reflections go before any sharpness does. */
export const STEPS = [{ rich: true, scale: 1 }, { rich: false, scale: 1 }, { rich: false, scale: 0.88 }, { rich: false, scale: 0.76 }, { rich: false, scale: 0.64 }, { rich: false, scale: 0.52 }] as const;
/** Seconds one judgement takes, the share of the wanted frames that counts as slow and as fine, and how long good times must last before a step back up. */
const WINDOW = 1.5, SLOW = 0.7, FINE = 0.83, PATIENCE = 8, LONGEST = 120;

/**
 * Picks the step from the frame times. Down when frames are slow, and back up once they are fine again: a loading hitch
 * must not blur the rest of the evening. A step up that turns out too heavy is taken back and tried less often.
 * A browser that holds every page at 30 frames (a laptop saving power) looks slow at any step, so there it stays sharp.
 */
export class Pace {
  step = 0; /** Seconds a frame took lately. */ mean = 1 / 60; private time = 0; private frames = 0; private good = 0; private wait = PATIENCE; private rose = false; private from = -1; private hold = 0; private skip = 1; private goal = 60;
  reset(step = 0) { this.step = step; this.time = this.frames = this.good = this.hold = 0; this.wait = PATIENCE; this.rose = false; this.from = -1; this.skip = 1; }
  /** What comes next is slow for a reason of its own and says nothing about the machine. */
  excuse() { this.skip = Math.max(this.skip, 0.3); this.time = this.frames = 0; }
  /** One frame took `dt` seconds, where `goal` frames a second are asked for. True when the step changed. */
  frame(dt: number, goal = 60): boolean {
    if (goal !== this.goal) { this.goal = goal; this.time = this.frames = 0; }
    dt = Math.min(dt, 0.15); if (this.skip > 0) { this.skip -= dt; return false; } // the change itself costs a moment
    this.time += dt; this.frames++; if (this.time < WINDOW) return false;
    const mean = this.mean = this.time / this.frames, was = this.step; this.time = this.frames = 0; this.hold -= WINDOW;
    if (mean > 1 / (goal * SLOW)) {
      this.good = 0; const capped = goal === 60 && mean > 0.031 && mean < 0.036;
      if (this.hold > 0 && capped) return false;
      if (this.rose) { this.wait = Math.min(LONGEST, this.wait * 2); this.rose = false; } if (this.from < 0) this.from = this.step;
      if (this.step >= 4 && capped) { this.step = this.from; this.from = -1; this.hold = LONGEST; } // two fifths of the pixels and still exactly 30: it is not the drawing
      else if (this.step < STEPS.length - 1) this.step++;
    } else {
      this.from = -1; this.good += WINDOW; if (this.rose && this.good >= WINDOW * 2) this.rose = false;
      if (this.step && mean < 1 / (goal * FINE) && this.good >= this.wait) { this.step--; this.rose = true; this.good = 0; }
    }
    if (this.step === was) return false; this.skip = 0.6; return true;
  }
}
