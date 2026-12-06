import type { Bi, LevelDefinition, LevelId } from '../core/types';
import type { Tab as LearnTab } from '../learning/lib/store';
import { missions } from '../missions/data';
import { LABS, type LabId } from '../simulation/labs/catalog';
import { ELEMENTS, MATERIALS, MOLECULES, type ElementSymbol, type MaterialId, type MoleculeId } from './catalog';
import type { MenuSection } from './menuState';
import type { SimulationTab } from './moduleNavigation';

export type SearchCategory = 'all' | 'modules' | 'models' | 'objects';
export type SearchTarget =
  | { kind: 'menu'; section: MenuSection }
  | { kind: 'learn'; tab: LearnTab }
  | { kind: 'lab'; id: LabId | null }
  | { kind: 'mission'; id: string | null }
  | { kind: 'simulation'; tab: SimulationTab }
  | { kind: 'tour' | 'photo' }
  | { kind: 'level'; id: LevelId }
  | { kind: 'material'; id: MaterialId }
  | { kind: 'molecule'; id: MoleculeId }
  | { kind: 'element'; symbol: ElementSymbol }
  | { kind: 'node'; id: string };

export interface SearchEntry {
  id: string;
  title: Bi;
  description: Bi;
  type: Bi;
  category: Exclude<SearchCategory, 'all'>;
  target: SearchTarget;
  keywords: string;
  /** Prepared once per registry, not on every typed character. */
  terms: string;
  titleTerms: string[];
}
const b = (en: string, ur: string): Bi => ({ en, ur });
const MODULE = b('Module', 'ماڈیول');
type ModuleEntry = Omit<SearchEntry, 'category' | 'type' | 'terms' | 'titleTerms'>;
const MODULES: ModuleEntry[] = [
  { id: 'menu:explore', title: b('Explore map', 'دریافت کا نقشہ'), description: b('Browse worlds, materials, molecules and elements', 'دنیائیں، مادے، مالیکیول اور عناصر دیکھیں'), keywords: 'map atlas explore discovery naqsha daryaft', target: { kind: 'menu', section: 'explore' } },
  { id: 'menu:learn', title: b('Learn & play', 'سیکھیں اور کھیلیں'), description: b('Learning tools, experiments and guided journeys', 'سیکھنے کے اوزار، تجربات اور رہنمائی والے سفر'), keywords: 'learn learning practice parhai parhayi seekhna taleem', target: { kind: 'menu', section: 'learn' } },
  { id: 'menu:scene', title: b('This scene', 'یہ منظر'), description: b('Current specimen, scene controls and camera reset', 'موجودہ نمونہ، منظر کے کنٹرولز اور کیمرا بحال کریں'), keywords: 'scene controls specimen camera reset mesh model manzar camera', target: { kind: 'menu', section: 'scene' } },
  { id: 'menu:settings', title: b('Settings', 'ترتیبات'), description: b('Language, graphics, labels, sound and display', 'زبان، گرافکس، نام، آواز اور ڈسپلے'), keywords: 'settings preferences quality graphics resolution auto language urdu english audio sound volume fullscreen motion labels awaz awaaz zaban tartibat', target: { kind: 'menu', section: 'settings' } },
  { id: 'menu:help', title: b('How to explore', 'دریافت کیسے کریں'), description: b('Mouse, touch and keyboard controls', 'ماؤس، ٹچ اور کی بورڈ کے طریقے'), keywords: 'help instructions guide shortcuts zoom madad tareeqa tarika', target: { kind: 'menu', section: 'help' } },
  { id: 'learn:quiz', title: b('Quiz', 'کوئز'), description: b('Practise MCQs or open a timed exam', 'کثیر الانتخاب سوالات کی مشق یا وقت والا امتحان'), keywords: 'quiz quizzes mcq mcqs questions test exam imtihan sawal sawalat', target: { kind: 'learn', tab: 'quiz' } },
  { id: 'learn:label', title: b('Label game', 'نام لکھنے کا کھیل'), description: b('Identify parts in the 3D scene', 'تھری ڈی منظر کے حصوں کی پہچان کریں'), keywords: 'label labels game diagram identify naming khel naam pehchan', target: { kind: 'learn', tab: 'label' } },
  { id: 'learn:board', title: b('Board Q&A', 'بورڈ سوال و جواب'), description: b('Short and long questions with model answers', 'مختصر اور تفصیلی سوالات اور نمونہ جوابات'), keywords: 'board questions answers short long notes revision sawal sawalat jawab jawabat', target: { kind: 'learn', tab: 'board' } },
  { id: 'learn:glossary', title: b('Glossary', 'لغت'), description: b('Biology terms and their meanings', 'حیاتیات کی اصطلاحات اور ان کے معنی'), keywords: 'glossary dictionary definitions meanings terms lughat matlab maani', target: { kind: 'learn', tab: 'glossary' } },
  { id: 'learn:progress', title: b('Learning progress', 'سیکھنے کی پیش رفت'), description: b('Review your practice and readiness', 'اپنی مشق اور تیاری کا جائزہ لیں'), keywords: 'progress readiness scores results practice tayari tayyari', target: { kind: 'learn', tab: 'progress' } },
  { id: 'learn:badges', title: b('Badges', 'بیج'), description: b('See your learning achievements', 'اپنی تعلیمی کامیابیاں دیکھیں'), keywords: 'badges awards achievements rewards kamyabi inaam', target: { kind: 'learn', tab: 'badges' } },
  { id: 'labs', title: b('Virtual labs', 'ورچوئل تجربہ گاہ'), description: b('Choose from five interactive experiments', 'پانچ تعاملی تجربات میں سے چنیں'), keywords: 'lab labs laboratory practical practicals experiment experiments tajurba tajurbe tajurbat', target: { kind: 'lab', id: null } },
  { id: 'missions', title: b('Guided missions', 'رہنمائی والے مشن'), description: b('Follow a particle through the living world', 'ایک ذرّے کے ساتھ زندہ دنیا کا سفر کریں'), keywords: 'mission missions journey journeys guide particle safar rahnumai', target: { kind: 'mission', id: null } },
  { id: 'tour', title: b('Grand Tour', 'مکمل رہنمائی والا سفر'), description: b('Take the guided journey through photosynthesis', 'ضیائی تالیف کا رہنمائی والا سفر کریں'), keywords: 'tour tours guided walkthrough cinema story safar kahani photosynthesis', target: { kind: 'tour' } },
  { id: 'photo', title: b('Photo studio', 'تصویر بنائیں'), description: b('Capture the current view and export an image', 'موجودہ منظر کی تصویر بنائیں اور محفوظ کریں'), keywords: 'photo screenshot capture image picture download export tasveer taswir', target: { kind: 'photo' } },
  { id: 'simulation:controls', title: b('Simulation controls', 'سیمولیشن کے کنٹرولز'), description: b('Adjust light, water, CO₂, temperature and day cycles', 'روشنی، پانی، CO₂، درجۂ حرارت اور دن رات بدلیں'), keywords: 'simulation controls light water carbon dioxide temperature day night roshni pani paani garmi din raat', target: { kind: 'simulation', tab: 'controls' } },
  { id: 'simulation:graphs', title: b('Simulation graphs', 'سیمولیشن کے گراف'), description: b('See how conditions affect photosynthesis', 'دیکھیں حالات ضیائی تالیف کو کیسے بدلتے ہیں'), keywords: 'simulation graph graphs chart charts plot rate photosynthesis', target: { kind: 'simulation', tab: 'graphs' } },
  { id: 'simulation:compare', title: b('Compare plant types', 'پودوں کی اقسام کا موازنہ'), description: b('Compare C₃, C₄ and CAM responses', 'C₃، C₄ اور CAM کے ردِعمل کا موازنہ کریں'), keywords: 'simulation compare comparison c3 c4 cam plant types muqabla mawazna', target: { kind: 'simulation', tab: 'compare' } },
];

