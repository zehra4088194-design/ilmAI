import type { Intersection, Material, Mesh, Object3D, Plane, Vector3 } from 'three';

/** Three's raycaster ignores shader clipping; keep cut-away surfaces out of pointer picking. */
export function clippedSurface(object: Object3D, point: Vector3, materialIndex = 0, globalPlanes: Plane[] = []): boolean {
  if (globalPlanes.some((plane) => plane.distanceToPoint(point) < 0)) return true;
  const mesh = object as Mesh;
  const material: Material | undefined = Array.isArray(mesh.material) ? mesh.material[materialIndex] : mesh.material;
  const planes = material?.clippingPlanes;
  if (!planes?.length) return false;
  return material.clipIntersection
    ? planes.every((plane) => plane.distanceToPoint(point) < 0)
    : planes.some((plane) => plane.distanceToPoint(point) < 0);
}

export function clippedHit(hit: Pick<Intersection, 'object' | 'point' | 'face'>, globalPlanes?: Plane[]): boolean {
  return clippedSurface(hit.object, hit.point, hit.face?.materialIndex ?? 0, globalPlanes);
}
