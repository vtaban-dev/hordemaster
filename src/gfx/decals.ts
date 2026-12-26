import { SUIT } from './patterns';
import * as THREE from 'three';
import { INFO_OUT } from './ink';
import { tr } from '../lang';
import type { FactionId } from './factions';

const mats = new Map<string, THREE.ShaderMaterial>(), /** One picture serves every colour of it. */ pictures = new Map<string, THREE.Texture>();
const PLANE = new THREE.PlaneGeometry(1, 1);
type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;

function material(id: string, w: number, h: number, draw: Draw, color: string, glow: number) {
  const key = `${id}|${color}|${glow}`, hit = mats.get(key); if (hit) return hit;
  let t = pictures.get(id);
  if (!t) { const el = document.createElement('canvas'); el.width = w; el.height = h; const c = el.getContext('2d')!; c.fillStyle = c.strokeStyle = '#fff'; draw(c, w, h); t = new THREE.CanvasTexture(el); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; pictures.set(id, t); }
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { t: { value: t }, c: { value: new THREE.Color(color) }, g: { value: glow } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: INFO_OUT + 'uniform sampler2D t; uniform vec3 c; uniform float g; varying vec2 vUv; void main() { float a = texture2D(t, vUv).a; if (a < 0.02) discard; gl_FragColor = vec4(c * g, a * 0.94); gInfo = vec4(0.0); }',
  });
  mats.set(key, m); return m;
}
const mesh = (m: THREE.Material, w: number, h: number) => { const o = new THREE.Mesh(PLANE, m); o.scale.set(w, h, 1); o.renderOrder = 1; return o; };

