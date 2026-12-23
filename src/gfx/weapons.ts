import * as THREE from 'three';
import { weapon, type WeaponClass } from '../rules/data';
import { rarityColor } from '../rules/loot';
import { hash, rng } from '../rules/rng';
import { inkMaterial } from './ink';
import { Kit, thrifty, type Paint } from './kit';

/**
 * Weapons are assembled from parts (receiver, barrel, magazine, stock, sight, extras) picked by the weapon's own name,
 * then painted in one of six house styles. +Z is forward and the grip sits at the origin.
 */
export interface WeaponModel { geo: THREE.BufferGeometry; muzzle: THREE.Vector3; fore: THREE.Vector3; length: number }
interface Style { main: string; second: string; bare: string; mark: string; pattern: 'stripes' | 'hazard' | 'camo' | 'bands' | 'wood' | 'tech' }
const STYLES: Style[] = [
  { main: '#e8263a', second: '#f4f6fb', bare: '#4a5268', mark: '#1b191f', pattern: 'stripes' },
  { main: '#ffb812', second: '#1d2030', bare: '#59627a', mark: '#17151b', pattern: 'hazard' },
  { main: '#eef2fa', second: '#2b6fe0', bare: '#59657f', mark: '#e2571d', pattern: 'tech' },
  { main: '#1f9a78', second: '#12523f', bare: '#454e60', mark: '#b39a5c', pattern: 'camo' },
  { main: '#ff6a1a', second: '#8792aa', bare: '#363b4c', mark: '#f2e6c8', pattern: 'bands' },
  { main: '#6a3fd0', second: '#ffb812', bare: '#454e68', mark: '#2a1a12', pattern: 'wood' },
];
const INK = '#141219', DARK = '#29272f', H = Math.PI / 2;
const cache = new Map<string, WeaponModel>();

