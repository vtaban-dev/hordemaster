import * as THREE from 'three';
import type { Look } from '../rules/armor';
import { sound, type Sfx } from '../audio';
import { REST, Rig } from './characters';
import { label } from './decals';
import { Fx } from './fx';
import { env, inkMaterial, motes, shaftMaterial } from './ink';
import { Kit } from './kit';
import { FACTIONS } from './factions';
import { desert, rampart, tower } from './outdoors';
import type { Pipeline } from './pipeline';
import { BAY, ease, mix, RAMP_FOOT, Ship } from './ship';

const R = 4.7, CY = R * Math.sin(Math.PI / 3), corner = (i: number): [number, number] => [Math.cos(i * Math.PI / 3) * R, Math.sin(i * Math.PI / 3) * R];
const PAD = new THREE.Vector3(-6.5, 0.02, 25), FROM = new THREE.Vector3(-34, 36, 150);
/** Seconds: the hero starts to run, the wheels touch down, the ship lifts off again. */
const RUN = 5.3, DOWN = 5.8, UP = 8.7;

/** Leaving base, after the 2013 trailer: three-leaf gate, daylight, and the ship that comes down, takes the hero on and flies off. */
export class Departure {
  static readonly LENGTH = 11.8;
  onEnd: (skipped: boolean) => void = () => undefined; t = 0;
  private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(46, 1, 0.1, 600); private hero: Rig; private fx = new Fx(); private air = motes(260);
  private leaves: THREE.Group[] = []; private hub: THREE.Mesh; private ship = new Ship(PAD, 1.2); private sun = new THREE.DirectionalLight('#ffe2bc', 3.4); private hemi = new THREE.HemisphereLight('#a8bcff', '#c8683a', 1); private lamp = new THREE.PointLight('#ff8a2e', 60, 30, 1.4); private glare: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private cues = new Set<string>(); private walk = 0; private lane = -1; private eye = new THREE.Vector3(); private aim = new THREE.Vector3();

