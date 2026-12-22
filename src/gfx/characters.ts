import * as THREE from 'three';
import type { Role } from '../rules/data';
import { inkMaterial, type InkMaterial } from './ink';
import { Kit, type Ring } from './kit';
import { weaponMesh, weaponModel } from './weapons';

/**
 * Jointed figures built from painted parts, facing +Z (so their right hand is at -X).
 * Legs walk and arms reach for the weapon with two-bone IK; there are no animation files.
 */
interface Dims { hip: number; hipW: number; legU: number; legL: number; chest: number; shoulderW: number; shoulderY: number; armU: number; armL: number; neck: number; scale: number; hunch: number; hold: [number, number, number] }
interface Parts { hips: Kit; chest: Kit; head: Kit; armU: Kit; armL: Kit; legU: Kit; legL: Kit; pad: Kit; armUR?: Kit; armLR?: Kit }
type Figure = 'hero' | Role;

const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), v4 = new THREE.Vector3(), foot = new THREE.Vector3(), m2 = new THREE.Matrix4();
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m1 = new THREE.Matrix4();

const kits = (): Parts => ({ hips: new Kit(), chest: new Kit(), head: new Kit(), armU: new Kit(), armL: new Kit(), legU: new Kit(), legL: new Kit(), pad: new Kit() });
const INK = '#141219', H = Math.PI / 2;

const both = (f: (s: number) => void) => { f(-1); f(1); };
/** Bare muscular arm: delt, biceps, triceps, forearm. Joint at the origin, hanging down. */
function muscleArm(up: Kit, lo: Kit, U: number, L: number, r: number, skin: string, vein: string) {
  up.bulge([0, 0.09, 0], [0, -U * 0.55, 0], r * 1.32, { color: skin }, 1.05, 0.62);
  up.bulge([0, -U * 0.12, r * 0.35], [0, -U * 1.04, r * 0.2], r * 0.98, { color: skin }, 0.95, 0.42); up.bulge([0, -U * 0.1, -r * 0.45], [0, -U * 1.02, -r * 0.15], r * 0.95, { color: skin }, 0.9, 0.55);
  up.pipe([r * 0.35, -U * 0.4, r * 1.02], [r * 0.1, -U * 0.8, r * 1.0], 0.006, { color: vein });
  lo.bulge([0, 0.07, 0], [0, -L * 0.98, 0], r * 1.02, { color: skin }, 0.95, 0.68); lo.bulge([-r * 0.4, 0.02, 0.01], [-r * 0.1, -L * 0.75, 0.01], r * 0.66, { color: skin }, 1, 0.65);
  lo.pipe([0, -L * 0.2, r * 0.92], [r * 0.2, -L * 0.62, r * 0.72], 0.006, { color: vein });
}
function hand(k: Kit, y: number, s: number, color: string, knuckle: string) {
  k.box(0.1 * s, 0.09 * s, 0.1 * s, { color, at: [0, y, 0.005] }, 0.025 * s);
  for (let i = 0; i < 4; i++) { k.box(0.024 * s, 0.075 * s, 0.05 * s, { color, at: [(i - 1.5) * 0.027 * s, y - 0.055 * s, 0.03 * s], rot: [-0.5, 0, 0] }, 0.008 * s); k.box(0.022 * s, 0.02 * s, 0.026 * s, { color: knuckle, at: [(i - 1.5) * 0.027 * s, y - 0.025 * s, 0.06 * s] }, 0.006 * s); }
}
function boot(k: Kit, y: number, s: number, color: string, toe: string) {
  k.box(0.17 * s, 0.13 * s, 0.33 * s, { color, at: [0, y, 0.05 * s] }, 0.05 * s, [0.85, 0.66]); k.box(0.175 * s, 0.09 * s, 0.13 * s, { color: toe, at: [0, y - 0.015 * s, 0.17 * s] }, 0.035 * s, [0.85, 0.7]); k.box(0.19 * s, 0.04 * s, 0.36 * s, { color: INK, at: [0, y - 0.07 * s, 0.055 * s] }, 0.012 * s);
  for (let i = 0; i < 2; i++) k.box(0.16 * s, 0.025 * s, 0.17 * s, { color: '#59657f', at: [0, y + (0.075 + i * 0.05) * s, 0.0] }, 0.006 * s);
}

/** Closes the right half of an outline (top to bottom) into a symmetric one. */
const sym = (half: [number, number][]): [number, number][] => [...half, ...half.map(([x, y]): [number, number] => [-x, y]).reverse()];