export function weaponModel(alias: string, rarity: number): WeaponModel {
  const id = `${alias}:${rarity}`, hit = cache.get(id);
  if (hit) return hit;
  const cls = weapon(alias).cls, stem = alias.split('_')[0], r = rng(hash(stem) + 11), k = new Kit(), glow = rarityColor(rarity);
  const st = STYLES[Math.floor(r() * STYLES.length)], heavy = /Heavy|Brute|Extended/.test(stem), light = /Light|Rapid/.test(stem);
  const rod = (z0: number, len: number, rad: number, y: number, p: Paint, x = 0, sides = 10, end = rad) => k.tube([[-len / 2, rad, rad], [len / 2, end, end]], { ...p, at: [x, y, z0 + len / 2], rot: [H, 0, 0] }, sides, sides > 8);
  const both = (f: (s: number) => void) => { f(-1); f(1); };

  /** Slab-sided body with side plates, grooves, bolts and a painted pattern. */
  const body = (w: number, h: number, z0: number, len: number, y: number, col = st.main) => {
    const c = z0 + len / 2;
    k.box(w, h, len, { color: col, at: [0, y, c] }, Math.min(w, h) * 0.28);
    both(s => {
      k.box(0.014, h * 0.62, len * 0.8, { color: INK, at: [s * (w / 2 + 0.002), y, c] }, 0.005);
      k.box(0.016, h * 0.5, len * 0.74, { color: col, at: [s * (w / 2 + 0.006), y, c] }, 0.006);
      for (const z of [-0.34, 0.34]) k.box(0.014, 0.014, 0.014, { color: '#cfd2d8', at: [s * (w / 2 + 0.016), y + h * 0.15, c + len * z] }, 0.004);
      const x = s * (w / 2 + 0.013), n = Math.max(2, Math.round(len / 0.07));
      if (st.pattern === 'stripes') for (const d of [0, 0.035]) k.box(0.01, 0.018, len * 0.72, { color: st.second, at: [x, y - h * 0.08 + d, c] }, 0.002);
      else if (st.pattern === 'bands') for (let i = 0; i < 3; i++) k.box(0.01, h * 0.48, 0.02, { color: st.mark, at: [x, y, c + len * 0.12 + i * 0.036], rot: [0.35, 0, 0] }, 0.002);
      else if (st.pattern === 'tech') { k.box(0.01, h * 0.26, len * 0.42, { color: st.second, at: [x, y - h * 0.1, c - len * 0.1] }, 0.003); k.box(0.012, 0.014, len * 0.2, { color: st.mark, at: [x, y + h * 0.13, c + len * 0.2] }, 0.002); }
      else if (st.pattern === 'wood') for (let i = 0; i < 3; i++) k.box(0.01, 0.006, len * (0.5 + i * 0.1), { color: st.mark, at: [x, y - h * 0.14 + i * h * 0.14, c + (i - 1) * 0.02], rot: [0.03 * (i - 1), 0, 0] }, 0.001);
      else for (let i = 0; i < n; i++) k.box(0.01, h * (st.pattern === 'hazard' ? 0.5 : 0.2 + r() * 0.25), 0.024 + (st.pattern === 'camo' ? r() * 0.04 : 0), { color: st.second, at: [x, y + (st.pattern === 'camo' ? (r() - 0.5) * h * 0.25 : 0), c + (i / n - 0.4) * len * 0.72], rot: [st.pattern === 'hazard' ? 0.6 : r() * 2, 0, 0] }, 0.002);
    });
  };
  const grip = (h = 0.17) => { k.box(0.055, h, 0.08, { color: st.pattern === 'wood' ? st.main : DARK, at: [0, -h / 2 + 0.005, -0.005], rot: [0.32, 0, 0] }, 0.018); for (let i = 0; i < 3; i++) k.box(0.06, 0.008, 0.07, { color: INK, at: [0, -0.05 - i * 0.034, -0.02 - i * 0.012], rot: [0.32, 0, 0] }, 0.002); k.pipe([0, -0.01, 0.035], [0, -0.07, 0.07], 0.008, { color: st.bare }); k.pipe([0, -0.07, 0.07], [0, -0.01, 0.12], 0.008, { color: st.bare }); };
  const rail = (y: number, z0: number, len: number) => { k.box(0.035, 0.018, len, { color: DARK, at: [0, y, z0 + len / 2] }, 0.004); for (let i = 0; i < len / 0.034; i++) k.box(0.042, 0.014, 0.015, { color: st.bare, at: [0, y + 0.012, z0 + 0.012 + i * 0.034] }, 0.003); };
  const vents = (w: number, y: number, z0: number, n: number, gap = 0.04) => both(s => { for (let i = 0; i < n; i++) k.box(0.012, 0.034, 0.018, { color: INK, at: [s * w / 2, y, z0 + i * gap], rot: [0.45, 0, 0] }, 0.003); });
  /** Elemental strip: rare guns glow, common ones just get a dull band. */
  const charge = (w: number, y: number, z0: number, len: number) => both(s => k.box(0.014, 0.016, len, { color: rarity ? glow : st.bare, glow: rarity ? 0.9 + rarity * 0.35 : 0, at: [s * (w / 2 + 0.008), y, z0 + len / 2] }, 0.003));
  const sight = (kind: number, y: number, z: number) => {
    if (kind === 0) { k.box(0.045, 0.02, 0.09, { color: DARK, at: [0, y + 0.01, z] }, 0.005); both(s => k.box(0.012, 0.075, 0.05, { color: st.bare, at: [s * 0.034, y + 0.05, z] }, 0.004)); k.box(0.08, 0.014, 0.05, { color: st.bare, at: [0, y + 0.09, z] }, 0.004); k.box(0.052, 0.056, 0.008, { color: '#ff5a3c', glow: 0.9, at: [0, y + 0.05, z] }, 0.002); }
    else {
      const L = kind === 2 ? 0.36 : 0.17, R = kind === 2 ? 0.032 : 0.036;
      for (const d of [-0.25, 0.25]) k.box(0.03, 0.05, 0.035, { color: st.bare, at: [0, y + 0.02, z + d * L] }, 0.006);
      rod(z - L / 2, L, R, y + 0.07, { color: DARK }); rod(z + L / 2 - 0.05, 0.07, R * 1.1, y + 0.07, { color: st.main }, 0, 10, R * 1.45); rod(z + L / 2 + 0.012, 0.014, R * 1.25, y + 0.07, { color: '#3fb4ff', glow: 1.4 }); rod(z - L / 2 - 0.02, 0.04, R * 1.2, y + 0.07, { color: INK }); k.cyl(0.017, 0.045, { color: st.bare, at: [0, y + 0.12, z] }, 8); k.cyl(0.017, 0.04, { color: st.bare, at: [0.045, y + 0.07, z], rot: [0, 0, H] }, 8);
    }
  };
  const brake = (z: number, y: number, R: number) => { k.box(R * 2.5, R * 2, 0.085, { color: DARK, at: [0, y, z] }, R * 0.5); for (let i = 0; i < 2; i++) k.box(R * 2.7, R * 0.9, 0.014, { color: INK, at: [0, y, z - 0.016 + i * 0.03] }, 0.003); rod(z + 0.035, 0.012, R * 0.85, y, { color: INK }); };
  const stock = (z: number, y: number, len: number, kind: number) => {
    if (kind === 0) { k.box(0.06, 0.1, len, { color: st.second, at: [0, y - 0.01, z - len / 2] }, 0.02); k.box(0.066, 0.19, 0.055, { color: DARK, at: [0, y - 0.045, z - len] }, 0.018); k.box(0.062, 0.05, len * 0.5, { color: st.main, at: [0, y + 0.045, z - len * 0.55] }, 0.016); }
    else if (kind === 1) { both(s => k.pipe([s * 0.02, y + 0.02, z], [s * 0.02, y + 0.015, z - len], 0.012, { color: st.bare })); k.pipe([0, y - 0.02, z], [0, y - 0.1, z - len], 0.013, { color: st.bare }); k.box(0.06, 0.2, 0.045, { color: DARK, at: [0, y - 0.04, z - len] }, 0.016); k.box(0.055, 0.045, len * 0.5, { color: st.main, at: [0, y + 0.03, z - len * 0.5] }, 0.014); }
    else { k.box(0.062, 0.13, len, { color: st.main, at: [0, y - 0.03, z - len / 2], rot: [0.14, 0, 0] }, 0.028); k.box(0.066, 0.17, 0.035, { color: INK, at: [0, y - 0.07, z - len] }, 0.014); }
  };
  const mag = (z: number, y: number, h: number, d: number, tilt: number, w = 0.05) => { k.push([0, y, z], [tilt, 0, 0]); k.box(w, h, d, { color: st.bare, at: [0, -h / 2, 0] }, 0.012); for (let i = 1; i < 4; i++) k.box(w * 1.06, 0.01, d * 0.9, { color: INK, at: [0, -h * i / 4, 0] }, 0.002); k.box(w * 1.2, 0.03, d * 1.12, { color: st.second, at: [0, -h, 0] }, 0.008); both(s => k.box(0.01, h * 0.4, 0.014, { color: '#e8b84a', glow: 0.6, at: [s * w * 0.52, -h * 0.5, d * 0.2] }, 0.002)); k.pop(); };
  const drum = (z: number, y: number, R: number) => { k.cyl(R, 0.1, { color: st.bare, at: [0, y - R, z], rot: [0, 0, H] }, 12); k.cyl(R * 0.72, 0.112, { color: st.second, at: [0, y - R, z], rot: [0, 0, H] }, 12); k.cyl(R * 0.25, 0.124, { color: INK, at: [0, y - R, z], rot: [0, 0, H] }, 8); };

  let muzzle = 0.5, y = 0.075, fore: [number, number, number] = [0, 0.01, 0.34], length = 0.9;
  switch (cls) {
    case 'Pistol': {
      grip(0.18);
      if (heavy || /Burst/.test(stem)) { // revolver
        body(0.062, 0.09, -0.05, 0.16, 0.07); k.cyl(0.058, 0.115, { color: st.bare, at: [0, 0.068, 0.15], rot: [H, 0, 0] }, 10); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; rod(0.095, 0.1, 0.014, 0.068 + Math.sin(a) * 0.05, { color: INK }, Math.cos(a) * 0.05, 6); }
        k.box(0.05, 0.05, 0.26, { color: st.main, at: [0, 0.1, 0.33] }, 0.014); rod(0.2, 0.27, 0.026, 0.085, { color: st.bare }); vents(0.056, 0.105, 0.26, 4); k.box(0.02, 0.05, 0.03, { color: st.bare, at: [0, 0.12, -0.06], rot: [-0.5, 0, 0] }, 0.005); muzzle = 0.48;
      } else { body(0.068, 0.07, -0.08, 0.36, 0.095); k.box(0.058, 0.05, 0.27, { color: st.second, at: [0, 0.035, 0.08] }, 0.012); rod(0.26, 0.09, 0.022, 0.095, { color: DARK }); for (let i = 0; i < 4; i++) k.box(0.072, 0.045, 0.008, { color: INK, at: [0, 0.1, -0.065 + i * 0.018] }, 0.002); k.box(0.05, 0.03, 0.1, { color: DARK, at: [0, -0.005, 0.18] }, 0.01); muzzle = 0.35; }
      charge(0.066, 0.055, 0.0, 0.14); sight(r() < 0.4 ? 1 : 0, 0.13, 0.02); fore = [0.03, -0.04, 0.02]; length = 0.56; break;
    }
    case 'SMG':
      grip(); body(0.086, 0.13, -0.1, 0.42, 0.07); k.box(0.07, 0.07, 0.2, { color: st.second, at: [0, 0.06, 0.4] }, 0.02); vents(0.074, 0.065, 0.33, 4); rod(0.3, 0.32, 0.027, y, { color: DARK }); rod(0.5, heavy ? 0.12 : 0.07, 0.042, y, { color: st.bare }, 0, 8); brake(0.63, y, 0.028);
      if (heavy || light) drum(0.15, 0.02, 0.095); else mag(0.17, 0.02, 0.26, 0.075, -0.1);
      k.box(0.045, 0.12, 0.05, { color: DARK, at: [0, -0.02, 0.4], rot: [-0.15, 0, 0] }, 0.014); rail(0.14, -0.05, 0.34); sight(0, 0.155, 0.06); stock(-0.1, 0.08, 0.24, 1); charge(0.086, 0.125, 0.0, 0.26); muzzle = 0.68; fore = [0, -0.02, 0.4]; length = 1.05; break;
    case 'Shotgun':
      grip(); body(0.092, 0.13, -0.1, 0.36, 0.07); for (const s of heavy ? [-1, 1] : [0]) { rod(0.22, 0.62, 0.034, 0.1, { color: st.bare }, s * 0.037); rod(0.82, 0.035, 0.041, 0.1, { color: DARK }, s * 0.037); rod(0.85, 0.01, 0.028, 0.1, { color: INK }, s * 0.037); }
      rod(0.22, 0.54, 0.028, 0.035, { color: DARK }); k.box(0.088, 0.08, 0.21, { color: st.second, at: [0, 0.035, 0.5] }, 0.026); for (let i = 0; i < 5; i++) k.box(0.093, 0.084, 0.012, { color: INK, at: [0, 0.035, 0.425 + i * 0.037] }, 0.02); for (let i = 0; i < 5; i++) { k.cyl(0.014, 0.065, { color: '#d43a24', at: [0.062, 0.075, -0.04 + i * 0.04] }, 8); k.cyl(0.0145, 0.018, { color: '#e8b84a', at: [0.062, 0.04, -0.04 + i * 0.04] }, 8); }
      k.box(0.03, 0.03, 0.5, { color: st.main, at: [0, 0.148, 0.5] }, 0.008); for (let i = 0; i < 7; i++) k.box(0.034, 0.016, 0.03, { color: INK, at: [0, 0.147, 0.3 + i * 0.065] }, 0.003); k.box(0.016, 0.03, 0.02, { color: '#ff5a3c', glow: 1.2, at: [0, 0.175, 0.77] }, 0.004); stock(-0.1, 0.06, 0.3, 2); charge(0.092, 0.125, -0.02, 0.24); muzzle = 0.88; fore = [0, -0.01, 0.5]; length = 1.35; break;
    case 'Assault Rifle':
      grip(); body(0.09, 0.14, -0.12, 0.48, 0.075); body(0.082, 0.1, 0.36, 0.3, 0.075, st.second); vents(0.1, 0.09, 0.42, 5, 0.045); rod(0.6, 0.28, 0.024, y, { color: DARK }); k.box(0.03, 0.06, 0.05, { color: st.bare, at: [0, 0.11, 0.74] }, 0.008); brake(0.9, y, 0.03); mag(0.2, 0.02, 0.28, 0.1, -0.28, 0.056); rail(0.15, -0.08, 0.64); sight(r() < 0.6 ? 1 : 0, 0.165, 0.08); k.box(0.07, 0.07, 0.18, { color: st.bare, at: [0, 0.0, 0.52] }, 0.018); if (heavy) rod(0.56, 0.2, 0.032, 0.0, { color: DARK }); stock(-0.12, 0.08, 0.28, r() < 0.5 ? 0 : 1); charge(0.09, 0.13, 0, 0.34); muzzle = 0.95; fore = [0, -0.01, 0.48]; length = 1.45; break;
    case 'Rifle':
      grip(); body(0.082, 0.12, -0.12, 0.5, 0.07); k.box(0.07, 0.07, 0.36, { color: st.second, at: [0, 0.045, 0.54] }, 0.02); rod(0.36, 0.95, 0.021, y, { color: st.bare }); rod(0.5, 0.42, 0.034, y, { color: DARK }, 0, 8); vents(0.07, y, 0.56, 7, 0.05); brake(1.33, y, 0.036); mag(0.2, 0.01, 0.14, 0.12, -0.05); rail(0.135, -0.04, 0.42); sight(2, 0.15, 0.12); k.pipe([0.04, 0.09, 0], [0.12, 0.07, -0.03], 0.011, { color: '#cfd2d8' }); k.ball(0.02, { color: st.main, at: [0.12, 0.07, -0.03] }, 8, 6); both(s => k.pipe([s * 0.02, 0.01, 0.72], [s * 0.06, -0.05, 0.42], 0.01, { color: st.bare })); stock(-0.12, 0.07, 0.36, 0); k.box(0.066, 0.05, 0.18, { color: st.second, at: [0, 0.145, -0.32] }, 0.02); charge(0.082, 0.115, 0.02, 0.3); muzzle = 1.38; fore = [0, -0.01, 0.52]; length = 1.95; break;
    case 'Machine Gun':
      grip(); body(0.14, 0.18, -0.14, 0.54, 0.085); drum(0.2, 0.0, 0.15); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; rod(0.38, 0.62, 0.018, 0.085 + Math.sin(a) * 0.046, { color: i % 2 ? st.bare : DARK }, Math.cos(a) * 0.046, 7); } for (const z of [0.5, 0.74, 0.94]) rod(z, 0.045, 0.075, 0.085, { color: z === 0.94 ? st.main : st.bare }, 0, 12); k.box(0.1, 0.03, 0.4, { color: st.main, at: [0, 0.2, 0.26] }, 0.01); both(s => k.box(0.03, 0.07, 0.03, { color: DARK, at: [0, 0.235, 0.26 + s * 0.14] }, 0.006)); k.box(0.035, 0.03, 0.32, { color: DARK, at: [0, 0.275, 0.26] }, 0.01); k.box(0.07, 0.08, 0.22, { color: st.second, at: [0, 0.0, 0.5] }, 0.02); stock(-0.14, 0.09, 0.26, 0); charge(0.14, 0.15, 0, 0.36); muzzle = 1.02; fore = [0, -0.02, 0.5]; length = 1.5; break;
  }
  const m = { geo: k.build(), muzzle: new THREE.Vector3(0, y, muzzle), fore: new THREE.Vector3(...fore), length };
  cache.set(id, m);
  return m;
}

/** What each mutant carries; the tables name generic models that the parts builder turns into real ones. */
export const CLASS_SAMPLE: Record<WeaponClass, string> = { Pistol: 'BalancedPistol_Mk1', SMG: 'BalancedSMG_Mk1', Shotgun: 'LightShotgun_Mk1', 'Assault Rifle': 'BalancedAR_Mk1', Rifle: 'LightRifle_Mk1', 'Machine Gun': 'BalancedMG_Mk1' };
let mat: ReturnType<typeof inkMaterial> | null = null;
export function weaponMesh(alias: string, rarity: number) {
  const mesh = thrifty(new THREE.Mesh(weaponModel(alias, rarity).geo, mat ??= inkMaterial(false, 1.6)), true);
  mesh.castShadow = true;
  return mesh;
}
