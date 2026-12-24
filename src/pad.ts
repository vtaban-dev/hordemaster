import type { Input } from './input';
import { SKILL_KEYS, USE } from './keys';

/** The buttons of a PlayStation controller, in the order of the browser's standard layout. */
export const BUTTONS = ['cross', 'circle', 'square', 'triangle', 'l1', 'r1', 'l2', 'r2', 'create', 'options', 'l3', 'r3', 'up', 'down', 'left', 'right', 'ps', 'touchpad'] as const;
export type Button = typeof BUTTONS[number];
interface Spot { x: number; y: number }

/** Sticks never rest exactly in the middle and rarely reach the rim: both ends are cut off, and `bend` leaves fine steps near the middle. */
const REST = 0.13, RIM = 0.94;
export function curve(x: number, y: number, bend = 1): Spot { const l = Math.hypot(x, y); if (l <= REST) return { x: 0, y: 0 }; const k = Math.min(1, (l - REST) / (RIM - REST)) ** bend / l; return { x: x * k, y: y * k }; }
/** Which way a stick or the cross is pushed, for menus. */
export const way = (x: number, y: number): Button | null => Math.hypot(x, y) < 0.55 ? null : Math.abs(x) > Math.abs(y) ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up';

/** Radians a second at full tilt, how much faster a stick held at the rim gets, seconds until then, and what is left of it while aiming. */
const TURN = 3.1, TILT = 1.9, RUSH = 0.55, RUSH_IN = 0.45, STEADY = 0.62;
/** Seconds: a longer press of the dodge button crouches, and one of the reload button takes the gun on the ground; then the steps of a direction that is held in a menu. */
const LOW = 0.3, TAKE = 0.25, FIRST = 0.38, NEXT = 0.12;
/** What the raid says about the moment: whether the hero is off the ground, and what the use button would do. */
export interface Moment { sensitivity: number; speed: number; air: boolean; use: 'now' | 'hold' | '' }
const SKILLS: Partial<Record<Button, string>> = { l1: SKILL_KEYS.heal, r1: SKILL_KEYS.grenade, up: SKILL_KEYS.shield, right: SKILL_KEYS.frost, down: SKILL_KEYS.mine, left: SKILL_KEYS.fire };
/** What to press for a skill, as the interface shows it. */
export const SKILL_CAPS: Record<string, Button[]> = { heal: ['l1'], grenade: ['r1'], shield: ['up'], frost: ['right'], mine: ['down'], fire: ['left'], rage: ['l3', 'r3'], dive: ['cross', 'cross'] };

/** A game controller. It writes to the same `Input` as keys, mouse and thumbs, and takes over from them as soon as it is touched. */
export class Pad {
  /** The controller is what they play with right now. */ on = false; readonly held = new Set<Button>(); readonly pressed = new Set<Button>(); /** The direction to step to in a menu, at the pace of a held key. */ step: Button | null = null;
  left: Spot = { x: 0, y: 0 }; right: Spot = { x: 0, y: 0 }; l2 = 0; r2 = 0; rumbles = true; onChange: (on: boolean) => void = () => undefined;
  private at = -1; private going: Button | null = null; private wait = 0; private rim = 0; private since: Partial<Record<Button, number>> = {}; private run = false; private low = false; private took = true; private wrote = false;
  constructor(private input: Input) {
    input.rumble = (strong, weak, ms) => this.rumble(strong, weak, ms); const off = () => this.use(false);
    addEventListener('mousemove', e => { if (Math.hypot(e.movementX, e.movementY) > 3) off(); }); for (const t of ['mousedown', 'keydown', 'touchstart']) addEventListener(t, off, { capture: true, passive: true });
    addEventListener('gamepaddisconnected', e => { if (e.gamepad.index === this.at) { this.at = -1; off(); this.onLost(); } });
  }
  /** Its battery is empty, or somebody pulled the cable. */ onLost: () => void = () => undefined;
  private use(on: boolean) { if (this.on === on) return; this.on = this.input.pad = on; document.documentElement.classList.toggle('gamepad', on); if (!on) { this.held.clear(); this.rest(); } this.onChange(on); }

