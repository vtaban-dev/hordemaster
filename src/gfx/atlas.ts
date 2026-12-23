import * as THREE from 'three';
import { touch } from '../mobile';
import type { BossDef } from '../rules/bosses';
import type { BuildingType } from '../rules/data';
import { rng } from '../rules/rng';
import { buildingMesh } from './buildings';
import { REST, Rig } from './characters';
import { FACTIONS, type FactionId } from './factions';
import { env, inkMaterial } from './ink';
import { Kit } from './kit';
import type { Pipeline } from './pipeline';
import { release } from './release';
import { clamp, ease, Ship } from './ship';

/** One place on the map. `id` is what the menu calls it: `home`, `n3` or `r1`. */
export interface Spot { id: string; land: FactionId; open: boolean; done: boolean; level: number; boss?: BossDef }
/** One honeycomb, points up and down. Every base fills a cell of its own; column and row of the comb -> the middle of the cell. */
const HEX = 5.7, SX = HEX * Math.sqrt(3), SZ = HEX * 1.5, cell = (i: number, j: number) => ({ x: (i + (j & 1) / 2) * SX, z: (j + 1) * SZ });
const ROAD = ['home', 'n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9', 'n10', 'n11', 'n12', 'n13'];
/** Which of five columns every place has, row by row from the front: the road runs there and back like a snake, away from home and up to the labs. The last row has the badlands of the rivals on the left and the labs on the right. */
const ROWS: [string, number][][] = [ROAD.slice(0, 5).map((id, i) => [id, i]), ROAD.slice(5, 10).map((id, i) => [id, 4 - i]), [['n9', 0], ['n10', 2], ['n11', 4]], [['r0', 0], ['r1', 1], ['r2', 2], ['n13', 3], ['n12', 4]]];
/** Columns are a cell and a half apart, so every other one sits a row further back. */
const PLACE = new Map(ROWS.flatMap((row, r) => row.map(([id, c]): [string, { x: number; z: number }] => { const odd = c % 2; return [id, cell(Math.floor((c - 2) * 1.5), 2 - r * 2 + (r === 3 ? odd : -odd))]; })));
const HOUSE: Record<string, BuildingType[]> = { miners: ['forge', 'junk', 'silo'], mecha: ['workshop', 'armory', 'junk'], plasma: ['lab', 'chem'], rival: ['mutantlab', 'armory', 'forge'], home: ['hq'] };
/** The camera looks down at this slope. */
const DOWN = new THREE.Vector3(0, 0.8, 0.6);

