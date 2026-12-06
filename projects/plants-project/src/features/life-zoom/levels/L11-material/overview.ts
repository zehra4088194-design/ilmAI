import { Box3, Matrix4, Vector3, type InstancedMesh, type Mesh, type Object3D } from 'three';
import { HOME_DIR, HOME_DIST, type CameraView } from '../../engine/rig';

/** Bounds in the specimen's own coordinates, independent of the transition scale.
 * Exclude the kit's temporary selection hulls/rings so hovering cannot change Home.
 */
export function specimenBounds(root: Object3D): Box3 {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert(), matrix = new Matrix4(), instance = new Matrix4(), box = new Box3(), result = new Box3();
  root.traverseVisible(object => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || !mesh.geometry || object.userData.lzFx) return;
    mesh.geometry.computeBoundingBox();
    if (!mesh.geometry.boundingBox || mesh.geometry.boundingBox.isEmpty()) return;
    matrix.multiplyMatrices(inverse, mesh.matrixWorld);
    if ((mesh as InstancedMesh).isInstancedMesh) {
      const instances = mesh as InstancedMesh, combined = new Matrix4();
      for (let i = 0; i < instances.count; i++) {
        instances.getMatrixAt(i, instance);
        combined.multiplyMatrices(matrix, instance);
        box.copy(mesh.geometry.boundingBox).applyMatrix4(combined); result.union(box);
      }
    } else { box.copy(mesh.geometry.boundingBox).applyMatrix4(matrix); result.union(box); }
  });
  // FloatGroup moves by .035; ordinary focus/hover can grow a part by up to 8%.
  if (!result.isEmpty()) {
    const center = result.getCenter(new Vector3()), half = result.getSize(new Vector3()).multiplyScalar(.54).addScalar(.045);
    result.set(center.clone().sub(half), center.clone().add(half));
  }
  return result;
}

/** Fit the current visible specimen into the same safe area as the molecular view.
 * Keep the original nine-unit camera whenever it already fits.
 */
export function materialOverview(bounds: Box3, width: number, height: number, fov: number): CameraView {
  width = Math.max(1, width); height = Math.max(1, height);
  const padding = Math.min(12, width * .08), tanY = Math.tan(fov * Math.PI / 360), tanX = tanY * width / height;
  const left = padding * 2 / width - 1, right = 1 - padding * 2 / width;
  const bottom = 1 - (height - Math.min(160, height * .45)) * 2 / height, top = 1 - Math.min(70, height * .2) * 2 / height;
  const up = new Vector3(0, HOME_DIR.z, -HOME_DIR.y), points: Vector3[] = [];
  if (!bounds.isEmpty()) for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) {
    points.push(new Vector3(x, y * up.y + z * up.z, y * HOME_DIR.y + z * HOME_DIR.z));
  }
  const limits = (distance: number) => {
    let minX = -Infinity, maxX = Infinity, minY = -Infinity, maxY = Infinity;
    for (const point of points) {
      const depth = distance - point.z;
      if (depth <= 0) return { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
      minX = Math.max(minX, point.x - right * depth * tanX); maxX = Math.min(maxX, point.x - left * depth * tanX);
      minY = Math.max(minY, point.y - top * depth * tanY); maxY = Math.min(maxY, point.y - bottom * depth * tanY);
    }
    return { minX, maxX, minY, maxY };
  };
  const fits = (range: ReturnType<typeof limits>) => range.minX <= range.maxX && range.minY <= range.maxY;
  const original = limits(HOME_DIST);
  if (original.minX <= 0 && original.maxX >= 0 && original.minY <= 0 && original.maxY >= 0) return { target: new Vector3(), position: HOME_DIR.clone().multiplyScalar(HOME_DIST), distance: HOME_DIST };
  let low = HOME_DIST, high = HOME_DIST;
  while (!fits(limits(high))) high *= 2;
  for (let i = 0; i < 30; i++) { const middle = (low + high) / 2; if (fits(limits(middle))) high = middle; else low = middle; }
  const range = limits(high), x = Math.max(range.minX, Math.min(range.maxX, 0)), y = Math.max(range.minY, Math.min(range.maxY, 0));
  const target = up.multiplyScalar(y).add(new Vector3(x, 0, 0));
  return { target, position: HOME_DIR.clone().multiplyScalar(high).add(target), distance: high };
}