/** The horde master: the 2013 suit made new. Thick, hard-edged steel in overlapping layers over a black-green muscle suit, copper between the layers. Limbs are built for the left side and mirrored. */
function hero(): [Dims, Parts] {
  const p = kits(), plate = '#98a5ba', steel = '#66738b', deep = '#3d475c', suit = '#1d2f30', rib = '#2f4746', dark = '#14171f', copper = '#c4702a', yellow = '#ffb000', cyan = '#45d8ff';
  const { hips: h, chest: c, head: f, armU: u, armL: l, legU: t, legL: g, pad } = p;
  // girdle and hanging hip plates
  h.tube([[-0.18, 0.15, 0.14], [-0.06, 0.2, 0.165], [0.06, 0.19, 0.155], [0.14, 0.175, 0.145]], { color: suit, gloss: 0.5 }, 18);
  for (const r of [0, Math.PI]) h.shell(sym([[0.1, 0.125], [0.2, 0.135], [0.31, 0.12], [0.31, 0.03], [0.17, 0.02], [0.08, -0.025]]), 0.032, { color: plate, rim: deep, R: 0.2, q: 0.84, rot: [0, r, 0] });
  h.shell(sym([[0.045, 0.115], [0.062, 0.07], [0.035, 0.0]]), 0.026, { color: copper, R: 0.232, q: 0.84 }); h.shell(sym([[0.02, 0.09], [0.028, 0.068], [0.014, 0.035]]), 0.01, { color: yellow, glow: 1.5, R: 0.258, q: 0.84 });
  h.shell(sym([[0.075, 0.0], [0.085, -0.06], [0.04, -0.19]]), 0.028, { color: steel, rim: dark, R: 0.19, q: 0.86, flare: 0.1 }); h.shell(sym([[0.11, 0.0], [0.12, -0.09], [0.06, -0.17]]), 0.03, { color: steel, rim: dark, R: 0.2, q: 0.86, flare: 0.1, rot: [0, Math.PI, 0] });
  both(s => {
    h.shell([[-0.12, 0.05], [0.11, 0.05], [0.14, -0.08], [0.08, -0.22], [-0.05, -0.24], [-0.13, -0.12]], 0.03, { color: steel, rim: dark, R: 0.225, q: 0.9, flare: 0.32, rot: [0, s * H, 0], scale: [s, 1, 1] });
    h.shell([[-0.095, 0.045], [0.085, 0.045], [0.105, -0.05], [0.05, -0.13], [-0.045, -0.14], [-0.1, -0.06]], 0.03, { color: plate, R: 0.25, q: 0.9, flare: 0.32, rot: [0, s * H, 0], scale: [s, 1, 1] });
    h.box(0.1, 0.11, 0.075, { color: deep, at: [s * 0.12, 0.0, -0.205] }, 0.02); h.box(0.104, 0.035, 0.08, { color: copper, at: [s * 0.12, 0.04, -0.206] }, 0.01);
  });
  // trunk: a thick waist under a wide chest
  c.tube([[-0.06, 0.182, 0.15], [0.05, 0.19, 0.152], [0.18, 0.228, 0.17], [0.34, 0.262, 0.18], [0.45, 0.24, 0.16], [0.55, 0.12, 0.11]], { color: suit, gloss: 0.5 }, 20);
  c.shell(sym([[0.06, 0.055], [0.1, 0.03], [0.075, -0.03], [0.045, -0.05]]), 0.03, { color: steel, rim: dark, R: 0.178, q: 0.84 }); c.shell(sym([[0.1, 0.165], [0.135, 0.13], [0.105, 0.06], [0.06, 0.07]]), 0.034, { color: plate, rim: dark, R: 0.19, q: 0.84, flare: -0.12 });
  for (const r of [0, Math.PI]) both(s => c.shell([[0.13, 0.03], [0.165, 0.15], [0.25, 0.2], [0.27, 0.06], [0.23, -0.04], [0.105, -0.045]], 0.034, { color: r ? steel : plate, rim: dark, R: 0.198, q: 0.86, flare: -0.18, rot: [0, r, 0], scale: [s, 1, 1] }));
  // breastplate: copper underlay, two heavy pectoral plates, collar blocks
  c.shell(sym([[0.29, 0.44], [0.32, 0.27], [0.2, 0.175], [0.05, 0.16]]), 0.024, { color: copper, rim: dark, R: 0.25, q: 0.8, prof: [[0.16, -0.012], [0.24, 0.018], [0.4, 0.01]] });
  both(s => {
    c.shell([[0.014, 0.4], [0.31, 0.42], [0.32, 0.31], [0.25, 0.225], [0.11, 0.195], [0.014, 0.235]], 0.036, { color: steel, rim: dark, bevel: 0.014, R: 0.255, q: 0.82, prof: [[0.19, -0.012], [0.265, 0.024], [0.42, 0.03]], scale: [s, 1, 1] });
    c.shell([[0.014, 0.475], [0.1, 0.515], [0.21, 0.505], [0.305, 0.44], [0.322, 0.36], [0.27, 0.315], [0.15, 0.3], [0.075, 0.335], [0.014, 0.33]], 0.044, { color: plate, rim: dark, bevel: 0.016, R: 0.268, q: 0.82, prof: [[0.3, 0.026], [0.42, 0.032], [0.515, -0.045]], scale: [s, 1, 1] });
    c.shell([[0.115, 0.29], [0.215, 0.305], [0.2, 0.285], [0.12, 0.27]], 0.01, { color: dark, R: 0.291, q: 0.82, prof: [[0.265, 0.024], [0.42, 0.03]], scale: [s, 1, 1] }); c.shell([[0.13, 0.255], [0.205, 0.27], [0.19, 0.25], [0.135, 0.237]], 0.01, { color: dark, R: 0.289, q: 0.82, prof: [[0.19, -0.012], [0.265, 0.024], [0.42, 0.03]], scale: [s, 1, 1] });
    c.shell([[0.2, 0.455], [0.235, 0.435], [0.215, 0.345], [0.18, 0.335]], 0.008, { color: s > 0 ? yellow : copper, R: 0.311, q: 0.82, prof: [[0.3, 0.026], [0.42, 0.032], [0.515, -0.045]], scale: [s, 1, 1] });
    c.box(0.13, 0.085, 0.17, { color: steel, gloss: 0.8, at: [s * 0.135, 0.545, 0.045], rot: [0.5, s * 0.2, s * -0.2] }, 0.028, [0.86, 0.8]); c.box(0.085, 0.03, 0.1, { color: plate, gloss: 0.8, at: [s * 0.135, 0.592, 0.066], rot: [0.5, s * 0.2, s * -0.2] }, 0.012);
  });
  c.shell(sym([[0.05, 0.5], [0.075, 0.44], [0.05, 0.33], [0.062, 0.27], [0.03, 0.19]]), 0.034, { color: steel, rim: copper, bevel: 0.013, R: 0.292, q: 0.82, prof: [[0.19, -0.02], [0.27, 0.022], [0.42, 0.028], [0.5, -0.025]] });
  c.shell(sym([[0.013, 0.42], [0.02, 0.37], [0.009, 0.3]]), 0.01, { color: cyan, glow: 1.9, R: 0.325, q: 0.82, prof: [[0.27, 0.022], [0.42, 0.028]] });
  // back, the side the player looks at: blades, segmented spine, power pack with twin exhausts
  c.shell(sym([[0.18, 0.54], [0.31, 0.46], [0.33, 0.3], [0.22, 0.17], [0.07, 0.13]]), 0.024, { color: copper, rim: dark, R: 0.25, q: 0.8, prof: [[0.16, -0.008], [0.26, 0.02], [0.42, 0.012], [0.54, -0.05]], rot: [0, Math.PI, 0] });
  both(s => {
    c.shell([[0.05, 0.52], [0.17, 0.53], [0.3, 0.45], [0.32, 0.33], [0.2, 0.215], [0.05, 0.19]], 0.042, { color: plate, bevel: 0.016, R: 0.255, q: 0.82, prof: [[0.18, 0], [0.27, 0.036], [0.42, 0.04], [0.54, -0.035]], rot: [0, Math.PI, 0], scale: [s, 1, 1] });
    c.tube([[-0.13, 0.03, 0.03], [-0.11, 0.05, 0.05], [0.06, 0.054, 0.054], [0.1, 0.034, 0.034]], { color: deep, gloss: 0.9, at: [s * 0.112, 0.32, -0.318], rot: [0.08, 0, s * 0.1] }, 8, false); c.cyl(0.034, 0.02, { color: '#ff8a28', glow: 2, at: [s * 0.125, 0.19, -0.309], rot: [0.08, 0, s * 0.1] }, 8);
    for (const y of [0.29, 0.36]) c.cyl(0.058, 0.02, { color: copper, at: [s * (0.117 - (y - 0.29) * 0.1), y, -0.318], rot: [0.08, 0, s * 0.1] }, 8);
  });
  c.box(0.17, 0.34, 0.15, { color: steel, gloss: 0.8, at: [0, 0.35, -0.29], rot: [0.08, 0, 0] }, 0.04, [1.2, 0.8]); c.box(0.13, 0.13, 0.05, { color: plate, gloss: 0.8, at: [0, 0.43, -0.352], rot: [0.12, 0, 0] }, 0.022, 1.15); c.box(0.085, 0.022, 0.03, { color: yellow, at: [0, 0.445, -0.372], rot: [0.12, 0, 0] }, 0.006);
  for (let i = 0; i < 3; i++) c.box(0.075 - i * 0.008, 0.02, 0.03, { color: cyan, glow: 1.5, at: [0, 0.335 - i * 0.038, -0.362 + i * 0.002], rot: [0.08, 0, 0] }, 0.005); for (let i = 0; i < 4; i++) c.box(0.09, 0.042, 0.06, { color: i % 2 ? deep : steel, gloss: 0.8, at: [0, 0.15 - i * 0.052, -0.172 + i * 0.006] }, 0.014);
  // yoke: ties the shoulders to the neck
  both(s => { c.box(0.24, 0.1, 0.21, { color: steel, gloss: 0.8, at: [s * 0.225, 0.5, -0.03], rot: [0, 0, s * -0.3] }, 0.034, [0.85, 0.7]); c.box(0.13, 0.03, 0.12, { color: copper, gloss: 0.8, at: [s * 0.215, 0.555, -0.035], rot: [0, 0, s * -0.3] }, 0.01); });
  // collar
  c.tube([[0.5, 0.16, 0.14, 0, -0.005], [0.565, 0.135, 0.125, 0, -0.005], [0.6, 0.128, 0.12, 0, -0.01]], { color: deep, gloss: 0.8 }, 10, false); c.shell(sym([[0.12, 0.665], [0.2, 0.6], [0.2, 0.53]]), 0.026, { color: plate, R: 0.128, rot: [0, Math.PI, 0] });
  c.tube([[0.5, 0.082, 0.085], [0.6, 0.07, 0.075, 0, 0.0], [0.67, 0.068, 0.072, 0, 0.008]], { color: '#b87a55' }, 14);
  f.push([0, 0, 0], [0, 0, 0], 1.08); face(f);
  // shoulders: big stacked plates that curl over and down the arm
  const over: [number, number, number] = [-H, 0, 0];
  pad.shell([[0.1, 0.15], [0.3, 0.14], [0.36, 0.06], [0.36, -0.06], [0.3, -0.14], [0.1, -0.15]], 0.026, { color: steel, rim: dark, R: 0.14, q: 1, prof: [[-0.18, -0.085], [-0.135, -0.022], [-0.07, 0], [0.07, 0], [0.135, -0.022], [0.18, -0.085]], rot: over, at: [0.004, -0.055, 0] });
  pad.shell([[-0.15, 0.1], [-0.07, 0.17], [0.12, 0.178], [0.225, 0.14], [0.262, 0.05], [0.262, -0.05], [0.225, -0.14], [0.12, -0.178], [-0.07, -0.17], [-0.15, -0.1]], 0.045, { color: plate, rim: copper, bevel: 0.017, R: 0.142, q: 1.04, prof: [[-0.18, -0.085], [-0.135, -0.022], [-0.07, 0], [0.07, 0], [0.135, -0.022], [0.18, -0.085]], rot: over, at: [0, -0.012, 0] });
  pad.shell([[-0.02, 0.075], [0.1, 0.09], [0.165, 0.05], [0.165, -0.05], [0.1, -0.09], [-0.02, -0.075]], 0.016, { color: copper, rim: dark, R: 0.185, q: 1.03, prof: [[-0.18, -0.085], [-0.135, -0.022], [-0.07, 0], [0.07, 0], [0.135, -0.022], [0.18, -0.085]], rot: over, at: [0, -0.012, 0] }); pad.shell([[0.19, 0.045], [0.222, 0.03], [0.222, -0.03], [0.19, -0.045]], 0.01, { color: yellow, R: 0.186, q: 1.03, rot: over, at: [0, -0.012, 0] });
  pad.box(0.06, 0.09, 0.2, { color: deep, gloss: 0.8, at: [-0.12, 0.05, 0], rot: [0, 0, 0.5] }, 0.022);
  // arms: muscle suit, plated outside, gauntlets heavier than the arm
  u.bulge([0, 0.07, 0], [0, -0.22, 0], 0.112, { color: suit, gloss: 0.5 }, 1.05); u.bulge([0, -0.05, 0.03], [0, -0.33, 0.015], 0.086, { color: suit, gloss: 0.5 }, 1.1); u.bulge([0, -0.04, -0.045], [0, -0.3, -0.02], 0.076, { color: rib, gloss: 0.5 }, 1);
  u.shell([[-0.09, -0.08], [0.09, -0.08], [0.1, -0.2], [0.04, -0.275], [-0.05, -0.27], [-0.1, -0.19]], 0.026, { color: plate, rim: dark, R: 0.096, rot: [0, H, 0] });
  l.bulge([0, 0.06, 0], [0, -0.3, 0], 0.08, { color: suit, gloss: 0.5 }); l.tube([[-0.265, 0.066, 0.068], [-0.23, 0.076, 0.08], [-0.05, 0.098, 0.1], [-0.02, 0.09, 0.092]], { color: steel, gloss: 0.8 }, 8, false);
  l.shell([[-0.12, 0.03], [-0.03, 0.075], [0.06, 0.07], [0.13, 0.0], [0.12, -0.14], [0.07, -0.25], [-0.06, -0.25], [-0.12, -0.13]], 0.032, { color: plate, rim: dark, R: 0.098, flare: -0.12, bevel: 0.014, rot: [0, H + 0.5, 0] });
  l.shell([[-0.06, -0.02], [0.04, 0.0], [0.065, -0.06], [0.05, -0.17], [-0.04, -0.17], [-0.065, -0.1]], 0.014, { color: steel, rim: copper, R: 0.128, flare: -0.12, rot: [0, H + 0.5, 0] }); l.shell([[-0.012, -0.035], [0.014, -0.03], [0.012, -0.14], [-0.01, -0.14]], 0.008, { color: cyan, glow: 1.6, R: 0.142, flare: -0.12, rot: [0, H + 0.5, 0] });
  l.shell([[-0.07, -0.05], [0.07, -0.05], [0.06, -0.2], [-0.06, -0.2]], 0.02, { color: deep, R: 0.09, flare: -0.12, rot: [0, -0.6, 0] }); hand(l, -0.305, 1.06, dark, steel); l.shell([[-0.045, -0.255], [0.045, -0.255], [0.045, -0.33], [-0.045, -0.33]], 0.018, { color: plate, R: 0.055, rot: [0, H, 0] });
  // thighs
  t.bulge([0, 0.08, 0], [0, -0.47, 0], 0.145, { color: suit, gloss: 0.5 }, 1.05, 0.6); t.bulge([0.02, -0.05, 0.06], [0.0, -0.42, 0.04], 0.095, { color: rib, gloss: 0.5 }, 0.9, 0.6);
  t.shell([[-0.09, -0.07], [0.06, -0.03], [0.13, -0.08], [0.13, -0.24], [0.07, -0.34], [-0.06, -0.34], [-0.11, -0.22]], 0.034, { color: plate, rim: dark, R: 0.138, bevel: 0.014, rot: [0, 0.35, 0] }); t.shell([[-0.045, -0.12], [0.06, -0.1], [0.075, -0.2], [0.03, -0.27], [-0.04, -0.27], [-0.06, -0.19]], 0.014, { color: steel, rim: copper, R: 0.17, rot: [0, 0.35, 0] });
  t.shell([[-0.08, -0.1], [0.08, -0.1], [0.07, -0.3], [-0.06, -0.33]], 0.026, { color: steel, rim: dark, R: 0.138, rot: [0, 1.75, 0] }); t.shell([[-0.3, -0.355], [0.3, -0.355], [0.3, -0.385], [-0.3, -0.385]], 0.014, { color: copper, R: 0.115 });
  // knees come to a point, shins are one long keel, boots are plated
  g.bulge([0, 0.05, 0], [0, -0.4, -0.02], 0.105, { color: suit, gloss: 0.5 }, 1.15, 0.6);
  g.shell(sym([[0.075, -0.06], [0.115, -0.13], [0.1, -0.33], [0.075, -0.43], [0.045, -0.45]]), 0.036, { color: plate, rim: dark, R: 0.112, bevel: 0.015, prof: [[-0.45, 0.012], [-0.34, -0.012], [-0.14, 0.016], [-0.06, 0.004]] });
  g.shell(sym([[0.03, -0.1], [0.038, -0.16], [0.022, -0.36], [0.012, -0.41]]), 0.018, { color: steel, rim: copper, R: 0.146, prof: [[-0.45, 0.012], [-0.34, -0.012], [-0.14, 0.016], [-0.06, 0.004]] });
  g.shell(sym([[0.03, 0.155], [0.075, 0.085], [0.095, 0.0], [0.05, -0.1]]), 0.04, { color: plate, rim: copper, R: 0.11, bevel: 0.016, prof: [[-0.1, 0.012], [0.02, 0.034], [0.155, 0.004]] }); g.shell(sym([[0.045, 0.01], [0.012, -0.03], [0.012, -0.055], [0.055, -0.01]]), 0.01, { color: yellow, R: 0.15, prof: [[-0.1, 0.012], [0.02, 0.034], [0.155, 0.004]] });
  g.shell([[-0.09, 0.02], [0.02, 0.09], [0.07, 0.02], [0.08, -0.18], [0.04, -0.36], [-0.06, -0.38], [-0.09, -0.2]], 0.03, { color: steel, rim: dark, R: 0.116, prof: [[-0.38, -0.014], [-0.18, 0.0], [0.09, 0.024]], rot: [0, 1.75, 0] });
  g.shell(sym([[0.07, -0.06], [0.1, -0.15], [0.075, -0.3], [0.05, -0.37]]), 0.028, { color: steel, rim: dark, R: 0.112, prof: [[-0.37, -0.02], [-0.16, 0.012], [-0.06, 0]], rot: [0, Math.PI, 0] });
  g.box(0.175, 0.13, 0.33, { color: dark, at: [0, -0.445, 0.045] }, 0.045, [0.85, 0.62]); g.box(0.205, 0.045, 0.375, { color: INK, at: [0, -0.52, 0.055] }, 0.014);
  g.box(0.185, 0.075, 0.13, { color: plate, gloss: 0.8, at: [0, -0.468, 0.175], rot: [0.12, 0, 0] }, 0.03, [0.78, 0.62]); g.box(0.15, 0.05, 0.12, { color: steel, gloss: 0.8, at: [0, -0.418, 0.115], rot: [0.55, 0, 0] }, 0.018, 0.85); g.box(0.19, 0.07, 0.1, { color: steel, gloss: 0.8, at: [0, -0.47, -0.085] }, 0.024, 0.88);
  return [{ hip: 1.02, hipW: 0.152, legU: 0.48, legL: 0.53, chest: 0.14, shoulderW: 0.372, shoulderY: 0.47, armU: 0.31, armL: 0.32, neck: 0.62, scale: 1, hunch: 0.12, hold: [-0.17, 0.27, 0.42] }, p];
}

