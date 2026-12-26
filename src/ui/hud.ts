import * as THREE from 'three';
import { SKILL_KEYS, USE } from '../keys';
import { RES, SKILL_IDS, SKILL_INFO, short, clock, BUILDING_INFO, type Res } from '../rules/data';
import { boost, count, STREAK, streakStep, type Boost } from '../rules/boosts';
import { dps, itemName, POWERS, rarityColor } from '../rules/loot';
import { sound } from '../audio';
import { MACHINES } from '../rules/night';
import type { Lesson } from '../raid/coach';
import { Flyer } from '../raid/flyer';
import { RES_COLOR, type Raid } from '../raid/raid';
import { sideDir } from '../gfx/rooms';
import { sees } from '../raid/world';
import { SPECIALS } from '../rules/specials';
import { density, touch } from '../mobile';
import { cap, either, padded } from './caps';
import { SKILL_CAPS } from '../pad';
import { el, esc } from './dom';
import { tr } from '../lang';
import { icon } from './icons';
import { weaponPicture } from './pictures';

interface Num { p: THREE.Vector3; text: string; head: boolean; age: number; dx: number }
/** Everything drawn over a raid. Text lives in the DOM; numbers, bars and the map are drawn on canvases. */
export class Hud {
  readonly el = el('div', 'hud'); private raid: Raid | null = null; private nums: Num[] = []; private $: Record<string, HTMLElement> = {}; private marks = 0; private hurts: { x: number; z: number; age: number }[] = []; private toastT = 0; private bannerT = 0; private tally: Partial<Record<Res | 'gold', { n: number; at: number }>> = {}; private skillEls: { id: string; fill: HTMLElement; el: HTMLElement; num: HTMLElement }[] = []; private over: CanvasRenderingContext2D; private map: CanvasRenderingContext2D; private lastNear: unknown = null; private stepKey = ''; private stepT = 0; private feed: { el: HTMLElement; t: number }[] = []; private cache = new Map<string, string>();

  constructor(parent: HTMLElement) {
    this.el.hidden = true;
    this.el.innerHTML = `<canvas class="over"></canvas><div class="scope"></div>
      <div class="cross"><i></i><i></i><i></i><i></i><b></b></div><div class="mark"><i></i><i></i><i></i><i></i></div>
      <div class="top"><div class="clock"><b class="us" data-k="us"></b>${icon('clock')}${icon('machinery')}<span data-k="clock"></span><b class="them" data-k="them"></b></div></div><div class="step"><div class="pips" data-k="pips"></div><strong data-k="left"></strong><small data-k="how"></small></div>
      <div class="corner"><canvas class="map" width="380" height="380"></canvas><div class="lives" data-k="lives"></div></div><div class="perks" data-k="perks"></div><div class="streak" data-k="streak"><b></b><strong></strong><i></i></div>
      <div class="tally" data-k="tally"></div><div class="feed" data-k="feed"></div>
      <div class="vitals"><div class="skills" data-k="skills"></div><div class="bar hp"><i data-k="hpLag"></i><b data-k="hp"></b><span data-k="hpText"></span></div><div class="bar sta"><b data-k="sta"></b><span data-k="staText"></span></div></div>
      <div class="arms"><div class="gun" data-k="gun"></div><div class="ammo"><b data-k="ammo"></b><span data-k="reserve"></span></div><div class="racks" data-k="racks"></div></div>
      <div class="banner" data-k="banner"><h2></h2><p></p></div><div class="toast" data-k="toast"></div><div class="near" data-k="near"></div><div class="coach" data-k="coach"></div><div class="thumb" data-k="thumb"><i></i></div><div class="meet" data-k="meet"></div>
      <div class="death" data-k="death"><h1>You're down</h1><p></p></div><div class="fade" data-k="fade"></div><div class="choose" data-k="choose"></div>
      <div class="keys" data-k="keys">${either(touch ? '<span>Push the stick far up to sprint</span><span>Hold dodge to crouch</span><span>Tap the gun to switch, its ammo to reload</span><span>Fire up close to hit with the gun</span>' : `<span><kbd>W A S D</kbd>Move</span><span><kbd>Shift</kbd>Sprint</span><span><kbd>Space</kbd>Jump</span><span><kbd>C</kbd>Crouch</span><span><kbd>Alt</kbd>Dodge</span><span><kbd>LMB</kbd>Fire</span><span><kbd>RMB</kbd>Aim</span><span><kbd>R</kbd>Reload</span><span><kbd>1–4</kbd>Weapon</span><span><kbd>F</kbd>Take</span><span><kbd>Tab</kbd>View</span><span><kbd>LMB</kbd>Up close: hit with the gun</span>`, `<span>${cap('ls')}Move</span><span>${cap('rs')}Look</span><span>${cap('l3')}Sprint</span><span>${cap('cross')}Jump</span><span>${cap('circle')}Dodge, hold to crouch</span><span>${cap('r2')}Fire</span><span>${cap('l2')}Aim</span><span>${cap('square')}Reload, hold to take</span><span>${cap('triangle')}Weapon</span><span>${cap('r3')}Hit with the gun</span><span>${cap('touchpad')}View</span>`)}</div>`;
    parent.append(this.el); this.el.querySelectorAll<HTMLElement>('[data-k]').forEach(e => { this.$[e.dataset.k!] = e; }); this.over = this.el.querySelector<HTMLCanvasElement>('.over')!.getContext('2d')!; this.map = this.el.querySelector<HTMLCanvasElement>('.map')!.getContext('2d')!;
  }
  /** Writes to the DOM only when the text changed. */
  private text(k: string, v: string, html = false) { if (this.cache.get(k) === v) return; this.cache.set(k, v); if (html) this.$[k].innerHTML = v; else this.$[k].textContent = v; }

