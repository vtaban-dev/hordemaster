import * as THREE from 'three';
import { GUARD_ROLES, type BuildingType, type Role } from '../rules/data';
import { stored, terrainOf, type Building, type GameState } from '../rules/economy';
import { autoRotate, DIRS, fits, gatesOf, key, links } from '../rules/layout';
import { rng } from '../rules/rng';
import { figureHeight, REST, Rig } from './characters';
import { Fx } from './fx';
import { env, inkMaterial } from './ink';
import { Kit } from './kit';
import type { Pipeline } from './pipeline';
import { inkWorld, sideDir, THEMES } from './rooms';

const SP = 11, HEX = SP / Math.sqrt(3), H = Math.PI / 2;
export const hexAt = (q: number, r: number) => ({ x: SP * (q + r / 2), z: SP * r * Math.sqrt(3) / 2 });
const WHITE = '#c3cde0', DARK = '#262c42', STEEL = '#76829d', YELLOW = '#ffb000';

/** What stands on the plinth: one clear silhouette per building. */
const TOP: Record<BuildingType, (k: Kit, lv: number, a: string) => void> = {
  pad: (k, _l, a) => { k.cyl(3.3, 0.25, { color: DARK, at: [0, 1.2, 0], rot: [0, Math.PI / 6, 0] }, 6); k.cyl(2.9, 0.1, { color: a, glow: 1.1, at: [0, 1.32, 0], rot: [0, Math.PI / 6, 0] }, 6); k.cyl(2.65, 0.14, { color: STEEL, at: [0, 1.32, 0], rot: [0, Math.PI / 6, 0] }, 6);
    k.push([0, 2.3, 0], [0, 0.5, 0]); k.box(1.3, 0.75, 3.2, { color: WHITE }, 0.3, [0.75, 0.85]); k.box(0.8, 0.4, 0.9, { color: '#45d8ff', glow: 1.1, at: [0, 0.42, 0.95] }, 0.15, 0.7); for (const s of [-1, 1]) { k.box(1.5, 0.12, 1.2, { color: YELLOW, at: [s * 1.2, 0.15, -0.3], rot: [0, 0, s * 0.1] }, 0.05); k.cyl(0.42, 1.2, { color: DARK, at: [s * 1.95, 0.15, -0.3], rot: [H, 0, 0] }, 12); k.cyl(0.32, 0.06, { color: '#45d8ff', glow: 2, at: [s * 1.95, 0.15, -0.92], rot: [H, 0, 0] }, 12); k.pipe([s * 0.5, -0.3, 0.6], [s * 0.75, -0.95, 0.8], 0.06, { color: DARK }); } k.pop(); },
  hq: (k, l, a) => { const h = 3.6 + l * 0.35; k.tube([[1, 2.7, 2.7], [2.2, 2.5, 2.5], [2.6, 1.7, 1.7]], { color: WHITE, gloss: 0.9 }, 6, false); k.tube([[2.4, 1.35, 1.35], [h, 1.05, 1.05], [h + 0.5, 1.6, 1.6], [h + 1.1, 1.45, 1.45], [h + 1.5, 0.5, 0.5]], { color: STEEL, gloss: 0.9 }, 12); k.tube([[h + 0.45, 1.64, 1.64], [h + 0.9, 1.56, 1.56]], { color: a, glow: 1.5 }, 12); k.pipe([0, h + 1.4, 0], [0, h + 3.4, 0], 0.07, { color: DARK }, 0.03); k.ball(0.16, { color: '#ff3a4c', glow: 2.5, at: [0, h + 3.45, 0] }); for (let i = 0; i < 3; i++) { const t = i * 2.094 + 0.5; k.box(0.5, h * 0.8, 0.9, { color: YELLOW, at: [Math.cos(t) * 1.55, 1 + h * 0.4, Math.sin(t) * 1.55], rot: [0, -t, 0] }, 0.15, 0.5); } },
  forge: (k, l, a) => { k.tube([[1, 2.2, 2.2], [2, 2, 2], [3, 1.25, 1.25], [4.2, 1.1, 1.1], [4.6, 1.35, 1.35]], { color: STEEL, gloss: 0.8 }, 12); k.cyl(1.05, 0.2, { color: a, glow: 2, at: [0, 4.6, 0] }, 12); for (let i = 0; i < 5; i++) { const t = i * 1.257; k.box(0.7, 0.8, 0.2, { color: a, glow: 1.6, at: [Math.cos(t) * 2.02, 1.55, Math.sin(t) * 2.02], rot: [0, -t + H, 0] }, 0.1); } for (let i = 0; i < Math.min(3, l); i++) { const t = 0.6 + i * 0.9; k.cyl(0.28, 3 + i, { color: DARK, at: [Math.cos(t) * 2.4, 2.3 + i * 0.4, Math.sin(t) * 2.4] }, 10); k.cyl(0.33, 0.25, { color: YELLOW, at: [Math.cos(t) * 2.4, 3.4 + i * 0.8, Math.sin(t) * 2.4] }, 10); } },
  junk: (k, l, a) => { const c = ['#e8641c', STEEL, YELLOW, '#59627a', WHITE]; for (let i = 0; i < 16 + l * 2; i++) { const y = 1.3 + Math.floor(i / 6) * 0.6, t = i * 2.4, R = 1.9 - y * 0.3; k.box(0.8, 0.6, 0.9, { color: c[i % 5], at: [Math.cos(t) * R - 0.4, y, Math.sin(t) * R], rot: [i, i * 2, i * 3] }, 0.1); } k.pipe([2, 1, 0], [2, 5.2, 0], 0.22, { color: YELLOW }); k.pipe([2.3, 5, 0], [-1.6, 4.7, 0], 0.18, { color: YELLOW }); k.pipe([-1.2, 4.7, 0], [-1.2, 3.6, 0], 0.04, { color: DARK }); k.cyl(0.6, 0.25, { color: a, glow: 0.8, at: [-1.2, 3.5, 0] }, 10); },
  chem: (k, l, a) => { for (const [x, z, h] of [[-1.1, -0.6, 2.8], [1.2, -0.5, 2.2], [0, 1.3, 1.7]]) { k.cyl(0.95, 0.5, { color: DARK, at: [x, 1.2, z] }, 12); k.cyl(0.78, h, { color: a, glow: 0.95, at: [x, 1.4 + h / 2, z] }, 14); k.tube([[h + 1.3, 0.9, 0.9], [h + 1.6, 1, 1], [h + 2.1, 0.45, 0.45]], { color: WHITE, gloss: 1, at: [x, 0, z] }, 12); } k.pipe([-1.1, 4.8, -0.6], [1.2, 4.2, -0.5], 0.16, { color: STEEL }); for (let i = 0; i < l; i++) k.ball(0.2, { color: '#f4ffd8', glow: 1.6, at: [Math.cos(i * 2) * 2.3, 1.5, Math.sin(i * 2) * 2.3] }); },
  mineral: (k, l, a) => { for (let i = 0; i < 8 + l * 2; i++) { const t = i * 2.4, R = i ? 0.4 + i * 0.13 : 0, h = Math.max(0.8, 3.8 - i * 0.25), w = 0.55 - i * 0.02; k.tube([[0, w * 0.7, w * 0.7], [h * 0.65, w, w], [h, 0.02, 0.02]], { color: i % 3 ? a : '#c8f4ff', glow: i % 3 ? 0.9 : 1.3, at: [Math.cos(t) * R, 1, Math.sin(t) * R], rot: [Math.sin(t) * R * 0.25, t, -Math.cos(t) * R * 0.25] }, 6, false); } for (let i = 0; i < 3; i++) { const t = i * 2.094; k.pipe([Math.cos(t) * 2.4, 1, Math.sin(t) * 2.4], [Math.cos(t) * 2, 3.4, Math.sin(t) * 2], 0.16, { color: YELLOW }); k.pipe([Math.cos(t) * 2, 3.4, Math.sin(t) * 2], [Math.cos(t) * 1, 3.1, Math.sin(t) * 1], 0.1, { color: DARK }, 0.03); } },
  silo: (k, l, a) => { for (const [x, z, h] of [[-1.1, -0.7, 3.4], [1.1, -0.7, 2.9], [0, 1.1, 3.9]]) { const y = h + l * 0.15; k.tube([[1, 1.02, 1.02], [y, 1.02, 1.02], [y + 0.35, 0.85, 0.85], [y + 0.6, 0.3, 0.3]], { color: WHITE, gloss: 1, at: [x, 0, z] }, 16); k.cyl(1.07, 0.2, { color: YELLOW, at: [x, 1 + (y - 1) * 0.65, z] }, 16); k.cyl(1.07, 0.14, { color: DARK, at: [x, 1.5, z] }, 16); k.box(0.2, y * 0.35, 0.1, { color: a, glow: 1.5, at: [x, y * 0.62, z + 1.03] }, 0.03); } },
  lab: (k, l, a) => { k.tube([[1, 2.4, 2.4], [1.8, 2.3, 2.3], [2.8, 1.6, 1.6], [3.2, 0.6, 0.6]], { color: WHITE, gloss: 1 }, 16); k.tube([[1.75, 2.36, 2.36], [2.05, 2.2, 2.2]], { color: a, glow: 1.5 }, 16); k.ball(0.62, { color: a, glow: 1.6, at: [0, 4.4, 0] }, 14, 10); for (let i = 0; i < 2 + (l > 2 ? 1 : 0); i++) k.geo(new THREE.TorusGeometry(1.05 + i * 0.2, 0.07, 6, 28), { color: YELLOW, gloss: 1, at: [0, 4.4, 0], rot: [i * 1.1 + 0.5, i * 0.9, 0] }); },
  workshop: (k, l, a) => { k.box(4, 1.9, 3.2, { color: STEEL, at: [0, 1.9, 0] }, 0.3, [0.9, 0.8]); k.box(4.2, 0.3, 1.3, { color: a, at: [0, 2.95, 0.5], rot: [0.35, 0, 0] }, 0.08); k.box(1.9, 1.3, 0.2, { color: '#ffd9a0', glow: 1.2, at: [0, 1.7, 1.52] }, 0.1); k.pipe([-1.3, 2.7, -0.7], [-1.3, 4.4, -0.7], 0.2, { color: YELLOW }); k.pipe([-1.3, 4.3, -0.7], [0.6, 4.9, -0.3], 0.16, { color: YELLOW }); k.pipe([0.6, 4.9, -0.3], [1.1, 3.8, 0], 0.12, { color: DARK }); k.ball(0.2, { color: '#ffce5a', glow: 2.4, at: [1.12, 3.7, 0] }); void l; },
  armory: (k, l, a) => { k.box(3.7, 2.1, 3.3, { color: DARK, at: [0, 2, 0] }, 0.35, 0.85); k.box(2, 1.5, 0.3, { color: YELLOW, at: [0, 1.8, 1.55] }, 0.15); k.box(1.7, 1.2, 0.3, { color: STEEL, at: [0, 1.75, 1.65] }, 0.1); k.box(0.35, 0.35, 0.3, { color: a, glow: 1.6, at: [0, 1.8, 1.75] }, 0.08); for (const s of [-1, 1]) { k.cyl(0.6, 0.5, { color: STEEL, at: [s * 1.1, 3.3, 0] }, 10); k.pipe([s * 1.1, 3.5, 0], [s * 1.1, 3.9, 1.9], 0.13, { color: WHITE }); } void l; },
  mutantlab: (k, l, a) => { for (let i = 0; i < 3; i++) { const t = i * 2.094 + 0.5, x = Math.cos(t) * 1.4, z = Math.sin(t) * 1.4; k.cyl(0.85, 0.5, { color: DARK, at: [x, 1.2, z] }, 12); k.cyl(0.66, 2.1, { color: a, glow: 0.8, at: [x, 2.4, z] }, 14); k.tube([[1.5, 0.12, 0.12], [2.1, 0.28, 0.2], [2.5, 0.1, 0.1], [2.8, 0.16, 0.16], [2.95, 0.04, 0.04]], { color: '#0e5c42', glow: 0.4, at: [x * 0.7, 0, z * 0.7] }, 8); k.tube([[3.3, 0.8, 0.8], [3.7, 0.9, 0.9], [4, 0.4, 0.4]], { color: WHITE, gloss: 1, at: [x, 0, z] }, 12); } k.cyl(0.4, 3.6, { color: STEEL, at: [0, 2.8, 0] }, 8); void l; },
};

