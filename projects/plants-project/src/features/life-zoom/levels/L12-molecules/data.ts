import type { LevelMeta } from '../../core/types';
import { ELEMENTS, type ElementSymbol } from '../../exploration/catalog';
import { bi as b, deepNode as n, deepQuiz as q } from '../deepData';
import { ELEMENT_NODE } from './geometry';

export const meta: LevelMeta = {
  id: 'L12', order: 12, title: b('Molecules & bonds', 'سالمے اور بندھن'),
  tagline: b('Choose any atom. There is another world inside.', 'کوئی بھی ایٹم چنیں۔ اس کے اندر ایک اور دنیا ہے۔'),
  scaleLog10m: -9, scaleLabel: '≈ 1 nm', theme: { sky: '#071525', accent: '#7dd3fc' },
  labelTargets: ['L12.hydrogen','L12.carbon','L12.oxygen','L12.nitrogen','L12.phosphorus','L12.magnesium','L12.silicon'],
};
export const nodes = (Object.keys(ELEMENTS) as ElementSymbol[]).map((symbol, i) => {
  const e = ELEMENTS[symbol];
  return n(`L12.${ELEMENT_NODE[symbol]}`, e.name, [Math.cos(i) * 1.4, Math.sin(i) * 1.4, 0],
    b(`${e.name.en} is an element. Its atoms have ${e.number} proton${e.number === 1 ? '' : 's'}. Open a neutral reference atom to inspect its structure.`, `${e.name.ur} ایک عنصر ہے۔ اس کے ایٹم میں ${e.number} پروٹان ہوتے ہیں۔ ساخت دیکھنے کے لیے غیر باردار مثالی ایٹم کھولیں۔`),
    [b(`The symbol ${symbol} identifies this element.`, `${symbol} اس عنصر کی علامت ہے۔`), b(`A neutral ${symbol} atom has ${e.number} electrons.`, `غیر باردار ${symbol} ایٹم میں ${e.number} الیکٹران ہوتے ہیں۔`), b('The colours and balls help identify atoms; actual atoms are not coloured solid marbles.', 'رنگ اور گولے ایٹم پہچاننے میں مدد دیتے ہیں؛ اصل ایٹم رنگین ٹھوس گولیاں نہیں ہیں۔')],
    { kind: 'molecule', zoomTo: 'L13', focusDistance: 2.8 },
    b('Atoms in molecules share or redistribute electron density. The isolated neutral-atom view is a reference, not the exact bonded electron distribution.', 'سالموں میں ایٹم الیکٹران کثافت کو مشترک کرتے یا بانٹتے ہیں۔ الگ غیر باردار ایٹم کا منظر ایک حوالہ ہے، بندھن والے الیکٹرانوں کی عین تقسیم نہیں۔'));
});
nodes.push(n('L12.bond',b('Chemical bond','کیمیائی بندھن'),[0,0,0],b('A bond links atoms through interactions involving their electrons. Sticks are a diagram convention.', 'بندھن ایٹموں کو ان کے الیکٹرانوں کے باہمی عمل سے جوڑتا ہے۔ ڈنڈیاں خاکے کی علامت ہیں۔'),[b('A single covalent bond contains a shared electron pair.','ایک اکہرے اشتراکی بندھن میں الیکٹرانوں کا مشترک جوڑا ہوتا ہے۔'),b('A double bond shares two electron pairs.','دوہرا بندھن الیکٹرانوں کے دو جوڑے مشترک کرتا ہے۔'),b('Atoms vibrate; bonds are not rigid rods.','ایٹم تھرتھراتے ہیں؛ بندھن سخت سلاخیں نہیں ہیں۔')],{kind:'structure'}));