/** A sculpted head: rings of a skull pushed and pulled into brow, nose, cheekbones and jaw, with swept pale hair. */
function face(k: Kit) {
  const skin = '#e0a078', hair = '#e2c58c', shade = '#9a6a3c', W = 48, rows = 46, y0 = -0.012, y1 = 0.272;
  const ring: Ring[] = [[-0.012, 0.03, 0.03, 0, 0.066], [0.0, 0.054, 0.056, 0, 0.044], [0.022, 0.073, 0.082, 0, 0.022], [0.06, 0.085, 0.099, 0, 0.007], [0.11, 0.092, 0.109, 0, 0.001], [0.16, 0.095, 0.114, 0, -0.003], [0.21, 0.09, 0.11, 0, -0.007], [0.25, 0.066, 0.083, 0, -0.012], [0.272, 0.024, 0.034, 0, -0.016]];
  const g = (d: number, s: number) => Math.exp(-(d * d) / (2 * s * s));
  const at = (a: number, y: number) => {
    let i = 1; while (i < ring.length - 1 && y > ring[i][0]) i++; const A = ring[i - 1], B = ring[i], q = (y - A[0]) / (B[0] - A[0]), mix = (n: 1 | 2 | 4) => (A[n] ?? 0) + ((B[n] ?? 0) - (A[n] ?? 0)) * q;
    let x = Math.sin(a) * mix(1), z = Math.cos(a) * mix(2) + mix(4); const m = Math.abs(x);
    if (z > 0) {
      const nose = y > 0.078 && y < 0.15 ? (0.15 - y) / 0.072 : 0;
      z += 0.036 * nose * g(m, 0.0085 + nose * 0.005) + 0.01 * g(y - 0.082, 0.007) * g(m - 0.014, 0.006) + 0.013 * g(y - 0.148, 0.009) * g(m - 0.03, 0.026) - 0.017 * g(y - 0.127, 0.012) * g(m - 0.035, 0.017) + 0.007 * g(y - 0.095, 0.014) * g(m - 0.056, 0.014) - 0.007 * g(y - 0.062, 0.02) * g(m - 0.052, 0.014) + 0.007 * g(y - 0.057, 0.005) * g(m, 0.019) + 0.007 * g(y - 0.043, 0.005) * g(m, 0.016) - 0.005 * g(y - 0.052 + m * 0.22, 0.0025) * g(m, 0.022) + 0.013 * g(y - 0.012, 0.013) * g(m, 0.02);
    }
    x *= 1 + 0.07 * g(y - 0.03, 0.018); return new THREE.Vector3(x, y, z);
  };
  const pos: number[] = [], nor: number[] = [], lit: number[] = [], E = 0.002;
  const put = (a: number, y: number) => {
    const v = at(a, y), yy = Math.min(y, y1 - E * 2), n = at(a + 0.02, yy).sub(at(a - 0.02, yy)).cross(at(a, yy + E).sub(at(a, yy - E))).normalize(), m = Math.abs(v.x), front = v.z > 0.02 ? 1 : 0; pos.push(...v.toArray()); nor.push(...n.toArray());
    // painted light: sockets, stubble, under the nose, cheeks and lips
    lit.push(1.05 - front * (0.42 * g(y - 0.131, 0.011) * g(m - 0.034, 0.02) + 0.3 * g(y - 0.07, 0.004) * g(m, 0.014) + 0.5 * g(y - 0.052 + m * 0.22, 0.0028) * g(m, 0.02) + 0.22 * g(y - 0.1, 0.022) * g(m - 0.0175, 0.0045) + 0.16 * g(y - 0.07, 0.022) * g(m - 0.056, 0.014)) - 0.17 * THREE.MathUtils.smoothstep(0.07 - y + m * 0.2, 0, 0.03));
  };
  for (let i = 0; i < rows; i++) for (let j = 0; j < W; j++) { const a = (j / W) * Math.PI * 2, b = ((j + 1) / W) * Math.PI * 2, u = y0 + (y1 - y0) * i / rows, v = y0 + (y1 - y0) * (i + 1) / rows; put(a, u); put(b, u); put(b, v); put(a, u); put(b, v); put(a, v); }
  k.raw(pos, nor, { color: skin, gloss: 0.25 }, lit);
  both(s => {
    // narrowed eyes under a hard brow
    k.box(0.031, 0.0105, 0.01, { color: '#f4efe4', gloss: 0, at: [s * 0.035, 0.13, 0.092], rot: [0, s * 0.3, s * 0.1] }, 0.003); k.box(0.011, 0.0115, 0.006, { color: '#1f5f9c', gloss: 0, at: [s * 0.033, 0.13, 0.097], rot: [0, s * 0.2, 0] }, 0.003); k.box(0.005, 0.006, 0.005, { color: '#0b0d14', gloss: 0, at: [s * 0.033, 0.13, 0.0995] }, 0.002);
    k.box(0.036, 0.0055, 0.012, { color: '#3a2219', gloss: 0, at: [s * 0.035, 0.1365, 0.0935], rot: [0, s * 0.3, s * 0.16] }, 0.002); k.box(0.044, 0.0115, 0.016, { color: shade, gloss: 0, at: [s * 0.036, 0.1525, 0.1045], rot: [0.1, s * 0.34, s * 0.24] }, 0.004, 0.8);
    k.tube([[-0.03, 0.007, 0.014, 0, 0.006], [0, 0.012, 0.021], [0.028, 0.009, 0.019, 0, -0.004]], { color: skin, at: [s * 0.097, 0.118, -0.012], rot: [-0.15, 0, s * -0.16] }, 10);
  });
  k.box(0.004, 0.05, 0.006, { color: '#b5543f', gloss: 0, at: [0.047, 0.108, 0.0985], rot: [0, 0.45, 0.25] }, 0.0015);
  // hair: one carved piece, locks swept to the side, with a few loose ones over the brow
  const N = 19, sub = 4, lv = 9, hp: number[] = [], hl: number[] = [], turn = Math.PI * 2;
  const line = (a: number) => { const b = Math.abs(((a + Math.PI) % turn + turn) % turn - Math.PI); return b < 0.75 ? 0.2 - b * 0.02 : b < 1.35 ? 0.185 - (b - 0.75) * 0.09 : b < 1.75 ? 0.131 - (b - 1.35) * 0.12 : Math.max(0.072, 0.092 - (b - 1.75) * 0.03); };
  const curl = (i: number, j: number, r: number) => { // i counts locks, j is the place across one, r goes from the hairline up to the crown
    const v = r / lv, a = ((i + j / sub) / N) * turn + (1 - v) * 0.45, saw = j / sub, y = line(a) + (0.268 - line(a)) * v + saw * 0.016 * (1 - v) - (i % 2) * 0.007 * (1 - v), q = at(a, Math.min(y, 0.27)), side = THREE.MathUtils.smoothstep(Math.abs(((a + Math.PI) % turn + turn) % turn - Math.PI), 0.7, 1.4), out = (0.007 + 0.017 * (1 - side * 0.75 * (1 - v)) * Math.sin(Math.min(1, v * 1.25 + 0.12) * Math.PI * 0.62) + saw * 0.012 * (1 - v * 0.4) * (1 - side * 0.35)), d = new THREE.Vector3(q.x, 0, q.z + 0.012).normalize();
    return q.addScaledVector(d, out * (1 - v * 0.55)).add(new THREE.Vector3(0, v * (0.024 + saw * 0.012), 0));
  };
  for (let i = 0; i < N; i++) for (let j = 0; j <= sub; j++) for (let r = 0; r < lv; r++) {
    const [i2, j2] = j < sub ? [i, j + 1] : [i + 1, 0], A = curl(i, j, r), B = curl(i2, j2, r), C = curl(i2, j2, r + 1), D = curl(i, j, r + 1), l = j < sub ? 0.56 + 0.52 * (j / sub) + 0.14 * (r / lv) : 0.32;
    for (const v of [A, B, C, A, C, D]) { hp.push(v.x, v.y, v.z); hl.push(l); }
  }
  k.raw(hp, null, { color: hair, gloss: 0.3 }, hl); k.ball(0.05, { color: hair, gloss: 0.3, at: [0, 0.281, -0.017], scale: [0.8, 0.32, 1] }, 9, 5);
  // loose locks: a messy crown and a fringe pushed to one side
  const tuft = (x: number, y: number, z: number, dx: number, dy: number, dz: number, r: number, i: number) => k.pipe([x, y, z], [x + dx, y + dy, z + dz], r, { color: i % 3 ? hair : '#cda768', gloss: 0.3 }, 0.002, 5);
  for (let i = 0; i < 6; i++) { const q = i / 5 - 0.5; tuft(q * 0.13 - 0.008, 0.268 - q * q * 0.1, 0.082 - q * q * 0.16, 0.03 + q * 0.02, -0.022 - (i % 2) * 0.02, 0.066 - Math.abs(q) * 0.03, 0.026, i); }
  for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) { const q = (i + (r % 2) * 0.5) / 4.5 - 0.5; tuft(q * 0.15, 0.274 - q * q * 0.13 - r * r * 0.005, 0.05 - r * 0.042, 0.02 + q * 0.05, 0.052 - r * 0.012 - Math.abs(q) * 0.02, 0.014 - r * 0.026, 0.03, i + r); }
}

