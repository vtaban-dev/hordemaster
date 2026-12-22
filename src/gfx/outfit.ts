import * as THREE from 'three';
import type { Champion } from '../rules/bosses';
import { Kit } from './kit';

const STEEL = '#8b97b4', INK = '#1a2034', GOLD = '#ffc02e', H = Math.PI / 2, ring = (n: number, f: (a: number, i: number) => void) => { for (let i = 0; i < n; i++) f(i / n * Math.PI * 2, i); };

/** What a boss wears on his head, in the head's own space. */
function hat(k: Kit, c: Champion) {
  const { color } = c; k.push([0, 0.2, 0], [0, 0, 0], 1.25);
  switch (c.hat) {
    case 'crown': k.tube([[0, 0.2, 0.2], [0.1, 0.215, 0.215]], { color: GOLD, gloss: 1 }, 12); ring(7, a => { k.cone(0.05, 0.15, { color: GOLD, gloss: 1, at: [Math.sin(a) * 0.19, 0.16, Math.cos(a) * 0.19] }, 4); k.ball(0.024, { color, glow: 1.2, at: [Math.sin(a) * 0.212, 0.05, Math.cos(a) * 0.212] }, 6, 5); }); break;
    case 'helmet': k.tube([[-0.02, 0.23, 0.25], [0.08, 0.22, 0.24], [0.17, 0.15, 0.17], [0.2, 0.04, 0.05]], { color, gloss: 1 }, 12); k.box(0.52, 0.03, 0.58, { color, gloss: 1, at: [0, -0.01, 0.03] }, 0.012); k.box(0.07, 0.24, 0.42, { color: INK, at: [0, 0.09, -0.01] }, 0.02, 0.6); k.cyl(0.065, 0.07, { color: STEEL, at: [0, 0.09, 0.24], rot: [H, 0, 0] }, 10); k.cyl(0.05, 0.075, { color: '#fff2b0', glow: 2, at: [0, 0.09, 0.245], rot: [H, 0, 0] }, 10); break;
    case 'mohawk': k.tube([[-0.02, 0.21, 0.22], [0.05, 0.17, 0.18]], { color: INK }, 10); for (const z of [0.06, -0.08]) for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.42; k.cone(0.07, 0.42 - Math.abs(i - 2) * 0.05, { color: (i + +(z > 0)) % 2 ? color : GOLD, at: [Math.sin(a) * 0.27, 0.02 + Math.cos(a) * 0.2, z], rot: [z * -2, 0, -a] }, 5); } break;
    case 'tophat': k.cyl(0.33, 0.03, { color: INK }, 16); k.tube([[0, 0.2, 0.2], [0.3, 0.23, 0.23]], { color: INK, gloss: 0.8 }, 14); k.tube([[0.02, 0.208, 0.208], [0.09, 0.213, 0.213]], { color, gloss: 0.8 }, 14); break;
    case 'horns': k.tube([[-0.02, 0.225, 0.24], [0.06, 0.2, 0.21]], { color: STEEL, panel: 0.6 }, 10); for (const s of [-1, 1]) { k.pipe([s * 0.19, 0.04, 0], [s * 0.36, 0.12, 0.02], 0.065, { color: '#efe2c4', gloss: 0.8 }, 0.05); k.pipe([s * 0.36, 0.12, 0.02], [s * 0.42, 0.36, 0.06], 0.05, { color: '#efe2c4', gloss: 0.8 }, 0.004); } break;
    case 'coil': k.tube([[-0.02, 0.2, 0.2], [0.04, 0.16, 0.16]], { color: INK }, 10); k.cyl(0.035, 0.34, { color: STEEL, at: [0, 0.2, 0] }, 8); for (let i = 0; i < 3; i++) k.geo(new THREE.TorusGeometry(0.15 - i * 0.035, 0.026, 6, 16), { color: i % 2 ? GOLD : color, gloss: 1, at: [0, 0.1 + i * 0.09, 0], rot: [H, 0, 0] }); k.ball(0.07, { color, glow: 2.2, at: [0, 0.4, 0] }, 10, 8); break;
  }
  k.pop();
}
/** What he swings, in the space of the forearm: the grip is at the hand, the business end below it. */
function tool(k: Kit, c: Champion) {
  k.push([0, -0.33, 0.04], [-0.9, 0, 0]);
  if (c.tool === 'hammer') { k.cyl(0.032, 1.1, { color: INK, at: [0, -0.3, 0] }, 8); k.box(0.3, 0.26, 0.52, { color: STEEL, panel: 0.8, gloss: 1, at: [0, -0.88, 0] }, 0.05); for (const s of [-1, 1]) k.box(0.34, 0.3, 0.07, { color: c.color, gloss: 1, at: [0, -0.88, s * 0.24] }, 0.03); }
  else if (c.tool === 'wrench') { k.box(0.09, 1.05, 0.06, { color: STEEL, gloss: 1, at: [0, -0.28, 0] }, 0.02); k.geo(new THREE.TorusGeometry(0.17, 0.065, 6, 12, 4.4), { color: STEEL, gloss: 1, at: [0, -0.92, 0], rot: [0, 0, 0.62] }, true); k.box(0.12, 0.3, 0.09, { color: c.color, at: [0, 0.05, 0] }, 0.03); }
  else { k.cyl(0.04, 0.7, { color: '#7a4a2c', at: [0, -0.2, 0] }, 8); k.ball(0.23, { color: INK, gloss: 0.9, at: [0, -0.72, 0] }, 12, 9); ring(6, a => k.cone(0.055, 0.17, { color: STEEL, gloss: 1, at: [Math.cos(a) * 0.29, -0.72, Math.sin(a) * 0.29], rot: [0, -a, -H] }, 5)); k.cone(0.055, 0.17, { color: STEEL, gloss: 1, at: [0, -1.02, 0], rot: [Math.PI, 0, 0] }, 5); }
  k.pop();
}
/** Plates with spikes that make the shoulders of a boss twice as wide. */
function pads(k: Kit, c: Champion) { k.tube([[-0.06, 0.2, 0.2], [0.05, 0.17, 0.17], [0.11, 0.07, 0.07]], { color: c.color, panel: 0.6, gloss: 1 }, 8, false); k.tube([[-0.08, 0.21, 0.21], [-0.045, 0.21, 0.21]], { color: INK }, 8, false); for (const s of [-1, 0, 1]) k.cone(0.045, 0.2, { color: '#efe2c4', gloss: 0.8, at: [0, 0.14 - Math.abs(s) * 0.03, s * 0.1], rot: [s * 0.5, 0, 0] }, 5); }

const cache = new Map<string, Record<string, THREE.BufferGeometry>>();
/** The extra meshes of one boss, made once. */
export function outfit(c: Champion) {
  let o = cache.get(c.id); if (!o) { const make = (f: (k: Kit, c: Champion) => void) => { const k = new Kit(); f(k, c); return k.build(); }; o = { hat: make(hat), pads: make(pads), ...(c.tool ? { tool: make(tool) } : {}) }; cache.set(c.id, o); }
  return o;
}
const dyed = new Map<string, THREE.BufferGeometry>(), hsl = { h: 0, s: 0, l: 0 }, C = new THREE.Color();
/** The same body in another skin and other paint: every colour turned round the wheel by `hue`. */
export function dye(g: THREE.BufferGeometry, hue: number) {
  const key = g.uuid + hue; let out = dyed.get(key); if (out) return out;
  out = g.clone(); const a = out.attributes.color as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) { C.fromBufferAttribute(a, i).getHSL(hsl); C.setHSL((hsl.h + hue + 1) % 1, hsl.s, hsl.l); a.setXYZ(i, C.r, C.g, C.b); }
  dyed.set(key, out); return out;
}
