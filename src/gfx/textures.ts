import * as THREE from 'three';
import { rng } from '../rules/rng';

function canvas(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void, height = size) {
  const el = document.createElement('canvas');
  el.width = size; el.height = height;
  draw(el.getContext('2d')!, size);
  return el;
}
function tiled(el: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(el);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
/** Runs a stroke nine times so it wraps around the tile edges. */
function wrap(c: CanvasRenderingContext2D, s: number, f: () => void) {
  for (const x of [-s, 0, s]) for (const y of [-s, 0, s]) { c.save(); c.translate(x, y); f(); c.restore(); }
}

/**
 * The hand-inked surface. R: grunge (white = clean), G: hatch strokes, B: wall/floor panel ink, A unused.
 * One texture feeds every material, so the whole world shares one hand.
 */
export function inkTexture() {
  const S = 1024, r = rng(77);
  const grunge = canvas(S, c => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 46; i++) {
      const x = r() * S, y = r() * S, R = 50 + r() * 150, a = 0.05 + r() * 0.09;
      wrap(c, S, () => {
        const g = c.createRadialGradient(x, y, 0, x, y, R);
        g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.7, `rgba(0,0,0,${a * 0.7})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.fillRect(x - R, y - R, R * 2, R * 2);
      });
    }
    c.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const x = r() * S, y = r() * S, a = r() * 6.28, l = 12 + r() * 70, w = 0.8 + r() * 2.4, dark = r() > 0.35;
      const mx = (r() - 0.5) * 14, my = (r() - 0.5) * 14, al = 0.25 + r() * 0.5;
      wrap(c, S, () => {
        c.strokeStyle = dark ? `rgba(0,0,0,${al})` : `rgba(255,255,255,${al})`;
        c.lineWidth = w; c.beginPath(); c.moveTo(x, y);
        c.quadraticCurveTo(x + Math.cos(a) * l / 2 + mx, y + Math.sin(a) * l / 2 + my, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
      });
    }
    for (let i = 0; i < 60; i++) {
      const x = r() * S, y = r() * S, R = r() * r() * 5 + 0.6;
      c.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.5})`; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill();
    }
  });
  const hatch = canvas(S, c => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, S, S); c.lineCap = 'round';
    const step = S / 44;
    for (let i = 0; i < 44; i++) for (let k = 0; k < 7; k++) {
      const x0 = i * step + (r() - 0.5) * 5, y0 = k * S / 7 + r() * 30, len = S / 7 * (0.65 + r() * 0.6), w = 3 + r() * 5;
      wrap(c, S, () => {
        // tapered brush stroke
        c.fillStyle = 'rgba(0,0,0,.95)'; c.beginPath(); c.moveTo(x0, y0);
        c.quadraticCurveTo(x0 + w + 4, y0 + len / 2, x0 + 7, y0 + len); c.quadraticCurveTo(x0 + 4, y0 + len / 2, x0, y0); c.fill();
      });
    }
  });
  const panel = canvas(S, c => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, S, S);
    const cells: [number, number, number, number][] = [];
    const split = (x: number, y: number, w: number, h: number, d: number) => {
      if (d === 0 || (d < 3 && r() < 0.25)) { cells.push([x, y, w, h]); return; }
      const t = [0.375, 0.5, 0.625][Math.floor(r() * 3)];
      if (w > h) { split(x, y, w * t, h, d - 1); split(x + w * t, y, w * (1 - t), h, d - 1); }
      else { split(x, y, w, h * t, d - 1); split(x, y + h * t, w, h * (1 - t), d - 1); }
    };
    split(0, 0, S, S, 4);
    for (const [x, y, w, h] of cells) {
      const cut = Math.min(w, h) * 0.16, m = 7;
      c.fillStyle = `rgba(0,0,0,${r() * 0.13})`; c.fillRect(x, y, w, h);
      c.strokeStyle = 'rgba(0,0,0,.95)'; c.lineWidth = 5; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(x + cut, y + m); c.lineTo(x + w - m, y + m); c.lineTo(x + w - m, y + h - cut); c.lineTo(x + w - cut, y + h - m);
      c.lineTo(x + m, y + h - m); c.lineTo(x + m, y + cut); c.closePath(); c.stroke();
      c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 9; c.beginPath(); c.moveTo(x + w - m - 8, y + m + 10); c.lineTo(x + w - m - 8, y + h - cut - 4); c.stroke();
      for (const [px, py] of [[x + cut + 14, y + 26], [x + w - 28, y + 26], [x + 28, y + h - 28]]) {
        c.fillStyle = 'rgba(0,0,0,.85)'; c.beginPath(); c.arc(px, py, 5, 0, 7); c.fill();
      }
      if (w > 250 && h > 180 && r() < 0.6) {
        c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.8)';
        for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(x + w * 0.3, y + h * 0.4 + i * 14); c.lineTo(x + w * 0.62, y + h * 0.4 + i * 14); c.stroke(); }
      }
    }
  });
  const g = grunge.getContext('2d')!.getImageData(0, 0, S, S), h = hatch.getContext('2d')!.getImageData(0, 0, S, S).data, p = panel.getContext('2d')!.getImageData(0, 0, S, S).data;
  for (let i = 0; i < g.data.length; i += 4) { g.data[i + 1] = h[i]; g.data[i + 2] = p[i]; g.data[i + 3] = 255; }
  grunge.getContext('2d')!.putImageData(g, 0, 0);
  const t = tiled(grunge);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/**
 * Sculpted sci-fi plating, baked from a drawn height map. RG: slope, B: cavity (0 in grooves), A: gloss variation per plate.
 * This is what turns flat boxes into machined panels when light crosses them.
 */