function grunt(): [Dims, Parts] {
  const p = kits(), skin = '#7fb069', lite = '#a6cf83', deep = '#3f6b4c', cloth = '#2b2e40', rust = '#f2601d', metal = '#59627a', bone = '#e6dbb8', strap = '#2a2430';
  const { hips: h, chest: c, head: f, armU: u, armL: l, legU: t, legL: g } = p;
  h.tube([[-0.15, 0.13, 0.12], [0, 0.17, 0.14], [0.1, 0.145, 0.12]], { color: cloth }); h.box(0.37, 0.085, 0.31, { color: strap, at: [0, 0.05, 0] }, 0.025); h.plate(0.13, 0.13, 0.05, { color: metal, inner: rust, at: [0, 0.05, 0.16] }); h.box(0.2, 0.3, 0.04, { color: '#b83a1a', at: [0.02, -0.15, 0.15], rot: [-0.12, 0, 0.06] }, 0.012, 1.25); h.box(0.22, 0.26, 0.04, { color: '#8f2c18', at: [0, -0.13, -0.15], rot: [0.1, 0, -0.05] }, 0.012, 1.2); both(s => { h.box(0.09, 0.12, 0.13, { color: strap, at: [s * 0.2, -0.02, 0.02], rot: [0, 0, s * 0.12] }, 0.025); h.cone(0.022, 0.09, { color: bone, at: [s * 0.2, -0.12, 0.03], rot: [Math.PI, 0, 0] }, 5); });
  // ripped torso
  c.tube([[-0.05, 0.13, 0.105], [0.08, 0.14, 0.115], [0.24, 0.215, 0.14], [0.38, 0.235, 0.14], [0.48, 0.12, 0.1]], { color: skin }, 12);
  for (let i = 0; i < 3; i++) both(s => c.bulge([s * 0.012, 0.0 + i * 0.062, 0.1 + i * 0.01], [s * 0.095, 0.005 + i * 0.066, 0.085 + i * 0.012], 0.034, { color: lite }, 0.75, 0.5)); both(s => { c.bulge([s * 0.02, 0.315, 0.125], [s * 0.21, 0.375, 0.07], 0.078, { color: skin }, 0.8, 0.45); c.bulge([s * 0.05, 0.48, -0.03], [s * 0.21, 0.42, -0.02], 0.062, { color: skin }); c.bulge([s * 0.16, 0.08, 0.02], [s * 0.21, 0.33, -0.02], 0.07, { color: deep }); for (let i = 0; i < 3; i++) c.box(0.07, 0.014, 0.02, { color: deep, at: [s * 0.15, 0.13 + i * 0.04, 0.115 + i * 0.004], rot: [0, s * 0.6, s * -0.35] }, 0.004); });
  c.box(0.022, 0.12, 0.012, { color: '#7a1f1c', at: [-0.1, 0.28, 0.162], rot: [0, 0, 0.6] }, 0.003); for (let i = 0; i < 4; i++) c.box(0.035, 0.008, 0.014, { color: INK, at: [-0.125 + i * 0.018, 0.245 + i * 0.023, 0.163], rot: [0, 0, -0.9] }, 0.002);
  c.box(0.055, 0.6, 0.03, { color: strap, at: [0.01, 0.24, 0.142], rot: [-0.08, 0, 0.72] }, 0.01); c.plate(0.12, 0.12, 0.05, { color: rust, inner: metal, at: [0.06, 0.3, 0.17], rot: [0, 0, 0.4] }); c.box(0.32, 0.28, 0.13, { color: rust, panel: 0.8, at: [0, 0.31, -0.15] }, 0.04, 0.9); c.cyl(0.055, 0.26, { color: metal, at: [-0.09, 0.32, -0.24] }, 9); c.cyl(0.055, 0.26, { color: '#ffb21a', at: [0.06, 0.32, -0.24] }, 9); c.pipe([0.06, 0.46, -0.23], [0.1, 0.55, 0.05], 0.024, { color: INK }); c.pipe([-0.09, 0.46, -0.23], [-0.1, 0.55, 0.05], 0.024, { color: strap }); c.tube([[0.42, 0.095, 0.09], [0.56, 0.07, 0.075, 0, 0.03]], { color: deep }, 9);
  // head: iron jaw, tusks, plated skull
  f.tube([[0, 0.06, 0.07, 0, 0.03], [0.06, 0.095, 0.1, 0, 0.015], [0.15, 0.104, 0.115], [0.22, 0.09, 0.105], [0.265, 0.045, 0.06]], { color: skin }, 12); f.box(0.215, 0.12, 0.15, { color: metal, panel: 0.6, at: [0, 0.025, 0.065], rot: [0.16, 0, 0] }, 0.035, 1.12); f.box(0.18, 0.02, 0.14, { color: INK, at: [0, 0.086, 0.08], rot: [0.16, 0, 0] }, 0.005); for (let i = -3; i <= 3; i++) f.cone(0.014, i % 3 ? 0.045 : 0.075, { color: bone, at: [i * 0.027, 0.1, 0.138 - Math.abs(i) * 0.008] }, 5); for (let i = -2; i <= 2; i++) f.box(0.012, 0.06, 0.012, { color: INK, at: [i * 0.035, 0.025, 0.146] }, 0.003);
  both(s => { f.box(0.055, 0.035, 0.03, { color: INK, at: [s * 0.044, 0.15, 0.1], rot: [0, 0, s * 0.25] }, 0.008); f.ball(0.019, { color: '#ffdf3a', glow: 2.6, at: [s * 0.042, 0.147, 0.112] }, 8, 6); f.box(0.08, 0.026, 0.045, { color: deep, at: [s * 0.045, 0.178, 0.104], rot: [0, 0, s * 0.32] }, 0.008); f.cyl(0.035, 0.05, { color: rust, at: [s * 0.112, 0.04, 0.03], rot: [0, 0, H] }, 9); f.box(0.02, 0.07, 0.045, { color: skin, at: [s * 0.11, 0.14, -0.01], rot: [0, 0, s * -0.3] }, 0.008); });
  f.tube([[0.175, 0.113, 0.126], [0.235, 0.1, 0.112], [0.285, 0.05, 0.06]], { color: rust, panel: 0.5 }, 8, false); f.box(0.035, 0.06, 0.24, { color: metal, at: [0, 0.27, -0.005] }, 0.012, 0.7); for (let i = 0; i < 3; i++) f.cone(0.018, 0.07, { color: bone, at: [0, 0.32 - i * 0.012, 0.05 - i * 0.065], rot: [-i * 0.4, 0, 0] }, 5);
  muscleArm(u, l, 0.29, 0.31, 0.078, skin, deep); p.pad.box(0.21, 0.11, 0.23, { color: metal, panel: 0.7, at: [0, 0.075, 0] }, 0.05, 0.7); p.pad.box(0.225, 0.03, 0.245, { color: rust, at: [0, 0.02, 0] }, 0.012); for (const z of [-0.05, 0.05]) p.pad.cone(0.026, 0.11, { color: bone, at: [0, 0.175, z], rot: [z * 4, 0, 0] }, 6); u.box(0.165, 0.03, 0.17, { color: strap, at: [0, -0.21, 0.02] }, 0.01);
  l.box(0.155, 0.15, 0.165, { color: rust, panel: 0.6, at: [0, -0.19, 0] }, 0.04, 1.1); for (const y of [-0.14, -0.23]) l.box(0.165, 0.025, 0.175, { color: strap, at: [0, y, 0] }, 0.008); l.cone(0.02, 0.09, { color: bone, at: [0, -0.18, -0.11], rot: [-1.6, 0, 0] }, 5); hand(l, -0.305, 1, '#3c3a33', metal);
  t.bulge([0, 0.08, 0], [0, -0.43, 0], 0.122, { color: cloth }, 1.05, 0.6); t.plate(0.15, 0.17, 0.05, { color: rust, inner: metal, at: [0, -0.2, 0.115] }); t.box(0.23, 0.03, 0.235, { color: strap, at: [0, -0.31, 0] }, 0.01);
  g.bulge([0, 0.04, 0], [0, -0.38, -0.01], 0.088, { color: cloth }, 1.1, 0.7); g.plate(0.14, 0.13, 0.08, { color: metal, inner: rust, at: [0, 0.01, 0.075] }, 0.85); g.tube([[-0.4, 0.075, 0.08], [-0.16, 0.098, 0.105]], { color: '#23222e' }, 9); for (let i = 0; i < 3; i++) g.box(0.2, 0.022, 0.215, { color: '#59627a', at: [0, -0.2 - i * 0.065, 0], rot: [i % 2 ? 0.1 : -0.1, 0, 0] }, 0.008); boot(g, -0.405, 1, '#23222e', metal);
  return [{ hip: 0.92, hipW: 0.12, legU: 0.43, legL: 0.48, chest: 0.11, shoulderW: 0.29, shoulderY: 0.41, armU: 0.29, armL: 0.31, neck: 0.53, scale: 0.98, hunch: 0.32, hold: [-0.14, 0.22, 0.34] }, p];
}

