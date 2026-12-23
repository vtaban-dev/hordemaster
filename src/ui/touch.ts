import type { Input } from '../input';
import { USE } from '../keys';
import { el } from './dom';
import { icon, type Icon } from './icons';

/** How far the thumb moves the stick from rest to full speed, and how much a swipe turns compared with a mouse. */
const REACH = 50, SWIPE = 2.3;
/** Milliseconds without a sign of a finger before another may take its place. A thumb on the glass is never perfectly still for that long. */
const QUIET = 700;
interface Spot { clientX: number; clientY: number }
/** By index: not every Safari can loop over a TouchList. */
const finger = (list: TouchList, id: number) => { for (let i = 0; i < list.length; i++) if (list[i].identifier === id) return list[i]; return null; };
/** Thumb controls for a raid: a stick wherever the left thumb lands, look by swiping on the right, buttons around the right thumb. They write to the same `Input` as keys and mouse. */
export function touchControls(hud: HTMLElement, input: Input, pause: () => void) {
  const move = el('div', 'pad move', '<div class="stick"><i></i><b></b></div>'), look = el('div', 'pad look'), stick = move.querySelector<HTMLElement>('.stick')!, knob = stick.querySelector('b')!, key = (cls: string, name: Icon, label: string, tap = '') => { const b = el('button', `tb ${cls}`, icon(name)); b.setAttribute('aria-label', label); if (tap) b.dataset.tap = tap; hud.append(b); return b; };
  hud.prepend(move, look);
  const fire = key('fire', 'ammo', 'Fire'), aim = key('aim', 'aim', 'Aim'), salvo = key('salvo', 'rocket', 'Hold to lock rockets'), stop = key('stop', 'pause', 'Pause'), dodge = key('dodge', 'dodge', 'Dodge, hold to crouch'); key('jump', 'jump', 'Jump', 'Space');
  hud.querySelector<HTMLElement>('.arms')!.dataset.tap = 'NextGun'; hud.querySelector<HTMLElement>('.arms .ammo')!.dataset.tap = 'KeyR'; hud.querySelector<HTMLElement>('.near')!.dataset.tap = USE;
  /** Follows one finger from landing to lifting, by touch events alone: they always reach the element the finger landed on and always list every finger on the glass, so a lift that went missing shows at the next touch anywhere. Mice (an iPad's trackpad) come as pointer events. A second finger on the same control is ignored while the first one is alive. */
  const checks: ((touches: TouchList) => void)[] = [], follow = (on: HTMLElement, down: (at: Spot) => void, drag: (at: Spot, dx: number, dy: number) => void, up: () => void, only = '') => {
    let id: number | 'mouse' | null = null, x = 0, y = 0, heard = 0;
    const drop = () => { if (id !== null) { id = null; up(); } }, take = (who: number | 'mouse', at: Spot) => { drop(); id = who; x = at.clientX; y = at.clientY; heard = performance.now(); down(at); }, go = (at: Spot) => { heard = performance.now(); drag(at, at.clientX - x, at.clientY - y); x = at.clientX; y = at.clientY; };
    const mine = (e: Event) => !only || !!(e.target as HTMLElement).closest(only);
    checks.push(touches => { if (typeof id === 'number' && !finger(touches, id)) drop(); });
    on.addEventListener('touchstart', e => { if (mine(e) && (id === null || performance.now() - heard > QUIET)) take(e.changedTouches[0].identifier, e.changedTouches[0]); }, { passive: true });
    on.addEventListener('touchmove', e => { if (id === null && mine(e)) take(e.changedTouches[0].identifier, e.changedTouches[0]); const t = typeof id === 'number' && finger(e.changedTouches, id); if (t) go(t); }, { passive: true });
    on.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && mine(e)) { on.setPointerCapture(e.pointerId); take('mouse', e); } });
    on.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && id === 'mouse') go(e); });
    on.addEventListener('lostpointercapture', () => { if (id === 'mouse') drop(); });
  };
  for (const t of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) addEventListener(t, e => checks.forEach(f => f(e.touches)), { capture: true, passive: true });
  let ox = 0, oy = 0; const turn = (_: Spot, dx: number, dy: number) => { input.dx += dx * SWIPE; input.dy += dy * SWIPE; };
  const rest = () => { input.stick.x = input.stick.y = 0; input.down.delete('ShiftLeft'); stick.className = 'stick'; stick.style.left = stick.style.top = ''; knob.style.transform = ''; };
  follow(move, e => { ox = e.clientX; oy = e.clientY; const r = move.getBoundingClientRect(); stick.style.left = `${ox - r.left}px`; stick.style.top = `${oy - r.top}px`; stick.classList.add('on'); }, e => {
    const x = (e.clientX - ox) / REACH, y = (oy - e.clientY) / REACH, l = Math.hypot(x, y), k = Math.max(1, l), run = l > 1.35 && y > l * 0.7; // pushed well past the ring: sprint
    input.stick.x = l < 0.15 ? 0 : x / k; input.stick.y = l < 0.15 ? 0 : y / k; input.down[run ? 'add' : 'delete']('ShiftLeft'); stick.classList.toggle('run', run); knob.style.transform = `translate(${x / k * REACH}px, ${-y / k * REACH}px)`;
  }, rest);
  follow(look, () => undefined, turn, () => undefined);
  follow(fire, () => { input.buttons.add(0); input.clicked.add(0); }, turn, () => { input.buttons.delete(0); });
  follow(salvo, () => { input.buttons.add(2); }, turn, () => { input.buttons.delete(2); }); // on the turret, where aim used to be
  // a tap rolls; a thumb that stays down keeps the hero low until it lifts
  let low = 0; follow(dodge, () => { input.pressed.add('AltLeft'); low = window.setTimeout(() => { input.pressed.add('ControlLeft'); input.down.add('ControlLeft'); }, 320); }, turn, () => { clearTimeout(low); input.down.delete('ControlLeft'); });
  aim.addEventListener('pointerdown', () => { if (!input.buttons.delete(2)) input.buttons.add(2); });
  // a thumb that lands on a skill, jump or aim and stays down turns the view like anywhere else
  follow(hud, () => undefined, turn, () => undefined, '.skill, .aim, .jump, .arms, .near');
  stop.addEventListener('click', pause);
  hud.addEventListener('pointerdown', e => { const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tap]'); if (t) input.pressed.add(t.dataset.tap!); });
}
