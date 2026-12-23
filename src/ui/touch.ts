import type { Input } from '../input';
import { el } from './dom';
import { icon, type Icon } from './icons';

/** How far the thumb moves the stick from rest to full speed, and how much a swipe turns compared with a mouse. */
const REACH = 50, SWIPE = 2.3;
/** Milliseconds without a sign of a finger before another may take its place. A thumb on the glass is never perfectly still for that long. */
const QUIET = 700;
/** Thumb controls for a raid: a stick wherever the left thumb lands, look by swiping on the right, buttons around the right thumb. They write to the same `Input` as keys and mouse. */
export function touchControls(hud: HTMLElement, input: Input, pause: () => void) {
  const move = el('div', 'pad move', '<div class="stick"><i></i><b></b></div>'), look = el('div', 'pad look'), stick = move.querySelector<HTMLElement>('.stick')!, knob = stick.querySelector('b')!, key = (cls: string, name: Icon, label: string, tap = '') => { const b = el('button', `tb ${cls}`, icon(name)); b.setAttribute('aria-label', label); if (tap) b.dataset.tap = tap; hud.append(b); return b; };
  hud.prepend(move, look);
  const fire = key('fire', 'ammo', 'Fire'), aim = key('aim', 'aim', 'Aim'), stop = key('stop', 'pause', 'Pause'), dodge = key('dodge', 'dodge', 'Dodge, hold to crouch'); key('jump', 'jump', 'Jump', 'Space');
  hud.querySelector<HTMLElement>('.arms')!.dataset.tap = 'NextGun'; hud.querySelector<HTMLElement>('.arms .ammo')!.dataset.tap = 'KeyR'; hud.querySelector<HTMLElement>('.near')!.dataset.tap = 'KeyE';
  /** Follows one finger from landing to lifting. A second finger on the same control waits while the first one is still busy, and takes over when that has gone quiet: phones now and then never report that a finger has lifted. */
  const lift: ((touches: TouchList) => void)[] = [], follow = (on: HTMLElement, down: (e: PointerEvent) => void, drag: (e: PointerEvent, dx: number, dy: number) => void, up: () => void, only = '') => {
    let id = -1, x = 0, y = 0, landed = 0, heard = 0, waiting: PointerEvent | null = null; const drop = () => { if (id >= 0) { id = -1; up(); } }, end = (e: PointerEvent) => { if (e.pointerId === id) drop(); }, take = (e: PointerEvent) => { drop(); id = e.pointerId; x = e.clientX; y = e.clientY; landed = heard = e.timeStamp; waiting = null; down(e); };
    // the list of fingers on the glass is the truth: a control that none of them began on is let go, and a second finger that turns out to be the only one takes over. A finger that has only just landed may not be in the list yet
    lift.push(touches => { const n = [...touches].filter(t => on.contains(t.target as Node)).length; if (id >= 0 && !n && (!touches.length || performance.now() - landed > 100)) drop(); if (waiting && n === 1) take(waiting); waiting = null; });
    on.addEventListener('pointerdown', e => { if (only && !(e.target as HTMLElement).closest(only)) return; try { on.setPointerCapture(e.pointerId); } catch { /* already lifted again */ } if (id < 0 || e.timeStamp - heard > QUIET) take(e); else waiting = e; });
    on.addEventListener('pointermove', e => { if (!only && id < 0 && e.pointerType === 'touch') take(e); if (e.pointerId !== id) return; heard = e.timeStamp; drag(e, e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY; });
    on.addEventListener('lostpointercapture', end); for (const t of ['pointerup', 'pointercancel'] as const) addEventListener(t, end);
  };
  for (const t of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) addEventListener(t, e => lift.forEach(f => f(e.touches)), { capture: true, passive: true });
  let ox = 0, oy = 0; const turn = (_: PointerEvent, dx: number, dy: number) => { input.dx += dx * SWIPE; input.dy += dy * SWIPE; };
  const rest = () => { input.stick.x = input.stick.y = 0; input.down.delete('ShiftLeft'); stick.className = 'stick'; stick.style.left = stick.style.top = ''; knob.style.transform = ''; };
  follow(move, e => { ox = e.clientX; oy = e.clientY; const r = move.getBoundingClientRect(); stick.style.left = `${ox - r.left}px`; stick.style.top = `${oy - r.top}px`; stick.classList.add('on'); }, e => {
    const x = (e.clientX - ox) / REACH, y = (oy - e.clientY) / REACH, l = Math.hypot(x, y), k = Math.max(1, l), run = l > 1.35 && y > l * 0.7; // pushed well past the ring: sprint
    input.stick.x = l < 0.15 ? 0 : x / k; input.stick.y = l < 0.15 ? 0 : y / k; input.down[run ? 'add' : 'delete']('ShiftLeft'); stick.classList.toggle('run', run); knob.style.transform = `translate(${x / k * REACH}px, ${-y / k * REACH}px)`;
  }, rest);
  follow(look, () => undefined, turn, () => undefined);
  follow(fire, () => { input.buttons.add(0); input.clicked.add(0); }, turn, () => { input.buttons.delete(0); });
  // a tap rolls; a thumb that stays down keeps the hero low until it lifts
  let low = 0; follow(dodge, () => { input.pressed.add('AltLeft'); low = window.setTimeout(() => { input.pressed.add('ControlLeft'); input.down.add('ControlLeft'); }, 320); }, turn, () => { clearTimeout(low); input.down.delete('ControlLeft'); });
  aim.addEventListener('pointerdown', () => { if (!input.buttons.delete(2)) input.buttons.add(2); });
  // a thumb that lands on a skill, jump or aim and stays down turns the view like anywhere else
  follow(hud, () => undefined, turn, () => undefined, '.skill, .aim, .jump, .arms, .near');
  stop.addEventListener('click', pause);
  hud.addEventListener('pointerdown', e => { const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tap]'); if (t) input.pressed.add(t.dataset.tap!); });
}
