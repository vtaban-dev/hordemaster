import * as THREE from 'three';
import { label } from './decals';
import { inkMaterial } from './ink';
import { Kit } from './kit';

const CELLS = 7, RED = '#ff4a3c', GREEN = '#5dff7a';
let shared: ReturnType<typeof inkMaterial> | null = null;
const mesh = (k: Kit, cast = false) => { const m = new THREE.Mesh(k.build(), shared ??= inkMaterial(true)); m.castShadow = cast; m.receiveShadow = cast; return m; };

/** The computer that minds a base's vault. One blow with the gun, and it opens up for the ship outside. The front is +Z. */
export class Terminal {
  /** Seconds after the hero stepped up: the blow, the vault standing open, and the end of it. */
  static readonly HIT = 0.55; static readonly OPEN = 1.75; static readonly TIME = 2.7;
  readonly group = new THREE.Group(); private shut = new THREE.Group(); private free = new THREE.Group(); private cells: THREE.Mesh[] = []; private button: THREE.Mesh; private lamp: THREE.Mesh;
  constructor(accent: string) {
    const k = new Kit(), dark = '#1f2740', steel = '#5c6a8e';
    k.box(1.5, 0.2, 0.95, { color: dark, panel: 0.5, at: [0, 0.1, 0] }, 0.06); k.box(1.15, 0.85, 0.6, { color: '#3f4c74', panel: 0.9, at: [0, 0.58, -0.05] }, 0.09); k.box(1.4, 0.13, 0.62, { color: steel, gloss: 0.7, at: [0, 1.03, 0.16], rot: [0.32, 0, 0] }, 0.05);
    for (let i = 0; i < 12; i++) k.box(0.075, 0.05, 0.075, { color: i % 5 ? '#c9d3ea' : accent, glow: i % 5 ? 0 : 1.1, at: [-0.52 + i % 4 * 0.11, 1.13 - Math.floor(i / 4) * 0.035, 0.05 + Math.floor(i / 4) * 0.115], rot: [0.32, 0, 0] }, 0.015);
    for (const s of [-1, 1]) { k.box(0.13, 1.5, 0.2, { color: accent, at: [s * 0.78, 1.55, -0.24] }, 0.05); k.cyl(0.05, 1.1, { color: dark, at: [s * 0.62, 0.6, -0.42] }, 8); }
    k.box(1.56, 1.02, 0.16, { color: dark, panel: 0.4, at: [0, 1.86, -0.24], rot: [-0.1, 0, 0] }, 0.07); k.box(1.38, 0.84, 0.03, { color: '#0a1220', at: [0, 1.86, -0.145], rot: [-0.1, 0, 0] }, 0.02); this.group.add(mesh(k, true));
    const face = new THREE.Group(); face.position.set(0, 1.86, -0.12); face.rotation.x = -0.1; this.group.add(face); face.add(this.shut, this.free);
    for (const [g, word, color] of [[this.shut, 'VAULT LOCKED', RED], [this.free, 'VAULT OPEN', GREEN]] as const) { const t = label(word, 0.27, color, 1.5); t.position.set(0, 0.19, 0.01); g.add(t); const f = new Kit(); for (const s of [-1, 1]) { f.box(1.3, 0.025, 0.02, { color, glow: 1.6, at: [0, s * 0.37, 0] }, 0.005); f.box(0.025, 0.76, 0.02, { color, glow: 1.6, at: [s * 0.65, 0, 0] }, 0.005); } g.add(mesh(f)); }
    for (let i = 0; i < CELLS; i++) { const c = new Kit(); c.box(0.13, 0.2, 0.03, { color: GREEN, glow: 1.6, at: [(i - (CELLS - 1) / 2) * 0.165, -0.13, 0] }, 0.02); const m = mesh(c); face.add(m); this.cells.push(m); }
    const b = new Kit(); b.cyl(0.15, 0.1, { color: RED, glow: 1.2, at: [0, 0.05, 0] }, 14); this.button = mesh(b); this.button.position.set(0.32, 1.09, 0.2); this.button.rotation.x = 0.32; this.group.add(this.button);
    const l = new Kit(); l.cyl(0.13, 0.2, { color: '#ffb02e', glow: 1.6 }, 10); this.lamp = mesh(l); this.lamp.position.set(0, 2.5, -0.24); this.group.add(this.lamp); this.update(-1, 0);
  }
  /** `s` is seconds since the hero stepped up; below zero it waits. */
  update(s: number, time: number) {
    const open = s >= Terminal.OPEN, full = THREE.MathUtils.clamp((s - Terminal.HIT) / (Terminal.OPEN - Terminal.HIT - 0.1), 0, 1);
    this.shut.visible = !open && (s >= 0 || time % 1.1 < 0.8); this.free.visible = open && (s > Terminal.OPEN + 0.45 || s * 8 % 1 < 0.6); this.cells.forEach((c, i) => { c.visible = full * CELLS > i + 0.5; });
    this.button.position.y = s > Terminal.HIT ? 1.03 : 1.09; this.lamp.visible = s < Terminal.HIT || s * 5 % 1 < 0.5;
  }
}