  start(r: Raid) {
    this.raid = r; this.el.hidden = false; this.nums = []; this.hurts = []; this.tally = {}; this.cache.clear(); this.stepKey = ''; this.$.tally.innerHTML = ''; this.$.feed.innerHTML = ''; this.feed = []; this.fade(false, 0.8); this.died(-1); this.lastNear = null; this.$.near.className = 'near';
    this.coach(null); this.$.keys.className = r.level < 3 && !r.coach ? 'keys on' : 'keys'; this.$.skills.innerHTML = '';
    this.choose(null); this.skillEls = (touch ? SKILL_IDS : Object.keys(SKILL_KEYS) as typeof SKILL_IDS).map(id => { const own = r.skills.some(s => s.id === id), e = el('div', `skill${own ? '' : ' off'}`, `${icon(own ? id : 'lock')}<i></i><em></em><kbd>${SKILL_KEYS[id].slice(3)}</kbd><samp class="ifpad"><samp class="on-pad">${SKILL_CAPS[id].map(cap).join('')}</samp></samp>`); e.dataset.tap = SKILL_KEYS[id]; e.style.setProperty('--c', SKILL_INFO[id].color); this.$.skills.append(e); return { id, el: e, fill: e.querySelector('i')!, num: e.querySelector('em')! }; }); this.weapon();
  }
  stop() { this.finale(false); this.raid = null; this.el.hidden = true; }

  /** A lesson to follow, or none; `well` when the last one was done. */
  coach(l: Lesson | null, well = false) {
    const e = this.$.coach, thumb = this.$.thumb; this.el.querySelector('.show')?.classList.remove('show'); this.el.classList.toggle('teach', !!l); thumb.className = 'thumb'; if (!l) { e.className = `coach${well ? ' well' : ''}`; if (well) sound.play('ping'); return; }
    e.innerHTML = `${either(`${touch ? '' : l.keys.map(k => `<kbd>${k}</kbd>`).join('')}<span>${l[touch ? 'touch' : 'text']}</span>`, `${l.pad.map(cap).join('')}<span>${l.text}</span>`)}${icon('check')}`; e.className = 'coach on'; const m = l.mark ? this.el.querySelector(l.mark) : null; if (l.mark !== '.stick') m?.classList.add('show');
    // a finger that does it first, where the player's own has to go
    if (touch) { const r = m?.getBoundingClientRect(); thumb.style.left = `${r ? r.left + r.width / 2 : innerWidth * 0.72}px`; thumb.style.top = `${r ? r.top + r.height / 2 : innerHeight * 0.42}px`; thumb.className = `thumb on ${l.id === 'move' || l.id === 'look' ? l.id : 'tap'}`; }
  }

  /** Three cards to pick a power from, or none. */
  choose(cards: Boost[] | null) {
    const own = this.raid!.boosts; this.el.classList.toggle('choosing', !!cards);
    if (cards) this.$.choose.innerHTML = `<h2>Pick a power</h2><p>It lasts until the end of this raid</p>${either('', `<p class="how">${cap('ls')} Choose ${cap('cross')} Take</p>`)}<div>${cards.map((b, i) => `<button class="card" data-tap="Digit${i + 1}" style="--c:${b.color};--i:${i}">${icon(b.icon)}<h3>${esc(b.name)}</h3><p>${esc(b.text)}</p>${count(own, b.id) ? `<small>You have ${count(own, b.id)}</small>` : ''}${touch ? '' : either(`<kbd>${i + 1}</kbd>`, '')}</button>`).join('')}</div>`;
    this.text('perks', [...new Set(own)].map(id => { const b = boost(id), n = count(own, id); return `<i style="--c:${b.color}">${icon(b.icon)}${n > 1 ? `<b>${n}</b>` : ''}</i>`; }).join(''), true); if (cards) this.choosing();
  }
  choosing() { const on = this.raid!.choice?.on; if (!touch || padded()) [...this.$.choose.querySelectorAll('.card')].forEach((e, i) => e.classList.toggle('on', i === on)); }
  /** A new step in the row of kills. */
  streak(at: number) { const e = this.$.streak; e.querySelector('strong')!.textContent = STREAK.names[at - 1]; e.style.setProperty('--k', String(at)); e.classList.remove('up'); void e.offsetWidth; e.classList.add('up'); }