/** Stencilled lettering, `h` metres tall. */
export function label(text: string, h: number, color: string, glow = 0.7) {
  text = tr(text); const w = Math.round(text.length * 96 + 60);
  return mesh(material(`t:${text}`, w, 200, (c, W, H) => { c.font = '190px "Jockey One", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H / 2 + 8, W - 20); c.globalCompositeOperation = 'destination-out'; c.fillRect(0, H * 0.47, W, 5); }, color, glow), h * w / 200, h);
}
/** The Horde mark: a horned mutant skull in a hex. */
export function hordeMark(size: number, color: string, glow = 0.7) {
  return mesh(material('mark', 512, 512, (c) => {
    c.translate(256, 256); const hex = (R: number) => { c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.sin(i * Math.PI / 3) * R, -Math.cos(i * Math.PI / 3) * R); c.closePath(); };
    c.lineWidth = 18; hex(236); c.stroke(); c.lineWidth = 5; hex(212); c.stroke();
    const half = (s: number) => { c.save(); c.scale(s, 1); c.beginPath(); c.moveTo(0, -84); c.lineTo(62, -92); c.lineTo(96, -160); c.lineTo(132, -96); c.lineTo(112, -10); c.lineTo(92, 40); c.lineTo(66, 58); c.lineTo(58, 118); c.lineTo(38, 100); c.lineTo(28, 136); c.lineTo(12, 104); c.lineTo(0, 108); c.closePath(); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(18, 6); c.lineTo(88, -34); c.lineTo(78, 16); c.lineTo(38, 30); c.closePath(); c.fill(); c.beginPath(); c.moveTo(0, 38); c.lineTo(14, 66); c.lineTo(0, 60); c.fill(); c.restore(); };
    half(1); half(-1);
  }, color, glow), size, size);
}
/** Chevrons that point along +Y of the plane. */
export function arrows(w: number, h: number, color: string, glow = 0.8) {
  return mesh(material('arrows', 256, 512, c => { for (let i = 0; i < 4; i++) { const y = 470 - i * 124; c.globalAlpha = 0.45 + i * 0.18; c.beginPath(); c.moveTo(20, y); c.lineTo(128, y - 92); c.lineTo(236, y); c.lineTo(236, y - 44); c.lineTo(128, y - 136); c.lineTo(20, y - 44); c.closePath(); c.fill(); } }, color, glow), w, h);
}
/** Yellow-black edge striping. */
export function hazard(w: number, h: number, color = '#ffb000') {
  const n = Math.max(2, Math.round(w / h));
  return mesh(material(`hz${n}`, n * 64, 64, (c, W, H) => { c.beginPath(); for (let x = -H; x < W + H; x += 64) { c.moveTo(x, H); c.lineTo(x + 32, H); c.lineTo(x + 32 + H, 0); c.lineTo(x + H, 0); } c.fill(); }, color, 0.75), w, h);
}
/** Live-looking console readout. */
export function screen(w: number, h: number, color: string, seed: number) {
  return mesh(material(`scr${seed % 4}`, 384, 256, (c, W, H) => {
    let q = seed % 4 + 3; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; r(); c.globalAlpha = 0.16; c.fillRect(0, 0, W, H); c.globalAlpha = 1; c.lineWidth = 4; c.strokeRect(6, 6, W - 12, H - 12); c.fillRect(20, 20, 120, 16);
    if (seed % 2) { c.beginPath(); for (let x = 0; x < 30; x++) c.lineTo(24 + x * 11.5, 150 - Math.sin(x * 0.7) * 30 - r() * 34); c.stroke(); for (let i = 0; i < 12; i++) { const b = 10 + r() * 40; c.fillRect(24 + i * 28, H - 20 - b, 18, b); } }
    else { c.beginPath(); c.arc(118, 146, 74, 0, 7); c.stroke(); c.beginPath(); c.arc(118, 146, 42, 0.4, 4.6); c.stroke(); for (let i = 0; i < 7; i++) { c.globalAlpha = 0.5 + r() * 0.5; c.fillRect(218, 60 + i * 25, 40 + r() * 100, 12); } }
  }, color, 1.5), w, h);
}
const jag = (c: CanvasRenderingContext2D, pts: [number, number][], w: number) => { // one brush stroke, a little shaky, doubled like a loaded brush
  for (const [ox, k] of [[0, 1], [3, 0.55], [-4, 0.4]]) { c.lineWidth = w * k; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => c.lineTo(x + ox + Math.sin(i * 7.3 + ox) * w * 0.18, y + Math.cos(i * 5.1 + ox) * w * 0.18)); c.stroke(); }
};
const drip = (c: CanvasRenderingContext2D, x: number, y: number, l: number, w: number) => { c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.4, y + l * 0.6, x - w * 0.5, y + l); c.arc(x, y + l, w * 0.6, Math.PI, 0, true); c.quadraticCurveTo(x + w * 0.4, y + l * 0.6, x + w, y); c.fill(); };
const TAGS: Draw[] = [
  c => { c.beginPath(); c.arc(256, 210, 150, 0, 7); c.lineWidth = 24; c.stroke(); jag(c, [[170, 150], [230, 210]], 22); jag(c, [[230, 150], [170, 210]], 22); jag(c, [[290, 150], [350, 210]], 22); jag(c, [[350, 150], [290, 210]], 22); jag(c, [[160, 270], [200, 300], [230, 268], [262, 304], [296, 268], [326, 300], [352, 262]], 18); drip(c, 150, 320, 90, 9); drip(c, 300, 354, 120, 10); drip(c, 360, 316, 60, 7); },
  c => { c.font = '150px "Jockey One", Impact'; c.textAlign = 'center'; c.save(); c.translate(256, 180); c.rotate(-0.12); c.fillText(tr('HORDE'), 0, 0, 440); c.fillText(tr('EATS'), 14, 130, 440); c.restore(); jag(c, [[70, 350], [240, 330], [440, 300]], 16); drip(c, 130, 300, 110, 8); drip(c, 350, 290, 140, 9); },
  c => { for (let j = 0; j < 3; j++) { const x = 60 + j * 145; for (let i = 0; i < 4; i++) jag(c, [[x + i * 26, 130 + (i % 2) * 10], [x + 6 + i * 26, 330]], 13); jag(c, [[x - 18, 300], [x + 100, 160]], 14); } },
  c => { jag(c, [[60, 256], [250, 250], [400, 256]], 34); jag(c, [[310, 150], [430, 256], [312, 362]], 34); drip(c, 120, 268, 100, 9); drip(c, 230, 268, 60, 7); },
  c => { c.save(); c.translate(256, 230); c.rotate(0.08); c.font = '118px "Jockey One", Impact'; c.textAlign = 'center'; c.fillText(tr('SMELLS LIKE'), 0, -30, 460); c.fillText(tr('OVERTIME'), 0, 90, 440); c.restore(); jag(c, [[60, 350], [452, 372]], 12); drip(c, 180, 320, 90, 8); },
  c => { for (let i = 0; i < 4; i++) { c.lineWidth = 20 - i * 2; c.beginPath(); c.arc(256, 230, 40 + i * 48, 0.3 * i, 5.9 + 0.2 * i); c.stroke(); } drip(c, 256, 420, 70, 10); drip(c, 110, 300, 110, 8); },
];
/** Something a bored mutant painted on the wall. */
export const graffiti = (size: number, color: string, n: number) => mesh(material(`tag${n % TAGS.length}`, 512, 512, TAGS[n % TAGS.length], color, 0.85), size, size);
/** Ink for a poster: headline, picture, small print. The paper is a real sheet behind it. */
export const poster = (w: number, color: string, n: number) => mesh(material(`post${n % 4}`, 360, 520, (c, W) => {
  const [a, b, d] = [['WANTED', 'YOU', 'ALIVE-ISH'], ['OBEY', 'THE BELL', 'IT IS LUNCH'], ['JOIN THE', 'HORDE', 'FREE BRAINS'], ['0 DAYS', 'SINCE LAST', 'INCIDENT']][n % 4].map(x => tr(x)); c.lineWidth = 9; c.strokeRect(12, 12, W - 24, 496); c.textAlign = 'center'; c.font = '86px "Jockey One", Impact'; c.fillText(a, W / 2, 96, W - 50); c.font = '64px "Jockey One", Impact'; c.fillText(b, W / 2, 430, W - 50); c.font = '32px "Jockey One", Impact'; c.fillText(d, W / 2, 482, W - 60);
  c.beginPath(); c.arc(W / 2, 236, 100, 0, 7); c.fill(); c.globalCompositeOperation = 'destination-out'; if (n % 4 === 3) { c.font = '190px "Jockey One", Impact'; c.fillText('0', W / 2, 304); } else { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(W / 2 + s * 14, 236); c.lineTo(W / 2 + s * 70, 200); c.lineTo(W / 2 + s * 64, 246); c.closePath(); c.fill(); } for (let i = 0; i < 5; i++) c.fillRect(W / 2 - 52 + i * 22, 276, 15, 30); }
}, color, 0.8), w, w * 520 / 360);
/** Old oil, spilled paint, scorch: soft flat blots with splashes round them. */
export const blot = (size: number, color: string, n: number) => mesh(material(`blot${n % 4}`, 256, 256, c => {
  let q = n % 4 * 977 + 13; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; r(); c.beginPath(); for (let i = 0; i <= 22; i++) { const a = i / 22 * 6.283, R = 62 + r() * 34; c.lineTo(128 + Math.cos(a) * R, 128 + Math.sin(a) * R); } c.closePath(); c.fill(); for (let i = 0; i < 20; i++) { const a = r() * 6.283, R = 84 + r() * 38; c.beginPath(); c.arc(128 + Math.cos(a) * R, 128 + Math.sin(a) * R, 2 + r() * 8, 0, 7); c.fill(); }
}, color, 0.8), size, size);
const SIGNS: Record<Exclude<FactionId, 'home'>, (c: CanvasRenderingContext2D) => void> = {
  miners: c => { for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.rotate(Math.PI / 4); c.fillRect(-13, -150, 26, 320); c.beginPath(); c.moveTo(-130, -96); c.quadraticCurveTo(0, -196, 130, -96); c.quadraticCurveTo(0, -140, -130, -96); c.fill(); c.restore(); } },
  mecha: c => { c.beginPath(); for (let i = 0; i < 40; i++) { const a = (i + 0.5) / 40 * 6.283, r = i % 4 < 2 ? 168 : 130; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(0, 0, 92, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over'; c.beginPath(); c.moveTo(-74, 0); c.quadraticCurveTo(0, -66, 74, 0); c.quadraticCurveTo(0, 66, -74, 0); c.fill(); c.globalCompositeOperation = 'destination-out'; c.fillRect(-9, -26, 18, 52); },
  plasma: c => { c.lineWidth = 15; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(0, 0, 176, 62, i * Math.PI / 3, 0, 7); c.stroke(); } c.beginPath(); c.arc(0, 0, 44, 0, 7); c.fill(); },
  house: c => { for (const [i, [x, y]] of [[0, -84], [84, 0], [0, 84], [-84, 0]].entries()) { c.save(); c.translate(x, y); c.scale(1.28, 1.28); SUIT[[3, 0, 2, 1][i]](c); c.restore(); } },
  rival: c => { c.beginPath(); c.moveTo(-150, -110); c.lineTo(-78, -20); c.lineTo(0, -150); c.lineTo(78, -20); c.lineTo(150, -110); c.lineTo(120, 60); c.lineTo(-120, 60); c.closePath(); c.fill(); for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 48 - 20, 78); c.lineTo(i * 48 + 20, 78); c.lineTo(i * 48, 160); c.fill(); } },
};
/** The sign a faction paints on its property. */
export const emblem = (id: FactionId, size: number, color: string, glow = 0.8) => id === 'home' ? hordeMark(size, color, glow) : mesh(material(`sign-${id}`, 512, 512, c => { c.translate(256, 256); c.lineWidth = 20; c.beginPath(); c.arc(0, 0, 226, 0, 7); c.stroke(); SIGNS[id](c); }, color, glow), size, size);