function raider(): [Dims, Parts] {
  const p = kits(), skin = '#d98a7a', lite = '#f0ab96', deep = '#94434a', pants = '#2d2b48', metal = '#77829c', yellow = '#ffbe1a', strap = '#36261c', glass = '#2b6fe0';
  const { hips: h, chest: c, head: f, armU: u, armL: l, legU: t, legL: g } = p;
  h.tube([[-0.2, 0.22, 0.2], [0, 0.32, 0.29], [0.12, 0.3, 0.27]], { color: pants }); h.box(0.66, 0.11, 0.58, { color: strap, at: [0, 0.09, 0] }, 0.04); h.plate(0.2, 0.17, 0.06, { color: yellow, inner: INK, at: [0, 0.09, 0.3] }); both(s => { h.box(0.13, 0.17, 0.13, { color: '#3a3040', at: [s * 0.29, 0.02, 0.13] }, 0.035); h.cyl(0.035, 0.13, { color: '#f2601d', at: [s * 0.16, 0.07, 0.31] }, 8); h.cyl(0.02, 0.04, { color: metal, at: [s * 0.16, 0.15, 0.31] }, 6); });
  c.tube([[-0.05, 0.28, 0.26, 0, 0.03], [0.08, 0.345, 0.34, 0, 0.07], [0.24, 0.365, 0.34, 0, 0.05], [0.42, 0.38, 0.27], [0.56, 0.25, 0.19], [0.62, 0.13, 0.13]], { color: skin }, 16); c.bulge([0, 0.02, 0.33], [0, 0.22, 0.36], 0.2, { color: lite }, 0.5); c.ball(0.018, { color: deep, at: [0, 0.08, 0.425] }, 6, 5);
  both(s => { c.bulge([s * 0.04, 0.42, 0.24], [s * 0.34, 0.47, 0.13], 0.13, { color: lite }, 0.75); c.bulge([s * 0.08, 0.62, -0.03], [s * 0.36, 0.53, -0.02], 0.1, { color: skin }); c.pipe([s * 0.21, 0.6, 0.12], [s * 0.24, 0.02, 0.33], 0.04, { color: strap }); c.box(0.09, 0.09, 0.04, { color: yellow, at: [s * 0.235, 0.23, 0.36], rot: [-0.1, 0, 0] }, 0.02); });
  c.plate(0.44, 0.24, 0.12, { color: metal, inner: '#4a546e', panel: 0.6, at: [0, 0.43, 0.27], rot: [-0.24, 0, 0] }, 0.85); c.cyl(0.075, 0.06, { color: INK, at: [0, 0.43, 0.345], rot: [H - 0.24, 0, 0] }, 12); c.cyl(0.055, 0.075, { color: '#4dff2e', glow: 1.9, at: [0, 0.43, 0.35], rot: [H - 0.24, 0, 0] }, 12);
  both(s => { c.cyl(0.115, 0.52, { color: yellow, panel: 0.5, at: [s * 0.15, 0.34, -0.37] }, 12); c.ball(0.115, { color: yellow, at: [s * 0.15, 0.6, -0.37] }, 12, 8); c.cyl(0.05, 0.12, { color: metal, at: [s * 0.15, 0.72, -0.37] }, 8); for (const y of [0.18, 0.45]) c.cyl(0.123, 0.05, { color: INK, at: [s * 0.15, y, -0.37] }, 12); for (let i = 0; i < 3; i++) c.box(0.05, 0.025, 0.02, { color: INK, at: [s * 0.15 + (i - 1) * 0.05, 0.3, -0.485], rot: [0, 0, 0.7] }, 0.004); c.pipe([s * 0.15, 0.75, -0.37], [s * 0.25, 0.82, -0.12], 0.035, { color: INK }); c.pipe([s * 0.25, 0.82, -0.12], [s * 0.17, 0.68, 0.12], 0.035, { color: INK }); }); c.box(0.46, 0.36, 0.12, { color: strap, at: [0, 0.35, -0.26] }, 0.04);
  // diving-bell helmet
  f.tube([[-0.05, 0.22, 0.22], [0.03, 0.245, 0.245], [0.08, 0.225, 0.225]], { color: metal, panel: 0.5 }, 14); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; f.box(0.035, 0.035, 0.035, { color: yellow, at: [Math.cos(a) * 0.24, 0.02, Math.sin(a) * 0.24], rot: [0, -a, 0] }, 0.01); } f.ball(0.228, { color: glass, at: [0, 0.16, 0], scale: [1, 0.98, 1] }, 18, 12); f.box(0.3, 0.13, 0.08, { color: INK, at: [0, 0.16, 0.195] }, 0.045); both(s => f.ball(0.03, { color: '#ffd23c', glow: 2.5, at: [s * 0.065, 0.165, 0.228] }, 9, 7)); f.box(0.3, 0.03, 0.11, { color: metal, at: [0, 0.24, 0.19], rot: [0.2, 0, 0] }, 0.012);
  f.box(0.075, 0.1, 0.4, { color: metal, panel: 0.5, at: [0, 0.38, -0.01] }, 0.03, 0.8); f.box(0.17, 0.12, 0.13, { color: metal, at: [0, 0.055, 0.23] }, 0.04); for (let i = -1; i <= 1; i++) f.box(0.02, 0.08, 0.02, { color: INK, at: [i * 0.045, 0.055, 0.298] }, 0.005); both(s => f.cyl(0.06, 0.08, { color: yellow, at: [s * 0.225, 0.15, 0.02], rot: [0, 0, H] }, 10));
  muscleArm(u, l, 0.32, 0.34, 0.128, skin, deep); p.pad.box(0.34, 0.17, 0.34, { color: metal, panel: 0.7, at: [0, 0.11, 0] }, 0.08, 0.7); p.pad.box(0.36, 0.04, 0.36, { color: yellow, at: [0, 0.025, 0] }, 0.015); for (const [x, z] of [[0, 0.1], [0, -0.1], [0.08, 0], [-0.08, 0]]) p.pad.cone(0.036, 0.15, { color: '#e2d8c0', at: [x, 0.25, z], rot: [z * 3, 0, -x * 3] }, 6); u.box(0.26, 0.04, 0.27, { color: strap, at: [0, -0.22, 0.02] }, 0.012);
  l.box(0.25, 0.18, 0.26, { color: metal, panel: 0.7, at: [0, -0.2, 0] }, 0.06, 1.1); l.box(0.265, 0.035, 0.275, { color: yellow, at: [0, -0.15, 0] }, 0.012); for (const s of [-1, 1]) l.cone(0.026, 0.1, { color: '#e2d8c0', at: [s * 0.15, -0.2, 0], rot: [0, 0, s * -H] }, 5); hand(l, -0.345, 1.45, '#2b2a30', metal);
  t.bulge([0, 0.1, 0], [0, -0.37, 0], 0.19, { color: pants }, 1.02, 0.62); t.plate(0.2, 0.18, 0.06, { color: metal, inner: yellow, at: [0, -0.16, 0.18] });
  g.bulge([0, 0.05, 0], [0, -0.34, 0], 0.125, { color: skin }, 1.05, 0.66); g.plate(0.2, 0.17, 0.1, { color: metal, inner: '#4a546e', at: [0, 0.01, 0.1] }, 0.85); g.tube([[-0.36, 0.115, 0.12], [-0.12, 0.145, 0.15]], { color: '#23222e' }, 9); for (let i = 0; i < 2; i++) g.box(0.29, 0.035, 0.3, { color: metal, at: [0, -0.17 - i * 0.09, 0] }, 0.012); boot(g, -0.36, 1.4, '#23222e', metal);
  return [{ hip: 0.84, hipW: 0.185, legU: 0.37, legL: 0.45, chest: 0.14, shoulderW: 0.46, shoulderY: 0.49, armU: 0.32, armL: 0.34, neck: 0.63, scale: 1.12, hunch: 0.12, hold: [-0.18, 0.16, 0.5] }, p];
}

function healer(): [Dims, Parts] {
  const p = kits(), skin = '#7fb069', coat = '#e6e9ee', stain = '#c2c9d6', green = '#4dff2e', dark = '#2c352e', strap = '#2a2e3c', red = '#b83222';
  const { hips: h, chest: c, head: f, armU: u, armL: l, legU: t, legL: g } = p;
  h.tube([[-0.42, 0.25, 0.22], [-0.2, 0.21, 0.19], [0, 0.175, 0.15], [0.1, 0.155, 0.13]], { color: coat }, 11); h.box(0.05, 0.42, 0.03, { color: INK, at: [0.02, -0.2, 0.2], rot: [-0.14, 0, 0] }, 0.008); both(s => h.box(0.12, 0.13, 0.03, { color: stain, at: [s * 0.12, -0.25, 0.185], rot: [-0.14, s * 0.45, 0] }, 0.015)); h.box(0.38, 0.08, 0.33, { color: strap, at: [0, 0.05, 0] }, 0.025); for (let i = 0; i < 5; i++) { h.cyl(0.024, 0.11, { color: i % 2 ? green : '#ff9d3c', glow: 1.3, at: [(i - 2) * 0.062, 0.05, 0.175 - Math.abs(i - 2) * 0.012] }, 8); h.cyl(0.027, 0.025, { color: dark, at: [(i - 2) * 0.062, 0.1, 0.175 - Math.abs(i - 2) * 0.012] }, 8); }
  c.tube([[-0.05, 0.15, 0.125], [0.12, 0.175, 0.14], [0.32, 0.24, 0.165], [0.46, 0.17, 0.12], [0.52, 0.09, 0.09]], { color: coat }, 12); c.plate(0.3, 0.26, 0.07, { color: dark, inner: '#3d4a40', at: [0, 0.27, 0.15], rot: [-0.08, 0, 0] }, 1.1, false); c.box(0.05, 0.16, 0.03, { color: red, glow: 0.35, at: [0, 0.28, 0.2] }, 0.01); c.box(0.16, 0.05, 0.03, { color: red, glow: 0.35, at: [0, 0.28, 0.2] }, 0.01);
  both(s => { c.cyl(0.1, 0.46, { color: green, glow: 0.95, at: [s * 0.125, 0.33, -0.27] }, 12); for (let i = 0; i < 4; i++) c.box(0.012, 0.46, 0.02, { color: dark, at: [s * 0.125 + Math.cos(i * 1.57 - 2.35) * 0.1, 0.33, -0.27 + Math.sin(i * 1.57 - 2.35) * 0.1] }, 0.003); for (const y of [0.09, 0.57]) { c.cyl(0.116, 0.07, { color: dark, at: [s * 0.125, y, -0.27] }, 12); c.cyl(0.12, 0.018, { color: '#c8a03c', at: [s * 0.125, y, -0.27] }, 12); } c.pipe([s * 0.125, 0.62, -0.27], [s * 0.17, 0.7, -0.05], 0.025, { color: INK }); c.pipe([s * 0.17, 0.7, -0.05], [s * 0.09, 0.6, 0.12], 0.025, { color: INK }); c.box(0.06, 0.42, 0.04, { color: strap, at: [s * 0.15, 0.32, 0.125], rot: [-0.1, 0, s * 0.12] }, 0.012); }); c.box(0.4, 0.09, 0.09, { color: dark, at: [0, 0.32, -0.17] }, 0.025); c.cyl(0.035, 0.3, { color: '#c8a03c', at: [0, 0.52, -0.3] }, 8);
  f.tube([[0, 0.06, 0.075, 0, 0.025], [0.08, 0.095, 0.108], [0.18, 0.104, 0.118], [0.27, 0.05, 0.065]], { color: skin }, 12); f.tube([[-0.05, 0.13, 0.12, 0, -0.03], [0.04, 0.125, 0.11, 0, -0.04], [0.17, 0.138, 0.135, 0, -0.022], [0.27, 0.1, 0.115, 0, -0.012], [0.32, 0.035, 0.05, 0, -0.03]], { color: '#16805e' }, 10); f.box(0.17, 0.12, 0.11, { color: dark, at: [0, 0.04, 0.105] }, 0.035); f.cyl(0.05, 0.08, { color: '#8b8580', at: [0, 0.03, 0.18], rot: [H, 0, 0] }, 10); f.cyl(0.036, 0.09, { color: INK, at: [0, 0.03, 0.182], rot: [H, 0, 0] }, 10); both(s => { f.cyl(0.04, 0.09, { color: '#8b8580', at: [s * 0.09, 0.01, 0.13], rot: [H, 0, s * 0.6] }, 9); f.cyl(0.052, 0.05, { color: '#c8a03c', at: [s * 0.054, 0.145, 0.115], rot: [H, 0, 0] }, 12); f.cyl(0.038, 0.06, { color: green, glow: 1.7, at: [s * 0.054, 0.145, 0.117], rot: [H, 0, 0] }, 12); });
  u.bulge([0, 0.08, 0], [0, -0.31, 0], 0.1, { color: coat }, 1, 0.6); p.pad.box(0.2, 0.09, 0.22, { color: dark, panel: 0.6, at: [0, 0.075, 0] }, 0.04, 0.72); u.box(0.075, 0.075, 0.02, { color: red, at: [0, -0.06, 0.1] }, 0.01); u.box(0.19, 0.04, 0.19, { color: stain, at: [0, -0.24, 0] }, 0.015); l.bulge([0, 0.05, 0], [0, -0.3, 0], 0.082, { color: skin }, 1, 0.66); l.tube([[-0.29, 0.066, 0.066], [-0.12, 0.088, 0.088]], { color: '#16805e' }, 9); l.cyl(0.024, 0.13, { color: green, glow: 1.4, at: [0, -0.18, -0.095] }, 8); hand(l, -0.31, 1, '#16805e', '#3fd08a');
  t.bulge([0, 0.06, 0], [0, -0.43, 0], 0.108, { color: dark }, 1.05, 0.6); g.bulge([0, 0.04, 0], [0, -0.38, 0], 0.085, { color: dark }, 1.1, 0.7); g.plate(0.13, 0.13, 0.07, { color: '#8b8580', inner: dark, at: [0, 0.0, 0.075] }); g.tube([[-0.4, 0.076, 0.08], [-0.12, 0.1, 0.105]], { color: '#202820' }, 9); boot(g, -0.405, 1, '#202820', '#5f6a60');
  return [{ hip: 0.92, hipW: 0.105, legU: 0.43, legL: 0.48, chest: 0.11, shoulderW: 0.275, shoulderY: 0.43, armU: 0.29, armL: 0.31, neck: 0.55, scale: 1, hunch: 0.2, hold: [-0.13, 0.26, 0.36] }, p];
}