  banner(title: string, sub: string) { const b = this.$.banner; b.querySelector('h2')!.textContent = title; b.querySelector('p')!.textContent = sub; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); this.bannerT = 3; }
  /** Who has just walked in, in letters nobody misses. */
  meet(b: { name: string; line: string; color: string } | null) { const m = this.$.meet; m.classList.toggle('on', !!b); if (b) { m.style.setProperty('--c', b.color); m.innerHTML = `<i></i><div><small>Boss</small><h2>${tr(b.name).split(' ').map(w => `<span>${esc(w)}</span>`).join('')}</h2><p>${esc(b.line)}</p></div><em>${either(touch ? 'Tap to skip' : 'Space to skip', `${cap('cross')} Skip`)}</em>`; } }
  toast(t: string, kind: 'warn' | 'good', seconds = 2.4) { const e = this.$.toast; e.textContent = t; e.className = `toast on ${kind}`; this.toastT = seconds; }
  /** Film bars and nothing else on the screen. */
  /** Only the crosshair and, on a phone, the buttons of a gun on wheels (raid/convoy.ts). */
  gunner(on: boolean) { this.el.hidden = !on; this.el.classList.remove('scoped', 'aiming', 'blind', 'hot', 'reloading'); this.el.classList.toggle('gunner', on); this.fade(false, 0.5); }
  finale(on: boolean) { this.el.classList.toggle('finale', on); }
  fight(on: boolean) { this.el.classList.toggle('fight', on); }
  fade(on: boolean, s: number) { const f = this.$.fade; f.style.transition = 'none'; f.style.opacity = on ? '0' : '1'; void f.offsetWidth; f.style.transition = `opacity ${s}s ease-in`; f.style.opacity = on ? '1' : '0'; }
  mark(kind: 'hit' | 'head' | 'kill') { const m = this.el.querySelector('.mark')!; if (kind === 'hit' && this.marks > 0.12) return; m.className = 'mark'; void (m as HTMLElement).offsetWidth; m.className = `mark on ${kind}`; this.marks = 0.25; }
  kill(name: string, head: boolean) { const e = el('div', head ? 'head' : '', `${icon('skull')} ${esc(name)}${head ? ' <b>Headshot</b>' : ''}`); this.$.feed.prepend(e); this.feed.unshift({ el: e, t: 3.5 }); while (this.feed.length > 5) this.feed.pop()!.el.remove(); }
  hurtFrom(x: number, z: number) { this.hurts.push({ x, z, age: 0 }); if (this.hurts.length > 6) this.hurts.shift(); }
  died(lives: number) { const d = this.$.death; d.classList.toggle('on', this.raid?.state === 'dead'); d.querySelector('p')!.textContent = this.raid?.match ? 'You are back in a moment' : lives > 0 ? `${lives} ${lives === 1 ? 'resurrection' : 'resurrections'} left` : lives === 0 ? 'Last life' : 'No resurrections left'; }
  number(p: THREE.Vector3, n: number | string, head: boolean) { this.nums.push({ p, text: typeof n === 'string' ? tr(n) : short(n), head, age: 0, dx: (Math.random() - 0.5) * 60 }); if (this.nums.length > 40) this.nums.shift(); }
  loot(res: Res | 'gold', n: number) { const t = this.tally[res] ??= { n: 0, at: 0 }; t.n += n; t.at = this.raid!.time; this.text('tally', ([...RES, 'gold'] as const).filter(k => this.tally[k]).map(k => `<div style="color:${RES_COLOR[k]}">${icon(k)}${short(this.tally[k]!.n + 0.5)}</div>`).join(''), true); }
  weapon() {
    const r = this.raid; if (!r) return; const g = r.gun; this.text('ammo', String(g.ammo)); this.text('reserve', String(g.reserve)); this.$.ammo.classList.toggle('low', g.ammo <= g.w.magazine * 0.25);
    this.text('gun', `<img src="${weaponPicture(g.item.alias, g.item.rarity)}" alt=""><strong style="color:${rarityColor(g.item.rarity)}">${esc(itemName(g.item))}</strong>`, true); this.text('racks', r.slots.map((s, i) => s ? `<i class="${i === r.slot ? 'on' : ''}" style="--c:${rarityColor(s.item.rarity)}"></i>` : '').join(''), true);
  }

  update(dt: number) {
    const r = this.raid!; const p = r.player, hp = p.hp / p.maxHp; this.marks -= dt;
    this.text('clock', r.night ? String(r.night.scrap) : clock(r.clock)); this.el.classList.toggle('match', !!r.match); if (r.match) { this.text('us', String(r.match.us)); this.text('them', String(r.match.them)); } this.el.classList.toggle('night', !!r.night); this.el.classList.toggle('hurry', !r.night && r.clock < 30); this.el.classList.toggle('defend', !!r.stock); this.el.classList.toggle('calm', !!r.room.room.spec.mood); this.steps();
    this.text('lives', Array.from({ length: 3 }, (_, i) => `<i class="${i < r.lives ? 'on' : ''}">${icon('heal')}</i>`).join(''), true);
    this.$.hp.style.transform = `scaleX(${hp})`; this.$.hpLag.style.transform = `scaleX(${hp})`; this.text('hpText', `${Math.ceil(p.hp)}`); this.$.sta.style.transform = `scaleX(${p.sta / p.maxSta})`; this.text('staText', `${Math.floor(p.sta)}`);
    for (const s of this.skillEls) { const k = r.skills.find(x => x.id === s.id); if (!k) continue; const left = Math.max(0, k.ready - r.time); s.fill.style.transform = `scaleY(${left / k.cooldown})`; s.num.textContent = left > 0 ? String(Math.ceil(left)) : ''; s.el.classList.toggle('ready', left <= 0 && p.sta >= k.cost); }
    const row = r.streak, st = this.$.streak, on = streakStep(row.n) > 0; st.classList.toggle('on', on); if (on) { st.querySelector('b')!.textContent = `${row.n}`; st.querySelector<HTMLElement>('i')!.style.transform = `scaleX(${Math.max(0, row.t / STREAK.gap)})`; }
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) this.$.toast.className = 'toast'; if (this.bannerT > 0 && (this.bannerT -= dt) <= 0) this.$.banner.classList.remove('on'); if (r.time > 22) this.$.keys.className = 'keys'; for (const f of this.feed) if ((f.t -= dt) < 0) f.el.classList.add('gone');
    const spread = r.gun.w.cls === 'Shotgun' ? r.scatter * innerHeight / 2 / Math.tan(r.camera.fov * Math.PI / 360) /* as wide as the pellets fly */ : 7 + (1 - r.gun.w.accuracy) * 34 * (1 - p.aim * 0.5) + Math.min(10, Math.hypot(p.vx, p.vz)), c = this.el.querySelector<HTMLElement>('.cross')!; c.style.setProperty('--s', `${spread}px`); this.el.classList.toggle('scoped', r.scoped); this.el.classList.toggle('aiming', p.aim > 0.5); this.el.classList.toggle('ducked', p.wantCrouch); this.el.classList.toggle('blind', !p.alive || p.reload > 0); c.style.setProperty('--r', `${p.reload > 0 ? (1 - p.reload) * 360 : 0}deg`);
    const deal = !r.near && r.night?.deal; if (r.victim) { if (this.lastNear !== 'victim') { this.lastNear = 'victim'; this.$.near.innerHTML = `<div><strong>Finish him</strong><span>Health and ammo</span></div>${either(touch ? '<span class="btn gold small">Now</span>' : `<kbd>${USE.slice(3)}</kbd>`, cap('square'))}`; this.$.near.className = 'near on'; } }
    else if (!r.near && r.prey) { if (this.lastNear !== 'prey') { this.lastNear = 'prey'; this.$.near.innerHTML = `<div><strong>Take down</strong><span>${esc(r.prey.name)}, without a sound</span></div>${either(touch ? '<span class="btn gold small">Now</span>' : `<kbd>${USE.slice(3)}</kbd>`, cap('square'))}`; this.$.near.className = 'near on'; } }
    else if (deal) { const key = `${deal.kind}${deal.cost}${deal.note}${deal.ok}`; if (key !== this.lastNear) { this.lastNear = key; const n = this.$.near; n.innerHTML = `<div><strong>${esc(deal.name)}</strong><span>${esc(deal.note)}</span></div><span class="cost${deal.ok ? '' : ' short'}">${icon('machinery')}${deal.cost}</span>${either(touch ? '<span class="btn gold small">Buy</span>' : `<kbd>${USE.slice(3)}</kbd>`, cap('square'))}`; n.className = 'near on'; } }
    else if (r.near !== this.lastNear) { this.lastNear = r.near; const n = this.$.near; if (r.near) { const it = r.near.item, d = dps(it) / Math.max(0.01, dps(r.gun.item)) - 1; n.innerHTML = `<img src="${weaponPicture(it.alias, it.rarity)}" alt=""><div><strong style="color:${rarityColor(it.rarity)}">${esc(itemName(it))}</strong>${it.power ? `<span class="power">${POWERS[it.power].text}</span>` : `<span class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(d * 100))}% damage</span>`}</div>${either(touch ? '<span class="btn gold small">Take</span>' : `<kbd>${USE.slice(3)}</kbd>`, `Hold ${cap('square')}`)}`; n.className = 'near on'; } else n.className = 'near'; }
    this.drawOver(dt); this.drawMap();
  }
  /** What to do now, how far along the room is, and how to do it. A new step stands in the middle for a moment, then waits at the side. */
  private steps() {
    const st = this.raid!.step, key = `${this.raid!.cur}:${st.id}`; this.text('left', `${st.text}${st.count ? `<em>${st.count}</em>` : ''}`, true); this.text('how', st.how); this.text('pips', st.of > 1 ? Array.from({ length: st.of }, (_, i) => `<i class="${i < st.at ? 'done' : i === st.at ? 'on' : ''}"></i>`).join('') : '', true);
    const e = this.$.left.parentElement!; if (this.stepKey !== key) { this.stepKey = key; this.stepT = performance.now(); e.dataset.id = st.id; e.classList.remove('new', 'aside'); void e.offsetWidth; e.classList.add('new'); e.classList.toggle('run', st.id === 'run'); } else if (st.id !== 'run' && performance.now() - this.stepT > 4000) e.classList.add('aside');
  }

  private drawOver(dt: number) {
    const r = this.raid!, c = this.over, k = Math.min(touch ? 1.5 : 2.5, density()), W = innerWidth, H = innerHeight, v = new THREE.Vector3(); if (c.canvas.width !== Math.round(W * k) || c.canvas.height !== Math.round(H * k)) { c.canvas.width = Math.round(W * k); c.canvas.height = Math.round(H * k); } c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = 'center'; c.lineJoin = 'round';
    const at = (p: THREE.Vector3) => { v.copy(p).project(r.camera); return v.z < 1 ? { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H } : null; }, boss = r.enemies.find(e => e.role === 'Boss' && !e.dead && !e.feigns);
    for (const e of r.enemies) { if (e.dead || e.away || e === boss) continue; const star = e.special && Math.hypot(e.x - r.player.x, e.z - r.player.z) < 30 && sees(r.camera.position, { x: e.x, y: e.up(0.8), z: e.z }, r.solids) ? SPECIALS[e.special] : null; if (!star && e.dazed <= 0 && ((e.hp >= e.maxHp && !e.healing) || r.time - e.hurtAt > 4)) continue; const s = at(new THREE.Vector3(e.x, e.up(1) + 0.28, e.z)); if (!s) continue; const w = star ? 84 : 54; if (star || e.dazed > 0) { c.font = '21px "Jockey One"'; c.lineWidth = 5; c.strokeStyle = '#0b0d16'; const t = tr(e.dazed > 0 ? 'Dazed' : star!.name); c.strokeText(t, s.x, s.y - 11); c.fillStyle = e.dazed > 0 ? '#ffd23c' : star!.look.color; c.fillText(t, s.x, s.y - 11); } c.fillStyle = '#0b0d16'; c.fillRect(s.x - w / 2 - 2, s.y - 5, w + 4, 9); c.fillStyle = e.freeze > 0 ? '#5fd4ff' : '#ff4a3c'; c.fillRect(s.x - w / 2, s.y - 3, w * Math.max(0, e.hp / e.maxHp), 5); }
    // what they make of the hero: a question mark that fills up, then an exclamation mark
    for (const e of r.enemies) { const q = e.watch?.notice ?? 0, up = r.time - e.alertAt < 1.3; if (e.dead || e.room !== r.room.room || !up && q < 0.04) continue; const s = at(new THREE.Vector3(e.x, e.up(1) + 0.5, e.z)); if (!s) continue; c.font = `${up ? 46 : 36}px "Jockey One"`; c.lineWidth = 7; c.strokeStyle = '#0b0d16'; const w = up ? '!' : '?'; c.strokeText(w, s.x, s.y); c.fillStyle = up ? '#ff3c3c' : '#8a93ac'; c.fillText(w, s.x, s.y); if (!up) { c.save(); c.beginPath(); c.rect(s.x - 20, s.y - 28 * q, 40, 40); c.clip(); c.fillStyle = '#ffd23c'; c.fillText(w, s.x, s.y); c.restore(); } }
    for (const a of r.allies) { if (a.dead) continue; const s = at(new THREE.Vector3(a.x, a.up(1) + 0.28, a.z)); if (!s) continue; c.fillStyle = '#0b0d16'; c.fillRect(s.x - 24, s.y - 5, 48, 9); c.fillStyle = '#4cc3ff'; c.fillRect(s.x - 22, s.y - 3, 44 * Math.max(0, a.hp / a.maxHp), 5); c.beginPath(); c.moveTo(s.x - 7, s.y - 16); c.lineTo(s.x + 7, s.y - 16); c.lineTo(s.x, s.y - 8); c.closePath(); c.fill(); }
    const k0 = r.stock; if (k0) { const w = Math.min(420, W * 0.36), x = W / 2 - w / 2, y = touch ? 118 : 146, hot = r.time - k0.hitAt < 0.35; c.fillStyle = '#0b0d16'; c.fillRect(x - 3, y - 3, w + 6, 26); c.fillStyle = hot ? '#fff' : k0.left < 0.35 ? '#ff4a3c' : '#ffb000'; c.fillRect(x, y, w * k0.left, 20); c.font = '19px "Jockey One"'; c.lineWidth = 4; c.strokeStyle = '#0b0d16'; const t = tr(`Stock ${Math.ceil(k0.left * 100)}%`); c.strokeText(t, W / 2, y + 16); c.fillStyle = '#fff'; c.fillText(t, W / 2, y + 16); }
    if (boss) { const w = Math.min(560, W * 0.45), x = W / 2 - w / 2, y = touch ? 146 : 176; c.fillStyle = '#0b0d16'; c.fillRect(x - 3, y - 3, w + 6, 18); c.fillStyle = boss.armored > 0 || boss.air?.up ? '#b9c6e6' : '#ff6a1a'; c.fillRect(x, y, w * Math.max(0, boss.hp / boss.maxHp), 12); c.fillStyle = '#0b0d16'; for (const b of boss.breaks) c.fillRect(x + w * b - 2, y, 4, 12); const say = tr(boss.air?.say ? boss.air.say : boss.armored > 0 ? 'Armored' : r.powers?.dome ? r.powers.dome.covers(r.player) ? 'You are inside. Shoot him' : 'Step inside his dome' : boss.exposed > 0 ? 'Shoot the reactor on the back' : ''); if (say) { c.font = '24px "Jockey One"'; c.lineWidth = 6; c.strokeStyle = '#0b0d16'; c.strokeText(say, W / 2, y + 36); c.fillStyle = boss.exposed > 0 ? '#ffc21a' : '#dfe8ff'; c.fillText(say, W / 2, y + 36); }
      if (boss.exposed > 0) { const s = at(boss.weakAt(new THREE.Vector3())); if (s) { const R = 24 + Math.sin(r.time * 9) * 4; c.lineWidth = 9; c.strokeStyle = '#0b0d16'; for (const w of [9, 4]) { c.lineWidth = w; c.strokeStyle = w > 5 ? '#0b0d16' : '#ffc21a'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(s.x, s.y, R, r.time * 1.5 + i * 1.571, r.time * 1.5 + i * 1.571 + 0.9); c.stroke(); } } } } }
    this.sky(c, W, H, at);
    this.nums = this.nums.filter(n => { n.age += dt; if (n.age > 0.85) return false; const s = at(n.p); if (!s) return true; const t = n.age / 0.85, pop = n.age < 0.09 ? 0.6 + n.age / 0.09 * 0.7 : 1.3 - Math.min(0.3, (n.age - 0.09) * 3), y = s.y - 70 * (1 - (1 - t) * (1 - t)), x = s.x + n.dx * t; c.globalAlpha = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35; c.font = `${Math.round((n.head ? 38 : 26) * pop)}px "Jockey One"`; c.lineWidth = 6; c.strokeStyle = '#0b0d16'; c.strokeText(n.text, x, y); c.fillStyle = n.head ? '#ffc21a' : '#fff'; c.fillText(n.text, x, y); c.globalAlpha = 1; return true; });
    const p = r.player; this.hurts = this.hurts.filter(h => { h.age += dt; if (h.age > 1.1) return false; const dx = h.x - p.x, dz = h.z - p.z, f = dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw), s = -dx * Math.cos(p.yaw) + dz * Math.sin(p.yaw), a = Math.atan2(s, f) - Math.PI / 2; c.globalAlpha = 1 - h.age / 1.1; c.strokeStyle = '#ff2e3c'; c.lineWidth = 9; c.beginPath(); c.arc(W / 2, H / 2, 118, a - 0.28, a + 0.28); c.stroke(); c.globalAlpha = 1; return true; });
    // where to go next
    const coolers = r.room.state === 'fight' ? r.props.filter(q => q.kind === 'cooler' && !q.dead) : [];
    for (const q of coolers) { const s = r.time - q.hurtAt < 4 && at(new THREE.Vector3(q.at.x, 3.1, q.at.z)); if (!s) continue; c.fillStyle = '#0b0d16'; c.fillRect(s.x - 42, s.y - 6, 84, 12); c.fillStyle = q.glow; c.fillRect(s.x - 39, s.y - 3, 78 * q.hp / q.maxHp, 6); }
    const verb = r.step.verb, calm = r.night?.calm, goals: { x: number; z: number; say?: string }[] = r.night ? calm ? r.night.machines.filter(m => r.night!.scrap >= r.night!.price(m.kind) && !r.night!.left[m.kind]).map(m => ({ x: m.x, z: m.z, say: `${MACHINES[m.kind].name} ${r.night!.price(m.kind)}` })) : [] : r.stock ? [r.stock] : r.room.state === 'fight' ? coolers.map(q => q.at) : [this.target()].filter(x => x !== null); if (p.alive && r.state !== 'haul') for (const go of goals) { const s = at(new THREE.Vector3(go.x, 2.6, go.z)), d = Math.hypot(go.x - p.x, go.z - p.z), word = tr(go.say ?? verb); if (go.say && !s) continue; let x = s?.x ?? W / 2, y = s?.y ?? H - 180; if (!s) { const side = -(go.x - p.x) * Math.cos(p.yaw) + (go.z - p.z) * Math.sin(p.yaw); x = side > 0 ? W - 90 : 90; y = H / 2; } x = Math.max(90, Math.min(W - 90, x)); y = Math.max(150, Math.min(H - 200, y)); c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = '#0b0d16'; c.fillRect(-11, -11, 22, 22); c.fillStyle = '#ffb000'; c.fillRect(-7, -7, 14, 14); c.restore(); c.lineWidth = 5; c.strokeStyle = '#0b0d16'; if (word) { c.font = '22px "Jockey One"'; c.strokeText(word, x, y - 22); c.fillStyle = '#ffd23c'; c.fillText(word, x, y - 22); } c.font = '600 16px "Barlow Condensed"'; c.strokeText(`${Math.round(d)} m`, x, y + 31); c.fillStyle = '#fff'; c.fillText(`${Math.round(d)} m`, x, y + 31); }
  }
  /** What is in the air: an arrow at the rim for every one out of sight, corners round those that hold a boss up. Both turn hot when one is about to come down. */
  private sky(c: CanvasRenderingContext2D, W: number, H: number, at: (p: THREE.Vector3) => { x: number; y: number } | null) {
    const r = this.raid!, hw = W / 2 - (touch ? 215 : 110), hh = H / 2 - (touch ? 62 : 120), v = new THREE.Vector3(); if (r.state !== 'play') return;
    for (const f of r.enemies) {
      if (!(f instanceof Flyer) || f.dead || f.room !== r.room.room) continue; const p = new THREE.Vector3(f.x, f.up(0.5), f.z), s = at(p), hot = f.menace, on = !!s && s.x > 20 && s.x < W - 20 && s.y > 16 && s.y < H - 16, color = hot ? '#ff3a2a' : '#ffc21a';
      if (on) { if (!f.hold && !hot) continue; const R = Math.max(15, Math.min(70, H * 0.55 * f.radius / Math.tan(r.camera.fov * Math.PI / 360) / p.distanceTo(r.camera.position) * 1.35)); for (const [w, k] of [[8, '#0b0d16'], [3.5, color]] as const) { c.lineWidth = w; c.strokeStyle = k; c.beginPath(); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(s!.x + x * R, s!.y + y * R * 0.55); c.lineTo(s!.x + x * R, s!.y + y * R); c.lineTo(s!.x + x * R * 0.55, s!.y + y * R); } c.stroke(); } continue; }
      v.copy(p).applyMatrix4(r.camera.matrixWorldInverse); if (v.z > 0) v.y -= v.z * 0.6; const k = 1 / Math.max(0.01, Math.hypot(v.x / hw, v.y / hh)), beat = hot ? 1.15 + Math.sin(r.time * 20) * 0.15 : 1; c.save(); c.translate(W / 2 + v.x * k, H / 2 - v.y * k); c.scale(beat, beat); c.rotate(Math.atan2(v.x, v.y)); c.beginPath(); c.moveTo(0, -19); c.lineTo(15, 10); c.lineTo(0, 3); c.lineTo(-15, 10); c.closePath(); c.lineWidth = 7; c.strokeStyle = '#0b0d16'; c.stroke(); c.fillStyle = color; c.fill(); c.beginPath(); c.moveTo(-13, 22); c.quadraticCurveTo(-6, 13, 0, 20); c.quadraticCurveTo(6, 13, 13, 22); c.lineWidth = 6; c.stroke(); c.lineWidth = 3; c.strokeStyle = color; c.stroke(); c.restore();
    }
  }
  private target() { const r = this.raid!, room = r.room; if (room.state === 'clear' && r.cur && !room.looted && room.room.chest) return room.room.chest; if (room.room.haul && room.state === 'clear' && !r.rooms.some(x => x.state === 'idle')) return room.room.haul; return this.wayOut(); }
  /** The door to take from here: towards the nearest room still to fight, or else the haul. */
  private wayOut() {
    const r = this.raid!, more = r.rooms.some(x => x.state === 'idle'), seen = new Set([r.cur]), queue: { room: number; door: Raid['doors'][number] | null }[] = [{ room: r.cur, door: null }];
    for (const at of queue) {
      const x = r.rooms[at.room]; if (at.door && (more ? x.state === 'idle' : x.room.haul)) return at.door;
      for (const d of r.doors) { const to = d.a === at.room ? d.b : d.b === at.room ? d.a : -1; if (to >= 0 && !seen.has(to)) { seen.add(to); queue.push({ room: to, door: at.door ?? d }); } }
    }
    return null;
  }

  private drawMap() {
    const r = this.raid!, c = this.map, S = 380, p = r.player, k = 5.2; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S, S); c.save(); c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 6, 0, 7); c.fillStyle = '#0d1120dd'; c.fill(); c.clip(); c.translate(S / 2, S / 2);
    // screen up is the way the player looks; screen right is the player's right
    c.transform(-Math.cos(p.yaw) * k, -Math.sin(p.yaw) * k, Math.sin(p.yaw) * k, -Math.cos(p.yaw) * k, 0, 0); c.translate(-p.x, -p.z);
    for (const d of r.doors) { if (!r.rooms[d.a].seen && !r.rooms[d.b].seen) continue; const a = r.rooms[d.a].room, b = r.rooms[d.b].room; c.strokeStyle = '#3a4562'; c.lineWidth = 5; c.beginPath(); c.moveTo(a.x, a.z); c.lineTo(b.x, b.z); c.stroke(); }
    r.rooms.forEach((x, i) => { const near = r.doors.some(d => (d.a === i && r.rooms[d.b].seen) || (d.b === i && r.rooms[d.a].seen)); if (!x.seen && !near) return; c.beginPath(); for (let j = 0; j < 6; j++) { const n = sideDir(j + 0.5), R = 18.6; c.lineTo(x.room.x + n.x * R, x.room.z + n.z * R); } c.closePath(); c.fillStyle = x.state === 'fight' ? '#5a1f2a' : x.state === 'clear' ? '#27324c' : '#171c2c'; c.fill(); c.lineWidth = 0.8; c.strokeStyle = x.seen ? BUILDING_INFO[x.room.spec.type].color : '#4a546e'; c.stroke(); if (!x.seen) return; c.fillStyle = '#4a5878'; for (const s of x.room.solids) { if (s.hx > 7 || s.hz > 7 || s.y0 > 1) continue; c.save(); c.translate(s.x, s.z); c.rotate(-Math.atan2(s.sin, s.cos)); if (s.round) { c.beginPath(); c.arc(0, 0, s.hx, 0, 7); c.fill(); } else c.fillRect(-s.hx, -s.hz, s.hx * 2, s.hz * 2); c.restore(); } c.fillStyle = '#4fe0cc'; x.room.stash.forEach((q, n) => { if (x.stash[n]) c.fillRect(q.x - 0.7, q.z - 0.7, 1.4, 1.4); }); if (x.room.chest && x.state === 'clear' && !x.looted) { c.fillStyle = '#ffb000'; c.fillRect(x.room.chest.x - 1, x.room.chest.z - 1, 2, 2); } });
    const hot = r.powers?.hot; if (hot && (hot.on || Math.sin(hot.t * 9) > 0)) { c.beginPath(); for (let j = 0; j < 6; j++) { const n = sideDir(j + 0.5); c.lineTo(hot.x + n.x * 18.6, hot.z + n.z * 18.6); } c.closePath(); c.moveTo(hot.x + hot.r, hot.z); c.arc(hot.x, hot.z, hot.r, 0, 7); c.fillStyle = '#ff4a1ea0'; c.fill('evenodd'); }
    for (const d of r.drops) { c.fillStyle = rarityColor(d.item.rarity); c.beginPath(); c.arc(d.x, d.z, 1, 0, 7); c.fill(); } if (r.stock) { c.fillStyle = '#ffb000'; c.fillRect(r.stock.x - 1.4, r.stock.z - 1.4, 2.8, 2.8); } for (const e of r.bodies) if (!e.dead && !e.away && (e.guard || e.room === r.room.room)) { if (e.watch) { c.fillStyle = '#ffd23c33'; c.beginPath(); c.moveTo(e.x, e.z); c.arc(e.x, e.z, 9, Math.PI / 2 - e.yaw - 1, Math.PI / 2 - e.yaw + 1); c.fill(); } c.fillStyle = e.watch ? '#ffd23c' : e.guard ? '#4cc3ff' : e.role === 'Boss' ? '#ff9a1a' : '#ff3c3c'; c.beginPath(); c.arc(e.x, e.z, e.role === 'Boss' ? 2 : 1.05, 0, 7); c.fill(); } c.restore();
    c.save(); c.translate(S / 2, S / 2); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.fill(); c.restore(); c.lineWidth = 5; c.strokeStyle = r.room.state === 'fight' ? '#ff3c3c' : '#ffb000'; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 5, 0, 7); c.stroke();
  }
}
