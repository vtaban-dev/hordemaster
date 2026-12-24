import * as THREE from 'three';
import { touch } from '../mobile';
import type { BossDef } from '../rules/bosses';
import type { BuildingType } from '../rules/data';
import { buildingMesh } from './buildings';
import { REST, Rig } from './characters';
import type { FactionId } from './factions';
import { env, inkMaterial } from './ink';
import { boat, type Climate, cloud, coast, LEVEL } from './coast';
import { Kit } from './kit';
import type { Pipeline } from './pipeline';
import { release } from './release';
import { clamp, ease, Ship } from './ship';

/** One place on the map. `id` is what the menu calls it: `home`, `n3` or `r1`. */
export interface Spot { id: string; land: FactionId; open: boolean; done: boolean; level: number; boss?: BossDef }
/** One honeycomb, points up and down. Every base fills a cell of its own; column and row of the comb -> the middle of the cell. */
const HEX = 5.7, SX = HEX * Math.sqrt(3), SZ = HEX * 1.5, cell = (i: number, j: number) => ({ x: (i + (j & 1) / 2) * SX, z: (j + 1) * SZ });
const road = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `n${from + i}`), ROAD = ['home', ...road(0, 24)];
/** Which of seven columns every place has, row by row from the front: the road runs there and back like a snake, away from home and up into the snow. The badlands of the rivals are the corner on the far left. */
const ROWS: [string, number][][] = [ROAD.slice(0, 7).map((id, i) => [id, i]), road(6, 11).map((id, i) => [id, 6 - i]), road(12, 17).map((id, i) => [id, i]), [['r0', 0], ...road(18, 22).map((id, i): [string, number] => [id, 6 - i])], [['r1', 0], ['r2', 1], ['n23', 3], ['n24', 5]]];
/** Columns are a cell and a half apart, so every other one sits a row further back. */
const CLIMATE = (id: string): Climate => ROAD.indexOf(id) >= 0 && ROAD.indexOf(id) < 7 ? 'sand' : id[0] === 'r' || +id.slice(1) > 17 ? 'snow' : 'grass';
const PLACE = new Map(ROWS.flatMap((row, r) => row.map(([id, c]): [string, { x: number; y: number; z: number }] => { return [id, { ...cell(Math.floor((c - 3) * 1.5), 4 - r * 2 - (c + 1) % 2), y: LEVEL[CLIMATE(id)] }]; })));
const HOUSE: Record<FactionId, BuildingType[]> = { miners: ['forge', 'junk', 'silo'], mecha: ['workshop', 'armory', 'junk'], plasma: ['lab', 'chem'], house: ['silo', 'workshop', 'chem'], rival: ['mutantlab', 'armory', 'forge'], home: ['hq'] };
/** The camera looks down at this slope. */
const DOWN = new THREE.Vector3(0, 0.8, 0.6);

