import * as THREE from 'three';
import { sound, type Sfx } from '../audio';
import { REST, type Rig } from '../gfx/characters';
import type { Land } from '../gfx/factions';
import type { Fx } from '../gfx/fx';
import { Haul } from '../gfx/haul';
import { BAY, ease, mix, RAMP_FOOT, type Ship } from '../gfx/ship';

/** Where the hero stands when the ride is over, on the ship's own axis, and where the ship is by then. */
export const DROP = 8.4;
export const LIFTOFF = 7.2;
const ARRIVE = 8.6, PICKUP = 10, HOVER = 0.72, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * The two rides of a raid, played on the raid's own landing pad: the ship sets the hero down and leaves,
 * and comes back when it is over: first it hangs over the pad and pulls the stolen goods aboard, then it lands for the hero. Everything here is measured from the middle of the pad; `group` holds the ship there.
 */
export class Flight {
  t = 0; private cues = new Set<string>(); private x: number; private pace = 0; private stride = 0.6; private look = V(0, 0, 0);
  constructor(readonly kind: 'arrive' | 'pickup', private ship: Ship, private rig: Rig, private fx: Fx, private cam: THREE.PerspectiveCamera, private pad: { x: number; z: number }, private land: Land, private haul: Haul | null = null) { haul?.group.position.copy(ship.at); this.x = kind === 'arrive' ? BAY : 16; ship.group.visible = true; rig.root.visible = true; }
  private cue(name: Sfx, at: number, far = 0) { const id = name + at; if (this.t >= at && !this.cues.has(id)) { this.cues.add(id); sound.play(name, far); } }
  /** Feet on iron, then on stone. */
  private feet(d: number) { if ((this.stride -= d) > 0) return; this.stride = 1.25; if (this.x > BAY + 0.3) sound.play(this.x < RAMP_FOOT ? 'clank' : 'step', 3); }
  /** The hero walks along the ramp line towards `to`, `speed` metres a second. */
  private walk(to: number, speed: number, dt: number, crouch = 0) {
    const d = to - this.x, step = Math.min(Math.abs(d), speed * dt), dir = Math.sign(d); this.x += dir * step; this.feet(step); const v = dt > 0 ? step / dt : 0; this.pace = v; const at = this.ship.spot(this.x), r = this.rig.root; r.position.set(this.pad.x + at.x, at.y, this.pad.z + at.z); r.visible = this.x > BAY + 0.05;
    const face = this.kind === 'arrive' ? 1 : -1; r.rotation.y = Math.atan2(Math.cos(this.ship.yaw) * face, -Math.sin(this.ship.yaw) * face); this.rig.update({ ...REST, vz: this.pace, sprint: v > 4 ? 0.8 : 0, crouch, dt });
  }
  private shot(fov: number, from: THREE.Vector3, to: THREE.Vector3) { const c = this.cam; c.position.set(this.pad.x + from.x, Math.max(0.3, from.y), this.pad.z + from.z); this.look.set(this.pad.x + to.x, to.y, this.pad.z + to.z); c.lookAt(this.look); c.fov = fov; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); }
  private rattle(at: number) { return Math.sin(this.t * 47) * 0.05 * Math.max(0, 1 - Math.abs(this.t - at) * 2.2); }

  /** Returns true when the ride is over. */
  update(dt: number) {
    const t = this.t += dt, p = this.ship.group.position; if (this.kind === 'arrive') this.arrive(t, dt, p); else this.pickup(t, dt, p);
    this.ship.wash(this.fx, this.pad.x, this.pad.z, this.land.dust); sound.engine(this.ship.power, Math.hypot(this.pad.x + p.x - this.cam.position.x, p.y - this.cam.position.y, this.pad.z + p.z - this.cam.position.z)); return t >= (this.kind === 'arrive' ? ARRIVE : PICKUP + this.wait);
  }
  /** How much longer the pickup takes when there is something to steal. */
  private get wait() { return this.haul ? 2.9 : 0; }
  private arrive(t: number, dt: number, p: THREE.Vector3) {
    const { ship } = this, down = 4.7; this.cue('whoosh', 1.3); this.cue('touchdown', down - 0.05, 3); this.cue('ramp', down + 0.05, 2); this.cue('rampup', LIFTOFF - 0.6, 4); this.cue('ignite', LIFTOFF - 0.1, 5);
    if (t < LIFTOFF) { ship.approach((t + 0.5) / (down + 0.5), V(-120, 34, -46), t); ship.hatch(ease(down, down + 0.8, t) * (1 - ease(LIFTOFF - 0.55, LIFTOFF, t))); } else ship.leave(t - LIFTOFF, t);
    this.walk(t > down + 0.45 ? DROP : BAY, 3.6, dt, 0.5 * (1 - ease(4.3, 5.3, this.x)));
    if (t < 2.1) { const q = ease(0, 2.1, t); this.shot(52, V(p.x - mix(19, 13, q), p.y + mix(6.5, 3.6, q), p.z + mix(4, -7, q)), V(mix(p.x + 14, 14, 0.35 + q * 0.2), mix(p.y - 1, 5, 0.5), mix(p.z, 0, 0.5))); } // over the ship's shoulder: their base ahead
    else if (t < down + 0.5) { const q = ease(2.1, down, t); this.shot(56, V(mix(8, 7, q), 1 + this.rattle(down), mix(4.4, 5, q)), V(mix(p.x, -5, q), mix(p.y + 1.5, 2.6, q), mix(p.z, 0, q))); } // from the ground: it swings round and settles
    else { const q = ease(down + 0.5, ARRIVE, t), h = ship.spot(this.x); this.shot(46, V(h.x + mix(4.6, 4.2, q), mix(1, 1.5, q), mix(-2.6, -2, q)), V(h.x - 0.6, h.y + mix(1.5, 1.9, q), 0.2)); } // the hero comes down the ramp, the ship lifts behind
  }
  private pickup(t: number, dt: number, p: THREE.Vector3) {
    const { ship, haul } = this, D = this.wait, down = 3.9 + D, up = 6.6 + D, grab = 2.5; this.cue('whoosh', 0.9, 6); if (haul) { this.cue('beam', grab, 3); haul.update(t - grab, t); }
    this.cue('touchdown', down - 0.05, 3); this.cue('ramp', down + 0.05, 3); this.cue('rampup', up - 0.65, 3); this.cue('ignite', up - 0.05, 5); this.cue('whoosh', up + 1.5, 4);
    // with a haul the way down stops halfway, right above the crates
    const u = haul ? mix(mix(0.15, HOVER, 1 - (1 - Math.min(1, t / 2.6)) ** 2), 1, ease(grab + Haul.TIME, down, t)) : (t + 0.7) / (down + 0.7);
    if (t < up) { ship.approach(u, V(-110, 38, 50), t); ship.hatch(ease(down, down + 0.8, t) * (1 - ease(up - 0.65, up, t))); } else ship.leave(t - up, t, 0.5);
    const go = 3.1 + D; this.walk(t < go ? 14 : BAY, t < go ? 1 : this.x > RAMP_FOOT ? 5.6 : 3.6, dt, 0.5 * (1 - ease(4.3, 5.4, this.x)));
    if (haul && t < 2.3) { const q = ease(0, 2.3, t), h = ship.spot(this.x); this.shot(56, V(h.x + mix(3.8, 3.2, q), 1.7, -1.7), V(mix(h.x - 8, ship.at.x, 0.6), mix(3.2, p.y + 0.5, 0.5), mix(0, p.z, 0.6))); } // our ride comes in over the crates
    else if (haul && t < grab + Haul.TIME + 0.3) { const q = ease(2.3, grab + Haul.TIME + 0.3, t); this.shot(58, V(mix(2.6, 1.6, q), mix(0.9, 1.3, q), mix(7.4, 6.2, q)), V(ship.at.x + 0.4, mix(3.1, 4.6, q), 0)); } // and takes everything that is not nailed down
    else if (t < 3.3 + D) { const q = ease(D, 3.3 + D, t), h = ship.spot(this.x); this.shot(54, V(h.x + mix(3.6, 3, q), 1.6, -1.5), V(mix(h.x - 8, p.x, 0.75), mix(3, p.y + 1, 0.6), mix(0, p.z, 0.7))); } // our ride, over the hero's shoulder
    else if (t < 6.35 + D) { const q = ease(3.3 + D, 6.35 + D, t); this.shot(50, V(mix(4.8, 2.6, q), mix(0.8, 1.5, q) + this.rattle(down), mix(7.6, 6, q)), V(mix(-0.5, -2.6, q), mix(2, 2.7, q), 0)); } // a run for the ramp
    else { const q = ease(6.35 + D, PICKUP + D, t); this.shot(52, V(mix(9, 10.5, q), mix(1, 1.5, q), mix(-5.5, -7, q)), V(p.x + 1, p.y + 2.6, p.z)); } // and away
  }
}
