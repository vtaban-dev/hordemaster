import * as THREE from 'three';

/** Gives a finished scene's memory back to the graphics card; dropping the objects alone does not. Shapes and pictures still in use elsewhere are simply sent again on their next draw. */
export function release(root: THREE.Object3D) {
  root.traverse(o => {
    if (o instanceof THREE.Light || o instanceof THREE.InstancedMesh) o.dispose();
    const m = o as THREE.Mesh; m.geometry?.dispose();
    if (m.material instanceof THREE.ShaderMaterial) for (const u of Object.values(m.material.uniforms)) if (u.value instanceof THREE.Texture) u.value.dispose();
  });
}