/** The region as a model on a table: every base on its own ground, the road between them, and our ship over the one that is picked. */
export class Atlas {
  private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(24, 1, 1, 600); private homes = new THREE.Group(); private road = new THREE.Group(); private sign = ''; private t = 0; private ship = new Ship(); private ring: THREE.Mesh; private host: Rig | null = null; private hosted = ''; private pop = 0; private clouds: THREE.Mesh[] = []; private boat!: THREE.Mesh; private ground: (x: number, z: number) => number;
  private at = new THREE.Vector3(); private speed = new THREE.Vector3(); private to = new THREE.Vector3(); private picked = ''; private fitted = ''; private d = 90; private mid = new THREE.Vector3(); private lean = new THREE.Vector3(); private ox = 0; private oy = 0; private v = new THREE.Vector3(); private yaw = Math.PI;
  constructor(private pipe: Pipeline) {
    const sun = new THREE.DirectionalLight('#fff4dc', 2.7); sun.position.set(-34, 52, 22); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -84, right: 84, top: 72, bottom: -72, near: 5, far: 200 }); sun.shadow.normalBias = 0.12;
    const k = new Kit(); k.tube([[0, 5.8, 5.8], [0.35, 5.8, 5.8], [0.35, 4.9, 4.9], [0, 4.9, 4.9]], { color: '#ffc02e', glow: 1.7, rot: [0, Math.PI / 6, 0] }, 6, false); this.ring = new THREE.Mesh(k.build(), inkMaterial(false));
    this.ship.group.scale.setScalar(0.5); this.scene.add(sun, new THREE.HemisphereLight('#e6f2ff', '#bcd8f0', 2.25), this.homes, this.road, this.ring, this.ship.group); this.ground = this.land();
  }
  /** The continent, the sea around it, a boat in the bay and a few clouds going by. */
  private land() {
    const ids = [...PLACE.keys()], { land, sea, ground } = coast(ids.map(id => ({ climate: CLIMATE(id), at: PLACE.get(id)! })), ROAD.slice(1).map((id, i) => [ids.indexOf(ROAD[i]), ids.indexOf(id)]));
    const put = (g: THREE.BufferGeometry, cast = true) => { const m = new THREE.Mesh(g, inkMaterial(true, 0.05)); m.receiveShadow = true; m.castShadow = cast; this.scene.add(m); return m; };
    put(land); put(sea, false); const k = new Kit(); for (const p of PLACE.values()) k.tube([[-0.5, 5.05, 5.05], [0.3, 5.05, 5.05], [0.45, 4.9, 4.9], [0.45, 4.2, 4.2]], { color: '#f6f8fd', gloss: 0.3, at: [p.x, p.y, p.z], rot: [0, Math.PI / 6, 0] }, 6, false); put(k.build());
    for (const [i, [x, y, z, s]] of [[-66, 13, 22, 1], [66, 12, 6, 0.8], [70, 14, 52, 1.2]].entries()) { const m = put(cloud(i + 5)); m.position.set(x, y, z); m.scale.setScalar(s); m.userData.x = x; this.clouds.push(m); }
    this.boat = put(boat()); return ground;
  }
  /** Puts the bases up again when one of them has fallen or opened. */
  set(spots: Spot[], pick: string) {
    const sign = spots.map(s => `${s.id}${s.open}${s.done}${s.level}${s.land}`).join(); if (sign !== this.sign) {
      this.sign = sign; for (const g of [this.homes, this.road]) { release(g); g.clear(); }
      for (const [i, s] of spots.entries()) { const p = PLACE.get(s.id)!, kinds = HOUSE[s.land], big = s.boss && !s.boss.champ, m = buildingMesh(big ? 'hq' : kinds[i % kinds.length], s.id === 'home' ? 6 : big ? 10 : clamp(s.level + 1, 1, 8)); m.position.set(p.x, p.y + 0.2, p.z); m.rotation.y = i * Math.PI / 3; m.scale.setScalar(big ? 1.08 : 1); if (!s.open) (m.material as THREE.MeshToonMaterial).color.set('#dde2f0'); this.homes.add(m);
        if (s.done || s.id === 'home') { const k = new Kit(); k.pipe([-3.6, 0.8, 2], [-3.6, 9.5, 2], 0.16, { color: '#c3cde0' }); k.box(3.4, 2, 0.14, { color: '#ffb000', at: [-1.8, 8.3, 2], rot: [0, 0.2, 0] }, 0.05); k.box(1.2, 1.1, 0.2, { color: '#1a2034', at: [-1.8, 8.3, 2], rot: [0, 0.2, 0.78] }, 0.05); const f = new THREE.Mesh(k.build(), inkMaterial(true)); f.position.set(p.x, p.y, p.z); f.castShadow = true; this.homes.add(f); } }
      const lit = new Kit(), dull = new Kit(); for (let i = 1; i < ROAD.length; i++) { const a = PLACE.get(ROAD[i - 1])!, b = PLACE.get(ROAD[i])!, l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.floor((l - 10.8) / 1.85), k = spots.find(s => s.id === ROAD[i])?.open ? lit : dull; for (let j = 0; j <= n; j++) { const u = (5.4 + (l - 10.8) * (n ? j / n : 0.5)) / l, x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u; k.box(1.3, 0.4, 1, { color: k === lit ? '#ffc02e' : '#f2f5fb', glow: k === lit ? 0.7 : 0, gloss: 0.1, at: [x, this.ground(x, z) + 0.2, z], rot: [0, -Math.atan2(b.z - a.z, b.x - a.x), 0] }, 0.1); } }
      for (const k of [lit, dull]) if (!k.empty) { const m = new THREE.Mesh(k.build(), inkMaterial(true)); m.castShadow = m.receiveShadow = true; this.road.add(m); }
    }
    if (pick === this.picked) return; const p = PLACE.get(pick)!, first = !this.picked; this.picked = pick; if (first) this.at.set(PLACE.get('home')!.x, 9, PLACE.get('home')!.z); this.to.set(p.x - 5.5, p.y + 8.5, p.z + 1); this.ring.position.set(p.x, p.y + 0.35, p.z); this.pop = 0;
    const s = spots.find(x => x.id === pick), who = s?.boss?.name ?? ''; if (who !== this.hosted) { if (this.host) { this.scene.remove(this.host.root); this.host.dispose(); this.host = null; } this.hosted = who; if (s?.boss) { this.host = new Rig(s.boss.body, undefined, s.boss); this.host.root.scale.multiplyScalar(s.boss.champ ? 2.3 : 1.9); this.scene.add(this.host.root); } }
    if (this.host) { this.host.root.position.set(p.x + 3.6, p.y + 0.6, p.z + 3.6); this.host.root.userData.k ??= this.host.root.scale.x; }
  }
  /** Finds the distance from which every base fits the free part of the screen. */
  private fit(right: number, top: number) {
    const key = [innerWidth, innerHeight, right, top].join(); if (key === this.fitted) return; this.fitted = key; const c = this.cam, W = innerWidth, H = innerHeight, side = touch ? 34 : 38, foot = touch ? 30 : 40; c.aspect = W / H; c.clearViewOffset(); c.updateProjectionMatrix();
    for (this.d = 60; this.d < 260; this.d += 2) {
      let x0 = 9e9, x1 = -9e9, y0 = 9e9, y1 = -9e9; c.position.copy(DOWN).multiplyScalar(this.d); c.lookAt(0, 0, 0); c.updateMatrixWorld();
      for (const p of PLACE.values()) for (const [dx, y, dz] of [[-6, 0, 0], [6, 0, 0], [0, 8.5, -1], [0, 0, 6]]) { this.v.set(p.x + dx, p.y + y, p.z + dz).project(c); const x = (this.v.x + 1) / 2 * W, q = (1 - this.v.y) / 2 * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, q); y1 = Math.max(y1, q); }
      if (x1 - x0 < right - side * 2 && y1 - y0 < H - top - foot) { this.ox = (x0 + x1) / 2 - right / 2; this.oy = (y0 + y1) / 2 - (top + (H - foot - top) / 2); break; }
    }
  }
  /** The part of the whole map that is in the picture: `k` times as large, its corner at x, y. `wish` is where it is heading. */
  private view = { k: 1, x: 0, y: 0 }; private wish = { k: 1, x: 0, y: 0 }; private room = 1;
  /** The map opens near the picked base, large enough to read; the whole of it is one press away. */ private coming = true;
  open() { this.view = { k: 1, x: 0, y: 0 }; this.wish = { ...this.view }; this.coming = true; }
  /** The whole map, or back to the picked base. */
  swap() { if (this.wish.k > 1.2) this.wish = { k: 1, x: 0, y: 0 }; else this.coming = true; }
  /** Heads for the picked base in the middle of what the poster and the title leave free. */
  private near(right: number, top: number) { this.coming = false; const p = PLACE.get(this.picked)!, w = this.view, k = touch ? 1.9 : 1.6; this.v.set(p.x, p.y + 2, p.z).project(this.cam); const x = w.x + (this.v.x + 1) / 2 * innerWidth / w.k, y = w.y + (1 - this.v.y) / 2 * innerHeight / w.k; this.wish = { k, x: x - right / 2 / k, y: y - (top + innerHeight) / 2 / k }; this.keep(false); }
  /** Makes everything `by` times larger around a point of the screen, up to four times the whole map. */
  get zoom() { return this.wish.k; }
  zoomAt(px: number, py: number, by: number, now = false) { const w = this.wish, k = clamp(w.k * by, 1, 4); w.x += px / w.k - px / k; w.y += py / w.k - py / k; w.k = k; this.keep(now); }
  pan(dx: number, dy: number) { this.wish.x -= dx / this.wish.k; this.wish.y -= dy / this.wish.k; this.keep(true); }
  /** Never past the edge of the whole map. */
  private keep(now: boolean) { const w = this.wish; w.x = clamp(w.x, 0, this.room * (1 - 1 / w.k)); w.y = clamp(w.y, 0, innerHeight * (1 - 1 / w.k)); if (now) Object.assign(this.view, w); }
  /** `right` is where the poster begins, `top` where the title ends. */
  frame(dt: number, right: number, top: number) {
    this.fit(right, top); this.t += dt; const c = this.cam, p = PLACE.get(this.picked)!, g = this.ship.group, k = 1 - Math.exp(-dt * 4);
    this.lean.set(p.x * 0.07, 0, p.z * 0.07); this.mid.lerp(this.lean, k); c.position.copy(DOWN).multiplyScalar(this.d * 0.985).add(this.mid); c.lookAt(this.mid); { this.room = right; const w = this.view, to = this.wish, q = 1 - Math.exp(-dt * 14); w.k += (to.k - w.k) * q; w.x += (to.x - w.x) * q; w.y += (to.y - w.y) * q; c.setViewOffset(innerWidth, innerHeight, this.ox + w.x, this.oy + w.y, innerWidth / w.k, innerHeight / w.k); } c.updateMatrixWorld(); if (this.coming) this.near(right, top);
    // the ship swings its nose round first and only then picks up speed; a new target on the way just bends its path
    { const at = this.at, sp = this.speed, dx = this.to.x - at.x, dz = this.to.z - at.z, far = Math.hypot(dx, dz), want = far > 2 ? Math.atan2(dz, -dx) : this.yaw, turn = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += turn * (1 - Math.exp(-dt * 9)); const face = far > 2 ? ease(0.2, 0.9, Math.cos(turn)) : 1, W = 4.4;
      this.v.copy(this.to).sub(at).multiplyScalar(W * W * face); this.v.y = (this.to.y + Math.min(4, far * 0.25) - at.y) * W * W; sp.addScaledVector(this.v.addScaledVector(sp, -2 * W), dt); at.addScaledVector(sp, dt); this.ship.hover(this.v.copy(at).setY(at.y + Math.sin(this.t * 1.7) * 0.4), this.yaw, clamp(turn, -0.6, 0.6), this.t); g.scale.setScalar(0.5); }
    for (const [i, m] of this.clouds.entries()) m.position.x = m.userData.x + Math.sin(this.t * 0.05 + i * 2) * 5;
    { const a = this.t * 0.22; this.boat.position.set(-14.8 + Math.cos(a) * 4.6, Math.sin(this.t * 2) * 0.08, 53 + Math.sin(a) * 1.8); this.boat.rotation.y = Math.atan2(-Math.cos(a) * 1.8, -Math.sin(a) * 4.6); }
    this.pop += dt; this.ring.scale.setScalar(1 + Math.sin(this.t * 3.5) * 0.03 + 0.5 * Math.exp(-this.pop * 8)); if (this.host) { const s = clamp(this.pop / 0.28, 0, 1), r = this.host.root; r.scale.setScalar(r.userData.k * (s < 1 ? s * (1.7 - 0.7 * s) : 1)); r.rotation.y = 0.35; this.host.update({ ...REST, throwing: this.pop > 0.3 && this.pop < 1.5 ? 0.5 + Math.sin((this.pop - 0.3) * 5.2) * 0.5 : 0, dt }); }
    env.uEnvAccent.value.set('#ff9a3c'); env.uEnvLamp.value.set('#fff0d0'); env.uEnvSky.value.set('#b8dcff'); env.uEnvGround.value.set('#9cc4e0'); const q = this.pipe.look.uniforms; q.uFog.value.set('#a8e0fa'); q.uFogNear.value = this.d * 1.12; q.uFogFar.value = this.d * 1.9; q.uFine.value = 0; q.uAiry.value = 1; q.uFogMax.value = 0.75; q.uSkyTop.value.set('#5a7fd4'); q.uSkyLow.value.set('#e8b0a0'); this.pipe.render(this.scene, c, dt);
  }
  /** The base whose ground or building is under a point of the screen. */
  under(px: number, py: number) {
    let best = '', near = 1; const on = (x: number, y: number, z: number) => { this.v.set(x, y, z).project(this.cam); return { x: (this.v.x + 1) / 2 * innerWidth, y: (1 - this.v.y) / 2 * innerHeight }; };
    for (const [id, p] of PLACE) { const foot = on(p.x, p.y, p.z + 4.5), top = on(p.x, p.y + 6, p.z - 2), side = on(p.x + 6, p.y, p.z), wide = Math.max(26, side.x - on(p.x, p.y, p.z).x), high = Math.max(26, (foot.y - top.y) / 2), d = Math.hypot((px - foot.x) / wide, (py - (foot.y + top.y) / 2) / high); if (d < near) { near = d; best = id; } }
    return best;
  }
  /** The near edge of a base on the screen: its name goes there. */
  spot(id: string) { const p = PLACE.get(id)!; this.v.set(p.x, p.y, p.z + 5.2).project(this.cam); return { x: (this.v.x + 1) / 2 * innerWidth, y: (1 - this.v.y) / 2 * innerHeight }; }
}