function scout(): [Dims, Parts] {
  const p = kits(), skin = '#5fa3ab', lite = '#8ccbcb', deep = '#2c5f70', cloth = '#262a40', leather = '#4a3550', metal = '#77829c', cape = '#e0263c', bone = '#e6dbb8';
  const { hips: h, chest: c, head: f, armU: u, armL: l, legU: t, legL: g } = p;
  h.tube([[-0.15, 0.12, 0.105], [0, 0.145, 0.12], [0.1, 0.115, 0.1]], { color: cloth }); h.box(0.33, 0.07, 0.27, { color: leather, at: [0, 0.05, 0] }, 0.02); h.plate(0.1, 0.09, 0.04, { color: metal, at: [0, 0.05, 0.14] }); both(s => { h.box(0.1, 0.16, 0.13, { color: leather, at: [s * 0.18, -0.04, 0.02], rot: [0, 0, s * 0.1] }, 0.025); for (let i = 0; i < 3; i++) h.cyl(0.011, 0.055, { color: '#e8b84a', at: [s * 0.23, -0.0, -0.02 + i * 0.03] }, 6); }); h.box(0.16, 0.34, 0.03, { color: cape, at: [0, -0.18, 0.12], rot: [-0.1, 0, 0] }, 0.01, 1.3);
  c.tube([[-0.06, 0.105, 0.085], [0.1, 0.12, 0.1], [0.32, 0.2, 0.13], [0.48, 0.14, 0.1], [0.56, 0.065, 0.065]], { color: skin }, 12); for (let i = 0; i < 3; i++) both(s => c.bulge([s * 0.01, i * 0.058, 0.082 + i * 0.008], [s * 0.075, 0.004 + i * 0.062, 0.07 + i * 0.01], 0.028, { color: lite }, 0.7)); both(s => { c.bulge([s * 0.02, 0.35, 0.11], [s * 0.18, 0.41, 0.06], 0.066, { color: lite }, 0.75); c.box(0.05, 0.42, 0.03, { color: leather, at: [s * 0.09, 0.34, 0.12], rot: [-0.1, 0, s * -0.35] }, 0.01); }); c.plate(0.13, 0.13, 0.05, { color: metal, inner: cape, at: [0, 0.3, 0.145] }); c.box(0.42, 0.13, 0.27, { color: cape, at: [0, 0.5, -0.02], rot: [-0.1, 0, 0] }, 0.06, 0.6); c.box(0.46, 0.7, 0.035, { color: cape, at: [0, 0.12, -0.18], rot: [0.12, 0, 0] }, 0.012, 0.72); for (let i = 0; i < 5; i++) c.box(0.07, 0.14 + (i % 2) * 0.08, 0.03, { color: '#a01830', at: [(i - 2) * 0.1, -0.27, -0.225], rot: [0.12, 0, (i - 2) * 0.05] }, 0.008); c.cyl(0.045, 0.55, { color: leather, at: [0.1, 0.32, -0.23], rot: [0, 0, 0.5] }, 9); c.tube([[0.5, 0.07, 0.07], [0.68, 0.055, 0.06, 0, 0.02]], { color: skin }, 9);
  f.tube([[0, 0.045, 0.06, 0, 0.03], [0.05, 0.075, 0.09, 0, 0.015], [0.16, 0.09, 0.106], [0.27, 0.045, 0.06]], { color: skin }, 12); f.tube([[0.13, 0.1, 0.108, 0, -0.016], [0.25, 0.08, 0.09, 0, -0.012], [0.3, 0.03, 0.04]], { color: '#1a1c22' }, 9); for (let i = 0; i < 14; i++) { const a = Math.PI + (i / 13) * Math.PI, q = i % 3; f.pipe([Math.cos(a) * 0.09, 0.22, Math.sin(a) * 0.1], [Math.cos(a) * 0.15, 0.02, Math.sin(a) * 0.17], 0.024, { color: q ? '#22252d' : '#343a46' }, 0.021, 6); f.pipe([Math.cos(a) * 0.15, 0.02, Math.sin(a) * 0.17], [Math.cos(a) * 0.17, -0.2 - q * 0.05, Math.sin(a) * 0.2], 0.021, { color: q ? '#22252d' : '#343a46' }, 0.007, 6); if (!q) f.cyl(0.026, 0.03, { color: '#c8a03c', at: [Math.cos(a) * 0.15, 0.03, Math.sin(a) * 0.17] }, 7); }
  f.box(0.23, 0.035, 0.24, { color: leather, at: [0, 0.145, 0] }, 0.01); f.cyl(0.056, 0.05, { color: '#c8a03c', at: [-0.042, 0.14, 0.115], rot: [H, 0, 0] }, 12); f.cyl(0.046, 0.14, { color: metal, at: [-0.042, 0.14, 0.14], rot: [H, 0, 0] }, 12); f.cyl(0.036, 0.03, { color: '#ff3022', glow: 3, at: [-0.042, 0.14, 0.205], rot: [H, 0, 0] }, 12); f.ball(0.017, { color: '#ffdf3a', glow: 2, at: [0.042, 0.14, 0.1] }, 8, 6); f.box(0.13, 0.085, 0.07, { color: leather, at: [0, 0.035, 0.085] }, 0.025); for (let i = -2; i <= 2; i++) f.cone(0.009, 0.035, { color: bone, at: [i * 0.022, 0.075, 0.122], rot: [Math.PI, 0, 0] }, 4);
  muscleArm(u, l, 0.32, 0.34, 0.06, skin, deep); p.pad.box(0.18, 0.09, 0.19, { color: leather, panel: 0.5, at: [0, 0.065, 0] }, 0.04, 0.7); p.pad.box(0.19, 0.022, 0.2, { color: metal, at: [0, 0.02, 0] }, 0.008); l.tube([[-0.29, 0.056, 0.056], [-0.1, 0.07, 0.07]], { color: leather }, 9); for (let i = 0; i < 4; i++) l.box(0.13, 0.014, 0.13, { color: '#e0263c', at: [0, -0.12 - i * 0.045, 0], rot: [i % 2 ? 0.15 : -0.15, 0, 0] }, 0.004); hand(l, -0.335, 0.86, '#26282c', leather);
  t.bulge([0, 0.06, 0], [0, -0.49, 0], 0.098, { color: cloth }, 1.05, 0.6); t.box(0.19, 0.04, 0.2, { color: leather, at: [0, -0.25, 0] }, 0.012); t.box(0.03, 0.2, 0.05, { color: metal, at: [0.1, -0.27, 0.02] }, 0.01); g.bulge([0, 0.04, 0], [0, -0.44, -0.01], 0.075, { color: skin }, 1.15, 0.7); g.plate(0.11, 0.12, 0.06, { color: metal, inner: leather, at: [0, 0.0, 0.065] }); g.tube([[-0.46, 0.062, 0.066], [-0.18, 0.082, 0.088]], { color: leather }, 9); for (let i = 0; i < 3; i++) g.box(0.165, 0.02, 0.175, { color: '#e0263c', at: [0, -0.24 - i * 0.07, 0] }, 0.006); boot(g, -0.465, 0.88, leather, metal);
  return [{ hip: 1.04, hipW: 0.1, legU: 0.49, legL: 0.53, chest: 0.1, shoulderW: 0.235, shoulderY: 0.47, armU: 0.32, armL: 0.34, neck: 0.63, scale: 1.03, hunch: 0.16, hold: [-0.12, 0.34, 0.3] }, p];
}

