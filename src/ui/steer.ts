import type { Button, Pad } from '../pad';
import { el } from './dom';

/** Where the controller may go right now: `key` names the place, so that coming back finds the same button again. */
export interface Place { key: string; root: HTMLElement; /** Where to begin, if that is on the screen. */ start?: HTMLElement | null }
export interface Hooks { back(): void; press(e: HTMLElement): void; /** Something chosen lies at the edge of the picture or outside. */ reveal(e: HTMLElement, x: number, y: number): void; tick(): void }

export interface Box { left: number; right: number; top: number; bottom: number }
/** The nearest box in a direction: what lies straight ahead goes before what is near but aside. Exported for the tests. */
export function ahead<T>(from: Box, all: { of: T; box: Box }[], go: Button): T | null {
  const flat = go === 'left' || go === 'right', sign = go === 'right' || go === 'down' ? 1 : -1, near = (b: Box) => flat ? sign > 0 ? b.left : -b.right : sign > 0 ? b.top : -b.bottom, far = (b: Box) => flat ? sign > 0 ? b.right : -b.left : sign > 0 ? b.bottom : -b.top, mid = (b: Box) => (near(b) + far(b)) / 2, lo = (b: Box) => flat ? b.top : b.left, hi = (b: Box) => flat ? b.bottom : b.right;
  let best: T | null = null, least = Infinity;
  for (const { of, box } of all) {
    if (mid(box) - mid(from) < 6 || near(box) < near(from) + 2 && far(box) <= far(from) + 2) continue; const gap = Math.max(0, near(box) - far(from)), aside = Math.max(0, lo(box) - hi(from), lo(from) - hi(box)), off = Math.abs(lo(box) + hi(box) - lo(from) - hi(from)) / 2, d = gap + aside * 2.6 + off * 0.28 + Math.max(0, far(from) - near(box)) * 0.6;
    if (d < least) { least = d; best = of; }
  }
  return best;
}

const THINGS = 'button:not(:disabled):not(.x), input[type=range], .sign', FIRST = ['.slot.on', '.pin.on', '.tiles .tile.on', '.btn.big.gold', '.prefs input', '.go:not(.off)', '.btn.gold:not(.off)', '.raid'];
/** Things that show something about themselves as soon as they are chosen; what they are for is one press deeper. */
const SHOWS = '.tile, .pin, .slot', DEEPER: [from: string, to: string[]][] = [['.slot', ['.kit .tile.on', '.kit .tile', '.kit .now .btn']], ['.kit .tile', ['.kit .now .btn:not(.off)', '.kit .now .btn']], ['.tile', ['.pick .btn:not(.off)', '.pick .btn']], ['.pin', ['.poster .foot .btn.gold', '.poster .btn']]], OUTWARD: [from: string, to: string][] = [['.kit', '.slot.on'], ['.pick', '.tile.on'], ['.poster', '.pin.on']];