const LEVEL_ALIASES: Partial<Record<LevelId, string>> = {
  L01: 'sun earth solar sunlight sooraj suraj zameen', L02: 'ecosystem forest river jungle darya',
  L03: 'plant roots stem flower pauda poda jar tana phool', L04: 'leaf leaves patta pata pattay',
  L05: 'stomata stoma guard cells pore masam', L06: 'plant cell khaliya khulya',
  L07: 'chloroplast chlorophyll', L08: 'thylakoid granum grana membrane light reaction',
  L09: 'photosystem electron transport atp synthase molecular', L10: 'calvin cycle carbon fixation c3 c4 cam',
  L11: 'material materials matter cell interior madah mada', L12: 'molecule molecules molecular bonds malikyool',
  L13: 'atom atoms atomic electron orbital aitam atam', L14: 'nucleus nuclei nuclear proton neutron markaz markaza',
};

/** Unicode chemical subscripts and Urdu/Arabic letter variants share the same lookup. */
export function normalizeSearch(value: string): string {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}

const ROMAN_WORDS: Record<string, string> = {
  pani: 'water', paani: 'water', patta: 'leaf', pata: 'leaf', pattay: 'leaf', pattayh: 'leaf',
  sooraj: 'sun', suraj: 'sun', zameen: 'earth', pauda: 'plant', poda: 'plant',
  khaliya: 'cell', khulya: 'cell', aitam: 'atom', atam: 'atom', markaz: 'nucleus', markaza: 'nucleus',
  tajurba: 'experiment', tajurbe: 'experiment', tajurbat: 'experiment', roshni: 'light',
  nishasta: 'starch', awaz: 'sound', awaaz: 'sound', tasveer: 'photo', taswir: 'photo',
};
export function normalizeQuery(value: string): string {
  return normalizeSearch(value).split(' ').map((word) => ROMAN_WORDS[word] ?? word).join(' ');
}

