import { Vector3 } from 'three';
import type { ElementSymbol } from '../../exploration/catalog';
import { HOME_DIR, HOME_DIST, type CameraView } from '../../engine/rig';
import type { MolecularGeometry } from './geometry';

export function moleculeAtomRadius(element: ElementSymbol, many: boolean): number {
  return (element === 'H' ? 0.24 : element === 'Mg' || element === 'P' || element === 'Si' ? 0.46 : 0.38) * (many ? 0.78 : 1.3);
}

/** Existing header and specimen hint/dock leave this rectangle for the overview model. */
export function moleculeViewRect(width: number, height: number) {
  const padding = Math.min(12, width * 0.08);
  return { left: padding, right: width - padding, top: Math.min(70, height * 0.2), bottom: height - Math.min(160, height * 0.45) };
}

/** Fit only L12's current specimen; retain the original camera exactly whenever it already fits. */
export function moleculeOverview(model: MolecularGeometry, width: number, height: number, fov: number): CameraView {
  width = Math.max(1, width); height = Math.max(1, height);
  const rect = moleculeViewRect(width, height), tanY = Math.tan(fov * Math.PI / 360), tanX = tanY * width / height;
  const left = rect.left * 2 / width - 1, right = rect.right * 2 / width - 1;
  const bottom = 1 - rect.bottom * 2 / height, top = 1 - rect.top * 2 / height;
  const up = new Vector3(0, HOME_DIR.z, -HOME_DIR.y);
  const points: { x: number; y: number; z: number }[] = [];
  const many = model.atoms.length > 18;
  for (const atom of model.atoms) {
    // Bound the rendered glow and ordinary hover growth, including the FloatGroup's full motion.
    const radius = moleculeAtomRadius(atom.el, many) * 1.12 * 1.05;
    const y = atom.p[1] * up.y + atom.p[2] * up.z;
    const z = atom.p[1] * HOME_DIR.y + atom.p[2] * HOME_DIR.z;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      points.push({ x: atom.p[0] + sx * radius, y: y + sy * (radius + 0.035 * up.y), z: z + sz * (radius + 0.035 * HOME_DIR.y) });
    }
  }
  const limits = (distance: number) => {
    let minX = -Infinity, maxX = Infinity, minY = -Infinity, maxY = Infinity;
    for (const p of points) {
      const depth = distance - p.z;
      if (depth <= 0) return { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
      minX = Math.max(minX, p.x - right * depth * tanX);
      maxX = Math.min(maxX, p.x - left * depth * tanX);
      minY = Math.max(minY, p.y - top * depth * tanY);
      maxY = Math.min(maxY, p.y - bottom * depth * tanY);
    }
    return { minX, maxX, minY, maxY };
  };
  const fits = (range: ReturnType<typeof limits>) => range.minX <= range.maxX && range.minY <= range.maxY;
  const original = limits(HOME_DIST);
  if (original.minX <= 0 && original.maxX >= 0 && original.minY <= 0 && original.maxY >= 0) {
    return { target: new Vector3(), position: HOME_DIR.clone().multiplyScalar(HOME_DIST), distance: HOME_DIST };
  }
  let low = HOME_DIST, high = HOME_DIST;
  while (!fits(limits(high))) high *= 2;
  for (let i = 0; i < 30; i++) {
    const middle = (low + high) / 2;
    if (fits(limits(middle))) high = middle; else low = middle;
  }
  const range = limits(high);
  // Use the smallest target shift that fits, retaining the original center on either axis when possible.
  const x = Math.max(range.minX, Math.min(range.maxX, 0)), y = Math.max(range.minY, Math.min(range.maxY, 0));
  const target = up.multiplyScalar(y).add(new Vector3(x, 0, 0));
  return { target, position: HOME_DIR.clone().multiplyScalar(high).add(target), distance: high };
}
