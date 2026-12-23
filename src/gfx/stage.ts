import * as THREE from 'three';
import type { Look } from '../rules/armor';
import { REST, Rig } from './characters';
import { env, motes } from './ink';
import { desert } from './outdoors';
import type { Pipeline } from './pipeline';
import { release } from './release';
import { buildRoom } from './rooms';

/** Title backdrop: the hero on the landing pad at dusk, live and lit like the game itself. */
export class Stage {
  private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 500); private hero: Rig; private t = 0; private air = motes(180);
  constructor(private pipe: Pipeline, look: Look) {
    this.hero = new Rig('hero', look);
    const pad = buildRoom({ type: 'pad', q: 0, r: 0, links: [{ side: 5, to: 1 }], waves: [], loot: {} }, 0, 7), sun = new THREE.DirectionalLight('#ffe2bc', 3.4); sun.position.set(-7, 9, 9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 50 }); sun.shadow.normalBias = 0.03;
    this.hero.setWeapon('HeavyAR_Mk1', 4); this.hero.root.position.set(3.2, 0, 1.6); this.hero.root.rotation.y = 0.8;
    this.scene.add(pad.group, desert(), sun, new THREE.HemisphereLight('#a8bcff', '#c8683a', 1.15), this.hero.root, this.air);
  }
  setWeapon(alias: string, rarity: number) { this.hero.setWeapon(alias, rarity); }
  dispose() { release(this.scene); }
  frame(dt: number) {
    this.t += dt; const s = Math.sin(this.t * 0.16), c = this.cam; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); c.position.set(8.8 + s * 0.35, 1.05, 3.1 + s * 0.7); c.lookAt(2.7, 1.3, 2.75);
    this.hero.update({ ...REST, pitch: Math.sin(this.t * 0.5) * 0.04, dt }); (this.air.material as THREE.ShaderMaterial).uniforms.uTime.value = this.t;
    env.uEnvAccent.value.set('#ff8a28'); env.uEnvLamp.value.set('#ffe6c4'); env.uEnvSky.value.set('#6b9eff'); env.uEnvGround.value.set('#a8522a');
    const u = this.pipe.look.uniforms; u.uFog.value.set('#e8a07c'); u.uFogNear.value = 45; u.uFogFar.value = 260; u.uFine.value = 1; u.uAiry.value = 0; u.uFogMax.value = 0.8; u.uSkyTop.value.set('#2446b8'); u.uSkyLow.value.set('#ffa27a'); this.pipe.render(this.scene, c, dt);
  }
}
