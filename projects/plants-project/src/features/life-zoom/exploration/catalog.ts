import type { Bi } from '../core/types';

export type MaterialId = 'plant' | 'animal' | 'water' | 'air' | 'mineral' | 'cellulose' | 'protein' | 'dna' | 'lipid' | 'sugar' | 'pigment' | 'plasma';
export type MoleculeId = 'water' | 'oxygen' | 'carbon-dioxide' | 'glucose' | 'cellulose' | 'protein' | 'dna' | 'lipid' | 'chlorophyll' | 'silica' | 'nitrogen' | 'hydrogen';
export type ElementSymbol = 'H' | 'He' | 'C' | 'N' | 'O' | 'P' | 'S' | 'Mg' | 'Si' | 'K' | 'Ca' | 'Mn' | 'Fe';
const b = (en: string, ur: string): Bi => ({ en, ur });

export interface Material {
  id: MaterialId;
  label: Bi;
  description: Bi;
  molecule: MoleculeId;
  color: string;
}

/** These are representative interiors, not a claim that every object has the same composition. */
export const MATERIALS: Record<MaterialId, Material> = {
  plant: { id: 'plant', label: b('Plant tissue', 'پودے کی بافت'), description: b('A patch of plant cells. Enter a wall, membrane, water pocket or nucleus.', 'پودے کے خلیوں کا نمونہ۔ دیوار، جھلی، پانی یا مرکزے کے اندر جائیں۔'), molecule: 'cellulose', color: '#73df9d' },
  animal: { id: 'animal', label: b('Animal tissue', 'جانور کی بافت'), description: b('Animal cells with membranes and nuclei; no cell walls or chloroplasts.', 'جانور کے خلیوں میں جھلی اور مرکزہ ہیں؛ خلیاتی دیوار یا کلوروپلاسٹ نہیں۔'), molecule: 'protein', color: '#f6a7b4' },
  water: { id: 'water', label: b('Water', 'پانی'), description: b('A moving collection of water molecules. Pick a molecule, then an atom.', 'پانی کے متحرک سالمے۔ پہلے ایک سالمہ، پھر اس کا ایٹم منتخب کریں۔'), molecule: 'water', color: '#64caff' },
  air: { id: 'air', label: b('Air', 'ہوا'), description: b('Representative nitrogen and oxygen molecules; trace gases are omitted in this view.', 'نائٹروجن اور آکسیجن کے نمائندہ سالمے؛ اس منظر میں قلیل مقدار کی گیسیں نہیں دکھائی گئیں۔'), molecule: 'nitrogen', color: '#a2c5f8' },
  mineral: { id: 'mineral', label: b('Soil & minerals', 'مٹی اور معدنیات'), description: b('Explore a silicate crystal, one common mineral component of soil.', 'سلیکیٹ قلم کی ساخت دیکھیں، جو مٹی کے عام معدنی اجزا میں سے ایک ہے۔'), molecule: 'silica', color: '#e6bb81' },
  cellulose: { id: 'cellulose', label: b('Cell wall', 'خلیاتی دیوار'), description: b('Cellulose fibres, built from repeating sugar units.', 'سیلولوز کے ریشے جو بار بار جڑنے والی شکری اکائیوں سے بنتے ہیں۔'), molecule: 'cellulose', color: '#b3df89' },
  protein: { id: 'protein', label: b('Proteins', 'پروٹین'), description: b('Folded chains of amino acids. Explore glycine, one of their building blocks.', 'امینو ایسڈ کی تہہ دار زنجیریں۔ ان کی ایک بنیادی اکائی گلائسین کے اندر جائیں۔'), molecule: 'protein', color: '#c4a0ff' },
  dna: { id: 'dna', label: b('DNA', 'ڈی این اے'), description: b('A schematic double helix and a representative molecular fragment.', 'دوہری پیچ دار ساخت اور اس کے سالماتی حصے کا نمائندہ نمونہ۔'), molecule: 'dna', color: '#7ee4e2' },
  lipid: { id: 'lipid', label: b('Membranes & lipids', 'جھلیاں اور چکنائیاں'), description: b('Lipid molecules assemble into the boundaries of cells and organelles.', 'چکنائی کے سالمے خلیوں اور عضیوں کی جھلیاں بناتے ہیں۔'), molecule: 'lipid', color: '#f2c178' },
  sugar: { id: 'sugar', label: b('Sugars & starch', 'شکر اور نشاستہ'), description: b('Explore glucose and the sugar units that build storage carbohydrates.', 'گلوکوز اور ذخیرہ ہونے والے کاربوہائیڈریٹس کی شکری اکائیاں دیکھیں۔'), molecule: 'glucose', color: '#ffd375' },
  pigment: { id: 'pigment', label: b('Chlorophyll', 'کلوروفل'), description: b('Explore the magnesium-containing core of a chlorophyll pigment.', 'کلوروفل کے میگنیشیم والے مرکزی حصے کو دیکھیں۔'), molecule: 'chlorophyll', color: '#73e898' },
  plasma: { id: 'plasma', label: b('Solar plasma', 'شمسی پلازما'), description: b('Ionised matter with free electrons. Atomic views are neutral reference atoms.', 'آزاد الیکٹرانوں والا آئن شدہ مادہ۔ ایٹمی مناظر غیر باردار حوالہ جاتی نمونے ہیں۔'), molecule: 'hydrogen', color: '#ffbd64' },
};