export function buildingMesh(type: BuildingType, level: number) {
  const k = new Kit(), t = THEMES[type]; k.tube([[0, 4.3, 4.3], [0.35, 4.3, 4.3], [0.75, 3.9, 3.9], [1, 3.8, 3.8]], { color: '#5c6985', gloss: 0.9, rot: [0, Math.PI / 6, 0] }, 6, false);
  k.tube([[0.98, 3.55, 3.55], [1.06, 3.5, 3.5]], { color: '#3a4768', gloss: 1, rot: [0, Math.PI / 6, 0] }, 6, false); TOP[type](k, level, t.accent);
  for (let i = 0; i < level && i < 10; i++) k.box(0.28, 0.14, 0.1, { color: YELLOW, glow: 1.2, at: [(i - (Math.min(10, level) - 1) / 2) * 0.4, 0.55, 3.62] }, 0.03);
  const m = new THREE.Mesh(k.build(), inkMaterial(true, 0.16)); m.castShadow = m.receiveShadow = true; return m;
}

interface View { b: Building; sign: string; group: THREE.Group; ready: THREE.Mesh | null; guards: Rig[] }
/** The home base: hex plateaus in a red canyon, seen from above. */
export class BaseScene {
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 1, 600); private views = new Map<number, View>(); private fx = new Fx(); private terrain: Set<string>; private tiles = new THREE.Group(); private grid = new THREE.Group(); private target = new THREE.Vector3(); private want = new THREE.Vector3(); private zoom = 46; private wantZoom = 46; private hover: string | null = null; private ghost: { type: BuildingType; level: number; rot: number; id: number; mesh: THREE.Mesh; gates: THREE.Group } | null = null; private time = 0; private bridges = new THREE.Group(); private bridgeSign = ''; private ray = new THREE.Raycaster(); private smoke = 0; focusX = 0;
  constructor(private s: GameState, private pipe: Pipeline) {
    this.terrain = terrainOf(s); const sun = new THREE.DirectionalLight('#fff0d8', 3.1); sun.position.set(-32, 46, 26); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 5, far: 140 }); sun.shadow.normalBias = 0.12;
    this.scene.add(sun, new THREE.HemisphereLight('#a8c4ff', '#c8683a', 1.35), this.tiles, this.grid, this.bridges, this.fx.group); this.landscape(); const f = hexAt(-0.2, 0.3); this.target.set(f.x, 0, f.z); this.want.copy(this.target);
  }
  private landscape() {
    const k = new Kit(), r = rng(this.s.seed); k.cyl(260, 1, { color: '#8f4527', at: [0, -9, 0] }, 40);
    for (const id of this.terrain) { const [q, s] = id.split(',').map(Number), p = hexAt(q, s); k.tube([[-9, HEX * 1.18, HEX * 1.18], [-4, HEX * 0.98, HEX * 0.98], [-1.2, HEX * 1.02, HEX * 1.02], [-0.45, HEX * 0.97, HEX * 0.97]], { color: ['#b85a32', '#a84f2c', '#c46a3c'][Math.floor(r() * 3)], at: [p.x, 0, p.z], rot: [0, Math.PI / 6, 0] }, 6, false); k.tube([[-0.55, HEX * 0.99, HEX * 0.99], [-0.12, HEX * 0.99, HEX * 0.99], [-0.02, HEX * 0.965, HEX * 0.965]], { color: ['#d9824a', '#e08d52', '#cf7844'][Math.floor(r() * 3)], gloss: 0.15, at: [p.x, 0, p.z], rot: [0, Math.PI / 6, 0] }, 6, false); if (r() < 0.6) for (let i = 0; i < 3; i++) { const a = r() * 6.28, R = 4.6 + r(); k.geo(new THREE.IcosahedronGeometry(0.2 + r() * 0.35, 0), { color: '#a85a34', at: [p.x + Math.cos(a) * R, 0, p.z + Math.sin(a) * R] }, true); } }
    for (let i = 0; i < 46; i++) { const a = i * 2.4 + r(), R = 58 + r() * 90, h = 8 + r() * 26, w = 6 + r() * 11; k.tube([[-9, w * 1.4, w * 1.3], [h * 0.3 - 4, w, w * 0.9], [h * 0.45 - 4, w * 1.08, w], [h * 0.9 - 4, w * 0.8, w * 0.75], [h - 4, w * 0.68, w * 0.6]], { color: ['#c4683a', '#a8522e', '#d98a4e'][i % 3], at: [Math.cos(a) * R, 0, Math.sin(a) * R], rot: [0, i, 0] }, 9, false); }
    const m = new THREE.Mesh(k.build(), inkMaterial(true, 0.05)); m.receiveShadow = m.castShadow = true; this.tiles.add(m);
  }

  /** Rebuilds only what changed. */
  private sync(now: number) {
    const seen = new Set<number>();
    for (const b of this.s.buildings) {
      seen.add(b.id); const sign = `${b.level}|${b.q},${b.r}|${JSON.stringify(b.guards)}`; let v = this.views.get(b.id);
      if (!v || v.sign !== sign) { if (v) this.drop(v); const p = hexAt(b.q, b.r), group = new THREE.Group(); group.position.set(p.x, 0, p.z); group.add(buildingMesh(b.type, b.level)); const guards: Rig[] = []; for (const role of GUARD_ROLES) for (let i = 0; i < Math.min(2, b.guards[role] ?? 0); i++) { const g = new Rig(role as Role), a = guards.length * 0.55 + 0.6, k = 1.25 / figureHeight(role as Role) * 1.35; g.setWeapon(role === 'Sniper' ? 'LightRifle_Mk1' : 'BalancedSMG_Mk1'); g.root.position.set(Math.cos(a) * 4.5, 0, Math.sin(a) * 4.5); g.root.rotation.y = -a + H; g.root.scale.setScalar(k); group.add(g.root); guards.push(g); } this.scene.add(group); v = { b, sign, group, ready: null, guards }; this.views.set(b.id, v); }
      const have = stored(b, now) >= 20; if (have !== !!v.ready) { if (v.ready) { v.group.remove(v.ready); v.ready = null; } else { const k = new Kit(); k.geo(new THREE.OctahedronGeometry(0.75), { color: THEMES[b.type].accent, glow: 1.5 }, true); v.ready = new THREE.Mesh(k.build(), inkMaterial(false)); v.group.add(v.ready); } }
      if (v.ready) { v.ready.position.y = 7.4 + Math.sin(this.time * 2.5 + b.id) * 0.25; v.ready.rotation.y = this.time * 1.6; } for (const g of v.guards) g.update({ ...REST, dt: 1 / 60 }); v.group.visible = this.ghost?.id !== b.id;
      const up = this.s.jobs.build?.target === String(b.id); if (up && Math.random() < 0.12) { const p = hexAt(b.q, b.r), a = Math.random() * 6.28; this.fx.spark(new THREE.Vector3(p.x + Math.cos(a) * 2.6, 1.5 + Math.random() * 3, p.z + Math.sin(a) * 2.6), '#ffd23c'); }
    }
    for (const [id, v] of this.views) if (!seen.has(id)) { this.drop(v); this.views.delete(id); }
    const sign = this.s.buildings.map(b => `${b.id}${b.q},${b.r},${b.rot}`).join() + (this.ghost?.id ?? ''); if (sign === this.bridgeSign) return; this.bridgeSign = sign; this.bridges.clear(); const k = new Kit(), list = this.s.buildings.filter(b => b.id !== this.ghost?.id);
    for (const b of list) { const p = hexAt(b.q, b.r); for (const side of gatesOf(b)) { const n = sideDir(side), linked = links(b, list).some(l => l.side === side), a = -side * Math.PI / 3; k.box(1.1, 1.3, 2, { color: linked ? WHITE : '#59627a', at: [p.x + n.x * 3.6, 0.65, p.z + n.z * 3.6], rot: [0, a, 0] }, 0.2, 0.85); k.box(0.15, 0.75, 1.2, { color: linked ? '#3dff8a' : '#ff5a3c', glow: linked ? 1.2 : 0.7, at: [p.x + n.x * 4.13, 0.55, p.z + n.z * 4.13], rot: [0, a, 0] }, 0.05); if (linked) { k.box(2.8, 0.4, 1.7, { color: STEEL, at: [p.x + n.x * 5.2, -0.05, p.z + n.z * 5.2], rot: [0, a, 0] }, 0.1); for (const s of [-1, 1]) k.box(2.8, 0.14, 0.14, { color: YELLOW, at: [p.x + n.x * 5.2 - n.z * s * 0.85, 0.42, p.z + n.z * 5.2 + n.x * s * 0.85], rot: [0, a, 0] }, 0.04); } } }
    if (!k.empty) { const m = new THREE.Mesh(k.build(), inkMaterial(true, 0.16)); m.castShadow = m.receiveShadow = true; this.bridges.add(m); }
  }
  private drop(v: View) { this.scene.remove(v.group); for (const g of v.guards) g.dispose(); }

  /* ---------- placing ---------- */
  place(type: BuildingType, level: number, id = -1, rot = 0) { this.stopPlacing(); const mesh = buildingMesh(type, level), gates = new THREE.Group(); this.ghost = { type, level, rot, id, mesh, gates }; this.scene.add(mesh, gates); this.bridgeSign = ''; this.hoverGhost(); }
  stopPlacing() { if (!this.ghost) return; this.scene.remove(this.ghost.mesh, this.ghost.gates); this.ghost = null; this.grid.clear(); this.bridgeSign = ''; }
  get placing() { return !!this.ghost; }
  rotateGhost(d: number) { if (this.ghost) { this.ghost.rot = (this.ghost.rot + d + 6) % 6; this.hoverGhost(); } }
  get ghostSpot() { const g = this.ghost; if (!g || !this.hover) return null; const [q, r] = this.hover.split(',').map(Number); return { q, r, rot: g.rot, id: g.id, type: g.type, ok: this.ok(q, r, g.rot) }; }
  private ok(q: number, r: number, rot: number) { const g = this.ghost!; return fits(this.s.buildings, { id: g.id, type: g.type, q, r, rot }, this.terrain) && !this.s.buildings.some(b => b.q === q && b.r === r && b.id !== g.id); }
  private hoverGhost() {
    const g = this.ghost; if (!g) return; this.grid.clear(); g.gates.clear(); const taken = new Set(this.s.buildings.filter(b => b.id !== g.id).map(b => key(b.q, b.r)));
    for (const id of this.terrain) { if (taken.has(id)) continue; const [q, r] = id.split(',').map(Number), can = [0, 1, 2, 3, 4, 5].some(rot => this.ok(q, r, rot)), p = hexAt(q, r), k = new Kit(); k.cyl(HEX * 0.86, 0.12, { color: can ? '#3dff8a' : '#ff5a3c', glow: can ? 0.75 : 0.3, rot: [0, Math.PI / 6, 0] }, 6); k.cyl(HEX * 0.78, 0.14, { color: can ? '#2c7a56' : '#8a4a34', rot: [0, Math.PI / 6, 0] }, 6); const m = new THREE.Mesh(k.build(), inkWorld()); m.position.set(p.x, 0.02, p.z); this.grid.add(m); }
    const h = this.hover?.split(',').map(Number) ?? [0, 0], p = hexAt(h[0], h[1]); g.mesh.position.set(p.x, 0.5, p.z); const k = new Kit(); for (const side of gatesOf({ type: g.type, rot: g.rot })) { const n = sideDir(side), to = this.s.buildings.find(b => b.id !== g.id && b.q === h[0] + DIRS[side][0] && b.r === h[1] + DIRS[side][1]), good = !!to && gatesOf(to).includes((side + 3) % 6); k.box(1.4, 1.6, 2.1, { color: good ? '#3dff8a' : '#ff4a3c', glow: 1.1, at: [p.x + n.x * 4, 1.2, p.z + n.z * 4], rot: [0, -side * Math.PI / 3, 0] }, 0.25); } const m = new THREE.Mesh(k.build(), inkWorld()); g.gates.add(m);
  }

  /* ---------- camera ---------- */
  hexUnder(mx: number, my: number): string | null {
    this.ray.setFromCamera(new THREE.Vector2(mx / innerWidth * 2 - 1, 1 - my / innerHeight * 2), this.camera);
    if (!this.ghost) for (const v of this.views.values()) if (this.ray.intersectObject(v.group.children[0], false).length) return key(v.b.q, v.b.r);
    const p = new THREE.Vector3(); if (!this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null; let best = null as string | null, d = HEX; for (const id of this.terrain) { const [q, r] = id.split(',').map(Number), h = hexAt(q, r), l = Math.hypot(h.x - p.x, h.z - p.z); if (l < d) { d = l; best = id; } } return best;
  }
  pointer(mx: number, my: number) { const h = this.hexUnder(mx, my); if (h && h !== this.hover) { this.hover = h; const g = this.ghost; if (g) { const [q, r] = h.split(',').map(Number); g.rot = autoRotate(this.s.buildings, { id: g.id, type: g.type, q, r, rot: g.rot }, this.terrain) ?? g.rot; } this.hoverGhost(); } else if (!this.ghost) this.hover = h; return this.at(h); }
  at(h: string | null) { return h ? this.s.buildings.find(b => key(b.q, b.r) === h) ?? null : null; }
  pan(dx: number, dy: number) { const k = this.zoom * 0.0011; this.want.x = THREE.MathUtils.clamp(this.want.x - dx * k, -36, 36); this.want.z = THREE.MathUtils.clamp(this.want.z - dy * k * 1.35, -34, 34); }
  zoomBy(d: number) { this.wantZoom = THREE.MathUtils.clamp(this.wantZoom + d * 4, 24, 72); }
  look(b: Building) { const p = hexAt(b.q, b.r); this.want.set(p.x, 0, p.z); this.wantZoom = Math.min(this.wantZoom, 34); }
  screen(b: Building) { const p = hexAt(b.q, b.r), v = new THREE.Vector3(p.x, 0, p.z + 5).project(this.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }
  celebrate(b: Building) { const p = hexAt(b.q, b.r); this.fx.shell({ x: p.x, y: 1, z: p.z }, 1, 7, 0.7, '#ffb000', 2); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28; this.fx.add({ at: { x: p.x, y: 2, z: p.z }, vel: { x: Math.cos(a) * 7, y: 7 + Math.random() * 4, z: Math.sin(a) * 7 }, g: 14, size: 0.22, end: 0.08, life: 1.1, sprite: 'shard', color: ['#ffb000', '#45d8ff', '#ffffff'][i % 3], glow: 1.4, spin: 8 }); } }

  frame(dt: number, now: number) {
    this.time += dt; this.sync(now); const k = 1 - Math.exp(-dt * 7); this.target.lerp(this.want, k); this.zoom += (this.wantZoom - this.zoom) * k; const c = this.camera, off = this.focusX * this.zoom * 0.27; c.position.set(this.target.x + off, this.zoom * 0.76, this.target.z + this.zoom * 0.66); c.lookAt(this.target.x + off, 0, this.target.z);
    if ((this.smoke -= dt) < 0) { this.smoke = 0.5; for (const b of this.s.buildings) if (b.type === 'forge' || b.type === 'chem') { const p = hexAt(b.q, b.r); this.fx.add({ at: { x: p.x, y: 5, z: p.z }, vel: { x: 0.5 + Math.random() * 0.5, y: 1.7, z: Math.random() - 0.5 }, size: 0.3, end: 1.0, life: 2, sprite: 'puff', color: b.type === 'forge' ? '#d8a88a' : '#b8e8a8', spin: 0.4 }); } }
    this.fx.update(dt); env.uEnvAccent.value.set('#ff9a3c'); env.uEnvLamp.value.set('#fff0d0'); env.uEnvSky.value.set('#7fb0ff'); env.uEnvGround.value.set('#b8602e'); const u = this.pipe.look.uniforms; u.uFog.value.set('#f0a878'); u.uFogNear.value = 55; u.uFogFar.value = 210; u.uFogMax.value = 0.9; u.uSkyTop.value.set('#5a7fd4'); u.uSkyLow.value.set('#ffc890'); this.pipe.render(this.scene, c, dt);
  }
  resize() { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }
}
