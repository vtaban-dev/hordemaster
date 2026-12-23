import * as THREE from 'three';
import { PART_SLOTS, type Look, type PartSlot } from '../rules/armor';
import { REST, Rig } from './characters';
import { beamMaterial, env, inkMaterial, motes, shaftMaterial } from './ink';
import { Kit } from './kit';
import type { Pipeline } from './pipeline';

/** Where the camera looks for each slot: height, picture height in metres, and the turn that shows the piece best. */
const SHOT: Record<PartSlot | 'gun' | 'all', [y: number, h: number, turn: number]> = { all: [0.8, 2.75, 0.45], gun: [0.8, 2.75, 0.6], helmet: [1.2, 2.1, 0.5], chest: [0.8, 2.75, 0.3], arms: [0.8, 2.75, 0.9], legs: [0.55, 2.4, 0.5] };

/** The loadout's live hero: stands in a showcase and wears whatever is picked. Drag to turn. */
export class Locker {
  private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(24, 1, 0.1, 200); private rig: Rig | null = null; private worn = ''; private gun = ''; private t = 0; private air = motes(90);
  private turn = 0.45; private want = 0.45; private y = 1; private h = 2.75; private focus: keyof typeof SHOT = 'all'; private pop = 0; private ready = 0;
  private halo: THREE.Mesh; private burst: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor(private pipe: Pipeline) {
    const k = new Kit(), glow = new Kit(), key = new THREE.DirectionalLight('#fff1de', 3.5), cold = new THREE.DirectionalLight('#58b8ff', 3), warm = new THREE.DirectionalLight('#ff9a4a', 2.2), turn: [number, number, number] = [0, Math.PI / 6, 0];
    // the stand: three steps of dark steel, a gold edge and a ring of light under the feet
    k.cyl(12, 0.2, { color: '#1d2440', panel: 0.7, gloss: 1, at: [0, -0.1, 0] }, 6); k.tube([[0, 1.75, 1.75], [0.08, 1.75, 1.75], [0.12, 1.66, 1.66]], { color: '#2b3558', gloss: 1, rot: turn }, 6, false); k.tube([[0.1, 1.36, 1.36], [0.17, 1.36, 1.36], [0.2, 1.28, 1.28]], { color: '#485680', gloss: 1, rot: turn }, 6, false);
const band = (to: Kit, r: number, w: number, color: string, glow: number, at: [number, number, number], rot: [number, number, number]) => to.geo(new THREE.TorusGeometry(r, w, 4, 6), { color, glow, at, rot }, true);
    band(k, 1.52, 0.03, '#ffb000', 1.4, [0, 0.13, 0], [Math.PI / 2, 0, 0]); band(k, 1.14, 0.022, '#58c8ff', 1.2, [0, 0.2, 0], [Math.PI / 2, 0, 0]);
    // the hall behind him: tall ribs in a half circle with a strip of light between each two
    for (let n = -6; n <= 6; n++) { const a = n * 0.19, x = Math.sin(a) * 9, z = 2.2 - Math.cos(a) * 9; k.push([x, 0, z], [0, -a, 0]); k.box(1.36, 7, 0.5, { color: n % 2 ? '#2a3458' : '#232c4c', panel: 1, gloss: 0.8, at: [0, 3.5, 0] }, 0.14); k.box(1, 0.34, 0.2, { color: '#ffb000', panel: 0.4, at: [0, 0.75, 0.24] }, 0.05); k.box(0.1, 5.4, 0.12, { color: '#58b8ff', glow: 0.85, at: [0.83, 3.3, 0.1] }, 0.03); k.pop(); }
    // the ring of light his outline stands against
    band(glow, 1.5, 0.045, '#ffb000', 1.5, [0, 0, 0], [0, 0, 0]); band(glow, 1.36, 0.014, '#ffd98a', 1, [0, 0, 0], [0, 0, 0]); for (let n = 0; n < 6; n++) { const a = n * Math.PI / 3 + Math.PI / 6; glow.box(0.5, 0.1, 0.1, { color: '#58c8ff', glow: 1.5, at: [Math.sin(a) * 1.56, Math.cos(a) * 1.56, 0], rot: [0, 0, -a] }, 0.03); }
    const stand = new THREE.Mesh(k.build(), inkMaterial(true)); stand.receiveShadow = true; this.halo = new THREE.Mesh(glow.build(), inkMaterial(false)); this.halo.position.set(0, 1.42, -2.4);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.7, 5.6, 32, 1, true), shaftMaterial('#ffe6c0', 0.3)); shaft.position.y = 2.9; shaft.renderOrder = 4; this.burst = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.6, 32, 1, true), beamMaterial('#ffc860')); this.burst.position.y = 1.5; this.burst.renderOrder = 4;
    key.position.set(3, 5.5, 6.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); key.shadow.normalBias = 0.02; cold.position.set(-5, 3.5, -3.5); warm.position.set(5.5, 2.5, -3);
    this.scene.add(stand, this.halo, shaft, this.burst, key, cold, warm, new THREE.HemisphereLight('#c4d2ff', '#4a4468', 1.1), this.air);
  }
  /** Dresses the hero; only builds a new figure when something changed. */
  dress(look: Look, gun: { alias: string; rarity: number } | undefined) {
    const worn = PART_SLOTS.map(s => look[s].suit + look[s].level).join(), held = gun ? gun.alias + gun.rarity : '';
    if (worn !== this.worn) { if (this.rig) { this.scene.remove(this.rig.root); this.rig.dispose(); this.pop = 1; } this.rig = new Rig('hero', look); this.rig.root.position.y = 0.205; this.scene.add(this.rig.root); this.worn = worn; this.gun = ''; }
    if (held !== this.gun) { if (this.gun) this.pop = 1; this.rig!.setWeapon(gun?.alias ?? null, gun?.rarity); this.gun = held; }
  }
  look(at: keyof typeof SHOT) { if (at !== this.focus) { this.focus = at; const full = Math.PI * 2; this.want = SHOT[at][2] + Math.round((this.want - SHOT[at][2]) / full) * full; } }
  drag(dx: number) { this.want += dx * 0.011; this.turn = this.want; }
  /** `left` and `right` are the edges of the free part of the screen, in pixels. */
  frame(dt: number, left: number, right: number) {
    const c = this.cam, rig = this.rig!, k = 1 - Math.exp(-dt * 7), [y, h] = SHOT[this.focus]; this.t += dt; this.y += (y + 0.2 - this.y) * k; this.h += (h - this.h) * k; this.turn += (this.want - this.turn) * k; this.pop *= Math.exp(-dt * 4.5);
    const d = this.h / 2 / Math.tan(c.fov * Math.PI / 360); c.aspect = innerWidth / innerHeight; c.position.set(0, this.y + d * 0.07, d); c.lookAt(0, this.y, 0); c.setViewOffset(innerWidth, innerHeight, innerWidth / 2 - (left + right) / 2, 0, innerWidth, innerHeight);
    rig.root.rotation.y = this.turn; rig.root.scale.setScalar(1 + this.pop * 0.06); const armed = !!this.gun && this.focus === 'gun'; this.ready += ((armed ? 0.55 + Math.sin(this.t * 0.45) * 0.25 : 0) - this.ready) * (1 - Math.exp(-dt * 3)); rig.update({ ...REST, aim: this.ready, pitch: Math.sin(this.t * 0.6) * 0.03, dt });
    this.halo.rotation.z = this.t * 0.12; this.halo.scale.setScalar(1 + this.pop * 0.12); this.burst.visible = this.pop > 0.02; this.burst.material.uniforms.uAlpha.value = this.pop * 2.2; this.burst.material.uniforms.uTime.value = this.t; (this.air.material as THREE.ShaderMaterial).uniforms.uTime.value = this.t;
    env.uEnvAccent.value.set('#ff8a28'); env.uEnvLamp.value.set('#ffe6c4'); env.uEnvSky.value.set('#6b9eff'); env.uEnvGround.value.set('#4a4668');
    const u = this.pipe.look.uniforms; u.uFog.value.set('#1a2244'); u.uFogNear.value = 7.5; u.uFogFar.value = 19; u.uFogMax.value = 0.72; u.uAiry.value = 0; u.uSkyTop.value.set('#141a30'); u.uSkyLow.value.set('#232a48'); this.pipe.render(this.scene, c, dt);
  }
}
