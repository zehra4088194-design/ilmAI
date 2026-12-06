import { Vector3, type Camera, type Object3D, type Raycaster } from 'three';

export const NUCLEON_RADIUS = 0.405;
const GLYPH_SURFACE = NUCLEON_RADIUS + 0.015;
const cameraPoint = new Vector3(), localCamera = new Vector3(), anchor = new Vector3(), direction = new Vector3();

/** Put the existing glyph on its nucleon's near surface; only nearer nuclear geometry can hide it. */
export function placeNucleonGlyph(label: Object3D, camera: Camera, nucleus: Object3D, ray: Raycaster): boolean {
  const parent = label.parent;
  if (!parent) return false;
  camera.getWorldPosition(cameraPoint);
  parent.worldToLocal(localCamera.copy(cameraPoint));
  // Do not put a label behind the eye when the camera enters its sphere.
  if (localCamera.lengthSq() <= GLYPH_SURFACE * GLYPH_SURFACE) return false;
  label.position.copy(localCamera).setLength(GLYPH_SURFACE);
  nucleus.updateWorldMatrix(true, true);
  label.getWorldPosition(anchor);
  direction.copy(anchor).sub(cameraPoint);
  const distance = direction.length();
  ray.set(cameraPoint, direction.divideScalar(distance));
  ray.near = 0;
  ray.far = Math.max(0, distance - 0.000001);
  return ray.intersectObject(nucleus, true).length === 0;
}
