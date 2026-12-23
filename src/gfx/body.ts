import { Kit } from './kit';

/** What every figure is made of: its measures, a kit for each part, and the limbs they share. */
export interface Dims { hip: number; hipW: number; legU: number; legL: number; chest: number; shoulderW: number; shoulderY: number; armU: number; armL: number; neck: number; scale: number; hunch: number; hold: [number, number, number]; /** Elbow to wrist and what the hands hold, see `Hands`. */ wrist?: number; grasp?: [number, number]; /** Knee to ankle, for figures whose feet have their own joint. */ ankle?: number; sole?: number; /** Where `gear` sits, from the feet up. */ gear?: [number, number, number] }
export interface Parts { hips: Kit; chest: Kit; head: Kit; armU: Kit; armL: Kit; legU: Kit; legL: Kit; pad: Kit; armUR?: Kit; armLR?: Kit; /** Drawn around the ankle, which sits this far under the knee; `sole` is the size of the foot. */ foot?: Kit; ankle?: number; sole?: number; hand?: Hands; /** Carried in front of or above the body, see `Rig.gear`. */ gear?: Kit }

export const kits = (): Parts => ({ hips: new Kit(), chest: new Kit(), head: new Kit(), armU: new Kit(), armL: new Kit(), legU: new Kit(), legL: new Kit(), pad: new Kit() });
export const INK = '#141219', H = Math.PI / 2;

export const both = (f: (s: number) => void) => { f(-1); f(1); };
/** Bare muscular arm: delt, biceps, triceps, forearm. Joint at the origin, hanging down. */
export function muscleArm(up: Kit, lo: Kit, U: number, L: number, r: number, skin: string, vein: string) {
  up.bulge([0, 0.09, 0], [0, -U * 0.55, 0], r * 1.32, { color: skin }, 1.05, 0.62);
  up.bulge([0, -U * 0.12, r * 0.35], [0, -U * 1.04, r * 0.2], r * 0.98, { color: skin }, 0.95, 0.42); up.bulge([0, -U * 0.1, -r * 0.45], [0, -U * 1.02, -r * 0.15], r * 0.95, { color: skin }, 0.9, 0.55);
  up.pipe([r * 0.35, -U * 0.4, r * 1.02], [r * 0.1, -U * 0.8, r * 1.0], 0.006, { color: vein });
  lo.bulge([0, 0.07, 0], [0, -L * 0.98, 0], r * 1.02, { color: skin }, 0.95, 0.68); lo.bulge([-r * 0.4, 0.02, 0.01], [-r * 0.1, -L * 0.75, 0.01], r * 0.66, { color: skin }, 1, 0.65);
  // what a smooth arm lacks: the cut under the shoulder, warpaint, a stitched scar, the elbow and the cords of the wrist
  up.pipe([r * 1.02, -U * 0.3, r * 0.5], [r * 0.28, -U * 0.52, r * 1.12], 0.007, { color: vein }, 0.003, 6); up.pipe([r * 1.05, -U * 0.28, -r * 0.45], [r * 0.4, -U * 0.52, -r * 1.12], 0.007, { color: vein }, 0.003, 6);
  for (let i = 0; i < 3; i++) both(z => up.box(0.012, r * 0.16, r * 0.7, { color: INK, at: [r * (1.33 - i * 0.035), 0.01 - i * r * 0.36, z * r * 0.26], rot: [z * 0.55, 0, 0] }, 0.003));
  up.pipe([r * 0.72, -U * 0.62, r * 0.92], [r * 0.95, -U * 0.86, r * 0.3], 0.006, { color: vein }, 0.004, 6); for (let i = 0; i < 3; i++) up.box(0.01, 0.008, r * 0.32, { color: INK, at: [r * (0.82 + i * 0.05), -U * (0.67 + i * 0.07), r * (0.76 - i * 0.2)], rot: [0.5, 0.7, 0] }, 0.002);
  lo.ball(r * 0.44, { color: skin, at: [0, 0.01, -r * 0.42], gloss: 0.6 }, 9, 7); lo.pipe([-r * 0.5, -L * 0.3, r * 0.72], [-r * 0.22, -L * 0.84, r * 0.6], 0.006, { color: vein }, 0.003, 6); lo.pipe([r * 0.72, -L * 0.16, -r * 0.4], [r * 0.4, -L * 0.7, -r * 0.4], 0.006, { color: vein }, 0.003, 6);
  lo.pipe([0, -L * 0.2, r * 0.92], [r * 0.2, -L * 0.62, r * 0.72], 0.006, { color: vein });
}
/** How far the middle of what a hand holds lies from its wrist, along the palm and out of it. */
export interface Hands { grip: Kit; cradle: Kit; /** Height of the wrist in the forearm. */ wrist: number; hold: [along: number, out: number]; left: boolean }
/**
 * A gloved left hand, wrist at the origin, fingers down and palm to +Z; the right one is its mirror image. Once closed around a pistol grip
 * and once open under a barrel. `y` is where the middle of the fist would be on the forearm, `left` leaves the other arm without one.
 */