  /** Reads it. True while somebody does something with it. */
  poll(dt: number): boolean {
    this.pressed.clear(); this.step = null; const all = document.hasFocus() ? (navigator.getGamepads?.() ?? []).filter((g): g is Gamepad => !!g?.connected && g.mapping === 'standard') : [];
    const busy = (g: Gamepad) => g.buttons.some(b => b.value > 0.3) || g.axes.slice(0, 4).some(a => Math.abs(a) > 0.4), g = all.find(x => x.index === this.at && busy(x)) ?? all.find(busy) ?? all.find(x => x.index === this.at); if (!g) { if (this.held.size || this.wrote) { this.held.clear(); this.rest(); } return false; }
    const stirs = busy(g); if (stirs) { this.at = g.index; this.use(true); } if (!this.on) return false;
    this.left = curve(g.axes[0], g.axes[1]); this.right = curve(g.axes[2], g.axes[3], 1.9); this.l2 = g.buttons[6]?.value ?? 0; this.r2 = g.buttons[7]?.value ?? 0;
    BUTTONS.forEach((b, i) => { const v = g.buttons[i]?.value ?? 0, was = this.held.has(b); if (!was && v > 0.3) { this.held.add(b); this.pressed.add(b); this.since[b] = 0; } else if (was && v < 0.2) this.held.delete(b); else if (was) this.since[b]! += dt; });
    const go = (['up', 'down', 'left', 'right'] as const).find(b => this.held.has(b)) ?? way(this.left.x, this.left.y); if (go !== this.going) { this.going = go; this.wait = FIRST; this.step = go; } else if (go && (this.wait -= dt) <= 0) { this.wait = NEXT; this.step = go; }
    return stirs;
  }

  /** On foot or behind a gun on wheels. */
  play(dt: number, m: Moment) {
    const i = this.input, hit = (b: Button) => this.pressed.has(b), tap = (key: string) => i.pressed.add(key); this.wrote = true;
    i.stick.x = this.left.x; i.stick.y = -this.left.y; if (hit('l3')) this.run = !this.run; if (-this.left.y < 0.35) this.run = false; i.down[this.run ? 'add' : 'delete']('ShiftLeft');
    // a stick held at the rim turns faster and faster: slow enough to aim, quick enough to look behind
    this.rim = Math.hypot(this.right.x, this.right.y) > 0.97 && !this.held.has('l2') ? Math.min(1, this.rim + dt / RUSH_IN) : 0; const k = m.speed * dt / (0.0021 * m.sensitivity) * (this.held.has('l2') ? STEADY : 1); i.dx += this.right.x * TURN * (1 + RUSH * this.rim) * k; i.dy += this.right.y * TILT * k;
    if (hit('r2')) { i.buttons.add(0); i.clicked.add(0); } else if (!this.held.has('r2')) i.buttons.delete(0); if (hit('l2')) i.buttons.add(2); else if (!this.held.has('l2')) i.buttons.delete(2);
    if (hit('cross')) tap(m.air ? SKILL_KEYS.dive : 'Space'); if (hit('triangle')) tap('NextGun'); if (hit('touchpad') || hit('create')) tap('Tab');
    if (hit('circle')) tap('AltLeft'); if (this.held.has('circle') && !this.low && this.since.circle! > LOW) { this.low = true; tap('ControlLeft'); i.down.add('ControlLeft'); } if (this.low && !this.held.has('circle')) { this.low = false; i.down.delete('ControlLeft'); }
    // with a gun at their feet a tap still reloads; only holding it swaps
    if (hit('square')) { this.took = m.use !== 'hold'; if (this.took) tap(m.use ? USE : 'KeyR'); } if (!this.took && (this.held.has('square') ? this.since.square! > TAKE : true)) { this.took = true; tap(this.held.has('square') ? USE : 'KeyR'); }
    if ((hit('l3') && this.held.has('r3')) || (hit('r3') && this.held.has('l3'))) tap(SKILL_KEYS.rage); else if (hit('r3')) tap('Butt');
    for (const b of this.pressed) if (SKILLS[b]) tap(SKILLS[b]!);
  }
  /** Choosing between cards. */
  pick() { this.rest(); if (this.step === 'left' || this.step === 'right') this.input.pressed.add(this.step === 'left' ? 'ArrowLeft' : 'ArrowRight'); if (this.pressed.has('cross')) this.input.pressed.add('Enter'); }
  /** Lets go of everything it holds in the game. */
  rest() { if (!this.wrote) return; this.wrote = this.run = this.low = false; this.took = true; this.rim = 0; const i = this.input; i.stick.x = i.stick.y = 0; i.buttons.delete(0); i.buttons.delete(2); for (const k of ['ShiftLeft', 'ControlLeft']) i.down.delete(k); }
  private rumble(strong: number, weak: number, ms: number) {
    if (!this.on || !this.rumbles) return; const a = navigator.getGamepads?.()[this.at]?.vibrationActuator; void a?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) }).catch(() => undefined);
  }
}
