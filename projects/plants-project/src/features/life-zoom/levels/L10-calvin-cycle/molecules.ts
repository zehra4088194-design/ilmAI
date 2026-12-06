/**
 * PURE DATA (no three): carbon-skeleton ball-and-stick definitions.
 * Colour code: C grey · C that came from CO₂ violet · O red · phosphate (P) amber. Hydrogens are omitted for clarity.
 * Skeletons are drawn as a zig-zag in the XY plane; every molecule reports its carbon count (`carbons`).
 */
export type El = 'C' | 'X' | 'O' | 'P'; // X = carbon that came from CO₂
export type V3 = [number, number, number];
export interface Atom { el: El; p: V3 }
export interface Mol { id: MolId; atoms: Atom[]; bonds: [number, number, 1 | 2][]; carbons: number }
export type MolId = 'co2' | 'rubp' | 'c6' | 'pga' | 'pgaX' | 'bpg' | 'bpgX' | 'g3p' | 'g3pX' | 'pg2' | 'glucose' | 'sucrose' | 'pep' | 'oaa' | 'malate' | 'pyruvate';

const D = 0.3;
const H = 0.17;
const par = (i: number) => ((i % 2) + 2) % 2;
const zp = (i: number): V3 => [i * D, par(i) ? H : 0, 0];
const up = (i: number) => (par(i) ? 1 : -1);

class B {
  atoms: Atom[] = [];
  bonds: [number, number, 1 | 2][] = [];
  add(el: El, p: V3, to?: number, order: 1 | 2 = 1) {
    const i = this.atoms.push({ el, p }) - 1;
    if (to !== undefined) this.bonds.push([to, i, order]);
    return i;
  }
  chain(n: number, marked: number[] = []) {
    const idx: number[] = [];
    for (let i = 0; i < n; i++) idx.push(this.add(marked.includes(i) ? 'X' : 'C', zp(i), i ? idx[i - 1] : undefined));
    return idx;
  }
  /** substituent straight off carbon i (up or down depending on the zig-zag) */
  sub(c: number, i: number, el: El, order: 1 | 2 = 1, len = 0.34, z = 0) {
    const a = this.atoms[c] as Atom;
    return this.add(el, [a.p[0], a.p[1] + up(i) * len, z], c, order);
  }
  /** ester phosphate  C–O–P  continuing the zig-zag beyond an end carbon */
  phos(c: number, i: number, side: 'start' | 'end', n: number) {
    const o = this.add('O', side === 'start' ? zp(-1) : zp(n), c);
    return this.add('P', side === 'start' ? zp(-2) : zp(n + 1), o);
  }
  /** carboxylate on end carbon c (index i): double-bonded O along the zig-zag, second O off the vertex */
  carboxyl(c: number, i: number, side: 'start' | 'end', n: number) {
    const a = this.atoms[c] as Atom;
    const nxt = side === 'end' ? zp(n) : zp(-1);
    const o1 = this.add('O', nxt, c, 2);
    const o2 = this.add('O', [a.p[0], a.p[1] + up(i) * 0.34, 0], c);
    return [o1, o2];
  }
  done(id: MolId): Mol {
    return { id, atoms: this.atoms, bonds: this.bonds, carbons: this.atoms.filter((a) => a.el === 'C' || a.el === 'X').length };
  }
}

function co2(): Mol {
  const b = new B();
  const c = b.add('X', [0, 0, 0]);
  b.add('O', [-0.3, 0, 0], c, 2);
  b.add('O', [0.3, 0, 0], c, 2);
  return b.done('co2');
}

function rubp(): Mol {
  const b = new B();
  const c = b.chain(5);
  b.sub(c[1]!, 1, 'O', 2); // C2 ketone
  b.sub(c[2]!, 2, 'O'); // C3 OH
  b.sub(c[3]!, 3, 'O'); // C4 OH
  b.phos(c[0]!, 0, 'start', 5);
  b.phos(c[4]!, 4, 'end', 5);
  return b.done('rubp');
}

