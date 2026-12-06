/** Pure molecular geometry builders (no React/three). Coordinates in UNITS (1 Å = 0.4 u). */
import type { Vec3 } from '../../core/types';
import { K } from './layout';

export type El = 'C' | 'N' | 'O' | 'H' | 'Mg' | 'Mn' | 'Ca' | 'Fe' | 'S' | 'P';
export interface Atom { p: Vec3; el: El }
export type Bond = [number, number, 1 | 2];
export interface Mol { atoms: Atom[]; bonds: Bond[] }

const D2R = Math.PI / 180;
class B {
  atoms: Atom[] = [];
  bonds: Bond[] = [];
  add(x: number, y: number, z: number, el: El) { this.atoms.push({ p: [x, y, z], el }); return this.atoms.length - 1; }
  bond(a: number, b: number, o: 1 | 2 = 1) { this.bonds.push([a, b, o]); }
  pos(i: number): Vec3 { return this.atoms[i]!.p; }
  /** new atom `len` Å away from atom i, pointing away from `from` */
  out(i: number, from: [number, number], len: number, el: El, z = 0) {
    const p = this.pos(i);
    let dx = p[0] - from[0], dy = p[1] - from[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l; dy /= l;
    const j = this.add(p[0] + dx * len, p[1] + dy * len, p[2] + z, el);
    this.bond(i, j);
    return j;
  }
  done(): Mol { return { atoms: this.atoms, bonds: this.bonds }; }
}
const scale = (m: Mol, k = K): Mol => ({ atoms: m.atoms.map((a) => ({ el: a.el, p: [a.p[0] * k, a.p[1] * k, a.p[2] * k] })), bonds: m.bonds });

/** Chlorophyll a (chlorin ring + Mg, optional substituents, ring E, phytol tail) or pheophytin (metal='H2'). Ring lies in the XY plane. */
export function chlorophyll(o: { tail?: boolean; subst?: boolean; metal?: 'Mg' | 'H2' } = {}): Mol {
  const b = new B();
  const metal = o.metal ?? 'Mg';
  const mg = metal === 'Mg' ? b.add(0, 0, 0, 'Mg') : -1;
  const N: number[] = [], CaN: number[] = [], CaP: number[] = [], CbN: number[] = [], CbP: number[] = [], M: number[] = [];
  const cen: [number, number][] = [];
  for (let k = 0; k < 4; k++) {
    const th = k * 90 * D2R;
    const c: [number, number] = [3.22 * Math.cos(th), 3.22 * Math.sin(th)];
    cen.push(c);
    const psi = th + Math.PI;
    const v = (phi: number): [number, number] => [c[0] + 1.174 * Math.cos(psi + phi * D2R), c[1] + 1.174 * Math.sin(psi + phi * D2R)];
    const n = v(0), cn = v(-72), cp = v(72), bn = v(-144), bp = v(144);
    N[k] = b.add(n[0], n[1], 0, 'N');
    CaN[k] = b.add(cn[0], cn[1], 0, 'C');
    CaP[k] = b.add(cp[0], cp[1], 0, 'C');
    CbN[k] = b.add(bn[0], bn[1], 0, 'C');
    CbP[k] = b.add(bp[0], bp[1], 0, 'C');
    b.bond(N[k]!, CaN[k]!); b.bond(N[k]!, CaP[k]!);
    b.bond(CaN[k]!, CbN[k]!); b.bond(CaP[k]!, CbP[k]!);
    b.bond(CbN[k]!, CbP[k]!, k === 3 ? 1 : 2);
    if (mg >= 0) b.bond(mg, N[k]!);
  }
  for (let k = 0; k < 4; k++) {
    const a = (45 + 90 * k) * D2R;
    M[k] = b.add(3.455 * Math.cos(a), 3.455 * Math.sin(a), 0, 'C');
    b.bond(CaN[k]!, M[k]!, 2);
    b.bond(M[k]!, CaP[(k + 1) % 4]!);
  }
  if (metal === 'H2') {
    for (const k of [0, 2]) {
      const p = b.pos(N[k]!);
      const h = b.add(p[0] * 0.55, p[1] * 0.55, 0, 'H');
      b.bond(N[k]!, h);
    }
  }
  if (o.subst || o.tail) {
    // ring A: methyl + vinyl
    b.out(CbP[0]!, cen[0]!, 1.5, 'C');
    const v1 = b.out(CbN[0]!, cen[0]!, 1.5, 'C');
    const v2 = b.out(v1, cen[0]!, 1.3, 'C', 0.4); b.bonds[b.bonds.length - 1]![2] = 2; void v2;
    // ring B: methyl (C7 — CHO in chlorophyll b) + ethyl
    b.out(CbN[1]!, cen[1]!, 1.5, 'C');
    const e1 = b.out(CbP[1]!, cen[1]!, 1.5, 'C');
    b.out(e1, cen[1]!, 1.5, 'C', 0.5);
    // ring C: methyl + isocyclic ring E
    b.out(CbN[2]!, cen[2]!, 1.5, 'C');
    const e3 = b.out(M[2]!, [0, 0], 1.5, 'C');
    const e1c = b.out(CbP[2]!, cen[2]!, 1.5, 'C');
    const p1 = b.pos(e1c), p3 = b.pos(e3);
    const mid: [number, number] = [(p1[0] + p3[0]) / 2, (p1[1] + p3[1]) / 2];
    const e2 = b.add(mid[0] + (mid[0] - 0) * 0.12, mid[1] + (mid[1] - 0) * 0.12, 0, 'C');
    b.bond(e1c, e2); b.bond(e2, e3);
    b.out(e2, [0, 0], 1.23, 'O'); b.bonds[b.bonds.length - 1]![2] = 2;
    const c1 = b.out(e3, [0, 0], 1.5, 'C', 0.9);
    const o1 = b.out(c1, [0, 0], 1.23, 'O', 0.6); b.bonds[b.bonds.length - 1]![2] = 2; void o1;
    const o2 = b.out(c1, [0, 0], 1.35, 'O', -0.4);
    b.out(o2, [0, 0], 1.4, 'C', 0.4);
    // ring D: methyl + propionate → ester → phytol
    b.out(CbN[3]!, cen[3]!, 1.5, 'C');
    const pr1 = b.out(CbP[3]!, cen[3]!, 1.5, 'C');
    const pr2 = b.out(pr1, [0, 0], 1.5, 'C', 0.6);
    const pr3 = b.out(pr2, cen[3]!, 1.5, 'C', -0.5);
    b.out(pr3, [0, 0], 1.23, 'O', 0.2); b.bonds[b.bonds.length - 1]![2] = 2;
    if (o.tail) {
      let prev = b.out(pr3, cen[3]!, 1.35, 'O', 0.3);
      // phytol: 16-carbon chain with 4 methyl branches (3,7,11,15) and a C2=C3 double bond
      let last = prev;
      const start = b.pos(prev);
      for (let i = 1; i <= 16; i++) {
        const zig = i % 2 ? 0.55 : -0.55;
        const idx = b.add(start[0] + zig + 0.25 * Math.sin(i * 0.5), start[1] - 1.22 * i, start[2] + 0.8 * Math.sin(i * 0.6), 'C');
        b.bond(last, idx, i === 3 ? 2 : 1);
        if (i === 3 || i === 7 || i === 11 || i === 15) {
          const q = b.pos(idx);
          const me = b.add(q[0] + (zig > 0 ? 1.3 : -1.3), q[1] - 0.3, q[2] + 0.3, 'C');
          b.bond(idx, me);
        }
        last = idx;
      }
      void prev;
    }
  }
  return scale(b.done());
}

export function water(): Mol {
  const x = 0.9572 * Math.sin(52.25 * D2R), y = -0.9572 * Math.cos(52.25 * D2R); // H–O–H = 104.5°
  return scale({ atoms: [{ el: 'O', p: [0, 0, 0] }, { el: 'H', p: [x, y, 0] }, { el: 'H', p: [-x, y, 0] }], bonds: [[0, 1, 1], [0, 2, 1]] });
}
export const WATER_H: Vec3[] = water().atoms.slice(1).map((a) => a.p);
export const O2_BOND = 1.208 * K; // O=O double bond length (Å→u)

/** Mn₄CaO₅ cluster (simplified distorted cubane Mn₃CaO₄ + dangling Mn4 via O4/O5). Å → u, centred. */
export function oecCluster(): { mol: Mol; waterSites: Vec3[]; centre: Vec3 } {
  const raw: [string, El, number, number, number][] = [
    ['Mn1', 'Mn', 0, 0, 0], ['Mn2', 'Mn', 2, 2, 0], ['Mn3', 'Mn', 2, 0, 2], ['Ca', 'Ca', -0.29, 2.29, 2.29], ['Mn4', 'Mn', 0.14, -2.01, 3.03],
    ['O1', 'O', 2, 0, 0], ['O2', 'O', 0, 2, 0], ['O3', 'O', 2, 2, 2], ['O5', 'O', 0, 0, 2], ['O4', 'O', 1.88, -1.96, 2.36],
  ];
  const cx = 0.9, cy = 0.4, cz = 1.6;
  const idx: Record<string, number> = {};
  const atoms: Atom[] = raw.map(([n, el, x, y, z], i) => { idx[n] = i; return { el, p: [(x - cx) * K, (y - cy) * K, (z - cz) * K] as Vec3 }; });
  const E: [string, string][] = [
    ['Mn1', 'O1'], ['Mn1', 'O2'], ['Mn1', 'O5'], ['Mn2', 'O1'], ['Mn2', 'O2'], ['Mn2', 'O3'], ['Mn3', 'O1'], ['Mn3', 'O3'], ['Mn3', 'O5'],
    ['Ca', 'O2'], ['Ca', 'O3'], ['Ca', 'O5'], ['Mn4', 'O5'], ['Mn4', 'O4'], ['Mn3', 'O4'],
  ];
  const bonds: Bond[] = E.map(([a, b]) => [idx[a!]!, idx[b!]!, 1]);
  // two water ligands on Mn4 (W1, W2) and two on Ca (W3, W4), pointing away from the cluster
  const dirFrom = (n: string, extra: Vec3): Vec3 => {
    const a = atoms[idx[n]!]!.p;
    return [a[0] + extra[0] * K, a[1] + extra[1] * K, a[2] + extra[2] * K];
  };
  const waterSites: Vec3[] = [dirFrom('Mn4', [-0.5, -1.5, 1.7]), dirFrom('Mn4', [1.9, -0.6, 1.4]), dirFrom('Ca', [-1.8, 1.2, 1.4]), dirFrom('Ca', [-0.7, 2.1, 0.6])];
  return { mol: { atoms, bonds }, waterSites, centre: [0, 0, 0] };
}

export function quinone(): Mol {
  const b = new B();
  const ring: number[] = [];
  for (let k = 0; k < 6; k++) ring.push(b.add(1.4 * Math.cos((30 + 60 * k) * D2R), 1.4 * Math.sin((30 + 60 * k) * D2R), 0, 'C'));
  for (let k = 0; k < 6; k++) b.bond(ring[k]!, ring[(k + 1) % 6]!, k === 1 || k === 4 ? 2 : 1);
  b.out(ring[0]!, [0, 0], 1.23, 'O'); b.bonds[b.bonds.length - 1]![2] = 2;
  b.out(ring[3]!, [0, 0], 1.23, 'O'); b.bonds[b.bonds.length - 1]![2] = 2;
  b.out(ring[1]!, [0, 0], 1.5, 'C'); b.out(ring[2]!, [0, 0], 1.5, 'C');
  return scale(b.done());
}

export function tyrosine(): Mol {
  const b = new B();
  const ring: number[] = [];
  for (let k = 0; k < 6; k++) ring.push(b.add(1.4 * Math.cos((90 + 60 * k) * D2R), 1.4 * Math.sin((90 + 60 * k) * D2R), 0, 'C'));
  for (let k = 0; k < 6; k++) b.bond(ring[k]!, ring[(k + 1) % 6]!, k % 2 ? 2 : 1);
  b.out(ring[0]!, [0, 0], 1.36, 'O'); // phenol OH (top, toward the Mn cluster)
  const c = b.out(ring[3]!, [0, 0], 1.5, 'C');
  b.out(c, [0, 0], 1.5, 'C', 0.8);
  return scale(b.done());
}

export function fe2s2(): Mol {
  const b = new B();
  const f1 = b.add(-1.35, 0, 0, 'Fe'), f2 = b.add(1.35, 0, 0, 'Fe'), s1 = b.add(0, 1.74, 0, 'S'), s2 = b.add(0, -1.74, 0, 'S');
  b.bond(f1, s1); b.bond(f1, s2); b.bond(f2, s1); b.bond(f2, s2);
  for (const [f, sx, sy] of [[f1, -2.6, 1.6], [f1, -2.6, -1.6], [f2, 2.6, 1.6], [f2, 2.6, -1.6]] as [number, number, number][]) {
    const c = b.add(sx, sy, 0.3, 'S');
    b.bond(f, c);
  }
  return scale(b.done());
}
export function fe4s4(): Mol {
  const b = new B();
  const v: number[] = [];
  const pts: [number, number, number][] = [[-1, -1, -1], [1, 1, -1], [1, -1, 1], [-1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1], [1, 1, 1]];
  pts.forEach((p, i) => v.push(b.add(p[0] * 1.1, p[1] * 1.1, p[2] * 1.1, i < 4 ? 'Fe' : 'S')));
  for (let i = 0; i < 4; i++) for (let j = 4; j < 8; j++) {
    const a = pts[i]!, c = pts[j]!;
    if (Math.abs(a[0] - c[0]) + Math.abs(a[1] - c[1]) + Math.abs(a[2] - c[2]) === 2) b.bond(v[i]!, v[j]!);
  }
  return scale(b.done());
}

/** flavin (isoalloxazine, FNR cofactor FAD): three fused 6-rings */
export function flavin(): Mol {
  const b = new B();
  const R = 1.4, s3 = Math.sqrt(3) * R;
  const hv = (cx: number, deg: number): [number, number] => [cx + R * Math.cos(deg * D2R), R * Math.sin(deg * D2R)];
  const key = (p: [number, number]) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
  const map = new Map<string, number>();
  const get = (p: [number, number], el: El) => {
    const k = key(p);
    let i = map.get(k);
    if (i === undefined) { i = b.add(p[0], p[1], 0, el); map.set(k, i); }
    return i;
  };
  // atom elements by (ring, vertex angle)
  const el = (ring: number, deg: number): El => {
    if (ring === 1 && (deg === 90 || deg === 270)) return 'N'; // N10 / N5
    if (ring === 2 && (deg === 90 || deg === 330)) return 'N';
    return 'C';
  };
  for (let r = 0; r < 3; r++) {
    const cx = r * s3;
    const ids = [30, 90, 150, 210, 270, 330].map((d) => get(hv(cx, d), el(r, d)));
    for (let k = 0; k < 6; k++) {
      const a = ids[k]!, c = ids[(k + 1) % 6]!;
      if (!b.bonds.some(([x, y]) => (x === a && y === c) || (x === c && y === a))) b.bond(a, c, (r + k) % 2 ? 2 : 1);
    }
  }
  // carbonyls on the pyrimidine ring (C2 at 30°, C4 at 270°)
  const r2 = 2 * s3;
  b.out(get(hv(r2, 30), 'C'), [r2, 0], 1.23, 'O'); b.bonds[b.bonds.length - 1]![2] = 2;
  b.out(get(hv(r2, 270), 'C'), [r2, 0], 1.23, 'O'); b.bonds[b.bonds.length - 1]![2] = 2;
  // 7,8-dimethyl on the benzene ring, ribityl stub on N10
  b.out(get(hv(0, 150), 'C'), [0, 0], 1.5, 'C');
  b.out(get(hv(0, 210), 'C'), [0, 0], 1.5, 'C');
  const n10 = get(hv(s3, 90), 'N');
  const rb = b.out(n10, [s3, 0], 1.47, 'C');
  b.out(rb, [s3, 0], 1.5, 'C', 0.6);
  return scale(b.done());
}

/** nicotinamide ring of NADP⁺ (N1 bottom, C4 top = hydride acceptor) */
export function nicotinamide(): { mol: Mol; c4: number } {
  const b = new B();
  const R = 1.4;
  const ids: number[] = [];
  const degs = [90, 30, -30, 270, 210, 150]; // C4, C3, C2, N1, C6, C5
  const els: El[] = ['C', 'C', 'C', 'N', 'C', 'C'];
  degs.forEach((d, i) => ids.push(b.add(R * Math.cos(d * D2R), R * Math.sin(d * D2R), 0, els[i]!)));
  for (let k = 0; k < 6; k++) b.bond(ids[k]!, ids[(k + 1) % 6]!, k % 2 ? 2 : 1);
  const am = b.out(ids[1]!, [0, 0], 1.5, 'C');
  b.out(am, [0, 0], 1.23, 'O'); b.bonds[b.bonds.length - 1]![2] = 2;
  b.out(am, [0, 0], 1.33, 'N', -0.3);
  const rib = b.out(ids[3]!, [0, 0], 1.47, 'C');
  b.out(rib, [0, 0], 1.45, 'O', 0.5);
  return { mol: scale(b.done()), c4: ids[0]! };
}

/** β-carotene: C40, 11 conjugated C=C, two β-ionone rings. Lies along +x, centred. */
export function carotenoid(): Mol {
  const b = new B();
  const n = 18;
  const ids: number[] = [];
  const step = 1.25, half = (n - 1) * step * 0.5;
  for (let i = 0; i < n; i++) ids.push(b.add(i * step - half, (i % 2 ? 0.45 : -0.45), 0.2 * Math.sin(i * 0.4), 'C'));
  for (let i = 0; i < n - 1; i++) b.bond(ids[i]!, ids[i + 1]!, i % 2 ? 1 : 2);
  for (const i of [2, 6, 11, 15]) { // methyls at chain positions 3, 7, 12, 16
    const p = b.pos(ids[i]!);
    const m = b.add(p[0], p[1] + (i % 2 ? 1.5 : -1.5), p[2] + 0.2, 'C');
    b.bond(ids[i]!, m);
  }
  for (const side of [-1, 1]) {
    const end = ids[side < 0 ? 0 : n - 1]!;
    const p = b.pos(end);
    const centre: [number, number] = [p[0] + side * 2.9, p[1]];
    const ring: number[] = [];
    for (let k = 0; k < 6; k++) {
      const a = (side < 0 ? 0 : 180) + 60 * k;
      ring.push(b.add(centre[0] + 1.4 * Math.cos(a * D2R), centre[1] + 1.4 * Math.sin(a * D2R), p[2], 'C'));
    }
    for (let k = 0; k < 6; k++) b.bond(ring[k]!, ring[(k + 1) % 6]!, k === 0 ? 2 : 1);
    b.bond(end, ring[0]!);
    // Each beta-ionone ring has one methyl at C2 and two at C6.
    b.out(ring[1]!, centre, 1.5, 'C');
    b.out(ring[5]!, centre, 1.1, 'C', 1.0);
    b.out(ring[5]!, centre, 1.1, 'C', -1.0);
  }
  return scale(b.done());
}

export function merge(parts: { mol: Mol; pos: Vec3; rotZ?: number; rotY?: number; rotX?: number; s?: number }[]): Mol {
  const atoms: Atom[] = [];
  const bonds: Bond[] = [];
  for (const { mol, pos, rotZ = 0, rotY = 0, rotX = 0, s = 1 } of parts) {
    const base = atoms.length;
    const cz = Math.cos(rotZ), sz = Math.sin(rotZ), cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
    for (const a of mol.atoms) {
      let [x, y, z] = a.p;
      x *= s; y *= s; z *= s;
      [y, z] = [y * cx - z * sx, y * sx + z * cx];
      [x, z] = [x * cy + z * sy, -x * sy + z * cy];
      [x, y] = [x * cz - y * sz, x * sz + y * cz];
      atoms.push({ el: a.el, p: [x + pos[0], y + pos[1], z + pos[2]] });
    }
    for (const [i, j, o] of mol.bonds) bonds.push([i + base, j + base, o]);
  }
  return { atoms, bonds };
}
