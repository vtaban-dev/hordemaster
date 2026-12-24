import * as THREE from 'three';
import { touch } from '../mobile';
import { GUARD_ROLES, type BuildingType } from '../rules/data';
import { stored, terrainOf, type Building, type GameState } from '../rules/economy';
import { autoRotate, DIRS, fits, gatesOf, key, links } from '../rules/layout';
import { buildingMesh } from './buildings';
import { figureHeight, REST, Rig } from './characters';
import { boat, cloud, island } from './coast';
import { Fx } from './fx';
import { env, inkMaterial } from './ink';
import { Kit } from './kit';
import type { Pipeline } from './pipeline';
import { release } from './release';
import { inkWorld, sideDir, THEMES } from './rooms';

const SP = 11, HEX = SP / Math.sqrt(3), H = Math.PI / 2;
export const hexAt = (q: number, r: number) => ({ x: SP * (q + r / 2), z: SP * r * Math.sqrt(3) / 2 });
const WHITE = '#c3cde0', STEEL = '#76829d', YELLOW = '#ffb000';

/** The white rim that sets a building off from the grass. */
function plinth() { const k = new Kit(); k.tube([[-0.1, 4.95, 4.95], [0.08, 4.95, 4.95], [0.14, 4.88, 4.88]], { color: '#f6f8fd', gloss: 0.3, rot: [0, Math.PI / 6, 0] }, 6, false); const m = new THREE.Mesh(k.build(), inkMaterial(true)); m.receiveShadow = true; return m; }