export function hand(p: Parts, y: number, s: number, color: string, metal: string, left = false, /** With every joint and finger plate, for hands seen from close by. */ fine = false) {
  const w = y + 0.045 * s; s *= 1.24;
  const make = (bend: number[], thumb: [number, number, number][], trigger: number) => {
    const k = new Kit(), on = { gloss: 0.55 }, plate = { color: metal, gloss: 0.9 }; k.push([0, 0, 0], [0, 0, 0], s);
    k.tube([[-0.028, 0.036, 0.022], [0.0, 0.035, 0.028], [0.05, 0.036, 0.035], [0.09, 0.03, 0.03]], { color, ...on }, 12); k.tube([[0.004, 0.043, 0.039], [0.02, 0.044, 0.04]], plate, 12);
    k.push([0, -0.054, 0], [0, 0, 0]); k.box(0.086, 0.076, 0.036, { color, ...on }, 0.013, [0.8, 0.95]); k.bulge([0.03, 0.03, 0.012], [0.024, -0.024, 0.016], 0.02, { color, ...on }, 0.8); // the ball of the thumb
    k.box(0.07, 0.054, 0.012, { ...plate, at: [0, 0.004, -0.021] }, 0.006, [0.72, 0.8]); k.box(0.036, 0.022, 0.008, { color, at: [0, 0.008, -0.028] }, 0.004, [0.7, 0.8]); k.pop();
    [0.92, 1, 0.95, 0.78].forEach((l, i) => {
      const b = bend.map((a, n) => i ? a : a * (n ? trigger : 0.75)); k.push([0.0315 - i * 0.0212, -0.089, -0.002], [-b[0], 0, (1.5 - i) * 0.045]); k.ball(0.0128, plate, fine ? 8 : 5, fine ? 6 : 4);
      k.box(0.0195, 0.042 * l, 0.022, { color, ...on, at: [0, -0.02 * l, 0] }, 0.006); if (fine) k.box(0.015, 0.024 * l, 0.006, { ...plate, at: [0, -0.021 * l, -0.0115] }, 0.003);
      k.push([0, -0.041 * l, 0], [-b[1], 0, 0]); if (fine) k.ball(0.0104, { color: INK }, 7, 5); k.box(0.018, 0.031 * l, 0.0195, { color, ...on, at: [0, -0.016 * l, 0] }, 0.0055); if (fine) k.box(0.0135, 0.016 * l, 0.005, { ...plate, at: [0, -0.017 * l, -0.0105] }, 0.0025);
      k.push([0, -0.031 * l, 0], [-b[2], 0, 0]); if (fine) k.ball(0.0094, { color: INK }, 7, 5); k.box(0.0165, 0.026 * l, 0.017, { color, ...on, at: [0, -0.013 * l, 0] }, 0.006, 1); k.pop(); k.pop(); k.pop();
    });
    const [a, b, c] = thumb; k.pipe(a, b, 0.0145, { color, ...on }, 0.0125, 9); k.ball(0.0135, { color: INK, at: b }, 8, 6); k.pipe(b, c, 0.0128, { color, ...on }, 0.009, 9); k.ball(0.0092, { color, ...on, at: c }, 8, 6);
    return k;
  };
  p.hand = { wrist: w, hold: [0.07 * s, 0.018 * s], left, grip: make([0.55, 1.35, 1.0], [[0.036, -0.03, 0.012], [0.05, -0.052, 0.042], [0.034, -0.078, 0.066]], 0.45), cradle: make([0.3, 0.95, 0.55], [[0.038, -0.03, 0.012], [0.062, -0.034, 0.04], [0.058, -0.04, 0.074]], 1) };
}
/** A left boot on its own joint: `y` is where its middle would be on the shin. */
export function boot(p: Parts, y: number, s: number, color: string, toe: string) {
  p.ankle = -(y + 0.05 * s); p.sole = s; const k = p.foot = new Kit(), on = { color, gloss: 0.6 }; k.push([0, 0, 0], [0, 0, 0], s);
  k.tube([[-0.125, 0.084, 0.168, 0, 0.055], [-0.085, 0.088, 0.172, 0, 0.055], [-0.045, 0.08, 0.146, 0, 0.042], [-0.008, 0.069, 0.108, 0, 0.018], [0.035, 0.066, 0.08, 0, 0], [0.085, 0.074, 0.084, 0, -0.004]], on, 11);
  k.tube([[-0.142, 0.088, 0.172, 0, 0.056], [-0.132, 0.099, 0.187, 0, 0.058], [-0.108, 0.097, 0.184, 0, 0.058]], { color: INK, gloss: 0.4 }, 10);
  k.tube([[-0.11, 0.09, 0.098, 0, 0.142], [-0.07, 0.089, 0.096, 0, 0.138], [-0.036, 0.068, 0.066, 0, 0.122], [-0.024, 0.03, 0.03, 0, 0.112]], { color: toe, gloss: 0.9 }, 10); k.box(0.125, 0.075, 0.03, { color: toe, gloss: 0.9, at: [0, -0.068, -0.112] }, 0.012, [0.8, 0.9]);
  for (let i = 0; i < 3; i++) k.pipe([-0.05, -0.016 + i * 0.026, 0.098 - i * 0.012], [0.05, -0.01 + i * 0.026, 0.1 - i * 0.012], 0.007, { color: '#59657f' }, 0.007, 6);
  k.tube([[-0.052, 0.09, 0.09, 0, -0.012], [-0.028, 0.083, 0.088, 0, -0.012]], { color: INK }, 10); k.box(0.02, 0.036, 0.04, { color: toe, gloss: 0.9, at: [0.088, -0.04, 0.0] }, 0.006); k.tube([[0.068, 0.08, 0.09, 0, -0.004], [0.084, 0.09, 0.1, 0, -0.004], [0.104, 0.082, 0.092, 0, -0.004]], on, 10); k.pop();
}
/** What makes a leg a pair of work trousers: seam, creases where the cloth bunches, and a strap with a pouch on the outside. `r` as the thigh's. */
export function trousers(t: Kit, r: number, U: number, crease: string, strap: string, metal: string) {
  t.pipe([r * 0.98, 0.0, 0], [r * 0.74, -U * 0.88, 0], 0.007, { color: crease }, 0.006, 6);
  for (const [y, a, w] of [[-0.12, 0.5, 0.9], [-0.2, -0.35, 0.96], [-0.68, 0.3, 0.8], [-0.78, -0.25, 0.74]]) t.push([0, U * y, 0], [0, 0, a]).pipe([-r * 0.62 * w, 0, r * 0.72 * w], [r * 0.3 * w, 0, r * 0.98 * w], 0.008, { color: crease }, 0.003, 6).pop();
  t.tube([[-U * 0.58, r * 0.96, r * 1.0], [-U * 0.52, r * 1.0, r * 1.04]], { color: strap }, 10); t.box(r * 0.5, U * 0.26, r * 0.95, { color: strap, at: [r * 1.0, -U * 0.52, 0] }, 0.018); t.box(r * 0.54, U * 0.09, r * 1.0, { color: crease, at: [r * 1.0, -U * 0.42, 0] }, 0.012); t.box(0.012, 0.022, 0.026, { color: metal, gloss: 0.9, at: [r * 1.28, -U * 0.47, 0] }, 0.003);
}