function boss(): [Dims, Parts] {
  const p = kits(), skin = '#6fa568', lite = '#96c67e', deep = '#37614a', metal = '#59627a', rust = '#f2601d', dark = '#23222e', bone = '#e8dcb6', strap = '#2a2430', lava = '#ff7a1f';
  const { hips: h, chest: c, head: f, armU: u, armL: l, legU: t, legL: g } = p;
  h.tube([[-0.18, 0.18, 0.16], [0, 0.25, 0.21], [0.11, 0.235, 0.19]], { color: '#2b2e40' }); h.box(0.56, 0.13, 0.45, { color: strap, at: [0, 0.07, 0] }, 0.04); h.plate(0.21, 0.2, 0.06, { color: metal, inner: '#c8a03c', at: [0, 0.07, 0.23] }); both(s => { h.plate(0.2, 0.26, 0.05, { color: rust, inner: metal, panel: 0.5, at: [s * 0.24, -0.11, 0.08], rot: [0, s * 0.8, s * 0.12] }, 0.85); for (let i = 0; i < 3; i++) h.geo(new THREE.TorusGeometry(0.03, 0.009, 5, 10), { color: metal, at: [s * (0.1 + i * 0.045), -0.02 - Math.sin(i * 1.5) * 0.03, 0.23], rot: [0, i % 2 ? H : 0, 0] }); }); h.box(0.22, 0.34, 0.04, { color: '#b83a1a', at: [0, -0.18, 0.2], rot: [-0.1, 0, 0] }, 0.012, 1.2);
  c.tube([[-0.05, 0.22, 0.18], [0.1, 0.25, 0.2], [0.3, 0.4, 0.25], [0.48, 0.45, 0.25], [0.62, 0.24, 0.17]], { color: skin }, 16); for (let i = 0; i < 3; i++) both(s => c.bulge([s * 0.02, 0.0 + i * 0.085, 0.175 + i * 0.012], [s * 0.15, 0.006 + i * 0.09, 0.15 + i * 0.015], 0.05, { color: lite }, 0.7)); both(s => { c.bulge([s * 0.03, 0.39, 0.23], [s * 0.4, 0.49, 0.12], 0.145, { color: lite }, 0.72); c.bulge([s * 0.08, 0.68, -0.04], [s * 0.42, 0.56, -0.03], 0.13, { color: skin }); c.bulge([s * 0.24, 0.08, 0.04], [s * 0.4, 0.42, 0], 0.12, { color: deep }); c.box(0.085, 0.72, 0.05, { color: strap, at: [s * 0.2, 0.33, 0.24], rot: [-0.16, 0, s * -0.22] }, 0.018); c.pipe([s * 0.3, 0.3, 0.27], [s * 0.34, 0.42, 0.24], 0.008, { color: deep }); });
  c.box(0.025, 0.2, 0.02, { color: '#7a1f1c', at: [0.17, 0.38, 0.335], rot: [-0.1, 0, 0.7] }, 0.005); for (let i = 0; i < 5; i++) c.box(0.055, 0.012, 0.02, { color: INK, at: [0.115 + i * 0.026, 0.33 + i * 0.026, 0.342], rot: [0, 0, -0.85] }, 0.003); c.plate(0.22, 0.22, 0.08, { color: rust, inner: metal, panel: 0.6, at: [-0.05, 0.33, 0.3], rot: [-0.12, 0, 0.1] }); c.cyl(0.05, 0.06, { color: lava, glow: 2.2, at: [-0.05, 0.33, 0.35], rot: [H, 0, 0] }, 10);
  c.box(0.64, 0.46, 0.17, { color: rust, panel: 0.8, at: [0, 0.38, -0.25] }, 0.06, 0.9); both(s => { c.cyl(0.1, 0.42, { color: lava, glow: 1.3, at: [s * 0.18, 0.42, -0.36] }, 12); for (const y of [0.24, 0.42, 0.6]) c.cyl(0.115, 0.05, { color: dark, at: [s * 0.18, y, -0.36] }, 12); c.pipe([s * 0.24, 0.62, -0.32], [s * 0.3, 0.92, -0.34], 0.055, { color: metal }, 0.065); c.cyl(0.045, 0.04, { color: lava, glow: 2, at: [s * 0.3, 0.93, -0.34] }, 8); c.pipe([s * 0.18, 0.64, -0.36], [s * 0.42, 0.6, -0.08], 0.036, { color: INK }); }); c.tube([[0.56, 0.15, 0.14], [0.72, 0.115, 0.12, 0, 0.03]], { color: deep }, 10);
  f.tube([[0, 0.085, 0.09, 0, 0.03], [0.07, 0.125, 0.13, 0, 0.015], [0.18, 0.125, 0.135], [0.28, 0.06, 0.075]], { color: skin }, 12); f.box(0.29, 0.19, 0.2, { color: rust, panel: 0.6, at: [0, 0.02, 0.07] }, 0.055, 1.12); f.box(0.2, 0.09, 0.03, { color: INK, at: [0, 0.02, 0.17] }, 0.015); for (let i = -3; i <= 3; i++) { f.cone(0.016, 0.06, { color: bone, at: [i * 0.027, 0.05, 0.18], rot: [Math.PI, 0, 0] }, 5); f.cone(0.016, 0.05, { color: bone, at: [i * 0.027 + 0.013, -0.005, 0.18] }, 5); }
  both(s => { f.cone(0.03, 0.13, { color: bone, at: [s * 0.115, 0.13, 0.16], rot: [0.2, 0, s * -0.15] }, 6); f.pipe([s * 0.1, 0.22, 0], [s * 0.24, 0.28, 0.02], 0.06, { color: bone }, 0.05, 9); f.pipe([s * 0.24, 0.28, 0.02], [s * 0.32, 0.42, 0.07], 0.05, { color: bone }, 0.034, 9); f.pipe([s * 0.32, 0.42, 0.07], [s * 0.27, 0.58, 0.15], 0.034, { color: bone }, 0.003, 9); for (let i = 0; i < 2; i++) f.cyl(0.063 - i * 0.008, 0.02, { color: metal, at: [s * (0.15 + i * 0.06), 0.243 + i * 0.026, 0.008], rot: [0, 0, s * -1.17] }, 9); f.box(0.1, 0.035, 0.06, { color: deep, at: [s * 0.055, 0.205, 0.118], rot: [0, 0, s * 0.32] }, 0.01); });
  f.tube([[0.2, 0.138, 0.148], [0.28, 0.105, 0.115], [0.32, 0.04, 0.05]], { color: metal, panel: 0.6 }, 9, false); f.cyl(0.056, 0.07, { color: '#c8a03c', at: [0.05, 0.165, 0.135], rot: [H, 0, 0] }, 11); f.cyl(0.042, 0.08, { color: '#ff3022', glow: 2.8, at: [0.05, 0.165, 0.138], rot: [H, 0, 0] }, 11); f.ball(0.024, { color: '#ffdf3a', glow: 2.3, at: [-0.055, 0.16, 0.125] }, 8, 6);
  muscleArm(u, l, 0.34, 0.38, 0.15, skin, deep); p.pad.box(0.43, 0.21, 0.42, { color: metal, panel: 0.8, at: [0, 0.13, 0] }, 0.1, 0.7); p.pad.box(0.45, 0.05, 0.44, { color: rust, at: [0, 0.03, 0] }, 0.02); p.pad.box(0.38, 0.09, 0.38, { color: dark, at: [0, -0.03, 0] }, 0.03); for (const [x, z, k] of [[0, 0, 1.4], [0.11, 0.09, 1], [-0.11, 0.09, 1], [0.11, -0.09, 1], [-0.11, -0.09, 1]]) p.pad.cone(0.045 * k, 0.19 * k, { color: bone, at: [x, 0.29, z], rot: [z * 3, 0, -x * 3] }, 7); u.box(0.31, 0.05, 0.32, { color: strap, at: [0, -0.24, 0.02] }, 0.016);
  p.armUR = u; const d = p.armLR = new Kit();
  l.box(0.29, 0.24, 0.3, { color: rust, panel: 0.8, at: [0, -0.21, 0] }, 0.07, 1.1); for (const y of [-0.13, -0.28]) l.box(0.305, 0.035, 0.315, { color: metal, at: [0, y, 0] }, 0.012); both(s => l.cone(0.034, 0.14, { color: bone, at: [s * 0.17, -0.2, 0], rot: [0, 0, s * -H] }, 6)); hand(l, -0.39, 1.75, skin, bone);
  d.tube([[-0.16, 0.22, 0.22], [-0.02, 0.19, 0.19], [0.09, 0.13, 0.13]], { color: metal, panel: 0.7 }, 10, false); d.cyl(0.25, 0.2, { color: rust, panel: 0.7, at: [0, -0.24, 0] }, 10); d.cyl(0.26, 0.04, { color: '#e3a617', at: [0, -0.18, 0] }, 10); d.cyl(0.26, 0.04, { color: INK, at: [0, -0.31, 0] }, 10); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; d.box(0.05, 0.08, 0.05, { color: '#cfc9c0', at: [Math.cos(a) * 0.25, -0.245, Math.sin(a) * 0.25], rot: [0, -a, 0] }, 0.015); } both(s => d.pipe([s * 0.17, 0.02, -0.08], [s * 0.2, -0.2, -0.16], 0.03, { color: INK }));
  for (let i = 0; i < 9; i++) d.tube([[-0.42 - i * 0.078, 0.18 - i * 0.02, 0.18 - i * 0.02], [-0.375 - i * 0.078, 0.235 - i * 0.023, 0.235 - i * 0.023], [-0.33 - i * 0.078, 0.18 - i * 0.02, 0.18 - i * 0.02]], { color: i % 2 ? '#b9c2d4' : '#6b7590', rot: [0.12, i * 0.55, 0] }, 8, false); d.cone(0.045, 0.16, { color: '#ffffff', at: [0, -1.1, 0], rot: [Math.PI, 0, 0] }, 7);
  t.bulge([0, 0.1, 0], [0, -0.4, 0], 0.18, { color: '#2b2e40' }, 1.03, 0.6); t.plate(0.22, 0.22, 0.07, { color: rust, inner: metal, panel: 0.5, at: [0, -0.18, 0.165] }); t.box(0.35, 0.045, 0.35, { color: strap, at: [0, -0.31, 0] }, 0.014); g.bulge([0, 0.05, 0], [0, -0.38, 0], 0.13, { color: '#2b2e40' }, 1.08, 0.68); g.plate(0.22, 0.2, 0.12, { color: metal, inner: rust, at: [0, 0.01, 0.1] }, 0.85); g.cone(0.035, 0.14, { color: bone, at: [0, 0.02, 0.21], rot: [H, 0, 0] }, 6); g.box(0.26, 0.26, 0.27, { color: dark, panel: 0.5, at: [0, -0.22, 0] }, 0.07, 1.12); for (const y of [-0.15, -0.27]) g.box(0.29, 0.035, 0.3, { color: metal, at: [0, y, 0] }, 0.012); boot(g, -0.4, 1.45, dark, metal);
  return [{ hip: 0.88, hipW: 0.17, legU: 0.4, legL: 0.48, chest: 0.13, shoulderW: 0.53, shoulderY: 0.53, armU: 0.34, armL: 0.38, neck: 0.68, scale: 1.7, hunch: 0.2, hold: [-0.1, 0.2, 0.4] }, p];
}

const BUILD: Record<Figure, () => [Dims, Parts]> = { hero, Grunt: grunt, Flusher: raider, Support: healer, Sniper: scout, Boss: boss };
type Geos = Record<string, THREE.BufferGeometry>;
const cache = new Map<Figure, { d: Dims; g: Geos }>();
function figure(f: Figure) {
  let c = cache.get(f);
  if (!c) {
    const [d, p] = BUILD[f]();
    c = { d, g: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, (v as Kit).build()])) };
    cache.set(f, c);
  }
  return c;
}

export interface Pose {
  /** metres per second on the figure's own axes; x is to its left */
  vx: number; vz: number; crouch: number; pitch: number; aim: number; sprint: number; reload: number; roll: number; throwing: number; dt: number;
}
export const REST: Pose = { vx: 0, vz: 0, crouch: 0, pitch: 0, aim: 0, sprint: 0, reload: 0, roll: 0, throwing: 0, dt: 0 };

export class Rig {
  readonly root = new THREE.Group();
  readonly mat: InkMaterial;
  readonly head: THREE.Object3D; readonly chest: THREE.Object3D;
  private readonly body = new THREE.Group();
  private readonly hips: THREE.Object3D;
  private readonly arms: { sh: THREE.Object3D; el: THREE.Object3D; pad: THREE.Object3D }[] = [];
  private readonly legs: { hip: THREE.Object3D; knee: THREE.Object3D }[] = [];
  private readonly hold = new THREE.Group();
  private readonly d: Dims;
  private weapon: THREE.Mesh | null = null;
  private fore = new THREE.Vector3();
  readonly muzzle = new THREE.Vector3();
  private phase = Math.random() * 6; private kick = 0; private flinch = 0; private jolt = 0; private draw = 0;
  /** The pose actually shown: it follows the wanted one, so nothing ever jumps between two frames. */
  private readonly now: Pose = { ...REST }; private breathe = Math.random() * 6;
  private fall: { t: number; vel: THREE.Vector3; spin: number; side: number; loose: number[] } | null = null;