interface View { b: Building; sign: string; group: THREE.Group; ready: THREE.Mesh | null; guards: Rig[] }
/** The home base: an island in a bright sea, seen from above. */
export class BaseScene {
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 1, 600); private views = new Map<number, View>(); private fx = new Fx(); private terrain: Set<string>; private tiles = new THREE.Group(); private boat!: THREE.Mesh; private grid = new THREE.Group(); private target = new THREE.Vector3(); private want = new THREE.Vector3(); private zoom = 46; private wantZoom = 46; private hover: string | null = null; private ghost: { type: BuildingType; level: number; rot: number; id: number; mesh: THREE.Mesh; gates: THREE.Group } | null = null; private time = 0; private bridges = new THREE.Group(); private bridgeSign = ''; private ray = new THREE.Raycaster(); private smoke = 0; focusX = 0;
  constructor(private s: GameState, private pipe: Pipeline) {
    this.terrain = terrainOf(s); const sun = new THREE.DirectionalLight('#fff4dc', 2.7); sun.position.set(-32, 46, 26); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 56, bottom: -56, near: 5, far: 170 }); sun.shadow.normalBias = 0.12;
    this.scene.add(sun, new THREE.HemisphereLight('#e6f2ff', '#bcd8f0', 2.25), this.tiles, this.grid, this.bridges, this.fx.group); this.landscape(); this.showAll();
  }
  /** Starts with the whole base in the picture, between the bars at the top and the bottom. */
  private showAll() {
    const at = this.s.buildings.map(b => hexAt(b.q, b.r)), xs = at.map(p => p.x), zs = at.map(p => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    this.zoom = this.wantZoom = THREE.MathUtils.clamp(Math.max((z1 - z0 + 13) / (touch ? 0.5 : 0.54), (x1 - x0 + 14) / (0.6 * this.camera.aspect)), 46, 70);
    this.target.set((x0 + x1) / 2, 0, (z0 + z1) / 2 + this.zoom * (touch ? 0.05 : 0.035)); this.want.copy(this.target);
  }
  private landscape() {
    const { land, sea } = island(this.s.seed, [...this.terrain].map(id => { const [q, r] = id.split(',').map(Number); return hexAt(q, r); }), SP), put = (g: THREE.BufferGeometry, cast = true) => { const m = new THREE.Mesh(g, inkMaterial(true, 0.05)); m.receiveShadow = true; m.castShadow = cast; this.tiles.add(m); return m; };
    put(land); put(sea, false); this.boat = put(boat()); for (const [i, [x, z]] of [[-62, -20], [58, -34], [66, 24], [-50, 46]].entries()) { const m = put(cloud(i + 5)); m.position.set(x, 12, z); m.scale.setScalar(1.3); }
  }

  /** Rebuilds only what changed. */
  private sync(dt: number, now: number) {
    const seen = new Set<number>();
    for (const b of this.s.buildings) {
      seen.add(b.id); const sign = `${b.level}|${b.q},${b.r}|${JSON.stringify(b.guards)}`; let v = this.views.get(b.id);
      if (!v || v.sign !== sign) { if (v) this.drop(v); const p = hexAt(b.q, b.r), group = new THREE.Group(); group.position.set(p.x, 0, p.z); group.add(buildingMesh(b.type, b.level), plinth()); const guards: Rig[] = []; for (const role of GUARD_ROLES) for (let i = 0; i < Math.min(2, b.guards[role] ?? 0); i++) { const g = new Rig(role), a = guards.length * 0.55 + 0.6, k = 1.25 / figureHeight(role) * 1.35; g.setWeapon(role === 'Sniper' ? 'LightRifle_Mk1' : 'BalancedSMG_Mk1'); g.root.position.set(Math.cos(a) * 4.5, 0.12, Math.sin(a) * 4.5); g.root.rotation.y = -a + H; g.root.scale.setScalar(k); group.add(g.root); guards.push(g); } this.scene.add(group); v = { b, sign, group, ready: null, guards }; this.views.set(b.id, v); }
      const have = stored(b, now) >= 20; if (have !== !!v.ready) { if (v.ready) { v.group.remove(v.ready); v.ready = null; } else { const k = new Kit(); k.geo(new THREE.OctahedronGeometry(0.75), { color: THEMES[b.type].accent, glow: 1.5 }, true); v.ready = new THREE.Mesh(k.build(), inkMaterial(false)); v.group.add(v.ready); } }
      if (v.ready) { v.ready.position.y = 8.3 + Math.sin(this.time * 2.5 + b.id) * 0.25; v.ready.rotation.y = this.time * 1.6; } for (const g of v.guards) g.update({ ...REST, dt }); v.group.visible = this.ghost?.id !== b.id;
      const up = this.s.jobs.build?.target === String(b.id); if (up && Math.random() < 0.12) { const p = hexAt(b.q, b.r), a = Math.random() * 6.28; this.fx.spark(new THREE.Vector3(p.x + Math.cos(a) * 2.6, 1.5 + Math.random() * 3, p.z + Math.sin(a) * 2.6), '#ffd23c'); }
    }
    for (const [id, v] of this.views) if (!seen.has(id)) { this.drop(v); this.views.delete(id); }
    const sign = this.s.buildings.map(b => `${b.id}${b.q},${b.r},${b.rot}`).join() + (this.ghost?.id ?? ''); if (sign === this.bridgeSign) return; this.bridgeSign = sign; release(this.bridges); this.bridges.clear(); const k = new Kit(), list = this.s.buildings.filter(b => b.id !== this.ghost?.id);
    for (const b of list) { const p = hexAt(b.q, b.r); for (const side of gatesOf(b)) { const n = sideDir(side), linked = links(b, list).some(l => l.side === side), a = -side * Math.PI / 3; k.box(1.1, 1.3, 2, { color: linked ? WHITE : '#59627a', at: [p.x + n.x * 3.6, 0.65, p.z + n.z * 3.6], rot: [0, a, 0] }, 0.2, 0.85); k.box(0.15, 0.75, 1.2, { color: linked ? '#3dff8a' : '#ff5a3c', glow: linked ? 1.2 : 0.7, at: [p.x + n.x * 4.13, 0.55, p.z + n.z * 4.13], rot: [0, a, 0] }, 0.05); if (linked) { k.box(2.8, 0.4, 1.7, { color: STEEL, at: [p.x + n.x * 5.2, -0.05, p.z + n.z * 5.2], rot: [0, a, 0] }, 0.1); for (const s of [-1, 1]) k.box(2.8, 0.14, 0.14, { color: YELLOW, at: [p.x + n.x * 5.2 - n.z * s * 0.85, 0.42, p.z + n.z * 5.2 + n.x * s * 0.85], rot: [0, a, 0] }, 0.04); } } }
    if (!k.empty) { const m = new THREE.Mesh(k.build(), inkMaterial(true, 0.16)); m.castShadow = m.receiveShadow = true; this.bridges.add(m); }
  }
  private drop(v: View) { this.scene.remove(v.group); release(v.group); for (const g of v.guards) g.dispose(); }

  /* ---------- placing ---------- */
  place(type: BuildingType, level: number, id = -1, rot = 0) { this.stopPlacing(); const mesh = buildingMesh(type, level), gates = new THREE.Group(); this.ghost = { type, level, rot, id, mesh, gates }; this.scene.add(mesh, gates); this.bridgeSign = ''; this.hoverGhost(); }
  stopPlacing() { if (!this.ghost) return; this.scene.remove(this.ghost.mesh, this.ghost.gates); this.ghost = null; this.grid.clear(); this.bridgeSign = ''; }
  /** Puts the building where it fits, as near to the middle of the picture as it can, turned the right way: a finger only has to say yes. */
  settle() {
    const g = this.ghost!, near = [...this.terrain].map(id => { const [q, r] = id.split(',').map(Number), p = hexAt(q, r); return { q, r, d: Math.hypot(p.x - this.target.x, p.z - this.target.z) }; }).sort((a, b) => a.d - b.d);
    for (const { q, r } of near) { const rot = [0, 1, 2, 3, 4, 5].map(i => (g.rot + i) % 6).find(x => this.ok(q, r, x)); if (rot === undefined) continue; g.rot = rot; this.hover = key(q, r); if (touch) { const p = hexAt(q, r); this.want.set(p.x, 0, p.z); } break; }
    this.hoverGhost();
  }
  get placing() { return !!this.ghost; }
  rotateGhost(d: number) { if (this.ghost) { this.ghost.rot = (this.ghost.rot + d + 6) % 6; this.hoverGhost(); } }
  get ghostSpot() { const g = this.ghost; if (!g || !this.hover) return null; const [q, r] = this.hover.split(',').map(Number); return { q, r, rot: g.rot, id: g.id, type: g.type, ok: this.ok(q, r, g.rot) }; }
  private ok(q: number, r: number, rot: number) { const g = this.ghost!; return fits(this.s.buildings, { id: g.id, type: g.type, q, r, rot }, this.terrain) && !this.s.buildings.some(b => b.q === q && b.r === r && b.id !== g.id); }
  private hoverGhost() {
    const g = this.ghost; if (!g) return; release(this.grid); release(g.gates); this.grid.clear(); g.gates.clear(); const taken = new Set(this.s.buildings.filter(b => b.id !== g.id).map(b => key(b.q, b.r)));
    for (const id of this.terrain) { if (taken.has(id)) continue; const [q, r] = id.split(',').map(Number), can = [0, 1, 2, 3, 4, 5].some(rot => this.ok(q, r, rot)), p = hexAt(q, r), k = new Kit(); k.cyl(HEX * 0.86, 0.12, { color: can ? '#3dff8a' : '#ff5a3c', glow: can ? 0.75 : 0.3, rot: [0, Math.PI / 6, 0] }, 6); k.cyl(HEX * 0.78, 0.14, { color: can ? '#2c7a56' : '#8a4a34', rot: [0, Math.PI / 6, 0] }, 6); const m = new THREE.Mesh(k.build(), inkWorld()); m.position.set(p.x, 0.02, p.z); this.grid.add(m); }
    const h = this.hover?.split(',').map(Number) ?? [0, 0], p = hexAt(h[0], h[1]); g.mesh.position.set(p.x, 0.5, p.z); const k = new Kit(); for (const side of gatesOf({ type: g.type, rot: g.rot })) { const n = sideDir(side), to = this.s.buildings.find(b => b.id !== g.id && b.q === h[0] + DIRS[side][0] && b.r === h[1] + DIRS[side][1]), good = !!to && gatesOf(to).includes((side + 3) % 6); k.box(1.4, 1.6, 2.1, { color: good ? '#3dff8a' : '#ff4a3c', glow: 1.1, at: [p.x + n.x * 4, 1.2, p.z + n.z * 4], rot: [0, -side * Math.PI / 3, 0] }, 0.25); } const m = new THREE.Mesh(k.build(), inkWorld()); g.gates.add(m);
  }

  /* ---------- camera ---------- */
  hexUnder(mx: number, my: number): string | null {
    this.ray.setFromCamera(new THREE.Vector2(mx / innerWidth * 2 - 1, 1 - my / innerHeight * 2), this.camera);
    if (!this.ghost) for (const v of this.views.values()) if (this.ray.intersectObject(v.group.children[0], false).length) return key(v.b.q, v.b.r);
    const p = new THREE.Vector3(); if (!this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null; let best = null as string | null, d = HEX; for (const id of this.terrain) { const [q, r] = id.split(',').map(Number), h = hexAt(q, r), l = Math.hypot(h.x - p.x, h.z - p.z); if (l < d) { d = l; best = id; } } return best;
  }
  pointer(mx: number, my: number) { return this.point(this.hexUnder(mx, my)); }
  private point(h: string | null) { if (h && h !== this.hover) { this.hover = h; const g = this.ghost; if (g) { const [q, r] = h.split(',').map(Number); g.rot = autoRotate(this.s.buildings, { id: g.id, type: g.type, q, r, rot: g.rot }, this.terrain) ?? g.rot; } this.hoverGhost(); } else if (!this.ghost) this.hover = h; return this.at(h); }
  /** One step with the building in hand: to the next piece of ground that way. */
  nudge(x: number, z: number) {
    const [q, r] = this.hover?.split(',').map(Number) ?? [0, 0], from = hexAt(q, r); let best: string | null = null, least = Infinity;
    for (const id of this.terrain) { const [a, b] = id.split(',').map(Number), p = hexAt(a, b), dx = p.x - from.x, dz = p.z - from.z, l = Math.hypot(dx, dz), on = l && (dx * x + dz * z) / l; if (on > 0.45 && l / on ** 2 < least) { least = l / on ** 2; best = id; } }
    if (!best) return; this.point(best); const p = hexAt(...best.split(',').map(Number) as [number, number]); this.want.set(p.x, 0, p.z);
  }
  /** Brings a building into the picture without coming closer. */
  face(b: Building) { const p = hexAt(b.q, b.r); this.want.set(p.x, 0, p.z); }
  at(h: string | null) { return h ? this.s.buildings.find(b => key(b.q, b.r) === h) ?? null : null; }
  pan(dx: number, dy: number) { const k = this.zoom * 0.0011; this.want.x = THREE.MathUtils.clamp(this.want.x - dx * k, -36, 36); this.want.z = THREE.MathUtils.clamp(this.want.z - dy * k * 1.16, -34, 34); }
  zoomBy(d: number) { this.wantZoom = THREE.MathUtils.clamp(this.wantZoom + d * 4, 24, 72); }
  look(b: Building) { const p = hexAt(b.q, b.r); this.want.set(p.x, 0, p.z); this.wantZoom = Math.min(this.wantZoom, 34); }
  /** Where the sign of a building goes: the near corner of its plinth, with the size of things there. */
  signSpot(b: Building) { const p = hexAt(b.q, b.r), v = new THREE.Vector3(p.x, 0, p.z + 4.35).project(this.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, k: THREE.MathUtils.clamp(innerHeight / 17 / this.zoom, touch ? 0.66 : 0.68, 1.15) }; }
  screen(b: Building) { const p = hexAt(b.q, b.r), v = new THREE.Vector3(p.x, 0, p.z + 5).project(this.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }
  celebrate(b: Building) { const p = hexAt(b.q, b.r); this.fx.shell({ x: p.x, y: 1, z: p.z }, 1, 7, 0.7, '#ffb000', 2); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28; this.fx.add({ at: { x: p.x, y: 2, z: p.z }, vel: { x: Math.cos(a) * 7, y: 7 + Math.random() * 4, z: Math.sin(a) * 7 }, g: 14, size: 0.22, end: 0.08, life: 1.1, sprite: 'shard', color: ['#ffb000', '#45d8ff', '#ffffff'][i % 3], glow: 1.4, spin: 8 }); } }

  frame(dt: number, now: number) {
    this.time += dt; this.sync(dt, now); const k = 1 - Math.exp(-dt * 7); this.target.lerp(this.want, k); this.zoom += (this.wantZoom - this.zoom) * k; const c = this.camera, off = this.focusX * this.zoom * 0.27; c.position.set(this.target.x + off, this.zoom * 0.87, this.target.z + this.zoom * 0.52); c.lookAt(this.target.x + off, 0, this.target.z);
    if ((this.smoke -= dt) < 0) { this.smoke = 0.5; for (const b of this.s.buildings) if (b.type === 'forge' || b.type === 'chem') { const p = hexAt(b.q, b.r); this.fx.add({ at: { x: p.x, y: 6.3, z: p.z - 1 }, vel: { x: 0.5 + Math.random() * 0.5, y: 1.7, z: Math.random() - 0.5 }, size: 0.3, end: 1.0, life: 2, sprite: 'puff', color: b.type === 'forge' ? '#d8a88a' : '#b8e8a8', spin: 0.4 }); } }
    { const a = this.time * 0.05; this.boat.position.set(Math.cos(a) * 54, Math.sin(this.time * 2) * 0.08, Math.sin(a) * 54); this.boat.rotation.y = -a - H; }
    this.fx.update(dt); env.uEnvAccent.value.set('#ff9a3c'); env.uEnvLamp.value.set('#fff0d0'); env.uEnvSky.value.set('#b8dcff'); env.uEnvGround.value.set('#9cc4e0'); const u = this.pipe.look.uniforms; u.uFog.value.set('#a8e0fa'); u.uFogNear.value = 80; u.uFogFar.value = 230; u.uFine.value = 0; u.uAiry.value = 1; u.uFogMax.value = 0.75; u.uSkyTop.value.set('#5a7fd4'); u.uSkyLow.value.set('#ffc890'); this.pipe.render(this.scene, c, dt);
  }
  resize() { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }
}
