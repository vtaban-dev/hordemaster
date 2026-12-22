import * as THREE from 'three';
import { Rig, REST, type Pose } from '../src/gfx/characters';
import type { Pipeline } from '../src/gfx/pipeline';

type Clip = { kind?: ConstructorParameters<typeof Rig>[0]; gun?: string; seconds: number; pose: (t: number) => Partial<Pose>; at?: (t: number, rig: Rig) => void };
const on = (t: number, a: number, len: number) => t > a && t < a + len ? (t - a) / len : 0;
/** Every move the figures know, as short clips. */
export const CLIPS: Record<string, Clip> = {
  walk: { seconds: 2, pose: t => ({ vz: t > 0.3 && t < 1.6 ? 5.6 : 0 }) }, run: { seconds: 2, pose: t => ({ vz: t > 0.2 ? 9 : 0, sprint: t > 0.2 ? 1 : 0 }) }, strafe: { seconds: 2, pose: t => ({ vx: t < 1 ? 4 : -4, aim: 1 }) },
  turn: { seconds: 2, pose: () => ({}), at: (t, r) => { r.root.rotation.y = Math.sin(t * 3) * 1.4; } }, idle: { seconds: 21, pose: () => ({}) },
  reload: { seconds: 1.7, pose: t => ({ reload: on(t, 0.2, 1.2) ? 1 - on(t, 0.2, 1.2) : 0 }) }, shells: { gun: 'LightShotgun_Mk1', seconds: 2.2, pose: t => ({ reload: on(t, 0.2, 1.8) ? 1 - on(t, 0.2, 1.8) : 0 }) },
  dash: { seconds: 0.8, pose: t => ({ dash: on(t, 0.15, 0.38), dashX: 1, dashZ: 0 }) }, roll: { seconds: 0.8, pose: t => ({ roll: on(t, 0.15, 0.38) }) }, throw: { seconds: 1, pose: t => ({ throwing: on(t, 0.2, 0.42) ? 1 - on(t, 0.2, 0.42) : 0 }) },
  strike: { kind: 'Grunt', seconds: 1, pose: t => ({ strike: t > 0.2 ? Math.max(0, 1 - (t - 0.2) * 2.6) : 0 }) }, grunt: { kind: 'Grunt', seconds: 2, pose: () => ({ vz: 4.75 }) }, raider: { kind: 'Flusher', seconds: 2, pose: () => ({ vz: 3.8 }) },
  death: { kind: 'Grunt', seconds: 1.6, pose: () => ({}), at: (() => { let done: Rig | null = null; return (t: number, r: Rig) => { if (t > 0.1 && done !== r) { done = r; r.die(new THREE.Vector3(0, 2, -3), false); } }; })() },
};
const make = (c: Clip, R = Rig) => { const r = new R(c.kind ?? 'hero'); r.setWeapon(c.gun ?? 'BalancedSMG_Mk1'); for (let i = 0; i < 90; i++) r.update({ ...REST, dt: 1 / 60 }); return r; };
/** Biggest one-frame change of speed of head, hands and feet, in metres per second: a jump shows up as a spike. */
export function jolts(R = Rig) {
  return Object.fromEntries(Object.entries(CLIPS).map(([name, c]) => {
    const r = make(c, R), parts = [r.head, ...(r as unknown as { arms: { el: THREE.Object3D }[] }).arms.map(a => a.el), ...(r as unknown as { legs: { foot?: THREE.Object3D; knee: THREE.Object3D }[] }).legs.map(l => l.foot ?? l.knee)], was = parts.map(() => [new THREE.Vector3(), new THREE.Vector3()]); let worst = 0, when = 0, who = 0;
    for (let i = 0; i < c.seconds * 60; i++) { const t = i / 60; c.at?.(t, r); r.update({ ...REST, ...c.pose(t), dt: 1 / 60 }); r.root.updateMatrixWorld(true); parts.forEach((o, n) => { const p = o.localToWorld(new THREE.Vector3(0, -0.2, 0)), v = p.clone().sub(was[n][0]).multiplyScalar(60), d = v.distanceTo(was[n][1]); if (i > 2 && d > worst) { worst = d; when = t; who = n; } was[n] = [p, v]; }); }
    return [name, `${worst.toFixed(2)} @${when.toFixed(2)} ${['head', 'hand', 'hand', 'foot', 'foot'][who]}`];
  }));
}
/** A strip of frames from one clip. */
export function strip(name: string, pipe: Pipeline, n = 8, from = 0, to = CLIPS[name].seconds, side = 0.9): string[] {
  const c = CLIPS[name], r = make(c), s = new THREE.Scene(), key = new THREE.DirectionalLight('#fff3e0', 3); key.position.set(-3, 5, 4); s.add(key, new THREE.HemisphereLight('#b8ccff', '#6a5a80', 1.5), r.root); const holder = new THREE.Group(); s.add(holder); holder.add(r.root); holder.rotation.y = side;
  const cam = new THREE.PerspectiveCamera(20, 0.8, 0.1, 50); cam.position.set(0, 1.3, 7.4); cam.lookAt(0, 1.05, 0); cam.updateMatrixWorld(); const out: string[] = []; let next = 0;
  for (let i = 0; i <= to * 60; i++) { const t = i / 60; c.at?.(t, r); r.update({ ...REST, ...c.pose(t), dt: 1 / 60 }); if (t >= from + (to - from) * next / (n - 1) - 0.009 && next < n) { next++; s.updateMatrixWorld(true); out.push(pipe.picture(s, cam, 200, 250)); } } return out;
}