export interface Molecule {
  id: MoleculeId;
  label: Bi;
  formula: string;
  description: Bi;
}

export const MOLECULES: Record<MoleculeId, Molecule> = {
  water: { id: 'water', label: b('Water', 'پانی'), formula: 'H₂O', description: b('Two hydrogen atoms bonded to oxygen; a bent molecule.', 'دو ہائیڈروجن ایٹم آکسیجن سے جڑے ہیں؛ سالمے کی شکل خم دار ہے۔') },
  oxygen: { id: 'oxygen', label: b('Oxygen', 'آکسیجن'), formula: 'O₂', description: b('Two oxygen atoms joined by a double bond.', 'دو آکسیجن ایٹم دوہرے بند سے جڑے ہیں۔') },
  'carbon-dioxide': { id: 'carbon-dioxide', label: b('Carbon dioxide', 'کاربن ڈائی آکسائیڈ'), formula: 'CO₂', description: b('A linear molecule with carbon between two oxygen atoms.', 'سیدھی ساخت میں کاربن دو آکسیجن ایٹموں کے درمیان ہوتا ہے۔') },
  glucose: { id: 'glucose', label: b('Glucose', 'گلوکوز'), formula: 'C₆H₁₂O₆', description: b('A simplified glucose model with all 24 atoms shown.', 'گلوکوز کا سادہ نمونہ جس میں تمام 24 ایٹم دکھائے گئے ہیں۔') },
  cellulose: { id: 'cellulose', label: b('Cellulose unit', 'سیلولوز کی اکائی'), formula: '(C₆H₁₀O₅)ₙ', description: b('A representative sugar-unit fragment of a much longer cellulose chain.', 'سیلولوز کی بہت لمبی زنجیر کی ایک نمائندہ شکری اکائی۔') },
  protein: { id: 'protein', label: b('Glycine · amino acid', 'گلائسین · امینو ایسڈ'), formula: 'C₂H₅NO₂', description: b('One amino acid, a protein building block; a complete neutral glycine reference model.', 'ایک امینو ایسڈ، پروٹین کی بنیادی اکائی؛ غیر باردار گلائسین کا مکمل حوالہ جاتی نمونہ۔') },
  dna: { id: 'dna', label: b('DNA fragment', 'ڈی این اے کا حصہ'), formula: 'DNA fragment', description: b('Selected atoms from a DNA nucleotide; the whole polymer is much larger.', 'ڈی این اے نیوکلیوٹائیڈ کے منتخب ایٹم؛ مکمل زنجیر بہت بڑی ہوتی ہے۔') },
  lipid: { id: 'lipid', label: b('Lipid fragment', 'چکنائی کا حصہ'), formula: 'Lipid fragment', description: b('A schematic lipid head and hydrocarbon tail; a selected molecular fragment.', 'چکنائی کا سادہ سر اور ہائیڈروکاربن دُم؛ سالمے کا منتخب حصہ۔') },
  chlorophyll: { id: 'chlorophyll', label: b('Chlorophyll core', 'کلوروفل کا مرکزی حصہ'), formula: 'Mg–N₄ core', description: b('The magnesium coordination core, not all atoms of chlorophyll.', 'میگنیشیم سے جڑا مرکزی حصہ؛ کلوروفل کے تمام ایٹم نہیں۔') },
  silica: { id: 'silica', label: b('Silicate network', 'سلیکیٹ جال'), formula: 'Si–O network', description: b('A fragment of a connected mineral lattice; silica is not a discrete SiO₂ molecule.', 'معدنی جال کا ایک حصہ؛ سلیکا الگ تھلگ SiO₂ سالموں پر مشتمل نہیں۔') },
  nitrogen: { id: 'nitrogen', label: b('Nitrogen', 'نائٹروجن'), formula: 'N₂', description: b('Two nitrogen atoms joined by a triple bond.', 'دو نائٹروجن ایٹم تہرے بند سے جڑے ہیں۔') },
  hydrogen: { id: 'hydrogen', label: b('Hydrogen molecule', 'ہائیڈروجن کا سالمہ'), formula: 'H₂', description: b('Two hydrogen atoms. This is a molecular reference, not solar plasma.', 'دو ہائیڈروجن ایٹم۔ یہ سالماتی حوالہ ہے، شمسی پلازما نہیں۔') },
};