export const quiz = q('L12', [
  [b('What does each coloured ball represent?', 'ہر رنگین گولا کیا ظاہر کرتا ہے؟'),[b('An atom','ایک ایٹم'),b('A cell','ایک خلیہ'),b('A planet','ایک سیارہ'),b('A complete organism','ایک مکمل جاندار')],0,b('The ball-and-stick representation distinguishes atoms and chemical bonds.','گولا اور ڈنڈی کا نمونہ ایٹموں اور کیمیائی بندھنوں کو الگ دکھاتا ہے۔')],
  [b('What is the approximate H–O–H angle in a water molecule?', 'پانی کے سالمے میں H–O–H زاویہ تقریباً کتنا ہے؟'),[b('104.5°','104.5°'),b('180°','180°'),b('0°','0°'),b('360°','360°')],0,b('A water molecule is bent, with an angle near 104.5°.','پانی کا سالمہ مڑا ہوا ہے اور زاویہ تقریباً 104.5° ہے۔')],
  [b('What is the shape of an isolated CO₂ molecule?', 'الگ CO₂ سالمے کی شکل کیا ہے؟'),[b('Linear','سیدھی'),b('Bent like water','پانی کی طرح مڑی ہوئی'),b('A cube','مکعب'),b('A helix','پیچ دار')],0,b('The O=C=O atoms lie on a line, giving a 180° angle.','O=C=O کے ایٹم ایک خط پر ہوتے ہیں اور 180° زاویہ بنتا ہے۔')],
  [b('How many atoms are in one glucose molecule, C₆H₁₂O₆?', 'گلوکوز C₆H₁₂O₆ کے ایک سالمے میں کتنے ایٹم ہیں؟'),[b('24','24'),b('6','6'),b('12','12'),b('18','18')],0,b('Add the subscripts: 6 + 12 + 6 = 24 atoms.','ذیلی اعداد جمع کریں: 6 + 12 + 6 = 24 ایٹم۔')],
  [b('What is glycine?', 'گلائسین کیا ہے؟'),[b('An amino acid','ایک امینو ایسڈ'),b('An entire protein','ایک مکمل پروٹین'),b('A mineral lattice','ایک معدنی جالی'),b('An electron shell','ایک الیکٹرانی خول')],0,b('Glycine is one amino acid; a protein contains a linked chain of amino acids.','گلائسین ایک امینو ایسڈ ہے؛ پروٹین میں امینو ایسڈ کی جڑی ہوئی زنجیر ہوتی ہے۔')],
  [b('Why does the silica motif show four oxygens around silicon although the formula is SiO₂?', 'SiO₂ فارمولے کے باوجود سلیکا کی اکائی میں سلیکون کے گرد چار آکسیجن کیوں ہیں؟'),[b('Oxygen atoms are shared by neighbouring tetrahedra','آکسیجن ایٹم ساتھ والی چہارسطحی اکائیوں میں مشترک ہیں'),b('The formula contains no silicon','فارمولے میں سلیکون نہیں'),b('Atoms disappear when zoomed','زوم کرنے پر ایٹم غائب ہوتے ہیں'),b('The mineral is water','معدن پانی ہے')],0,b('Sharing each oxygen between two silicon centres gives the overall 1:2 ratio.','ہر آکسیجن دو سلیکون مراکز میں مشترک ہونے سے مجموعی تناسب 1:2 ہوتا ہے۔'),true],
  [b('What makes a neutral carbon atom carbon?', 'غیر باردار کاربن ایٹم کو کاربن کیا بناتا ہے؟'),[b('Its six protons','اس کے چھ پروٹان'),b('Its colour in the model','نمونے میں اس کا رنگ'),b('Its exact number of bonds','اس کے بندھنوں کی مقررہ تعداد'),b('Its position on the screen','سکرین پر اس کی جگہ')],0,b('Atomic number, the number of protons, determines the element.','ایٹمی عدد یعنی پروٹانوں کی تعداد عنصر کی شناخت طے کرتی ہے۔')],
  [b('Does the isolated atom view reproduce the exact electron density in a molecule?', 'کیا الگ ایٹم کا منظر سالمے میں الیکٹران کی عین کثافت دکھاتا ہے؟'),[b('No; bonding redistributes electron density','نہیں؛ بندھن الیکٹران کثافت کو دوبارہ تقسیم کرتا ہے'),b('Yes, every bond is a solid stick','ہاں، ہر بندھن ٹھوس ڈنڈی ہے'),b('Yes, electrons never interact','ہاں، الیکٹران کبھی عمل نہیں کرتے'),b('Molecules contain no electrons','سالموں میں الیکٹران نہیں')],0,b('The atom scene is a neutral reference model; molecular orbitals differ from isolated atomic orbitals.','ایٹم کا منظر غیر باردار حوالہ جاتی نمونہ ہے؛ سالماتی مدار الگ ایٹمی مدار سے مختلف ہوتے ہیں۔'),true],
]);