export function buildSearchIndex(levels: readonly LevelDefinition[]): SearchEntry[] {
  const entries: Omit<SearchEntry, 'terms' | 'titleTerms'>[] = MODULES.map((entry) => ({ ...entry, category: 'modules', type: MODULE, keywords: `${entry.keywords} module modules tool tools ماڈیول` }));
  LABS.forEach((lab) => entries.push({ id: `lab:${lab.id}`, title: lab.title, description: lab.blurb, type: b('Practical', 'عملی تجربہ'), category: 'modules', keywords: `${lab.keywords} ${lab.id} lab labs laboratory practical experiment module ماڈیول تجربہ`, target: { kind: 'lab', id: lab.id } }));
  missions.forEach((mission) => entries.push({ id: `mission:${mission.id}`, title: mission.title, description: mission.summary, type: mission.depth === 'advanced' ? b('Mission · advanced', 'مشن · اعلیٰ سطح') : b('Mission', 'مشن'), category: 'modules', keywords: `${mission.id} mission missions journey guided module safar مشن سفر ماڈیول`, target: { kind: 'mission', id: mission.id } }));
  levels.forEach((level) => {
    entries.push({ id: `level:${level.id}`, title: level.title, description: level.tagline, type: b('3D world', 'تھری ڈی دنیا'), category: 'models', keywords: `${level.id} l${Number(level.id.slice(1))} ${LEVEL_ALIASES[level.id] ?? ''} scene level scale world module 3d منظر ماڈیول`, target: { kind: 'level', id: level.id } });
    level.nodes.forEach((node) => entries.push({ id: `node:${node.id}`, title: node.label, description: b(`${level.title.en} · ${node.zoomTo ? 'Go inside' : 'Inspect this part'}`, `${level.title.ur} · ${node.zoomTo ? 'اندر جائیں' : 'اس حصے کو دیکھیں'}`), type: b('Object', 'چیز'), category: 'objects', keywords: `${node.id} ${node.kind} ${node.card.formula ?? ''} ${level.title.en} ${level.title.ur}`, target: { kind: 'node', id: node.id } }));
  });
  Object.values(MATERIALS).forEach((material) => entries.push({ id: `material:${material.id}`, title: material.label, description: material.description, type: b('Material', 'مادہ'), category: 'models', keywords: `${material.id} material matter specimen interior مادہ نمونہ`, target: { kind: 'material', id: material.id } }));
  Object.values(MOLECULES).forEach((molecule) => entries.push({ id: `molecule:${molecule.id}`, title: molecule.label, description: b(`${molecule.formula} · ${molecule.description.en}`, `${molecule.formula} · ${molecule.description.ur}`), type: b('Molecule', 'مالیکیول'), category: 'models', keywords: `${molecule.id} ${molecule.formula} molecule molecular bonds مالیکیول`, target: { kind: 'molecule', id: molecule.id } }));
  Object.values(ELEMENTS).forEach((element) => entries.push({ id: `element:${element.symbol}`, title: element.name, description: b(`${element.symbol} · atomic number ${element.number}`, `${element.symbol} · ایٹمی نمبر ${element.number}`), type: b('Atom', 'ایٹم'), category: 'models', keywords: `${element.symbol} ${element.number} element atom atomic ${element.massNumber} ایٹم عنصر`, target: { kind: 'element', symbol: element.symbol } }));
  const categoryWords = { modules: 'module modules tool tools ماڈیول ماڈیولز', models: 'model models mesh 3d ماڈل', objects: 'object objects part parts چیز اشیا' };
  return entries.map((entry) => ({ ...entry, titleTerms: [normalizeSearch(entry.title.en), normalizeSearch(entry.title.ur)], terms: normalizeSearch(`${entry.title.en} ${entry.title.ur} ${entry.description.en} ${entry.description.ur} ${entry.type.en} ${entry.type.ur} ${entry.keywords} ${categoryWords[entry.category]}`) }));
}

/** Multi-word matches must cover every word; exact names beat incidental mentions. */
export function searchIndex(entries: readonly SearchEntry[], query: string, category: SearchCategory = 'all'): SearchEntry[] {
  const q = normalizeQuery(query);
  if (!q) return [];
  const words = q.split(' ');
  return entries.flatMap((entry, order) => {
    if (category !== 'all' && category !== entry.category) return [];
    const tokens = entry.terms.split(' ');
    if (!words.every((word) => word.length <= 2 ? tokens.some((token) => token.startsWith(word)) : entry.terms.includes(word))) return [];
    const exact = entry.titleTerms.some((title) => title === q);
    const prefix = entry.titleTerms.some((title) => title.startsWith(q));
    const phrase = entry.titleTerms.some((title) => title.includes(q));
    const allTitle = entry.titleTerms.some((title) => words.every((word) => title.includes(word)));
    const score = (exact ? 500 : prefix ? 300 : phrase ? 200 : allTitle ? 140 : 0)
      + words.filter((word) => entry.titleTerms.some((title) => title.split(' ').includes(word))).length * 30
      + (entry.category === 'modules' ? 8 : entry.category === 'models' ? 4 : 0);
    return [{ entry, score, order }];
  }).sort((a, b) => b.score - a.score || a.order - b.order).map(({ entry }) => entry);
}
