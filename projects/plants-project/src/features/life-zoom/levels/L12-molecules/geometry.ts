/** Connectivity and illustrative coordinates. Small molecules include every atom.
 * Larger specimens explicitly identify the fragment / omitted hydrogens. */
import type { Bi, Vec3 } from '../../core/types';
import type { ElementSymbol, MoleculeId } from '../../exploration/catalog';
import { chlorophyll } from '../L09-molecular/chem';
import { bi } from '../deepData';

export interface Atom { el: ElementSymbol; p: Vec3 }
export type MolecularBond = [number, number, 1 | 2 | 3];
export interface MolecularGeometry { atoms: Atom[]; bonds: MolecularBond[]; title: Bi; note: Bi; formula: string; whole: boolean }
class Builder {
  atoms: Atom[] = [];
  bonds: MolecularBond[] = [];
  add(el: ElementSymbol, p: Vec3) { this.atoms.push({ el, p }); return this.atoms.length - 1; }
  link(a: number, b: number, order: 1 | 2 | 3 = 1) { this.bonds.push([a, b, order]); }
}

function glucose(): Builder {
  const b = new Builder(), radius = 1.45;
  for (let i = 0; i < 6; i++) { const t = Math.PI / 3 * i; b.add(i === 5 ? 'O' : 'C', [Math.cos(t) * radius, Math.sin(t) * radius, i % 2 ? .16 : -.16]); }
  for (let i = 0; i < 6; i++) b.link(i, (i + 1) % 6);
  b.add('C', [-1.2, -2.5, -.35]); b.link(4, 6);
  for (const [i, x, y, z] of [[0, 2.65, 0, .6], [1, 1.45, 2.3, -.55], [2, -1.45, 2.3, .55], [3, -2.65, 0, -.55], [6, -1.05, -3.7, .3]]) { const o = b.add('O', [x, y, z]); b.link(i, o); }
  // H attached to C1–C5, then two at C6.
  for (let i = 0; i < 5; i++) { const p = b.atoms[i].p; const h = b.add('H', [p[0] * 1.12, p[1] * 1.12, p[2] + (i % 2 ? 1 : -1)]); b.link(i, h); }
  for (const p of [[-2.2, -2.6, -.6], [-.65, -2.65, -1.25]] as Vec3[]) b.link(6, b.add('H', p));
  for (let o = 7; o <= 11; o++) { const p = b.atoms[o].p; const length = Math.hypot(p[0], p[1]); b.link(o, b.add('H', [p[0] + .7 * p[0] / length, p[1] + .7 * p[1] / length, p[2] + .4])); }
  return b;
}

function nucleotide(): Builder {
  const b = new Builder();
  // Deoxyribose: C1′, C2′, C3′, C4′, O4′; C5′.
  const sugar: Vec3[] = [[.7, 0, 0], [.2, -1.1, .3], [-1, -1.1, 0], [-1.55, 0, -.2], [-.4, .65, 0], [-2.8, .5, .2]];
  sugar.forEach((p, i) => b.add(i === 4 ? 'O' : 'C', p));
  for (let i = 0; i < 5; i++) b.link(i, (i + 1) % 5); b.link(3, 5);
  b.link(2, b.add('O', [-1.2, -2.25, .4]));
  const bridge = b.add('O', [-3, 1.6, .3]); b.link(5, bridge);
  const p = b.add('P', [-3.7, 2.65, 0]); b.link(bridge, p);
  b.link(p, b.add('O', [-4.9, 2.45, .2]), 2); b.link(p, b.add('O', [-3.4, 3.75, .6])); b.link(p, b.add('O', [-3.6, 2.9, -1.25]));
  // Adenine purine ring: N9, C8, N7, C5, C4, N3, C2, N1, C6, N6.
  const start = b.atoms.length;
  const base: [ElementSymbol, Vec3][] = [['N', [1.9, .45, 0]], ['C', [3, -.1, 0]], ['N', [3.9, .8, 0]], ['C', [3.35, 1.9, 0]], ['C', [2.1, 1.7, 0]], ['N', [1.55, 2.8, 0]], ['C', [2.2, 3.85, 0]], ['N', [3.45, 3.8, 0]], ['C', [4.05, 2.75, 0]], ['N', [5.35, 2.8, 0]]];
  base.forEach(([el, pos]) => b.add(el, pos)); b.link(0, start);
  for (const [a, c, order] of [[0, 1, 1], [1, 2, 2], [2, 3, 1], [3, 4, 2], [4, 0, 1], [4, 5, 1], [5, 6, 2], [6, 7, 1], [7, 8, 2], [8, 3, 1], [8, 9, 1]] as MolecularBond[]) b.link(start + a, start + c, order);
  return b;
}

