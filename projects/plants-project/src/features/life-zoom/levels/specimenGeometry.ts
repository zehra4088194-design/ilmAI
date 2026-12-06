import { Color, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Path, Shape } from 'three';

/** One draw call, with a sharp colour boundary at a bond's midpoint. */
export function makeBondGeometry(radius: number, length: number, colorA: string, colorB: string) {
  const source = new CylinderGeometry(radius, radius, length, 10, 2);
  const geometry = source.toNonIndexed();
  source.dispose();
  const positions = geometry.getAttribute('position');
  const colors = new Float32Array(positions.count * 3);
  const a = new Color(colorA), b = new Color(colorB);
  // Each triangle belongs to one half. Duplicate seam vertices avoid a gradual
  // colour smear that could make a bond look like another element.
  for (let i = 0; i < positions.count; i += 3) {
    const color = positions.getY(i) + positions.getY(i + 1) + positions.getY(i + 2) > 0 ? b : a;
    for (let j = 0; j < 3; j++) color.toArray(colors, (i + j) * 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}

function roundedPath<T extends Path>(path: T, width: number, height: number, radius: number): T {
  const x = width / 2, y = height / 2, r = Math.min(radius, x, y);
  path.moveTo(-x + r, -y);
  path.lineTo(x - r, -y); path.quadraticCurveTo(x, -y, x, -y + r);
  path.lineTo(x, y - r); path.quadraticCurveTo(x, y, x - r, y);
  path.lineTo(-x + r, y); path.quadraticCurveTo(-x, y, -x, y - r);
  path.lineTo(-x, -y + r); path.quadraticCurveTo(-x, -y, -x + r, -y);
  path.closePath();
  return path;
}

/** A real open cut face: the centre stays empty, so it cannot block organelle picks. */
export function makeCutawayRim(width: number, height: number, radius: number, thickness: number) {
  const shape = roundedPath(new Shape(), width, height, radius);
  shape.holes.push(roundedPath(new Path(), width - thickness * 2, height - thickness * 2, Math.max(0.02, radius - thickness)));
  return new ExtrudeGeometry(shape, { depth: 0.045, steps: 1, curveSegments: 6, bevelEnabled: false });
}
