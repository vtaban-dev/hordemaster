import * as THREE from 'three';
import { rng, type Rng } from '../rules/rng';

/** What a floor or a wall is laid with. Two colours and a size turn one drawing into many surfaces; which one goes where is in src/data/looks.json. */
export type PatternName = 'tread' | 'corrugated' | 'cracks' | 'cobbles' | 'bricks' | 'checker' | 'planks' | 'shards' | 'stripes' | 'hexes' | 'embers' | 'herringbone' | 'scales' | 'waves' | 'tiles' | 'circuit' | 'grate' | 'chevrons' | 'bubbles' | 'suits' | 'diamonds' | 'fans';
export interface Skin { pattern: PatternName; a: string; b: string; /** Metres until it repeats. */ size: number; gloss?: number }

const S = 512;
type C = CanvasRenderingContext2D;
/** Red: from the first colour to the second. Green: brightness, 0.8 is plain. Blue: shine. */
const ink = (mix: number, light = 0.8, gloss = 1) => `rgb(${[mix, light, gloss].map(v => Math.round(Math.max(0, Math.min(1, v)) * 255)).join(',')})`;
const LINE = ink(0.5, 0.22, 0.1);
/** Draws nine times, so that whatever crosses an edge comes back on the other side. */
const wrap = (c: C, f: () => void) => { for (const x of [-S, 0, S]) for (const y of [-S, 0, S]) { c.save(); c.translate(x, y); f(); c.restore(); } };
/** A flat piece with a lit upper edge and a shaded lower one. */
function slab(c: C, x: number, y: number, w: number, h: number, mix: number, light = 0.8, gloss = 1, gap = 3) {
  c.fillStyle = ink(mix, light, gloss); c.fillRect(x + gap, y + gap, w - gap * 2, h - gap * 2); c.fillStyle = ink(mix, light + 0.15, gloss); c.fillRect(x + gap, y + gap, w - gap * 2, 3); c.fillStyle = ink(mix, light - 0.18, gloss); c.fillRect(x + gap, y + h - gap - 4, w - gap * 2, 4);
}
function poly(c: C, p: [number, number][], fill: string, line = 5) { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = line; c.lineJoin = 'round'; c.strokeStyle = LINE; c.stroke(); } }
/** Cells around scattered points that fit together across the edges. */
function cells(c: C, r: Rng, n: number, round: number, tone: () => string, line: number) {
  const step = S / n, at = Array.from({ length: n * n }, (_, i) => [((i % n) + 0.5 + (r() - 0.5) * 0.7) * step, (Math.floor(i / n) + 0.5 + (r() - 0.5) * 0.7) * step] as [number, number]), all = at.flatMap(([x, y]) => [-S, 0, S].flatMap(u => [-S, 0, S].map((v): [number, number] => [x + u, y + v])));
  for (const [x, y] of at) {
    let p: [number, number][] = [[x - S, y - S], [x + S, y - S], [x + S, y + S], [x - S, y + S]];
    for (const [u, v] of all) { const dx = u - x, dy = v - y, d = Math.hypot(dx, dy); if (d < 1 || d > step * 4) continue; const side = (q: [number, number]) => ((q[0] - x) * dx + (q[1] - y) * dy) / d - d / 2 + line / 2, out: [number, number][] = []; p.forEach((q, i) => { const w = p[(i + 1) % p.length], s = side(q), t = side(w); if (s <= 0) out.push(q); if (s * t < 0) { const k = s / (s - t); out.push([q[0] + (w[0] - q[0]) * k, q[1] + (w[1] - q[1]) * k]); } }); p = out; }
    const fill = tone(); wrap(c, () => { c.fillStyle = fill; c.beginPath(); p.forEach((q, i) => { const w = p[(i + 1) % p.length], a: [number, number] = [q[0] + (w[0] - q[0]) * round, q[1] + (w[1] - q[1]) * round], b: [number, number] = [w[0] + (q[0] - w[0]) * round, w[1] + (q[1] - w[1]) * round]; if (i) c.lineTo(...a); else c.moveTo(...a); c.lineTo(...b); c.quadraticCurveTo(w[0], w[1], ...(() => { const z = p[(i + 2) % p.length]; return [w[0] + (z[0] - w[0]) * round, w[1] + (z[1] - w[1]) * round] as [number, number]; })()); }); c.fill(); });
  }
}