  constructor(readonly kind: Figure) {
    const { d, g } = figure(kind);
    this.d = d;
    this.mat = inkMaterial(false, kind === 'Boss' ? 0.55 : 0.75);
    const part = (geo: THREE.BufferGeometry, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, this.mat);
      m.castShadow = true; m.position.set(x, y, z); parent.add(m);
      return m;
    };
    this.root.add(this.body);
    this.body.scale.setScalar(d.scale);
    this.hips = part(g.hips, this.body, 0, d.hip);
    this.chest = part(g.chest, this.hips, 0, d.chest);
    this.head = part(g.head, this.chest, 0, d.neck, 0.02);
    for (const s of [-1, 1]) {
      const right = s < 0;
      const sh = part(right && g.armUR ? g.armUR : g.armU, this.chest, s * d.shoulderW, d.shoulderY), el = part(right && g.armLR ? g.armLR : g.armL, sh, 0, -d.armU);
      this.arms.push({ sh, el, pad: part(g.pad, this.chest, s * d.shoulderW, d.shoulderY) });
      const hip = part(g.legU, this.hips, s * d.hipW, -0.04), knee = part(g.legL, hip, 0, -d.legU);
      this.legs.push({ hip, knee });
    }
    // the hero's limbs are drawn for the left side
    if (kind === 'hero') for (const o of [this.arms[0].sh, this.arms[0].pad, this.legs[0].hip]) o.scale.x = -1;
    this.hold.position.set(...d.hold);
    this.chest.add(this.hold);
  }

  setWeapon(alias: string | null, rarity = 0) {
    if (this.weapon) { this.hold.remove(this.weapon); this.draw = 1; }
    this.weapon = null;
    if (!alias) return;
    this.weapon = weaponMesh(alias, rarity);
    const k = this.kind === 'hero' ? 1.16 : 1;
    this.weapon.scale.setScalar(k);
    const m = weaponModel(alias, rarity);
    this.fore.copy(m.fore).multiplyScalar(k); this.muzzle.copy(m.muzzle);
    this.hold.add(this.weapon);
  }
  muzzleWorld(out: THREE.Vector3) { return this.weapon ? this.weapon.localToWorld(out.copy(this.muzzle)) : this.chest.getWorldPosition(out); }
  recoil(k: number) { this.kick = Math.min(1.6, this.kick + k); }
  hit() { this.jolt = 1; }

  /** Bends a two-bone limb so its end reaches `target` (in the parent's space). */
  private reach(limb: { sh: THREE.Object3D; el: THREE.Object3D }, target: THREE.Vector3, pole: THREE.Vector3) {
    const a = this.d.armU, b = this.d.armL, to = v1.subVectors(target, limb.sh.position), L = Math.min(to.length(), (a + b) * 0.999);
    to.normalize();
    const cosA = THREE.MathUtils.clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), cosE = THREE.MathUtils.clamp((a * a + b * b - L * L) / (2 * a * b), -1, 1);
    // elbow plane
    const side = v2.crossVectors(to, pole).normalize(), elbow = v3.copy(to).applyAxisAngle(side, Math.acos(cosA));
    // aim the limb's -Y down the upper arm, with X along the hinge
    const y = elbow.clone().negate(), z = new THREE.Vector3().crossVectors(side, y);
    limb.sh.quaternion.setFromRotationMatrix(m1.makeBasis(side, y, z));
    limb.el.quaternion.setFromAxisAngle(X, -(Math.PI - Math.acos(cosE)));
  }

  /** Puts a sole on `foot` (hips space), knee forward. */
  private plant(leg: { hip: THREE.Object3D; knee: THREE.Object3D }, foot: THREE.Vector3) {
    const a = this.d.legU, b = this.d.legL, to = v1.subVectors(foot, leg.hip.position), L = THREE.MathUtils.clamp(to.length(), Math.abs(a - b) + 0.05, (a + b) * 0.998); to.normalize();
    const cosA = THREE.MathUtils.clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), cosK = THREE.MathUtils.clamp((a * a + b * b - L * L) / (2 * a * b), -1, 1);
    const side = v2.crossVectors(Z, to).normalize(), y = v3.copy(to).applyAxisAngle(side, -Math.acos(cosA)).negate(), z = v4.crossVectors(side, y);
    leg.hip.quaternion.setFromRotationMatrix(m1.makeBasis(side, y, z)); leg.knee.quaternion.setFromAxisAngle(X, Math.PI - Math.acos(cosK));
  }

  update(want: Pose) {
    const { d, now: p } = this, dt = want.dt;
    if (this.fall) { this.updateFall(dt); return; }
    const ease = (o: number, t: number, r: number) => o + (t - o) * (1 - Math.exp(-dt * r));
    p.vx = ease(p.vx, want.vx / d.scale, 11); p.vz = ease(p.vz, want.vz / d.scale, 11); p.crouch = ease(p.crouch, want.crouch, 16); p.sprint = ease(p.sprint, want.sprint, 12); p.aim = ease(p.aim, want.aim, 16);
    p.pitch = ease(p.pitch, want.pitch, 40); p.reload = ease(p.reload, want.reload > 0 ? Math.sin(Math.min(1, want.reload * 1.1) * Math.PI) : 0, 14); p.throwing = this.kind === 'Boss' ? ease(p.throwing, want.throwing, 14) : ease(p.throwing, want.throwing > 0 ? 1 : 0, 16);
    const roll = want.roll * want.roll * (3 - 2 * want.roll), tuck = Math.sin(want.roll * Math.PI);
    const speed = Math.hypot(p.vx, p.vz), k = THREE.MathUtils.smoothstep(speed, 0.1, 3), still = (1 - k) * (1 - p.crouch);
    // one full cycle is a step of each foot; faster means longer and slightly quicker steps
    const rate = 1.05 + speed * 0.17, ground = THREE.MathUtils.clamp(0.58 - speed * 0.026, 0.36, 0.58);
    this.phase += dt * rate * Math.PI * 2 * Math.min(1, speed / 0.6); this.breathe += dt * 2; this.draw *= Math.exp(-dt * 9);
    this.kick *= Math.exp(-dt * 16); this.jolt *= Math.exp(-dt * 9); this.flinch = ease(this.flinch, this.jolt, 32);
    // the pelvis leans into the direction of travel, forwards or backwards, while the chest keeps aiming
    const turn = speed > 0.05 ? Math.atan2(p.vx * Math.sign(p.vz || 1), Math.abs(p.vz) + 0.6) * k : 0;
    this.hips.rotation.y = ease(this.hips.rotation.y, turn * 0.55 - still * 0.4 + Math.sin(this.phase) * 0.1 * k, 10);
    const sway = Math.cos(this.phase * 2), reach = d.hip - 0.04 - d.legU - d.legL;
    this.hips.position.set(Math.sin(this.phase) * 0.022 * k, d.hip - p.crouch * d.legL * 0.8 - 0.06 * k - still * 0.035 + sway * 0.026 * k + Math.sin(this.breathe) * 0.005, 0);
    this.hips.rotation.x = p.sprint * 0.25 + p.crouch * 0.2 + THREE.MathUtils.clamp(p.vz, -4, 6) * 0.012; this.hips.rotation.z = -p.vx * 0.012;
    this.hips.updateMatrix(); m2.copy(this.hips.matrix).invert();
    this.legs.forEach((leg, i) => {
      const s = i ? 1 : -1, u = (((this.phase / (Math.PI * 2) + i * 0.5) % 1) + 1) % 1; let along: number, lift = 0;
      if (u < ground) along = 0.5 - u / ground; else { const w = (u - ground) / (1 - ground), e = w * w * (3 - 2 * w); along = e - 0.5; lift = Math.sin(w * Math.PI); }
      const span = ground / rate, rest = Math.max(still, p.crouch * (1 - k));
      foot.set(s * (d.hipW * (1 + 0.1 * k) + rest * 0.07) + along * p.vx * span, reach + lift * (0.1 + 0.035 * speed) * k + tuck * 0.42, along * p.vz * span + rest * (i ? 0.24 : -0.17) - lift * p.vz * 0.02 + tuck * 0.12);
      this.plant(leg, foot.applyMatrix4(m2));
    });
    // chest: undo the pelvis turn, add aim pitch
    this.chest.rotation.set(d.hunch * (1 - p.aim * 0.4) + p.pitch * 0.55 - this.hips.rotation.x * 0.6 - this.flinch * 0.25 - this.kick * 0.03, -this.hips.rotation.y - Math.sin(this.phase) * 0.12 * p.sprint, -this.hips.rotation.z + Math.sin(this.phase) * 0.025 * k + this.flinch * 0.08);
    this.head.rotation.set(-d.hunch * 0.8 + p.pitch * 0.35 + this.flinch * 0.3, 0, 0);
    const [hx, hy, hz] = d.hold, up = 0.11 * p.aim;
    this.hold.position.set(hx * (1 - p.aim * 0.35), hy + up - p.sprint * 0.1 - this.draw * 0.16 + Math.sin(this.breathe) * 0.004 + Math.sin(this.phase * 2) * 0.008 * k, hz - this.kick * 0.06);
    this.hold.rotation.set(p.pitch * 0.45 - d.hunch * (1 - p.aim * 0.4) - this.kick * 0.09 + p.sprint * 0.35 + p.reload * 0.4 + this.draw * 0.8, p.sprint * 0.9, p.reload * -0.4);
    if (this.kind === 'Boss') {
      this.arms[0].sh.rotation.set(-0.5 + p.throwing * -2.1 + Math.sin(this.phase) * 0.2 * k, 0, -0.35); this.arms[0].el.rotation.set(-0.7 + p.throwing * 0.6, this.phase * 0, 0);
      this.arms[1].sh.rotation.set(-0.3 - Math.sin(this.phase) * 0.4 * k - p.throwing * 1.8, 0, 0.35); this.arms[1].el.rotation.set(-0.6, 0, 0);
    } else if (this.weapon) {
      this.hold.updateMatrix();
      const grip = new THREE.Vector3(0, -0.05, -0.02).applyMatrix4(this.hold.matrix), fore = this.fore.clone().setY(this.fore.y - 0.02);
      fore.lerp(new THREE.Vector3(0.05, -0.22, 0.05), p.reload);
      fore.applyMatrix4(this.hold.matrix);
      fore.lerp(new THREE.Vector3(0.3, 0.75 - want.throwing * 0.5, 0.45), p.throwing);
      this.reach(this.arms[0], grip, new THREE.Vector3(-0.55, -1, -0.35));
      this.reach(this.arms[1], fore, new THREE.Vector3(0.6, -1, -0.2));
    } else {
      this.arms.forEach((a, i) => { a.sh.rotation.set(Math.sin(this.phase + i * Math.PI) * 0.5 * k, 0, (i ? 1 : -1) * 0.14); a.el.rotation.set(-0.25, 0, 0); });
    }
    // shoulder plates only follow a third of the way, so they stay on top of the shoulder
    for (const a of this.arms) a.pad.quaternion.identity().slerp(a.sh.quaternion, 0.3);
    // dodge roll
    this.body.rotation.x = roll * Math.PI * 2;
    this.body.position.y = tuck * 0.2 + (1 - Math.cos(roll * Math.PI * 2)) * 0.42;
  }

  /** Loose-limbed fall away from the shot. `pop` removes the head (headshots). */
  die(push: THREE.Vector3, pop: boolean) {
    const local = push.clone().applyQuaternion(this.root.getWorldQuaternion(q1).invert());
    this.fall = { t: 0, vel: push.clone().setY(Math.max(1.2, push.length() * 0.35)), spin: local.z > 0 ? 1 : -1, side: Math.random() - 0.5, loose: Array.from({ length: 10 }, () => Math.random() * 2 - 1) };
    if (pop) this.head.visible = false;
  }
  private updateFall(dt: number) {
    const f = this.fall!; f.t += dt;
    const k = Math.min(1, f.t / 0.55), e = k * k * (3 - 2 * k), L = f.loose;
    f.vel.y -= 14 * dt; f.vel.x *= Math.exp(-dt * 3); f.vel.z *= Math.exp(-dt * 3);
    this.root.position.x += f.vel.x * dt; this.root.position.z += f.vel.z * dt;
    this.root.position.y = Math.max(0, this.root.position.y + f.vel.y * dt);
    this.body.rotation.set(f.spin * e * 1.5, 0, f.side * e * 0.7);
    this.body.position.y = e * 0.13 * this.d.scale;
    this.hips.position.y = THREE.MathUtils.lerp(this.hips.position.y, this.d.hip * 0.55, 1 - Math.exp(-dt * 6)); this.hips.rotation.set(0, L[0] * 0.3 * e, 0);
    this.chest.rotation.set(-f.spin * 0.15 * e + L[1] * 0.2 * e, L[2] * 0.4 * e, 0); this.head.rotation.set(L[3] * 0.6 * e, L[4] * 0.8 * e, 0);
    this.arms.forEach((a, i) => { a.sh.quaternion.slerp(q2.setFromEuler(new THREE.Euler(L[5 + i] * 1.2, 0, (i ? 1 : -1) * (0.7 + Math.abs(L[7 + i]) * 0.9))), 1 - Math.exp(-dt * 8)); a.el.quaternion.slerp(q2.setFromAxisAngle(X, -0.4 - Math.abs(L[i]) * 0.6), 1 - Math.exp(-dt * 8)); });
    this.legs.forEach((l, i) => { l.hip.rotation.x = THREE.MathUtils.lerp(l.hip.rotation.x, L[i] * 0.6 - 0.2, 1 - Math.exp(-dt * 7)); l.hip.rotation.z = (i ? 1 : -1) * 0.25 * e; l.knee.rotation.x = THREE.MathUtils.lerp(l.knee.rotation.x, 0.3 + Math.abs(L[8 + i]) * 0.8, 1 - Math.exp(-dt * 7)); });
    this.hold.visible = f.t < 0.25;
  }
  get fallTime() { return this.fall?.t ?? 0; }
  stand() { this.fall = null; this.head.visible = true; this.hold.visible = true; this.body.rotation.set(0, 0, 0); this.body.position.y = 0; this.hips.rotation.set(0, 0, 0); this.root.position.y = 0; }
  dispose() { this.mat.dispose(); }
}
export const figureScale = (k: Figure) => figure(k).d.scale;
export const figureHeight = (k: Figure) => { const d = figure(k).d; return (d.hip + d.chest + d.neck + 0.27) * d.scale; };