/** Going through the menus with a controller: a bright frame moves from button to button. */
export class Steer {
  private frame = el('div', 'aimed'); private at: HTMLElement | null = null; private box: Box = { left: 0, right: 0, top: 0, bottom: 0 }; private key = ''; private last = new Map<string, HTMLElement>();
  constructor(private home: HTMLElement, private hooks: Hooks) { this.frame.hidden = true; home.append(this.frame); }
  hide() { this.frame.hidden = true; }
  private list(root: HTMLElement) { return [...root.querySelectorAll<HTMLElement>(THINGS)].filter(e => this.there(e)); }
  private there(e: HTMLElement | null | undefined): e is HTMLElement { if (!e?.isConnected) return false; const r = e.getBoundingClientRect(); return r.width > 0 && getComputedStyle(e).visibility !== 'hidden'; }
  private find(root: HTMLElement, sel: string[]) { for (const s of sel) for (const e of root.querySelectorAll<HTMLElement>(s)) if (this.there(e)) return e; return null; }
  private go(e: HTMLElement, show: boolean) {
    this.at = e; this.last.set(this.key, e); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (show) { this.hooks.tick(); if (e.matches(SHOWS) && !e.dataset.why && !e.classList.contains('on')) this.hooks.press(e); const r = e.getBoundingClientRect(); this.hooks.reveal(e, r.left + r.width / 2, r.top + r.height / 2); }
  }
  update(pad: Pad, place: Place) {
    const root = place.root, moved = this.key !== place.key; if (moved) { this.key = place.key; this.at = null; }
    if (!this.there(this.at) || !root.contains(this.at)) { // it is gone, or this is a new place
      const was = this.last.get(this.key), all = this.list(root), mid = (b: Box) => [(b.left + b.right) / 2, (b.top + b.bottom) / 2], far = (e: HTMLElement) => { const [x, y] = mid(e.getBoundingClientRect()), [a, b] = mid(this.box); return Math.hypot(x - a, y - b); };
      const e = moved ? (place.start && root.contains(place.start) && place.start.matches(THINGS) ? place.start : null) ?? (this.there(was) && root.contains(was) ? was : null) ?? this.find(root, FIRST) ?? all[0] : this.find(root, ['.tile.on', '.pin.on']) ?? all.sort((a, b) => far(a) - far(b))[0]; if (!e) { this.hide(); if (pad.pressed.has('circle')) this.hooks.back(); return; } this.go(e, false);
    }
    const e = this.at!; if (pad.pressed.has('circle')) { const out = OUTWARD.find(([from, to]) => e.closest(from) && !e.matches(to) && this.find(root, [to])); if (out) { this.go(this.find(root, [out[1]])!, false); this.hooks.tick(); } else this.hooks.back(); return; }
    if (pad.pressed.has('cross')) { const deep = DEEPER.find(([from]) => e.matches(from)), to = deep && !e.dataset.why && this.find(root, deep[1]); if (to) { this.go(to, false); this.hooks.tick(); } else this.hooks.press(e); }
    else if (pad.pressed.has('l1') || pad.pressed.has('r1')) this.shelf(root, pad.pressed.has('r1') ? 1 : -1);
    else if (pad.step) {
      if (e instanceof HTMLInputElement && (pad.step === 'left' || pad.step === 'right')) { const was = e.value; e.value = String(+e.value + (pad.step === 'right' ? 1 : -1) * (+e.max - +e.min) / 20); if (e.value !== was) { e.dispatchEvent(new Event('input', { bubbles: true })); this.hooks.tick(); } }
      else { const to = ahead(e.getBoundingClientRect(), this.list(root).filter(x => x !== e).map(of => ({ of, box: of.getBoundingClientRect() })), pad.step); if (to) this.go(to, true); }
    }
    this.follow(root);
  }
  /** The shoulder buttons go through the tabs of a menu, or the slots of the loadout. */
  private shelf(root: HTMLElement, by: number) {
    const all = [...root.querySelectorAll<HTMLElement>('.shelf nav button')], tabs = all.length ? all : [...root.querySelectorAll<HTMLElement>('.slot:not([data-why])')], i = tabs.findIndex(e => e.classList.contains('on')); if (!tabs.length) return; const to = tabs[(i + by + tabs.length) % tabs.length]; this.hooks.press(to);
    if (all.length) { this.at = null; const e = this.find(root, FIRST) ?? this.list(root)[0]; if (e) this.go(e, false); } else this.go(to, false);
  }
  private follow(root: HTMLElement) {
    const e = this.at; if (!this.there(e)) { this.hide(); return; } const r = e.getBoundingClientRect(), dialog = root.closest('dialog') ?? this.home; if (this.frame.parentElement !== dialog) dialog.append(this.frame); // a dialog lies above everything else in the page
    this.box = { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; const s = this.frame.style; this.frame.hidden = false; s.transform = `translate(${r.left - 6}px, ${r.top - 6}px)`; s.width = `${r.width + 12}px`; s.height = `${r.height + 12}px`;
  }
}