/** 2-carboxy-3-keto-arabinitol-1,5-bisphosphate: RuBP + CO₂ (the new carboxyl carbon is violet) */
function c6(): Mol {
  const b = new B();
  const c = b.chain(5);
  const x = b.sub(c[1]!, 1, 'X', 1, 0.34); // the carbon from CO₂ on C2
  const xa = b.atoms[x] as Atom;
  b.add('O', [xa.p[0] - 0.2, xa.p[1] + 0.2, 0], x, 2);
  b.add('O', [xa.p[0] + 0.2, xa.p[1] + 0.2, 0], x);
  b.add('O', [0.3, H, -0.34], c[1]!); // C2–OH (towards the viewer's back)
  b.sub(c[2]!, 2, 'O', 2); // C3 keto
  b.sub(c[3]!, 3, 'O'); // C4 OH
  b.phos(c[0]!, 0, 'start', 5);
  b.phos(c[4]!, 4, 'end', 5);
  return b.done('c6');
}

function pga(marked: boolean): Mol {
  const b = new B();
  const c = b.chain(3, marked ? [2] : []); // idx0 = C3 (phosphate end), idx2 = C1 (carboxyl)
  b.sub(c[1]!, 1, 'O'); // C2–OH
  b.phos(c[0]!, 0, 'start', 3);
  b.carboxyl(c[2]!, 2, 'end', 3);
  return b.done(marked ? 'pgaX' : 'pga');
}

function bpg(marked: boolean): Mol {
  const b = new B();
  const c = b.chain(3, marked ? [2] : []);
  b.sub(c[1]!, 1, 'O');
  b.phos(c[0]!, 0, 'start', 3);
  b.add('O', zp(3), c[2]!, 2);
  const o = b.sub(c[2]!, 2, 'O');
  const oa = b.atoms[o] as Atom;
  b.add('P', [oa.p[0], oa.p[1] - 0.3, 0], o);
  return b.done(marked ? 'bpgX' : 'bpg');
}

function g3p(marked: boolean): Mol {
  const b = new B();
  const c = b.chain(3, marked ? [2] : []);
  b.sub(c[1]!, 1, 'O');
  b.phos(c[0]!, 0, 'start', 3);
  b.add('O', zp(3), c[2]!, 2); // aldehyde
  return b.done(marked ? 'g3pX' : 'g3p');
}

/** 2-phosphoglycolate (2 C): the photorespiration by-product */
function pg2(): Mol {
  const b = new B();
  const c = b.chain(2);
  b.phos(c[0]!, 0, 'start', 2);
  b.carboxyl(c[1]!, 1, 'end', 2);
  return b.done('pg2');
}

function glucose(): Mol {
  const b = new B();
  const r = 0.3;
  const at = (k: number, rad: number): V3 => [Math.cos((k * Math.PI) / 3) * rad, Math.sin((k * Math.PI) / 3) * rad, 0];
  const ringO = b.add('O', at(0, r));
  const cs: number[] = [];
  for (let k = 1; k <= 5; k++) cs.push(b.add('C', at(k, r), k === 1 ? ringO : cs[k - 2]));
  b.bonds.push([cs[4]!, ringO, 1]);
  for (let k = 1; k <= 4; k++) b.add('O', at(k, r + 0.3), cs[k - 1]); // OH groups on C1–C4
  const c6a = b.add('C', at(5, r + 0.3), cs[4]!);
  b.add('O', at(5, r + 0.6), c6a);
  return b.done('glucose');
}