/** The four suits of a pack of cards, about 100 across, in one colour. */
export const SUIT: ((c: C) => void)[] = [
  c => { c.beginPath(); c.moveTo(0, 46); c.bezierCurveTo(-70, 0, -46, -52, 0, -20); c.bezierCurveTo(46, -52, 70, 0, 0, 46); c.fill(); },
  c => { c.beginPath(); c.moveTo(0, -50); c.lineTo(38, 0); c.lineTo(0, 50); c.lineTo(-38, 0); c.closePath(); c.fill(); },
  c => { for (const [x, y] of [[0, -24], [-24, 8], [24, 8]]) { c.beginPath(); c.arc(x, y, 22, 0, 7); c.fill(); } c.beginPath(); c.moveTo(-5, -6); c.lineTo(5, -6); c.lineTo(16, 48); c.lineTo(-16, 48); c.closePath(); c.fill(); },
  c => { c.beginPath(); c.moveTo(0, -48); c.bezierCurveTo(64, 2, 40, 44, 4, 16); c.lineTo(16, 48); c.lineTo(-16, 48); c.lineTo(-4, 16); c.bezierCurveTo(-40, 44, -64, 2, 0, -48); c.fill(); },
];
const DRAW: Record<PatternName, (c: C, r: Rng) => void> = {
  tread: c => { c.fillStyle = ink(0); c.fillRect(0, 0, S, S); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) wrap(c, () => { c.translate(x * 64 + 32, y * 64 + 32); c.rotate((x + y) % 2 ? 0.785 : -0.785); c.fillStyle = ink(0.4, 0.5); c.beginPath(); c.ellipse(2, 4, 25, 8, 0, 0, 7); c.fill(); c.fillStyle = ink(1, 0.95); c.beginPath(); c.ellipse(0, 0, 24, 7, 0, 0, 7); c.fill(); }); c.fillStyle = LINE; c.fillRect(0, 0, S, 5); c.fillRect(0, 0, 5, S); },
  corrugated: c => { for (let x = 0; x < S; x++) { const k = Math.cos(x / S * Math.PI * 16); c.fillStyle = ink(0.5 + k * 0.5, 0.72 + k * 0.2); c.fillRect(x, 0, 1, S); } c.fillStyle = LINE; c.fillRect(0, 0, S, 7); for (let x = 0; x < 8; x++) { c.fillStyle = ink(1, 0.4); c.beginPath(); c.arc(x * 64 + 0.5, 24, 6, 0, 7); c.fill(); } },
  cracks: (c, r) => { c.fillStyle = ink(0.6, 0.42, 0.2); c.fillRect(0, 0, S, S); cells(c, r, 5, 0.08, () => ink(r() * 0.9, 0.76 + r() * 0.08, 0.5), 7); },
  cobbles: (c, r) => { c.fillStyle = ink(0.2, 0.42, 0.1); c.fillRect(0, 0, S, S); cells(c, r, 6, 0.28, () => ink(r(), 0.74 + r() * 0.12), 10); },
  bricks: (c, r) => { c.fillStyle = LINE; c.fillRect(0, 0, S, S); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const m = r(), l = 0.74 + r() * 0.12; wrap(c, () => slab(c, x * 128 + (y % 2) * 64, y * 64, 128, 64, m, l)); } },
  checker: c => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) slab(c, x * 256, y * 256, 256, 256, (x + y) % 2, 0.8, 1, 2); },
  planks: (c, r) => { c.fillStyle = LINE; c.fillRect(0, 0, S, S); for (let y = 0; y < 6; y++) { const h = S / 6, off = r() * S, m = r(), n = r(); wrap(c, () => { slab(c, off, y * h, S * 0.56, h, m, 0.8, 1, 2); slab(c, off + S * 0.56, y * h, S * 0.44, h, n, 0.78, 1, 2); }); c.strokeStyle = ink(m, 0.62); c.lineWidth = 2; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(0, y * h + k * h / 4); c.bezierCurveTo(S / 3, y * h + k * h / 4 + 8, S * 2 / 3, y * h + k * h / 4 - 8, S, y * h + k * h / 4); c.stroke(); } } },
  shards: (c, r) => { c.fillStyle = ink(1, 1); c.fillRect(0, 0, S, S); cells(c, r, 4, 0, () => ink(r(), 0.74 + r() * 0.12), 4); },
  stripes: c => { for (let i = 0; i < 4; i++) slab(c, i * 128, -8, 128, S + 16, i % 2, 0.8, 1, 2); },
  hexes: (c, r) => { c.fillStyle = LINE; c.fillRect(0, 0, S, S); const w = S / 4, h = S / 4; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const m = r(), l = 0.76 + r() * 0.08; wrap(c, () => { const cx = (x + (y % 2) / 2) * w, cy = y * h; for (const [k, up] of [[0.94, 0.12], [0.88, 0]] as const) poly(c, Array.from({ length: 6 }, (_, i): [number, number] => [cx + Math.sin(i * Math.PI / 3) * w * 0.577 * k, cy + Math.cos(i * Math.PI / 3) * h * 0.667 * k]), ink(m, l + up), 0); }); } },
  embers: (c, r) => { c.fillStyle = ink(1, 1); c.fillRect(0, 0, S, S); cells(c, r, 5, 0.05, () => ink(0, 0.7 + r() * 0.16), 5); },
  herringbone: (c, r) => { c.fillStyle = LINE; c.fillRect(0, 0, S, S); const u = 64; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const k = (x - y + 16) % 4, m = r(), l = 0.75 + r() * 0.1; if (k === 0) wrap(c, () => slab(c, x * u, y * u, u * 2, u, m, l, 1, 2)); if (k === 3) wrap(c, () => slab(c, x * u, y * u, u, u * 2, m, l, 1, 2)); } },
  scales: (c, r) => { const u = S / 6; for (let y = 7; y >= -1; y--) for (let x = 0; x < 6; x++) { const m = rng(((y + 6) % 6) * 7 + x + 3)() * 0.9, cx = (x + (y & 1) / 2) * u; for (const o of [-S, 0, S]) { c.beginPath(); c.arc(cx + o, y * u, u * 0.72, 0, Math.PI); c.lineTo(cx + o - u * 0.72, y * u - u); c.lineTo(cx + o + u * 0.72, y * u - u); c.closePath(); c.fillStyle = ink(m, 0.8); c.fill(); c.lineWidth = 6; c.strokeStyle = LINE; c.beginPath(); c.arc(cx + o, y * u, u * 0.72, 0, Math.PI); c.stroke(); c.lineWidth = 3; c.strokeStyle = ink(m, 0.95); c.beginPath(); c.arc(cx + o, y * u, u * 0.63, 0.4, 2.7); c.stroke(); } } void r; },
  waves: c => { c.fillStyle = ink(0); c.fillRect(0, 0, S, S); for (let i = -1; i < 9; i++) for (const [o, w, col] of [[0, 34, ink(1, 0.82)], [-17, 4, ink(1, 0.97)]] as const) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let x = -8; x <= S + 8; x += 8) { const y = i * 64 + o + Math.sin(x / S * Math.PI * 4 + i * Math.PI / 2) * 15; if (x < 0) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke(); } },
  tiles: (c, r) => { c.fillStyle = ink(0.5, 0.5, 0.3); c.fillRect(0, 0, S, S); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) slab(c, x * 128, y * 128, 128, 128, r() < 0.25 ? 1 : r() * 0.35, 0.8); },
  circuit: (c, r) => { c.fillStyle = ink(0, 0.76); c.fillRect(0, 0, S, S); c.lineWidth = 7; c.lineCap = 'round'; for (let i = 0; i < 26; i++) { let x = Math.floor(r() * 16) * 32, y = Math.floor(r() * 16) * 32, d = Math.floor(r() * 4); const p: [number, number][] = [[x, y]]; for (let k = 0; k < 3; k++) { const l = (1 + Math.floor(r() * 3)) * 32; x += [l, 0, -l, 0][d]; y += [0, l, 0, -l][d]; p.push([x, y]); d = (d + (r() < 0.5 ? 1 : 3)) % 4; } const bright = r() < 0.3; wrap(c, () => { c.strokeStyle = bright ? ink(1, 0.95) : ink(0.3, 0.66); c.beginPath(); p.forEach(([u, v], k) => k ? c.lineTo(u, v) : c.moveTo(u, v)); c.stroke(); for (const [u, v] of [p[0], p[3]]) { c.fillStyle = bright ? ink(1, 0.95) : ink(0.3, 0.66); c.beginPath(); c.arc(u, v, 11, 0, 7); c.fill(); c.fillStyle = ink(0, 0.5); c.beginPath(); c.arc(u, v, 5, 0, 7); c.fill(); } }); } },
  grate: c => { c.fillStyle = ink(0, 0.8); c.fillRect(0, 0, S, S); for (let y = 0; y < 8; y++) for (let x = 0; x < 2; x++) { c.fillStyle = ink(1, 0.95); c.fillRect(x * 256 + 24, y * 64 + 14, 208, 40); c.fillStyle = ink(0, 0.3, 0.1); c.fillRect(x * 256 + 28, y * 64 + 14, 200, 34); } c.fillStyle = LINE; for (const v of [0, 256]) c.fillRect(v, 0, 5, S); },
  chevrons: c => { for (let i = -1; i < 5; i++) for (const o of [0, 256]) for (const f of [0, 1]) poly(c, [[o, i * 128 + f * 64], [o + 128, i * 128 + f * 64 + 128], [o + 256, i * 128 + f * 64], [o + 256, i * 128 + f * 64 + 64], [o + 128, i * 128 + f * 64 + 192], [o, i * 128 + f * 64 + 64]], ink(f, 0.8), 3); },
  bubbles: (c, r) => { c.fillStyle = ink(0, 0.74, 0.8); c.fillRect(0, 0, S, S); for (let i = 0; i < 46; i++) { const x = r() * S, y = r() * S, u = i < 9 ? 44 + r() * 26 : 9 + r() * 20, m = 0.35 + r() * 0.65; wrap(c, () => { c.beginPath(); c.arc(x, y, u, 0, 7); c.fillStyle = ink(m, 0.8); c.fill(); c.lineWidth = 5; c.strokeStyle = LINE; c.stroke(); c.beginPath(); c.arc(x, y, u * 0.68, 3.5, 4.9); c.lineWidth = Math.max(3, u * 0.13); c.strokeStyle = ink(1, 1); c.stroke(); }); } },
  suits: c => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { slab(c, x * 128, y * 128, 128, 128, (x + y) % 2 ? 0.12 : 0, 0.78, 0.8, 1); c.save(); c.translate(x * 128 + 64, y * 128 + 64); c.scale(0.86, 0.86); c.fillStyle = ink(1, 0.84); SUIT[(x + y * 2) % 4](c); c.restore(); } },
  diamonds: c => { c.fillStyle = LINE; c.fillRect(0, 0, S, S); for (let y = 0; y <= 8; y++) for (let x = 0; x <= 4; x++) { const cx = x * 128 + (y % 2) * 64, cy = y * 64, m = y % 2; for (const [k, up] of [[0.95, 0.12], [0.86, 0]] as const) poly(c, [[cx, cy - 64 * k], [cx + 64 * k, cy], [cx, cy + 64 * k], [cx - 64 * k, cy]], ink(m, 0.8 + up), 0); c.fillStyle = ink(1 - m, 0.95); c.beginPath(); c.arc(cx, cy, 7, 0, 7); c.fill(); } },
  fans: c => { const u = S / 4; for (let y = 5; y >= 0; y--) for (let x = -1; x <= 4; x++) { const cx = (x + (y & 1) / 2) * u, cy = y * u; for (const [k, m] of [[1, 1], [0.9, 0], [0.62, 1], [0.54, 0.12], [0.24, 1]] as const) { c.beginPath(); c.arc(cx, cy, u * 0.72 * k, Math.PI, 0); c.closePath(); c.fillStyle = ink(m, m > 0.5 ? 0.86 : 0.78); c.fill(); } } },
};

const made = new Map<PatternName, THREE.Texture>();
/** Every drawing is made once, when the first room wants it. */
export function patternTexture(name: PatternName): THREE.Texture {
  let t = made.get(name); if (t) return t;
  const el = document.createElement('canvas'); el.width = el.height = S; DRAW[name](el.getContext('2d')!, rng(name.length * 977 + name.charCodeAt(0)));
  t = new THREE.CanvasTexture(el); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; made.set(name, t); return t;
}