function lipid(): Builder {
  const b = new Builder();
  // A glycerophospholipid fragment: two ester-linked short acyl tails.
  const g = [[-.7, 1.2, 0], [.4, 1, 0], [1.4, 1.6, 0]] as Vec3[];
  g.forEach(p => b.add('C', p)); b.link(0, 1); b.link(1, 2);
  for (let k = 0; k < 2; k++) {
    const x = k * 2.1 - 1.7, o = b.add('O', [x, .1, 0]); b.link(k, o);
    const c = b.add('C', [x, -1.1, 0]); b.link(o, c); b.link(c, b.add('O', [x + .8, -1.6, .6]), 2);
    let prev = c;
    for (let i = 0; i < 4; i++) { const a = b.add('C', [x + (i % 2 ? .3 : -.2), -2.2 - i * .95, 0]); b.link(prev, a); prev = a; }
  }
  const o = b.add('O', [2.5, 1.1, 0]); b.link(2, o);
  const p = b.add('P', [3.6, 1.65, 0]); b.link(o, p);
  b.link(p, b.add('O', [4.5, 1.05, .65]), 2); b.link(p, b.add('O', [3.8, 1.8, -1.15]));
  const po = b.add('O', [3.7, 2.95, .1]); b.link(p, po);
  const c1 = b.add('C', [2.7, 3.65, .1]); b.link(po, c1);
  const c2 = b.add('C', [2.85, 4.9, .1]); b.link(c1, c2);
  const n = b.add('N', [1.7, 5.55, .1]); b.link(c2, n);
  for (const p0 of [[.6, 5.05, .1], [1.8, 6.7, .3], [1.65, 5.5, -1.15]] as Vec3[]) b.link(n, b.add('C', p0));
  return b;
}