export interface Element {
  symbol: ElementSymbol;
  name: Bi;
  number: number;
  massNumber: number;
  electrons: number[];
  color: string;
  /** Representative single-bond covalent radius (pm), Cordero et al. 2008. Models are schematic. */
  radiusPm: number;
}
export const ELEMENTS: Record<ElementSymbol, Element> = {
  H: { symbol: 'H', name: b('Hydrogen', 'ہائیڈروجن'), number: 1, massNumber: 1, electrons: [1], color: '#edf6ff', radiusPm: 31 },
  He: { symbol: 'He', name: b('Helium', 'ہیلیم'), number: 2, massNumber: 4, electrons: [2], color: '#f9c6a7', radiusPm: 28 },
  C: { symbol: 'C', name: b('Carbon', 'کاربن'), number: 6, massNumber: 12, electrons: [2, 4], color: '#8cabc9', radiusPm: 76 },
  N: { symbol: 'N', name: b('Nitrogen', 'نائٹروجن'), number: 7, massNumber: 14, electrons: [2, 5], color: '#75a3ff', radiusPm: 71 },
  O: { symbol: 'O', name: b('Oxygen', 'آکسیجن'), number: 8, massNumber: 16, electrons: [2, 6], color: '#ff7e92', radiusPm: 66 },
  P: { symbol: 'P', name: b('Phosphorus', 'فاسفورس'), number: 15, massNumber: 31, electrons: [2, 8, 5], color: '#ffb96c', radiusPm: 107 },
  S: { symbol: 'S', name: b('Sulfur', 'گندھک'), number: 16, massNumber: 32, electrons: [2, 8, 6], color: '#ffe27a', radiusPm: 105 },
  Mg: { symbol: 'Mg', name: b('Magnesium', 'میگنیشیم'), number: 12, massNumber: 24, electrons: [2, 8, 2], color: '#85ecad', radiusPm: 141 },
  Si: { symbol: 'Si', name: b('Silicon', 'سلیکان'), number: 14, massNumber: 28, electrons: [2, 8, 4], color: '#e6bf95', radiusPm: 111 },
  K: { symbol: 'K', name: b('Potassium', 'پوٹاشیم'), number: 19, massNumber: 39, electrons: [2, 8, 8, 1], color: '#d7a2f5', radiusPm: 203 },
  Ca: { symbol: 'Ca', name: b('Calcium', 'کیلشیم'), number: 20, massNumber: 40, electrons: [2, 8, 8, 2], color: '#b6e78d', radiusPm: 176 },
  Mn: { symbol: 'Mn', name: b('Manganese', 'مینگنیز'), number: 25, massNumber: 55, electrons: [2, 8, 13, 2], color: '#de94d7', radiusPm: 139 },
  Fe: { symbol: 'Fe', name: b('Iron', 'لوہا'), number: 26, massNumber: 56, electrons: [2, 8, 14, 2], color: '#e89a72', radiusPm: 132 },
};

export const ELEMENT_NODE: Record<string, ElementSymbol> = {
  hydrogen: 'H', helium: 'He', carbon: 'C', nitrogen: 'N', oxygen: 'O', phosphorus: 'P', sulfur: 'S', magnesium: 'Mg', silicon: 'Si', potassium: 'K', calcium: 'Ca', manganese: 'Mn', iron: 'Fe',
};
