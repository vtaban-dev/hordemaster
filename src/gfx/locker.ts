import * as THREE from 'three';
import { PART_SLOTS, type Look, type PartSlot } from '../rules/armor';
import { REST, Rig } from './characters';
import { env, inkMaterial, motes } from './ink';
import { Kit } from './kit';
import type { Pipeline } from './pipeline';
import { buildRoom } from './rooms';

/** Where the camera looks for each slot: height, picture height in metres, and the turn that shows the piece best. */
const SHOT: Record<PartSlot | 'gun' | 'all', [y: number, h: number, turn: number]> = { all: [0.72, 2.95, 0.45], gun: [0.72, 2.95, 0.75], helmet: [1.3, 1.9, 0.5], chest: [0.72, 2.95, 0.3], arms: [0.72, 2.95, 0.9], legs: [0.45, 2.3, 0.5] };

/** The loadout's live hero: stands in the armory and wears whatever is picked. Drag to turn. */
export class Locker {
  private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(24, 1, 0.1, 200); private rig: Rig | null = null; private worn = ''; private gun = ''; private t = 0; private air = motes(90);
  private turn = 0.45; private want = 0.45; private y = 1; private h = 2.75; private focus: keyof typeof SHOT = 'all'; private pop = 0;
  constructor(private pipe: Pipeline) {
    const room = buildRoom({ type: 'armory', q: 0, r: 0, links: [], waves: [], loot: {} }, 0, 11, undefined, 5), k = new Kit(), key = new THREE.DirectionalLight('#fff0dc', 3.1), rim = new THREE.DirectionalLight('#6fb4ff', 1.6);
    k.cyl(1.25, 0.16, { color: '#262c42', gloss: 0.9, at: [0, 0.08, 0] }, 6); k.cyl(1.1, 0.05, { color: '#566080', panel: 1, gloss: 0.9, at: [0, 0.18, 0] }, 6); k.tube([[0.15, 1.2, 1.2], [0.175, 1.2, 1.2]], { color: '#ffb000', glow: 1.3 }, 6, false);
    const stand = new THREE.Mesh(k.build(), inkMaterial(true)); stand.receiveShadow = true;
    key.position.set(3.5, 6, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); key.shadow.normalBias = 0.02; rim.position.set(-4, 4, -5);
    room.group.rotation.y = Math.PI / 6; room.group.position.z = 11; // a flat wall behind the hero, the room's centre piece behind the camera
    this.scene.add(room.group, stand, key, rim, new THREE.HemisphereLight('#b8ccff', '#6a5a80', 1.25), this.air);
  }
  /** Dresses the hero; only builds a new figure when something changed. */
  dress(look: Look, gun: { alias: string; rarity: number } | undefined) {
    const worn = PART_SLOTS.map(s => look[s].suit + look[s].level).join(), held = gun ? gun.alias + gun.rarity : '';
    if (worn !== this.worn) { if (this.rig) { this.scene.remove(this.rig.root); this.rig.dispose(); this.pop = 1; } this.rig = new Rig('hero', look); this.rig.root.position.y = 0.205; this.scene.add(this.rig.root); this.worn = worn; this.gun = ''; }
    if (held !== this.gun) { this.rig!.setWeapon(gun?.alias ?? null, gun?.rarity); this.gun = held; }
  }
  look(at: keyof typeof SHOT) { if (at !== this.focus) { this.focus = at; const full = Math.PI * 2; this.want = SHOT[at][2] + Math.round((this.want - SHOT[at][2]) / full) * full; } }
  drag(dx: number) { this.want += dx * 0.011; this.turn = this.want; }
  /** `left` and `right` are the edges of the free part of the screen, in pixels. */
  frame(dt: number, left: number, right: number) {
    const c = this.cam, rig = this.rig!, k = 1 - Math.exp(-dt * 7), [y, h] = SHOT[this.focus]; this.t += dt; this.y += (y + 0.2 - this.y) * k; this.h += (h - this.h) * k; this.turn += (this.want - this.turn) * k; this.pop *= Math.exp(-dt * 8);
    const d = this.h / 2 / Math.tan(c.fov * Math.PI / 360); c.aspect = innerWidth / innerHeight; c.position.set(0, this.y + d * 0.07, d); c.lookAt(0, this.y, 0); c.setViewOffset(innerWidth, innerHeight, innerWidth / 2 - (left + right) / 2, 0, innerWidth, innerHeight);
    rig.root.rotation.y = this.turn; rig.root.scale.setScalar(1 + this.pop * 0.05); rig.update({ ...REST, pitch: Math.sin(this.t * 0.6) * 0.03, dt }); (this.air.material as THREE.ShaderMaterial).uniforms.uTime.value = this.t;
    env.uEnvAccent.value.set('#ff8a28'); env.uEnvLamp.value.set('#ffe6c4'); env.uEnvSky.value.set('#6b9eff'); env.uEnvGround.value.set('#4a4668');
    const u = this.pipe.look.uniforms; u.uFog.value.set('#232a48'); u.uFogNear.value = 9; u.uFogFar.value = 30; u.uFogMax.value = 0.6; u.uSkyTop.value.set('#141a30'); u.uSkyLow.value.set('#232a48'); this.pipe.render(this.scene, c, dt);
  }
}