export function moleculeGeometry(id: MoleculeId): MolecularGeometry {
  const b = new Builder();
  let model: Builder | { atoms: Atom[]; bonds: MolecularBond[] } = b;
  let title = bi('Water', 'پانی'), note = bi('Every atom shown · H–O–H ≈ 104.5°', 'تمام ایٹم دکھائے گئے ہیں · H–O–H ≈ 104.5°'), formula = 'H₂O', whole = true;
  switch (id) {
    case 'water': {
      const a = 52.25 * Math.PI / 180;
      b.add('O', [0, .3, 0]); b.add('H', [Math.sin(a) * 1.65, .3 - Math.cos(a) * 1.65, 0]); b.add('H', [-Math.sin(a) * 1.65, .3 - Math.cos(a) * 1.65, 0]); b.link(0, 1); b.link(0, 2); break;
    }
    case 'oxygen': case 'nitrogen': case 'hydrogen': {
      const el = id === 'oxygen' ? 'O' : id === 'nitrogen' ? 'N' : 'H';
      b.add(el, [-.8, 0, 0]); b.add(el, [.8, 0, 0]); b.link(0, 1, id === 'nitrogen' ? 3 : id === 'oxygen' ? 2 : 1);
      title = bi(`${id[0].toUpperCase()}${id.slice(1)} molecule`, id === 'oxygen' ? 'آکسیجن کا سالمہ' : id === 'nitrogen' ? 'نائٹروجن کا سالمہ' : 'ہائیڈروجن کا سالمہ');
      formula = `${el}₂`; note = bi('Two atoms · select either to explore inside', 'دو ایٹم · کسی کو منتخب کر کے اندر جائیں'); break;
    }
    case 'carbon-dioxide':
      b.add('C', [0, 0, 0]); b.add('O', [-1.85, 0, 0]); b.add('O', [1.85, 0, 0]); b.link(0, 1, 2); b.link(0, 2, 2);
      title = bi('Carbon dioxide', 'کاربن ڈائی آکسائڈ'); formula = 'CO₂'; note = bi('Linear molecule · O=C=O · 180°', 'سیدھا سالمہ · O=C=O · 180°'); break;
    case 'glucose':
      model = glucose(); title = bi('Glucose', 'گلوکوز'); formula = 'C₆H₁₂O₆'; note = bi('24 atoms · illustrative ring conformation', '24 ایٹم · چھلے کی توضیحی شکل'); break;
    case 'cellulose': {
      const g = glucose(), remove = new Set([7, 19, 22]), map = new Map<number, number>();
      g.atoms.forEach((a, i) => { if (!remove.has(i)) map.set(i, b.add(a.el, a.p)); });
      g.bonds.forEach(([a, c, o]) => { if (map.has(a) && map.has(c)) b.link(map.get(a)!, map.get(c)!, o); });
      title = bi('Cellulose repeat unit', 'سیلولوز کی تکراری اکائی'); formula = '(C₆H₁₀O₅)ₙ'; whole = false; note = bi('One repeat · connections to adjacent units are cut', 'ایک اکائی · ساتھ والی اکائیوں کے رابطے کاٹے گئے ہیں'); break;
    }
    case 'protein': {
      [['N', [-1.8, .4, 0]], ['C', [-.5, 0, 0]], ['C', [.8, .5, 0]], ['O', [1.05, 1.75, 0]], ['O', [1.8, -.4, 0]], ['H', [-2.4, -.4, 0]], ['H', [-2, 1.35, 0]], ['H', [-.6, -.7, .8]], ['H', [-.6, -.7, -.8]], ['H', [2.65, -.1, 0]]].forEach(([el, p]) => b.add(el as ElementSymbol, p as Vec3));
      [[0,1,1],[1,2,1],[2,3,2],[2,4,1],[0,5,1],[0,6,1],[1,7,1],[1,8,1],[4,9,1]].forEach(([a,c,o]) => b.link(a,c,o as 1|2));
      title = bi('Glycine · a protein building block', 'گلائسین · پروٹین کی ایک بنیادی اکائی'); formula = 'C₂H₅NO₂'; note = bi('One amino acid · a protein contains a linked chain', 'ایک امینو ایسڈ · پروٹین میں ان کی جڑی ہوئی زنجیر ہوتی ہے'); break;
    }
    case 'dna':
      model = nucleotide(); title = bi('DNA building block · dAMP', 'ڈی این اے کی بنیادی اکائی · dAMP'); formula = 'C₁₀H₁₄N₅O₆P'; whole = false; note = bi('Deoxyadenosine monophosphate · hydrogens omitted', 'ڈی آکسی اڈینوسین مونو فاسفیٹ · ہائیڈروجن نہیں دکھائے گئے'); break;
    case 'lipid':
      model = lipid(); title = bi('Phospholipid fragment', 'فاسفولپڈ کا ایک حصہ'); formula = 'P · O · N · C · H'; whole = false; note = bi('Shortened tails · hydrogens omitted · schematic', 'مختصر دُمیں · ہائیڈروجن نہیں دکھائے گئے · توضیحی نمونہ'); break;
    case 'chlorophyll': {
      const c = chlorophyll({ tail: false, subst: false }); model = { atoms: c.atoms, bonds: c.bonds };
      title = bi('Chlorophyll · magnesium ring core', 'کلوروفل · میگنیشیم والے چھلے کا مرکز'); formula = 'Mg · 4 N'; whole = false; note = bi('Core fragment · tail, side groups and H omitted', 'مرکزی حصہ · دُم، ذیلی گروہ اور H نہیں دکھائے گئے'); break;
    }
    case 'silica':
      b.add('Si', [0,0,0]); for (const p of [[1.3,1.3,1.3],[-1.3,-1.3,1.3],[-1.3,1.3,-1.3],[1.3,-1.3,-1.3]] as Vec3[]) b.link(0,b.add('O',p));
      title = bi('Silica · a network tetrahedron', 'سلیکا · جالی کا ایک چہارسطحی حصہ'); formula = 'SiO₂ network'; whole = false; note = bi('SiO₄ motif · oxygen is shared between tetrahedra', 'SiO₄ اکائی · آکسیجن دو چہارسطحی اکائیوں میں مشترک ہے'); break;
  }
  // Keep all specimens within the same interactive stage, centred by bounds.
  const min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity];
  model.atoms.forEach(a => a.p.forEach((v,k) => { min[k]=Math.min(min[k],v); max[k]=Math.max(max[k],v); }));
  const span = Math.max(...max.map((v,k)=>v-min[k])), s = span > 5.4 ? 5.4/span : span < 2.4 ? 1.4 : 1;
  const atoms = model.atoms.map(a => ({ el:a.el, p:a.p.map((v,k)=>(v-(min[k]+max[k])/2)*s) as Vec3 }));
  return { atoms, bonds:model.bonds, title, note, formula, whole };
}

export const ELEMENT_NODE: Record<ElementSymbol,string> = { H:'hydrogen', He:'helium', C:'carbon', N:'nitrogen', O:'oxygen', P:'phosphorus', S:'sulfur', Mg:'magnesium', Si:'silicon', K:'potassium', Ca:'calcium', Mn:'manganese', Fe:'iron' };
