import * as THREE from 'three';
import type { Look } from '../rules/armor';
import { Rig, type Pose } from './characters';

/** Drawn at this size right in front of the lens: it looks the same, and a gun never pokes through a wall. */
const SIZE = 0.5, HIP = new THREE.Vector3(-0.02, 1.67, 0.04), TURN = new THREE.Quaternion(0, 1, 0, 0);

/** What the hero sees of themself: the same arms, gun and moves as from outside, held in front of the camera. */
export class Arms {
  readonly rig: Rig; private eye = new THREE.Vector3(); private sight = new THREE.Vector3(-0.115, 1.74, 0); private top = new THREE.Vector3();
  constructor(look: Look) { this.rig = new Rig('hero', look); this.rig.armsOnly(); this.rig.root.rotation.order = 'YXZ'; this.rig.root.scale.setScalar(SIZE); this.rig.root.visible = false; }
  update(camera: THREE.Camera, pose: Pose) {
    const { root } = this.rig; root.quaternion.copy(camera.quaternion).multiply(TURN);
    this.rig.update({ ...pose, vx: pose.vx * 0.5, vz: pose.vz * 0.5, crouch: 0, pitch: 0, lay: 0, roll: 0, dash: 0, jump: 0 });
    // aiming looks just over the highest point of whatever gun it is; slowly enough that a kick still shows
    root.worldToLocal(this.rig.gunTop(this.top)); this.sight.lerp(this.top.set(this.top.x, this.top.y + 0.014, 0), 1 - Math.exp(-pose.dt * 9)); this.eye.lerpVectors(HIP, this.sight, pose.aim).multiplyScalar(SIZE).applyQuaternion(root.quaternion); root.position.copy(camera.position).sub(this.eye); root.position.y += (pose.rise ?? 0) * -0.004; root.updateMatrixWorld(true);
  }
}
