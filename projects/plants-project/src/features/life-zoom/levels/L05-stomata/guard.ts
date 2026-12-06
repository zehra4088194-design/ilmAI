/** Guard-cell maths + procedural geometry (pure; no React). Patch frame: x = pore length, y = outwards, z = pore width. */
import { BufferGeometry, Float32BufferAttribute, Shape, ExtrudeGeometry, Vector3, type Color } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, rng } from './util';

export interface GP { o: number; T: number; grass: boolean }
const sm = (x: number, a: number, b: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const halfLen = (grass: boolean) => (grass ? 1.8 : 1.7);

/** pore half-width at u ∈ [-1,1] */
export function edge(u: number, g: GP) {
  if (!g.grass) return 0.36 * g.o * (1 - u * u);
  return 0.26 * g.o * (1 - sm(Math.abs(u), 0.5, 0.78));
}
/** cell cross-section radius at u (turgor swells the cell) */
export function rad(u: number, g: GP) {
  if (!g.grass) return Math.max(0.03, 0.29 * Math.sqrt(Math.max(0, 1 - u ** 4))) * (1 + 0.2 * g.T);
  const a = Math.abs(u);
  const base = 0.12 + 0.21 * sm(a, 0.45, 0.68);
  const end = Math.sqrt(Math.max(0.02, 1 - sm(a, 0.84, 1) ** 2));
  return Math.max(0.04, base * end) * (a > 0.45 ? 1 + 0.2 * g.T : 1 + 0.1 * g.T);
}
/** point in/on a guard cell. phi=0 faces away from the pore (dorsal), π faces the pore (ventral); rf = radial factor (1 = surface); shift moves the centre outward (vacuole offset) */
export function cellPoint(side: number, u: number, phi: number, rf: number, g: GP, out: Vector3, shift = 0) {
  const r = rad(u, g);
  out.set(u * halfLen(g.grass), r * 0.85 * rf * Math.sin(phi), side * (r + edge(u, g) + shift * r + r * rf * Math.cos(phi)));
  return out;
}

/* ---------- tube mesh for one guard cell ---------- */
export interface Res { nu: number; np: number }
export const RES = { low: { nu: 26, np: 9 }, medium: { nu: 40, np: 12 }, high: { nu: 54, np: 16 } } as const;

export function makeCellGeometry({ nu, np }: Res) {
  const geo = new BufferGeometry();
  const nv = (nu + 1) * np;
  geo.setAttribute('position', new Float32BufferAttribute(new Float32Array(nv * 3), 3));
  const col = new Float32Array(nv * 3);
  const dorsal = [0.37, 0.84, 0.54], ventral = [0.79, 0.54, 0.23];
  for (let i = 0; i <= nu; i++) for (let j = 0; j < np; j++) {
    const phi = (j / np) * Math.PI * 2, w = sm(-Math.cos(phi), -0.15, 0.55), k = (i * np + j) * 3;
    col[k] = dorsal[0] + (ventral[0] - dorsal[0]) * w; col[k + 1] = dorsal[1] + (ventral[1] - dorsal[1]) * w; col[k + 2] = dorsal[2] + (ventral[2] - dorsal[2]) * w;
  }
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  const idx: number[] = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < np; j++) {
    const a = i * np + j, b = i * np + ((j + 1) % np), c = (i + 1) * np + j, d = (i + 1) * np + ((j + 1) % np);
    idx.push(a, c, b, b, c, d);
  }
  geo.setIndex(idx);
  return geo;
}
const V = new Vector3();
/** rewrite vertex positions: rf = radial factor, shift = outward offset of the centre-line (0 for the wall, >0 for the vacuole) */
export function updateCell(geo: BufferGeometry, { nu, np }: Res, side: number, g: GP, rf: number, shift: number) {
  const pos = geo.getAttribute('position');
  const arr = pos.array as Float32Array;
  for (let i = 0; i <= nu; i++) {
    const u = -1 + (2 * i) / nu;
    for (let j = 0; j < np; j++) {
      cellPoint(side, u, (j / np) * Math.PI * 2, rf, g, V, shift);
      const k = (i * np + j) * 3;
      arr[k] = V.x; arr[k + 1] = V.y; arr[k + 2] = V.z;
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

/* radial microfibril hoops (line segments) */
export const NH = 13, NR = 22;
export function makeHoopGeometry() {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(new Float32Array(NH * NR * 2 * 3), 3));
  return geo;
}
export function updateHoops(geo: BufferGeometry, side: number, g: GP) {
  const arr = geo.getAttribute('position').array as Float32Array;
  let k = 0;
  const p = new Vector3(), q = new Vector3();
  for (let h = 0; h < NH; h++) {
    const u = -0.86 + (1.72 * h) / (NH - 1);
    for (let j = 0; j < NR; j++) {
      cellPoint(side, u, (j / NR) * Math.PI * 2, 1.035, g, p); cellPoint(side, u, ((j + 1) / NR) * Math.PI * 2, 1.035, g, q);
      arr[k++] = p.x; arr[k++] = p.y; arr[k++] = p.z; arr[k++] = q.x; arr[k++] = q.y; arr[k++] = q.z;
    }
  }
  geo.getAttribute('position').needsUpdate = true;
  geo.computeBoundingSphere();
}

/* pore (dark gap) as a strip */
export function makePoreGeometry(nu: number) {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(new Float32Array((nu + 1) * 2 * 3), 3));
  const idx: number[] = [];
  for (let i = 0; i < nu; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  geo.setIndex(idx);
  return geo;
}
export function updatePore(geo: BufferGeometry, nu: number, g: GP) {
  const arr = geo.getAttribute('position').array as Float32Array;
  for (let i = 0; i <= nu; i++) {
    const u = -1 + (2 * i) / nu, e = edge(u, g), x = u * halfLen(g.grass), k = i * 6;
    arr[k] = x; arr[k + 1] = -0.06; arr[k + 2] = -e; arr[k + 3] = x; arr[k + 4] = -0.06; arr[k + 5] = e;
  }
  geo.getAttribute('position').needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

/* ---------- epidermis (cells with wavy "jigsaw" margins), merged into one mesh per layout ---------- */
function blob(cx: number, cz: number, rx: number, rz: number, seed: number, wav: number, n = 26) {
  const r = rng(seed), p1 = r() * 6, p2 = r() * 6, s = new Shape();
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, w = 1 + wav * Math.sin(5 * t + p1) + wav * 0.5 * Math.sin(9 * t + p2);
    const x = cx + rx * w * Math.cos(t), y = cz + rz * w * Math.sin(t);
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}
function roundRect(cx: number, cz: number, w: number, h: number, rr: number) {
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cz - h / 2, y1 = cz + h / 2, s = new Shape();
  s.moveTo(x0 + rr, y0); s.lineTo(x1 - rr, y0); s.quadraticCurveTo(x1, y0, x1, y0 + rr); s.lineTo(x1, y1 - rr); s.quadraticCurveTo(x1, y1, x1 - rr, y1);
  s.lineTo(x0 + rr, y1); s.quadraticCurveTo(x0, y1, x0, y1 - rr); s.lineTo(x0, y0 + rr); s.quadraticCurveTo(x0, y0, x0 + rr, y0);
  return s;
}
function extrude(shape: Shape, tint: [number, number, number], depth = 0.5) {
  const g = new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSegments: 1, bevelSize: 0.025, bevelThickness: 0.025, steps: 1, curveSegments: 4 });
  g.rotateX(Math.PI / 2); // shape y → world z, extrusion goes down (top face at y = 0)
  const n = g.getAttribute('position').count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = tint[0]; c[i * 3 + 1] = tint[1]; c[i * 3 + 2] = tint[2]; }
  g.setAttribute('color', new Float32BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g;
}
export function epidermisGeometry(grass: boolean) {
  const r = rng(grass ? 5 : 3), parts: BufferGeometry[] = [];
  const tint = (): [number, number, number] => { const k = 0.9 + r() * 0.2; return [0.16 * k, 0.55 * k, 0.5 * k]; };
  if (!grass) {
    for (let j = -3; j <= 3; j++) for (let i = -4; i <= 4; i++) {
      const x = i * 3.2 + (Math.abs(j) % 2) * 1.6, z = j * 2.8;
      if (Math.abs(x) < 3.1 && Math.abs(z) < 3.1) continue;
      parts.push(extrude(blob(x + (r() - 0.5) * 0.2, z + (r() - 0.5) * 0.2, 1.5, 1.36, Math.floor(r() * 1e6), 0.09), tint()));
    }
  } else {
    [-5.8, -4.3, -2.85, 2.85, 4.3, 5.8].forEach((z, k) => {
      for (let x = -10; x < 10; x += 6.2) parts.push(extrude(roundRect(x + 3 + (k % 2) * 1.5, z, 6.0, 1.3, 0.35), tint()));
    });
    [[-8.3, -5.7], [5.7, 8.3]].forEach(([a, b2]) => parts.push(extrude(roundRect((a + b2) / 2, 0, b2 - a, 1.3, 0.35), tint())));
  }
  const m = mergeGeometries(parts, false) ?? new BufferGeometry();
  parts.forEach((p) => p.dispose());
  return m;
}
export function subsidiaryGeometry(grass: boolean) {
  return grass ? extrude(roundRect(0, 0, 3.7, 1.1, 0.5), [0.5, 0.88, 0.76]) : extrude(blob(0, 0, 1.9, 0.95, 77, 0.08), [0.5, 0.88, 0.76]);
}
export const subsidiaryZ = (grass: boolean) => (grass ? 1.68 : 1.95);
export type { Color };