/** The region as a model on a table: every base on its own ground, the road between them, and our ship over the one that is picked. */
export class Atlas {
  private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(24, 1, 1, 600); private homes = new THREE.Group(); private road = new THREE.Group(); private sign = ''; private t = 0; private ship = new Ship(); private ring: THREE.Mesh; private host: Rig | null = null; private hosted = ''; private pop = 0;
  private from = new THREE.Vector3(); private to = new THREE.Vector3(); private fly = 1; private picked = ''; private fitted = ''; private d = 90; private mid = new THREE.Vector3(); private lean = new THREE.Vector3(); private ox = 0; private oy = 0; private v = new THREE.Vector3(); private yaw = Math.PI;
  constructor(private pipe: Pipeline) {
    const sun = new THREE.DirectionalLight('#fff0d8', 3); sun.position.set(-34, 52, 22); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -58, right: 58, top: 52, bottom: -52, near: 5, far: 150 }); sun.shadow.normalBias = 0.12;
    const k = new Kit(); k.tube([[0, 5.65, 5.65], [0.35, 5.65, 5.65], [0.35, 4.95, 4.95], [0, 4.95, 4.95]], { color: '#ffc02e', glow: 1.7, rot: [0, Math.PI / 6, 0] }, 6, false); this.ring = new THREE.Mesh(k.build(), inkMaterial(false));
    this.ship.group.scale.setScalar(0.5); this.scene.add(sun, new THREE.HemisphereLight('#b0c6ff', '#a8705a', 1.35), this.homes, this.road, this.ring, this.ship.group); this.ground();
  }
  /** The comb in the colours of whoever lives nearest, fading into each other where two lands meet; mountains only stand outside the road. */
  private ground() {
    const k = new Kit(), r = rng(77), all = [...PLACE], owner = (id: string): FactionId => id === 'home' ? 'home' : id[0] === 'r' ? 'rival' : +id.slice(1) < 6 ? 'miners' : +id.slice(1) < 12 ? 'mecha' : 'plasma', A = new THREE.Color(), B = new THREE.Color(); k.cyl(190, 1, { color: '#3a2c44', at: [0, -7, 0] }, 40);
    const legs = ROAD.slice(1).map((id, i) => [PLACE.get(ROAD[i])!, PLACE.get(id)!]), offRoad = (x: number, z: number) => Math.min(...legs.map(([a, b]) => { const dx = b.x - a.x, dz = b.z - a.z, u = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a.x - dx * u, z - a.z - dz * u); }));
    for (let j = -9; j <= 7; j++) for (let i = -11; i <= 10; i++) {
      const { x, z } = cell(i, j), near = all.map(([id, p]) => ({ id, d: Math.hypot(p.x - x, p.z - z) })).sort((a, b) => a.d - b.d), mine = owner(near[0].id), l = FACTIONS[mine].land, d = near[0].d, edge = d > 21, n = r(), y = edge ? Math.min(3.4, (d - 21) * 0.13) + n * 0.9 : 0;
      const next = near.find(q => owner(q.id) !== mine)!, mix = 0.5 * clamp(1 - (next.d - d) / 11, 0, 1), top = A.set(l.ground).lerp(B.set(l.dune[0]), n * 0.45).lerp(B.set(FACTIONS[owner(next.id)].land.ground), mix).getHex();
      k.tube([[-7, HEX * 0.97, HEX * 0.97], [y - 0.7, HEX * 0.97, HEX * 0.97]], { color: l.rock[0], at: [x, 0, z], rot: [0, Math.PI / 6, 0] }, 6, false); k.tube([[y - 0.7, HEX * 0.97, HEX * 0.97], [y - 0.16, HEX * 0.97, HEX * 0.97], [y, HEX * 0.93, HEX * 0.93]], { color: top, at: [x, 0, z], rot: [0, Math.PI / 6, 0] }, 6, false);
      if (d < 1 || !edge && (offRoad(x, z) < 4 || r() < 0.3)) continue; const f = mine, count = edge ? 2 + Math.floor(r() * 2) : 1 + Math.floor(r() * 2);
      for (let q = 0; q < count; q++) {
        const a = r() * 6.28, e = r() * 2.6, px = x + Math.cos(a) * e, pz = z + Math.sin(a) * e, h = (edge ? 3.5 : 1.4) + r() * (edge ? 6 : 1.8), c = l.rock[q % 3];
        if (f === 'plasma') k.tube([[0, 0.5, 0.5], [h * 0.6, 0.62, 0.62], [h, 0.05, 0.05]], { color: q % 2 ? '#5ff0b8' : '#c98aff', glow: q % 2 ? 0.7 : 0.25, gloss: 1, at: [px, y - 0.1, pz], rot: [r() * 0.6 - 0.3, a, r() * 0.6 - 0.3] }, 5, false);
        else if (f === 'mecha' && !edge) for (let s = 0; s < 3; s++) k.cone(1.15 - s * 0.28, 1.3, { color: s === 2 ? '#e8f2fa' : l.plant[s % 2], at: [px, y + 0.8 + s * 0.75, pz], rot: [0, a, 0] }, 7);
        else if (f === 'rival' && !edge) { k.pipe([px, y - 0.2, pz], [px + 0.5, y + h, pz], 0.24, { color: '#d8c9a8' }, 0.05); k.pipe([px + 1.4, y - 0.2, pz], [px + 0.9, y + h * 0.8, pz], 0.2, { color: '#d8c9a8' }, 0.04); }
        else if (f === 'home' && !edge) { k.tube([[0, 0.3, 0.3], [1.8, 0.34, 0.34], [2.1, 0.1, 0.1]], { color: '#5f7a3a', at: [px, y, pz] }, 7); k.pipe([px, y + 0.8, pz], [px + 0.7, y + 1.5, pz], 0.18, { color: '#5f7a3a' }); }
        else k.tube([[-0.2, 1.5, 1.3], [h * 0.4, 1.15, 1], [h * 0.55, 1.25, 1.1], [h, 0.7, 0.6]], { color: c, at: [px, y, pz], rot: [0, a, 0] }, 7, false);
      }
    }
    const m = new THREE.Mesh(k.build(), inkMaterial(true, 0.05)); m.castShadow = m.receiveShadow = true; this.scene.add(m);
  }
  /** Puts the bases up again when one of them has fallen or opened. */
  set(spots: Spot[], pick: string) {
    const sign = spots.map(s => `${s.id}${s.open}${s.done}${s.level}${s.land}`).join(); if (sign !== this.sign) {
      this.sign = sign; for (const g of [this.homes, this.road]) { release(g); g.clear(); }
      for (const [i, s] of spots.entries()) { const p = PLACE.get(s.id)!, kinds = HOUSE[s.land], big = s.boss && !s.boss.champ, m = buildingMesh(big ? 'hq' : kinds[i % kinds.length], s.id === 'home' ? 6 : big ? 10 : clamp(s.level + 1, 1, 8)); m.position.set(p.x, 0, p.z); m.rotation.y = i * Math.PI / 3; m.scale.setScalar(big ? 1.08 : 1); if (!s.open) (m.material as THREE.MeshToonMaterial).color.set('#7c84a6'); this.homes.add(m);
        if (s.done || s.id === 'home') { const k = new Kit(); k.pipe([-3.6, 0.8, 2], [-3.6, 9.5, 2], 0.16, { color: '#c3cde0' }); k.box(3.4, 2, 0.14, { color: '#ffb000', at: [-1.8, 8.3, 2], rot: [0, 0.2, 0] }, 0.05); k.box(1.2, 1.1, 0.2, { color: '#1a2034', at: [-1.8, 8.3, 2], rot: [0, 0.2, 0.78] }, 0.05); const f = new THREE.Mesh(k.build(), inkMaterial(true)); f.position.set(p.x, 0, p.z); f.castShadow = true; this.homes.add(f); } }
      const lit = new Kit(), dull = new Kit(); for (let i = 1; i < ROAD.length; i++) { const a = PLACE.get(ROAD[i - 1])!, b = PLACE.get(ROAD[i])!, l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.floor((l - 9.4) / 1.9), k = spots.find(s => s.id === ROAD[i])?.open ? lit : dull; for (let j = 0; j <= n; j++) { const u = (4.9 + (l - 9.8) * (n ? j / n : 0.5)) / l; k.box(1.15, 0.34, 0.8, { color: k === lit ? '#ffc02e' : '#59627a', glow: k === lit ? 0.9 : 0, at: [a.x + (b.x - a.x) * u, 0.75, a.z + (b.z - a.z) * u], rot: [0, -Math.atan2(b.z - a.z, b.x - a.x), 0] }, 0.1); } }
      for (const k of [lit, dull]) if (!k.empty) this.road.add(new THREE.Mesh(k.build(), inkMaterial(true)));
    }
    if (pick === this.picked) return; const p = PLACE.get(pick)!, first = !this.picked; this.picked = pick; this.from.copy(first ? this.v.set(PLACE.get('home')!.x, 9, PLACE.get('home')!.z) : this.ship.group.position); this.to.set(p.x - 5.5, 8.5, p.z + 1); this.fly = 0; this.ring.position.set(p.x, 0.5, p.z); this.pop = 0;
    const s = spots.find(x => x.id === pick), who = s?.boss?.name ?? ''; if (who !== this.hosted) { if (this.host) { this.scene.remove(this.host.root); this.host.dispose(); this.host = null; } this.hosted = who; if (s?.boss) { this.host = new Rig(s.boss.body, undefined, s.boss); this.host.root.scale.multiplyScalar(s.boss.champ ? 2.3 : 1.9); this.scene.add(this.host.root); } }
    if (this.host) { this.host.root.position.set(p.x + 3.6, 0.8, p.z + 3.6); this.host.root.userData.k ??= this.host.root.scale.x; }
  }
  /** Finds the distance from which every base fits the free part of the screen. */
  private fit(right: number, top: number) {
    const key = [innerWidth, innerHeight, right, top].join(); if (key === this.fitted) return; this.fitted = key; const c = this.cam, W = innerWidth, H = innerHeight, side = touch ? 24 : 34, foot = touch ? 30 : 40; c.aspect = W / H; c.clearViewOffset(); c.updateProjectionMatrix();
    for (this.d = 60; this.d < 260; this.d += 2) {
      let x0 = 9e9, x1 = -9e9, y0 = 9e9, y1 = -9e9; c.position.copy(DOWN).multiplyScalar(this.d); c.lookAt(0, 0, 0); c.updateMatrixWorld();
      for (const p of PLACE.values()) for (const [dx, y, dz] of [[-6, 0, 0], [6, 0, 0], [0, 8.5, -1], [0, 0, 6]]) { this.v.set(p.x + dx, y, p.z + dz).project(c); const x = (this.v.x + 1) / 2 * W, q = (1 - this.v.y) / 2 * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, q); y1 = Math.max(y1, q); }
      if (x1 - x0 < right - side * 2 && y1 - y0 < H - top - foot) { this.ox = (x0 + x1) / 2 - right / 2; this.oy = (y0 + y1) / 2 - (top + (H - foot - top) / 2); break; }
    }
  }
  /** `right` is where the poster begins, `top` where the title ends. */
  frame(dt: number, right: number, top: number) {
    this.fit(right, top); this.t += dt; const c = this.cam, p = PLACE.get(this.picked)!, g = this.ship.group, k = 1 - Math.exp(-dt * 4);
    this.lean.set(p.x * 0.07, 0, p.z * 0.07); this.mid.lerp(this.lean, k); c.position.copy(DOWN).multiplyScalar(this.d * 0.985).add(this.mid); c.lookAt(this.mid); c.setViewOffset(innerWidth, innerHeight, this.ox, this.oy, innerWidth, innerHeight); c.updateMatrixWorld();
    this.fly = Math.min(1, this.fly + dt / clamp(this.from.distanceTo(this.to) / 34, 0.7, 1.6)); const u = ease(0, 1, this.fly), dx = this.to.x - this.from.x, dz = this.to.z - this.from.z, go = Math.hypot(dx, dz) > 2 && this.fly < 0.85, want = go ? Math.atan2(dz, -dx) : this.yaw, turn = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += turn * (1 - Math.exp(-dt * 6));
    this.ship.hover(this.v.lerpVectors(this.from, this.to, u).setY(this.v.y + Math.sin(u * Math.PI) * 4 + Math.sin(this.t * 1.7) * 0.4), this.yaw, clamp(turn, -0.6, 0.6), this.t); g.scale.setScalar(0.5);
    this.pop += dt; this.ring.scale.setScalar(1 + Math.sin(this.t * 3.5) * 0.03 + 0.5 * Math.exp(-this.pop * 8)); if (this.host) { const s = clamp(this.pop / 0.28, 0, 1), r = this.host.root; r.scale.setScalar(r.userData.k * (s < 1 ? s * (1.7 - 0.7 * s) : 1)); r.rotation.y = 0.35; this.host.update({ ...REST, throwing: this.pop > 0.3 && this.pop < 1.5 ? 0.5 + Math.sin((this.pop - 0.3) * 5.2) * 0.5 : 0, dt }); }
    env.uEnvAccent.value.set('#ff9a3c'); env.uEnvLamp.value.set('#fff0d0'); env.uEnvSky.value.set('#8fb4ff'); env.uEnvGround.value.set('#8a5a5a'); const q = this.pipe.look.uniforms; q.uFog.value.set('#b98a9a'); q.uFogNear.value = this.d * 1.12; q.uFogFar.value = this.d * 1.9; q.uFine.value = 0; q.uFogMax.value = 0.75; q.uSkyTop.value.set('#5a7fd4'); q.uSkyLow.value.set('#e8b0a0'); this.pipe.render(this.scene, c, dt);
  }
  /** The near edge of a base on the screen: its name goes there. */
  spot(id: string) { const p = PLACE.get(id)!; this.v.set(p.x, 0, p.z + 5).project(this.cam); return { x: (this.v.x + 1) / 2 * innerWidth, y: (1 - this.v.y) / 2 * innerHeight }; }
}
