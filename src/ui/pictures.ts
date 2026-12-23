import * as THREE from 'three';
import type { Look, PartSlot } from '../rules/armor';
import { pieceModel, Rig, REST, figureHeight } from '../gfx/characters';
import { buildingMesh } from '../gfx/buildings';
import type { Pipeline } from '../gfx/pipeline';
import { weaponMesh } from '../gfx/weapons';
import type { BossDef } from '../rules/bosses';
import type { BuildingType, GuardRole } from '../rules/data';

const cache = new Map<string, string>(); let pipe: Pipeline;
export const usePictures = (p: Pipeline) => { pipe = p; };
/** A menu full of new guns would stop the game for a second if every picture were drawn at once. While `inTurn` builds a menu, only a few are; the rest stay clear and follow with the next frames. */
const CLEAR = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', TURN = 10; let until = Infinity, late = false, drew = false;
export function inTurn(build: () => void) { until = performance.now() + TURN; late = drew = false; try { build(); } finally { until = Infinity; } }
/** Some pictures of the last menu are still to be drawn. */
export const picturesLate = () => late;
function shot(id: string, w: number, h: number, make: (s: THREE.Scene) => THREE.Camera, sharp = 2): string {
  let url = cache.get(id); if (url) return url; if (drew && performance.now() > until) { late = true; return CLEAR; } drew = true; // one at least every time, or a slow phone would try for ever
  const s = new THREE.Scene(), key = new THREE.DirectionalLight('#fff3e0', 3); key.position.set(-3, 5, 4); s.add(key, new THREE.HemisphereLight('#b8ccff', '#6a5a80', 1.5)); const cam = make(s); url = pipe.picture(s, cam, w, h, sharp); cache.set(id, url); return url;
}
/** Framed to the gun's real outline, so even a pistol fills its card. */
export const weaponPicture = (alias: string, rarity: number) => shot(`w${alias}${rarity}`, 240, 120, s => {
  const m = weaponMesh(alias, rarity), a = 2, tan = Math.tan(7 * Math.PI / 180); m.rotation.y = Math.PI / 2 + 0.22; s.add(m); m.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m, true), c = box.getCenter(new THREE.Vector3()), z = box.getSize(new THREE.Vector3()), d = Math.max(z.x / 2 / a, z.y / 2) * 1.05 / tan + z.z / 2;
  const cam = new THREE.PerspectiveCamera(14, a, 0.1, 50); cam.position.set(c.x, c.y + d * 0.04, c.z + d); cam.lookAt(c); cam.updateMatrixWorld(); return cam;
}, 3);
export const figurePicture = (kind: GuardRole | 'hero', alias: string | null, rarity = 1, full = false, look?: Look) => shot(`f${kind}${alias}${rarity}${full}${look ? JSON.stringify(look) : ''}`, full ? 300 : 180, full ? 440 : 180, s => {
  const r = new Rig(kind, look); r.setWeapon(alias, rarity); r.root.rotation.y = 0.45; r.update({ ...REST, dt: 0.016 }); s.add(r.root); s.updateMatrixWorld(true); const h = figureHeight(kind), a = full ? 300 / 440 : 1, cam = new THREE.PerspectiveCamera(20, a, 0.1, 50), y = full ? h * 0.5 : h * 0.74, d = (full ? h * 0.58 : h * 0.33) / Math.tan(10 * Math.PI / 180); cam.position.set(0, y + d * 0.05, d); cam.lookAt(0, y, 0); cam.updateMatrixWorld(); return cam;
});
/** A boss from the belt up, for his poster. */
export const bossPicture = (b: BossDef) => shot(`boss${b.name}`, 330, 230, s => {
  const r = new Rig(b.body, undefined, b), h = figureHeight(b.body) * (b.champ?.size ?? 1), a = 330 / 230, cam = new THREE.PerspectiveCamera(20, a, 0.1, 80), y = h * 0.73, d = h * 0.44 / Math.tan(10 * Math.PI / 180); r.setWeapon(b.champ && b.moves === 'gun' ? 'BalancedMG_Mk1' : null, 2); r.root.rotation.y = 0.3; for (let i = 0; i < 20; i++) r.update({ ...REST, throwing: b.champ?.tool ? 0.42 : 0, dt: 0.05 }); s.add(r.root); s.updateMatrixWorld(true); cam.position.set(0, y - d * 0.04, d); cam.lookAt(0, y, 0); cam.updateMatrixWorld(); return cam;
});
export const piecePicture = (slot: PartSlot, suit: string, level: number) => shot(`p${slot}${suit}${level}`, 190, 190, s => {
  const m = pieceModel(slot, suit, level), box = new THREE.Box3(), a = 1; m.rotation.y = 0.5; s.add(m); m.updateMatrixWorld(true); box.setFromObject(m); const c = box.getCenter(new THREE.Vector3()), z = box.getSize(new THREE.Vector3()), d = Math.max(z.y / 2, z.x / 2 / a) * 1.12 / Math.tan(8 * Math.PI / 180) + z.z / 2;
  const cam = new THREE.PerspectiveCamera(16, a, 0.1, 50); cam.position.set(c.x, c.y + d * 0.1, c.z + d); cam.lookAt(c); cam.updateMatrixWorld(); return cam;
}, 3);
export const buildingPicture = (type: BuildingType, level = 1) => shot(`b${type}${level}`, 260, 170, s => {
  const m = buildingMesh(type, level); m.rotation.y = 0.35; s.add(m); const cam = new THREE.PerspectiveCamera(16, 260 / 170, 0.1, 100); const tall = (type === 'hq' ? 1.3 : 0.3) + level * 0.09; cam.position.set(0, 19 + tall * 2.6, 27 + tall * 3.6); cam.lookAt(0, 2.4 + tall * 0.75, 0); cam.updateMatrixWorld(); return cam;
});