export function reliefTexture() {
  const S = 1024, r = rng(2077), cells: [number, number, number, number][] = [], gloss = new Uint8Array(S * S).fill(200);
  const split = (x: number, y: number, w: number, h: number, d: number) => {
    if (d === 0 || (d < 3 && r() < 0.22)) { cells.push([x, y, w, h]); return; }
    const t = [0.375, 0.5, 0.625][Math.floor(r() * 3)];
    if (w > h * (0.8 + r() * 0.5)) { split(x, y, w * t, h, d - 1); split(x + w * t, y, w * (1 - t), h, d - 1); } else { split(x, y, w, h * t, d - 1); split(x, y + h * t, w, h * (1 - t), d - 1); }
  };
  split(0, 0, S, S, 5);
  const el = canvas(S, c => {
    const g = (v: number) => `rgb(${v},${v},${v})`;
    const poly = (x: number, y: number, w: number, h: number, k: number, v: number) => { c.fillStyle = g(v); c.beginPath(); c.moveTo(x + k, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h - k); c.lineTo(x + w - k, y + h); c.lineTo(x, y + h); c.lineTo(x, y + k); c.closePath(); c.fill(); };
    c.fillStyle = g(40); c.fillRect(0, 0, S, S);
    for (const [x, y, w, h] of cells) {
      const m = 5, k = Math.min(w, h) * 0.14, v = 120 + Math.floor(r() * 3) * 14, a = 130 + r() * 125;
      for (let j = Math.floor(y); j < y + h; j++) gloss.fill(a, Math.floor(j) * S + Math.floor(x), Math.floor(j) * S + Math.floor(x + w));
      poly(x + m, y + m, w - m * 2, h - m * 2, k, v - 22); poly(x + m + 3, y + m + 3, w - m * 2 - 6, h - m * 2 - 6, k, v);
      const kind = r();
      if (w > 110 && h > 90 && kind < 0.34) { poly(x + w * 0.2, y + h * 0.24, w * 0.6, h * 0.52, k * 0.8, v - 46); poly(x + w * 0.2 + 4, y + h * 0.24 + 4, w * 0.6 - 8, h * 0.52 - 8, k * 0.8, v + 22); }
      else if (w > 110 && h > 80 && kind < 0.6) for (let i = 0; i < 5; i++) { c.fillStyle = g(v - 60); c.fillRect(x + w * 0.24, y + h * 0.3 + i * h * 0.085, w * 0.5, Math.max(4, h * 0.04)); }
      else if (kind < 0.75) { c.fillStyle = g(v + 26); c.fillRect(x + w * 0.16, y + h * 0.7, w * 0.4, 9); c.fillRect(x + w * 0.62, y + h * 0.7, 12, 9); }
      for (const [px, py] of [[x + k + 14, y + 20], [x + w - 20, y + 20], [x + 20, y + h - 20], [x + w - k - 14, y + h - 20]]) if (w > 70 && h > 70) { c.fillStyle = g(v - 40); c.beginPath(); c.arc(px, py, 6.5, 0, 7); c.fill(); c.fillStyle = g(v + 34); c.beginPath(); c.arc(px, py, 4.4, 0, 7); c.fill(); }
    }
  });
  const src = el.getContext('2d')!.getImageData(0, 0, S, S).data, H0 = new Float32Array(S * S), out = new Uint8Array(S * S * 4), at = (x: number, y: number) => ((y + S) % S) * S + ((x + S) % S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let q = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) q += src[at(x + i, y + j) * 4]; H0[y * S + x] = q / 9 / 255; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, q = (v: number) => Math.max(0, Math.min(255, 128 - v * 420));
    out[i * 4] = q(H0[at(x + 1, y)] - H0[at(x - 1, y)]); out[i * 4 + 1] = q(H0[at(x, y + 1)] - H0[at(x, y - 1)]); out[i * 4 + 2] = Math.min(255, Math.max(0, (H0[i] - 0.14) * 1100)); out[i * 4 + 3] = gloss[i];
  }
  const t = new THREE.DataTexture(out, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

/** Soft-edged light steps: painted cel shading. */
export function toonRamp() {
  const t = new THREE.DataTexture(new Uint8Array([34, 60, 130, 175, 225, 250, 255, 255]), 8, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export const SPRITE = { soft: 0, splat: 1, puff: 2, star: 3, streak: 4, ring: 5, shard: 6, plus: 7 } as const;
/** 4x2 atlas of comic effect stamps. RGB: shade (ink outline is black), A: shape. */
export function spriteAtlas() {
  const C = 256, r = rng(5);
  const el = canvas(C * 4, c => {
    const at = (i: number, f: () => void) => { c.save(); c.beginPath(); c.rect((i % 4) * C, Math.floor(i / 4) * C, C, C); c.clip(); c.translate((i % 4) * C + C / 2, Math.floor(i / 4) * C + C / 2); f(); c.restore(); };
    at(0, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 120); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-128, -128, 256, 256); });
    at(1, () => {
      c.fillStyle = '#fff'; c.beginPath();
      for (let i = 0; i <= 26; i++) { const a = i / 26 * 6.283, R = i % 2 ? 34 + r() * 14 : 52 + r() * 62; c.lineTo(Math.cos(a) * R, Math.sin(a) * R); }
      c.fill();
      for (let i = 0; i < 16; i++) { const a = r() * 6.28, R = 70 + r() * 45; c.beginPath(); c.arc(Math.cos(a) * R, Math.sin(a) * R, 2 + r() * 8, 0, 7); c.fill(); }
    });
    at(2, () => {
      const blobs = Array.from({ length: 7 }, (_, i) => [Math.cos(i * 0.9) * 46, Math.sin(i * 0.9) * 42, 34 + r() * 20]);
      blobs.push([0, 0, 56]);
      c.fillStyle = '#000'; for (const [x, y, R] of blobs) { c.beginPath(); c.arc(x, y, R + 7, 0, 7); c.fill(); }
      c.fillStyle = '#999'; for (const [x, y, R] of blobs) { c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); }
      c.fillStyle = '#fff'; for (const [x, y, R] of blobs) { c.beginPath(); c.arc(x - 9, y - 11, R * 0.78, 0, 7); c.fill(); }
    });
    at(3, () => {
      const star = (k: number) => { c.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, R = (i % 2 ? 36 : 92 + ((i * 37) % 26)) * k; c.lineTo(Math.cos(a) * R, Math.sin(a) * R); } c.closePath(); };
      c.fillStyle = '#777'; star(1); c.fill(); c.fillStyle = '#fff'; star(0.72); c.fill();
    });
    at(4, () => { const g = c.createLinearGradient(-120, 0, 120, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.75, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = g; c.beginPath(); c.moveTo(-122, 0); c.lineTo(96, -52); c.lineTo(122, 0); c.lineTo(96, 52); c.fill(); });
    at(5, () => { c.strokeStyle = '#fff'; c.lineWidth = 12; c.beginPath(); c.arc(0, 0, 108, 0, 7); c.stroke(); c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 88, 0.4, 5); c.stroke(); });
    at(6, () => { c.fillStyle = '#000'; c.beginPath(); c.moveTo(-60, 40); c.lineTo(4, -96); c.lineTo(62, 58); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-40, 32); c.lineTo(4, -70); c.lineTo(44, 44); c.closePath(); c.fill(); });
    at(7, () => { c.fillStyle = '#fff'; c.fillRect(-26, -90, 52, 180); c.fillRect(-90, -26, 180, 52); });
  }, C * 2);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