  constructor(private pipe: Pipeline, look: Look, gun: string, rarity: number) {
    this.hero = new Rig('hero', look);
    const k = new Kit(), mat = inkMaterial(true), put = (kit: Kit, to: THREE.Object3D = this.scene) => { const m = new THREE.Mesh(kit.build(), mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
    const wall = '#5a6384', dark = '#262c42', grey = '#8e99b8', sand = '#b98556', gold = '#ffb000', white = '#dfe5f2', glow = '#ff9a2e';
    // gate wall: two skins with the leaves sliding in between
    const face = (w: number, h: number, hole: number) => { const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.72], [w * 0.36, h], [-w * 0.36, h], [-w / 2, h * 0.72]].map(p => new THREE.Vector2(...p as [number, number]))); s.holes.push(new THREE.Path([0, 1, 2, 3, 4, 5].map(i => { const [x, y] = corner(i); return new THREE.Vector2(x * hole, Math.max(0.002, CY + y * hole)); }))); return s; };
    const slab = (s: THREE.Shape, d: number, z: number, color: string) => k.geo(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, z), { color, panel: 1, gloss: 0.6 }, true);
    slab(face(30, 14, 1), 1.1, 0.2, sand); slab(face(19, 12, 1), 0.9, -1.7, wall); slab(face(12.6, 9.6, 1.02), 0.4, 1.3, dark);
    for (let i = 0; i < 6; i++) { const [ax, ay] = corner(i), [bx, by] = corner(i + 1); if (i !== 4) for (const [z, c, r] of [[1.75, gold, 0.2], [-1.78, glow, 0.07]] as const) k.pipe([ax, CY + ay, z], [bx, CY + by, z], r, { color: c, glow: z < 0 ? 1.9 : 0, gloss: 1 }, r, 6); k.box(0.9, 0.9, 0.7, { color: dark, at: [ax * 1.08, CY + ay * 1.08, 1.7], rot: [0, 0, i * Math.PI / 3] }, 0.15); }
    // hangar: ribs, slanted shells, light strips, deck, cargo
    k.box(22, 0.5, 44, { color: '#4c546e', panel: 1, gloss: 0.8, at: [0, -0.25, -21] }, 0.02); k.box(23, 0.5, 44, { color: dark, at: [0, 11.6, -21] }, 0.02);
    for (const s of [-1, 1]) {
      k.box(0.6, 7, 44, { color: wall, panel: 1, at: [s * 9.2, 2.6, -21], rot: [0, 0, s * 0.12] }, 0.02); k.box(0.6, 6.5, 44, { color: '#474f6c', panel: 1, at: [s * 7.2, 8.3, -21], rot: [0, 0, s * 0.72] }, 0.02); k.box(1.4, 0.9, 40, { color: dark, panel: 0.8, at: [s * 8.1, 0.45, -21] }, 0.2); k.box(0.08, 0.1, 38, { color: glow, glow: 1.7, at: [s * 7.38, 0.72, -21] }, 0.02); k.pipe([s * 8.2, 6.4, -40], [s * 8.2, 6.4, -2], 0.24, { color: grey, gloss: 1 }); k.pipe([s * 8, 5.8, -40], [s * 8, 5.8, -2], 0.13, { color: gold, gloss: 1 }); k.box(0.05, 0.02, 38, { color: gold, at: [s * 3.6, 0.01, -21] }, 0.005); k.box(0.24, 0.03, 38, { color: gold, at: [s * 4.4, 0.01, -21] }, 0.005);
      for (let i = 0; i < 7; i++) { const z = -4.2 - i * 5; k.box(1.2, 7.4, 0.95, { color: dark, panel: 0.6, at: [s * 8.8, 2.8, z], rot: [0, 0, s * 0.12] }, 0.25); k.box(1, 5.6, 0.9, { color: dark, panel: 0.6, at: [s * 6.9, 8.2, z], rot: [0, 0, s * 0.72] }, 0.25); k.box(0.7, 1.4, 1.05, { color: i % 2 ? white : gold, at: [s * 8.35, 3.4, z] }, 0.14); k.box(0.1, 1.7, 0.2, { color: glow, glow: 1.9, at: [s * 7.98, 3.5, z] }, 0.03);
        if (i < 6) { const q = z - 2.5; k.box(0.3, 2.2, 2.6, { color: i % 3 === 1 ? gold : grey, panel: 1, at: [s * 8.75, 3, q], rot: [0, 0, s * 0.12] }, 0.2); for (let j = 0; j < 4; j++) k.box(0.16, 0.1, 2, { color: dark, at: [s * 8.52, 2.4 + j * 0.34, q] }, 0.03); } }
    }
    for (let i = 0; i < 6; i++) { k.box(7, 0.5, 0.7, { color: dark, at: [0, 10.4, -4.2 - i * 5] }, 0.1); k.box(4.6, 0.12, 0.3, { color: '#fff2dc', glow: i < 1 ? 0.6 : 1.4, at: [0, 10.1, -4.2 - i * 5] }, 0.03); }
    const crate = (x: number, z: number, s: number, c: string, y = 0, a = 0) => { k.push([x, y, z], [0, a, 0]); k.box(s, s * 0.8, s, { color: c, panel: 1, at: [0, s * 0.4, 0] }, 0.1); for (const p of [-1, 1]) { k.box(0.16, s * 0.84, s * 1.05, { color: dark, at: [p * s * 0.32, s * 0.41, 0] }, 0.03); } k.box(s * 0.2, 0.1, s * 1.04, { color: glow, glow: 1.5, at: [0, s * 0.5, 0] }, 0.02); k.pop(); };
    crate(-6, -5.6, 1.8, gold); crate(-6.1, -7.6, 1.5, white, 0, 0.2); crate(-6, -6.4, 1.2, '#56628a', 1.42, 0.5); crate(6, -8.4, 1.8, white, 0, -0.1); crate(6.1, -6.6, 1.3, '#56628a', 0, 0.3); for (let i = 0; i < 5; i++) k.tube([[0, 0.36, 0.36], [0.1, 0.4, 0.4], [0.55, 0.38, 0.38], [0.65, 0.4, 0.4], [1.1, 0.36, 0.36]], { color: i % 2 ? '#f0641a' : '#2f8fd8', gloss: 1, at: [5.7 + (i % 3) * 0.75, 0, -11 - Math.floor(i / 3) * 0.8] }, 14);
    // outside: ramp, apron, landing mark, own base left and right of the gate
    k.box(15, 0.4, 9, { color: '#7a7f94', panel: 1, gloss: 0.4, at: [0, -0.2, 5.2] }, 0.1); for (const s of [-1, 1]) { k.box(0.5, 1, 9, { color: dark, panel: 0.6, at: [s * 7.3, 0.4, 5.2] }, 0.15); for (const z of [2.4, 5.4, 8.6]) k.box(0.6, 0.24, 0.24, { color: glow, glow: 1.8, at: [s * 7.3, 0.98, z] }, 0.05); }
    k.cyl(10.5, 0.24, { color: '#6d7388', panel: 1, gloss: 0.5, at: [PAD.x, -0.1, PAD.z] }, 6); k.geo(new THREE.TorusGeometry(8.6, 0.13, 4, 6), { color: glow, glow: 1.2, at: [PAD.x, 0.05, PAD.z], rot: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; k.box(0.5, 0.5, 0.5, { color: dark, at: [PAD.x + Math.cos(a) * 10, 0.2, PAD.z + Math.sin(a) * 10] }, 0.1); k.box(0.3, 0.2, 0.3, { color: '#ff3b2e', glow: 2.4, at: [PAD.x + Math.cos(a) * 10, 0.52, PAD.z + Math.sin(a) * 10] }, 0.05); }
    rampart(k, [-15, -0.5], [-45, -4], 6.5, 1); rampart(k, [45, -4], [15, -0.5], 6.5, 2); for (const [x, z, s, q] of [[-17.5, -5, 1, 2], [18, -6, 1.15, 1], [36, -14, 1, 4], [-36, -16, 1.2, 3], [4, -20, 1.45, 6], [-9, -24, 1.2, 5]]) tower(k, x, z, s, q); k.box(26, 3.4, 26, { color: '#66708e', panel: 1, at: [0, 13.4, -14] }, 1.4, 0.8);
    for (const s of [-1, 1]) { // the facade
      k.box(1.8, 12.5, 2.4, { color: '#66708e', panel: 1, at: [s * 8.1, 6, 1.5] }, 0.5, [0.8, 0.6]); k.box(2, 1.1, 2.7, { color: gold, at: [s * 8.1, 2.4, 1.6] }, 0.3); k.box(0.35, 2.6, 0.2, { color: glow, glow: 1.7, at: [s * 8.1, 7.4, 2.62] }, 0.06); k.box(4.6, 5.2, 0.6, { color: wall, panel: 1, at: [s * 11.7, 3.6, 1.45] }, 0.5); k.box(4.6, 1, 0.7, { color: gold, panel: 0.6, at: [s * 11.7, 1.5, 1.5] }, 0.12); for (let i = 0; i < 6; i++) k.box(3.4, 0.16, 0.3, { color: dark, at: [s * 11.7, 3.4 + i * 0.42, 1.8], rot: [0.5, 0, 0] }, 0.04);
      k.pipe([s * 14.3, 0, 1.9], [s * 14.3, 9.4, 1.9], 0.45, { color: grey, gloss: 1 }, 0.45, 12); k.pipe([s * 14.3, 9.4, 1.9], [s * 9.4, 11.6, 1.9], 0.45, { color: grey, gloss: 1 }, 0.45, 12); for (const y of [2, 5.4, 8.6]) k.cyl(0.6, 0.35, { color: dark, at: [s * 14.3, y, 1.9] }, 12); k.box(3, 1.6, 1.6, { color: sand, panel: 1, at: [s * 11.4, 8.3, 1.4] }, 0.4, 0.85); k.box(2.2, 0.5, 0.2, { color: '#8fdcff', glow: 1.1, at: [s * 11.4, 8.4, 2.2] }, 0.08);
    }
    k.box(15, 1, 2, { color: dark, panel: 0.6, at: [0, 11.6, 1.4] }, 0.3); for (let i = -3; i < 4; i++) k.box(0.9, 0.3, 0.3, { color: glow, glow: 1.6, at: [i * 1.9, 11.4, 2.4] }, 0.06); k.box(10, 2.2, 5, { color: wall, panel: 1, at: [0, 14.6, -1.5] }, 0.8, 0.8); k.box(7.4, 0.8, 0.3, { color: '#8fdcff', glow: 1.1, at: [0, 14.7, 0.85], rot: [-0.18, 0, 0] }, 0.12);
    put(k); const land = desert([{ x: 0, z: 0 }, { x: 0, z: 30 }, { x: 30, z: -10 }, { x: -30, z: -10 }], 24); land.position.y = 0.69; this.scene.add(land);
    // the leaves
    const Z = -0.62; for (let i = 0; i < 3; i++) { const l = new Kit(), a = i * 2 + 1, p = [[0, 0], corner(a), corner(a + 1), corner(a + 2)], mid: [number, number] = [corner(a + 1)[0] / 2, corner(a + 1)[1] / 2];
      const kite = (q: number, d: number, z: number, color: string, panel = 0) => { const s = new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(mid[0] + (x - mid[0]) * q, mid[1] + (y - mid[1]) * q))); l.geo(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 }).translate(0, 0, z), { color, panel, gloss: 0.9 }, true); };
      kite(0.985, 0.6, -0.3, dark); kite(0.86, 0.9, -0.45, grey, 1); kite(0.6, 1.1, -0.55, i ? wall : gold, 1); kite(0.34, 1.24, -0.62, dark, 0.6);
      for (const e of [1, 3]) { const [x, y] = p[e]; l.pipe([x * 0.18, y * 0.18, -0.52], [x * 0.95, y * 0.95, -0.52], 0.16, { color: white, gloss: 1 }, 0.16, 6); l.pipe([x * 0.3 + mid[0] * 0.12, y * 0.3 + mid[1] * 0.12, -0.58], [x * 0.8 + mid[0] * 0.12, y * 0.8 + mid[1] * 0.12, -0.58], 0.05, { color: glow, glow: 1.8 }); }
      const g = new THREE.Group(); g.position.set(0, CY, Z); put(l, g); g.userData = { x: Math.cos((a + 1) * Math.PI / 3), y: Math.sin((a + 1) * Math.PI / 3) }; this.leaves.push(g); this.scene.add(g); }
    const h = new Kit(); h.cyl(1.05, 1.5, { color: dark, rot: [Math.PI / 2, 0, 0] }, 12); h.cyl(0.78, 1.66, { color: gold, gloss: 1, rot: [Math.PI / 2, 0, 0] }, 6); h.cyl(0.42, 1.76, { color: glow, glow: 2, rot: [Math.PI / 2, 0, 0] }, 12); for (let i = 0; i < 3; i++) { const a = i * 2.094; h.box(1.5, 0.34, 1.6, { color: white, at: [Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0], rot: [0, 0, a] }, 0.1); } this.hub = put(h); this.hub.position.set(0, CY, Z);
    const word = label('GATE 01', 1.1, white, 0.9); word.position.set(0, 9.2, 1.75); const sign = label('HOLD FAST', 0.6, gold, 0.9); sign.position.set(0, 9, -1.76); sign.rotation.y = Math.PI; this.scene.add(word, sign);
    this.glare = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.35, R * 0.95, 17, 6, 1, true).rotateX(Math.PI / 2 - 0.16).translate(0, CY - 1.3, -8.6), shaftMaterial('#ffd9a0', 0)); this.glare.renderOrder = 4;
    this.sun.position.set(-13, 21, 34); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); Object.assign(this.sun.shadow.camera, { left: -30, right: 30, top: 28, bottom: -28, near: 1, far: 110 }); this.sun.shadow.normalBias = 0.05; this.sun.target.position.set(0, 0, 6); this.lamp.position.set(0, 7, -12);
    this.hero.setWeapon(gun, rarity); this.hero.root.position.set(0.4, 0, -10.5); this.scene.add(this.sun, this.sun.target, this.hemi, this.lamp, this.hero.root, this.ship.group, this.glare, this.fx.group, this.air);
  }
  private stride = 0.5;
  private cue(name: Sfx, at: number, far = 0) { const id = name + at; if (this.t >= at && !this.cues.has(id)) { this.cues.add(id); sound.play(name, far); } }

  update(dt: number) {
    const t = this.t += dt, open = ease(1.2, 2.5, t), nudge = ease(0.6, 0.9, t) * 0.12, c = this.cam, h = this.hero.root.position, s = this.ship, p = s.group.position;
    this.cue('lock', 0.35); this.cue('gate', 0.95); this.cue('whoosh', 2.9, 6); this.cue('touchdown', DOWN - 0.05, 3); this.cue('ramp', DOWN + 0.05, 3); this.cue('rampup', UP - 0.7, 3); this.cue('ignite', UP - 0.05, 5); this.cue('whoosh', UP + 1.5, 4);
    sound.space(t < 3 ? 'room' : 'open'); if (t > 1.9) sound.engine(s.power * ease(1.9, 3, t), Math.hypot(p.x - c.position.x, p.y - c.position.y, p.z - c.position.z)); if ((this.stride -= this.walk * dt) < 0 && this.hero.root.visible) { this.stride = 1.25; sound.play(t > RUN && this.lane > 0 && this.lane < RAMP_FOOT ? 'clank' : 'step', 2); }
    for (const l of this.leaves) { const d = nudge + open * R * 1.12; l.position.set(l.userData.x * d, CY + l.userData.y * d, l.position.z); } this.hub.rotation.z = -ease(0.3, 0.9, t) * 2.1; this.hub.position.y = CY + (nudge + open * R * 1.5); this.hub.scale.setScalar(1 - open * 0.25);
    // the ship comes in from the canyon nose first, turns its ramp to the gate, takes the hero on and leaves
    if (t < UP) { s.approach((t - 1.9) / (DOWN - 1.9), FROM, t); s.hatch(ease(DOWN, DOWN + 0.75, t) * (1 - ease(UP - 0.7, UP, t))); } else s.leave(t - UP, t, -0.35);
    s.wash(this.fx, 0, 0, FACTIONS.home.land.dust);
    // the hero walks out, looks up, then runs up the ramp
    const root = this.hero.root; let v: number, crouch = 0;
    if (t < RUN) { v = t < 1 ? 1.6 : 3; this.walk += (v - this.walk) * Math.min(1, dt * 4); h.z += this.walk * dt; h.x += -h.x * dt; root.rotation.y = 0; }
    else { if (this.lane < 0) this.lane = RAMP_FOOT + 7.4; v = this.lane > RAMP_FOOT ? 5.6 : 3.6; if (this.lane <= BAY) v = 0; this.lane = Math.max(BAY, this.lane - v * dt); s.spot(this.lane, h); this.walk = v; root.rotation.y = s.yaw - Math.PI / 2; crouch = 0.5 * (1 - ease(4, 5.2, this.lane)); root.visible = this.lane > BAY + 0.05; }
    this.hero.update({ ...REST, vz: this.walk, sprint: this.walk > 4 ? 0.8 : 0, crouch, pitch: -ease(3, 3.8, t) * (1 - ease(5, 5.4, t)) * 0.25, dt });
    if (open > 0 && open < 1 && Math.random() < 0.5) this.fx.add({ at: { x: (Math.random() < 0.5 ? -1 : 1) * (2.4 + Math.random() * 2), y: 0.15, z: -1.9 }, vel: { x: 0, y: 0.4, z: -1.6 }, drag: 1, size: 0.12, end: 0.55, life: 0.6, sprite: 'puff', color: '#c8b49a' });
    this.fx.update(dt); (this.air.material as THREE.ShaderMaterial).uniforms.uTime.value = t; this.air.position.set(h.x, 0, h.z); this.glare.material.uniforms.uStrength.value = open * 0.5 * (1 - ease(3.2, 4.2, t));
    const shot = (fov: number, x: number, y: number, z: number, to: THREE.Vector3) => { c.fov = fov; c.position.set(x, y, z); c.lookAt(to); }, sway = Math.sin(t * 1.3) * 0.05;
    if (t < 2.4) { const q = ease(0, 2.4, t); shot(50, mix(3, 1.5, q), mix(0.75, 1.5, q) + sway * 0.4, h.z - mix(5.4, 3.6, q), this.eye.set(mix(-0.3, 0, q), mix(3.1, 2.9, q), 0)); } // the gate opens
    else if (t < RUN) { const q = ease(2.4, RUN, t); shot(54, h.x + mix(1.2, 1.8, q), 1.62 + sway, h.z - mix(3, 3.6, q), this.eye.set(h.x - 0.6, 2.4, h.z + 14).lerp(this.aim.copy(p).sub(c.position.set(h.x + 1.5, 1.62, h.z - 3.3)).normalize().multiplyScalar(14).add(c.position), ease(2.6, 3.6, t) * 0.75)); } // daylight, and our ride
    else if (t < UP - 0.25) { const q = ease(RUN, UP - 0.25, t); s.spot(mix(5.5, 3.6, q), this.eye); shot(48, PAD.x + mix(11.5, 9.6, q), mix(0.9, 1.5, q) + Math.sin(t * 47) * 0.05 * Math.max(0, 1 - Math.abs(t - DOWN) * 2), PAD.z + mix(-5.4, -3.4, q), this.eye.setY(mix(2.2, 2.6, q))); } // all aboard
    else { const q = ease(UP - 0.25, Departure.LENGTH, t); shot(50, mix(6.5, 7.5, q), mix(1.1, 1.7, q), mix(9, 8, q), this.eye.copy(p).setY(p.y + 2.4)); } // and away
    c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix();
    if (t >= Departure.LENGTH) this.onEnd(false);
  }
  render(dt: number) {
    const out = ease(1.8, 3.6, this.t), u = this.pipe.look.uniforms; this.hemi.intensity = mix(0.5, 1.2, out); this.sun.intensity = mix(2.6, 3.4, out); this.lamp.intensity = mix(75, 0, out);
    env.uEnvAccent.value.set('#ff8a28'); env.uEnvLamp.value.set('#ffe6c4'); env.uEnvSky.value.set('#6b9eff'); env.uEnvGround.value.set('#a8522a'); u.uFog.value.set('#e8a07c'); u.uFogNear.value = 55; u.uFogFar.value = 300; u.uFogMax.value = 0.8; u.uSkyTop.value.set('#2456cc'); u.uSkyLow.value.set('#ffb98a'); this.pipe.render(this.scene, this.cam, dt);
  }
  dispose() { this.fx.clear(); this.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && m.castShadow) m.geometry.dispose(); }); }
}
