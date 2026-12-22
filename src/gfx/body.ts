import { Kit } from './kit';

/** What every figure is made of: its measures, a kit for each part, and the limbs they share. */
export interface Dims { hip: number; hipW: number; legU: number; legL: number; chest: number; shoulderW: number; shoulderY: number; armU: number; armL: number; neck: number; scale: number; hunch: number; hold: [number, number, number]; /** Knee to ankle, for figures whose feet have their own joint. */ ankle?: number; /** Where `gear` sits, from the feet up. */ gear?: [number, number, number] }
export interface Parts { hips: Kit; chest: Kit; head: Kit; armU: Kit; armL: Kit; legU: Kit; legL: Kit; pad: Kit; armUR?: Kit; armLR?: Kit; /** Drawn around the ankle. */ foot?: Kit; /** Carried in front of or above the body, see `Rig.gear`. */ gear?: Kit }

export const kits = (): Parts => ({ hips: new Kit(), chest: new Kit(), head: new Kit(), armU: new Kit(), armL: new Kit(), legU: new Kit(), legL: new Kit(), pad: new Kit() });
export const INK = '#141219', H = Math.PI / 2;

export const both = (f: (s: number) => void) => { f(-1); f(1); };
/** Bare muscular arm: delt, biceps, triceps, forearm. Joint at the origin, hanging down. */
export function muscleArm(up: Kit, lo: Kit, U: number, L: number, r: number, skin: string, vein: string) {
  up.bulge([0, 0.09, 0], [0, -U * 0.55, 0], r * 1.32, { color: skin }, 1.05, 0.62);
  up.bulge([0, -U * 0.12, r * 0.35], [0, -U * 1.04, r * 0.2], r * 0.98, { color: skin }, 0.95, 0.42); up.bulge([0, -U * 0.1, -r * 0.45], [0, -U * 1.02, -r * 0.15], r * 0.95, { color: skin }, 0.9, 0.55);
  up.pipe([r * 0.35, -U * 0.4, r * 1.02], [r * 0.1, -U * 0.8, r * 1.0], 0.006, { color: vein });
  lo.bulge([0, 0.07, 0], [0, -L * 0.98, 0], r * 1.02, { color: skin }, 0.95, 0.68); lo.bulge([-r * 0.4, 0.02, 0.01], [-r * 0.1, -L * 0.75, 0.01], r * 0.66, { color: skin }, 1, 0.65);
  lo.pipe([0, -L * 0.2, r * 0.92], [r * 0.2, -L * 0.62, r * 0.72], 0.006, { color: vein });
}
export function hand(k: Kit, y: number, s: number, color: string, knuckle: string) {
  k.box(0.1 * s, 0.09 * s, 0.1 * s, { color, at: [0, y, 0.005] }, 0.025 * s);
  for (let i = 0; i < 4; i++) { k.box(0.024 * s, 0.075 * s, 0.05 * s, { color, at: [(i - 1.5) * 0.027 * s, y - 0.055 * s, 0.03 * s], rot: [-0.5, 0, 0] }, 0.008 * s); k.box(0.022 * s, 0.02 * s, 0.026 * s, { color: knuckle, at: [(i - 1.5) * 0.027 * s, y - 0.025 * s, 0.06 * s] }, 0.006 * s); }
}
export function boot(k: Kit, y: number, s: number, color: string, toe: string) {
  k.box(0.17 * s, 0.13 * s, 0.33 * s, { color, at: [0, y, 0.05 * s] }, 0.05 * s, [0.85, 0.66]); k.box(0.175 * s, 0.09 * s, 0.13 * s, { color: toe, at: [0, y - 0.015 * s, 0.17 * s] }, 0.035 * s, [0.85, 0.7]); k.box(0.19 * s, 0.04 * s, 0.36 * s, { color: INK, at: [0, y - 0.07 * s, 0.055 * s] }, 0.012 * s);
  for (let i = 0; i < 2; i++) k.box(0.16 * s, 0.025 * s, 0.17 * s, { color: '#59657f', at: [0, y + (0.075 + i * 0.05) * s, 0.0] }, 0.006 * s);
}
