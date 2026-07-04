import * as THREE from "three";

export interface PrepareRingModelOptions {
  bandScale?: number;
  preview?: boolean;
}

function cloneMeshMaterial(material: THREE.Material | THREE.Material[]) {
  if (Array.isArray(material)) {
    return material.map((m) => m.clone());
  }
  return material.clone();
}

function tunePreservedMaterial(material: THREE.Material | THREE.Material[]) {
  const materials = Array.isArray(material) ? material : [material];

  for (const mat of materials) {
    if (
      mat instanceof THREE.MeshStandardMaterial ||
      mat instanceof THREE.MeshPhysicalMaterial
    ) {
      mat.side = THREE.DoubleSide;
      mat.envMapIntensity = Math.max(mat.envMapIntensity ?? 1, 1.15);
    }
  }
}

/** Scale to unit size, then re-center — scale-before-translate keeps origin stable */
export function normalizeRingObject(root: THREE.Object3D, bandScale = 1) {
  root.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);

  if (maxDim > 0) {
    root.scale.setScalar((1 / maxDim) * bandScale);
  }

  root.updateMatrixWorld(true);

  const centeredBox = new THREE.Box3().setFromObject(root);
  const center = centeredBox.getCenter(new THREE.Vector3());
  root.position.sub(center);
}

/** Clone GLB scene, preserve embedded materials & textures. */
export function prepareRingModelScene(
  source: THREE.Object3D,
  options?: PrepareRingModelOptions,
): THREE.Object3D {
  const { bandScale = 1, preview = false } = options ?? {};
  const group = source.clone(true);

  group.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;

    child.geometry = child.geometry.clone();

    if (child.geometry instanceof THREE.BufferGeometry) {
      child.geometry.computeVertexNormals();
    }

    if (child.material) {
      child.material = cloneMeshMaterial(child.material);
      tunePreservedMaterial(child.material);
    }

    child.castShadow = !preview;
    child.receiveShadow = !preview;
    child.frustumCulled = false;
  });

  normalizeRingObject(group, bandScale);

  return group;
}