/** sucrose = α-glucose (6-ring) + fructose (5-ring) joined by a glycosidic O (12 C) */
function sucrose(): Mol {
  const b = new B();
  const gx = -0.55, fx = 0.55;
  const ga = (deg: number, r: number): V3 => [gx + Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r, 0];
  const fa = (deg: number, r: number): V3 => [fx + Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r, 0];
  const bridge = b.add('O', [0, 0, 0]);
  const g1 = b.add('C', ga(0, 0.3), bridge);
  const g2 = b.add('C', ga(60, 0.3), g1);
  const g3 = b.add('C', ga(120, 0.3), g2);
  const g4 = b.add('C', ga(180, 0.3), g3);
  const g5 = b.add('C', ga(240, 0.3), g4);
  const go = b.add('O', ga(300, 0.3), g5);
  b.bonds.push([go, g1, 1]);
  b.add('O', ga(60, 0.58), g2);
  b.add('O', ga(120, 0.58), g3);
  b.add('O', ga(180, 0.58), g4);
  const g6 = b.add('C', ga(240, 0.58), g5);
  b.add('O', ga(240, 0.86), g6);
  const f2 = b.add('C', fa(180, 0.27), bridge);
  const f3 = b.add('C', fa(252, 0.27), f2);
  const f4 = b.add('C', fa(324, 0.27), f3);
  const f5 = b.add('C', fa(36, 0.27), f4);
  const fo = b.add('O', fa(108, 0.27), f5);
  b.bonds.push([fo, f2, 1]);
  b.add('O', fa(252, 0.55), f3);
  b.add('O', fa(324, 0.55), f4);
  const f6 = b.add('C', fa(36, 0.55), f5);
  b.add('O', fa(36, 0.83), f6);
  const f1 = b.add('C', [fx - 0.2, 0.34, 0.3], f2);
  b.add('O', [fx - 0.2, 0.62, 0.3], f1);
  return b.done('sucrose');
}

function pep(): Mol {
  const b = new B();
  const c = b.chain(3); // idx0 carboxyl, idx1 C2 (enol phosphate), idx2 =CH2
  b.sub(c[1]!, 1, 'O');
  const o = b.atoms.length - 1;
  const oa = b.atoms[o] as Atom;
  b.add('P', [oa.p[0], oa.p[1] + 0.3, 0], o);
  b.bonds[1] = [c[1]!, c[2]!, 2];
  b.carboxyl(c[0]!, 0, 'start', 3);
  return b.done('pep');
}

function oaa(): Mol {
  const b = new B();
  const c = b.chain(4, [3]); // C4 carboxyl carbon came from HCO₃⁻
  b.carboxyl(c[0]!, 0, 'start', 4);
  b.sub(c[1]!, 1, 'O', 2);
  b.carboxyl(c[3]!, 3, 'end', 4);
  return b.done('oaa');
}

function malate(): Mol {
  const b = new B();
  const c = b.chain(4, [3]);
  b.carboxyl(c[0]!, 0, 'start', 4);
  b.sub(c[1]!, 1, 'O');
  b.carboxyl(c[3]!, 3, 'end', 4);
  return b.done('malate');
}

function pyruvate(): Mol {
  const b = new B();
  const c = b.chain(3);
  b.carboxyl(c[0]!, 0, 'start', 3);
  b.sub(c[1]!, 1, 'O', 2);
  return b.done('pyruvate');
}

export const MOLS: Record<MolId, Mol> = {
  co2: co2(), rubp: rubp(), c6: c6(), pga: pga(false), pgaX: pga(true), bpg: bpg(false), bpgX: bpg(true), g3p: g3p(false), g3pX: g3p(true),
  pg2: pg2(), glucose: glucose(), sucrose: sucrose(), pep: pep(), oaa: oaa(), malate: malate(), pyruvate: pyruvate(),
};

/** carbon count shown in labels / asserted by the self-test */
export const CARBONS: Record<MolId, number> = { co2: 1, rubp: 5, c6: 6, pga: 3, pgaX: 3, bpg: 3, bpgX: 3, g3p: 3, g3pX: 3, pg2: 2, glucose: 6, sucrose: 12, pep: 3, oaa: 4, malate: 4, pyruvate: 3 };

export const EL_COLOR: Record<El, string> = { C: '#cbd5e1', X: '#a78bfa', O: '#f43f5e', P: '#fbbf24' };
export const EL_RADIUS: Record<El, number> = { C: 0.085, X: 0.105, O: 0.075, P: 0.115 };
