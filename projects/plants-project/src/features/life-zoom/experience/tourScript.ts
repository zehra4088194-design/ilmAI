/** Grand Tour script — pure data. Node ids come from REQUIRED_NODES (missing ones are skipped at runtime). */
import type { Bi, LevelId, SimInputs } from '../core/types';

export interface Beat {
  level: LevelId;
  caption: Bi;
  focus?: string;
  /** Visible beat length in ms, starting after the scene and camera are ready. */
  ms: number;
  /** delta over TOUR_BASE_SIM applied at beat start */
  sim?: Partial<SimInputs>;
}

export const TOUR_BASE_SIM: Partial<SimInputs> = {
  lightPct: 90, co2Ppm: 420, tempC: 25, waterPct: 85, hourOfDay: 12, wavelengthNm: null, plantType: 'c3', autoDayNight: false,
};
/** Brief overview before focusing a detail, after the engine reports the scene ready. */
export const SETTLE_MS = 800;

const b = (en: string, ur: string): Bi => ({ en, ur });

export const BEATS: Beat[] = [
  { level: 'L01', focus: 'L01.sun', ms: 9000,
    caption: b('Everything starts 150 million km away. Sunlight takes about 8 minutes 20 seconds to reach Earth.', 'سب کچھ 15 کروڑ کلومیٹر دور سے شروع ہوتا ہے۔ سورج کی روشنی تقریباً 8 منٹ 20 سیکنڈ میں زمین تک پہنچتی ہے۔') },
  { level: 'L01', focus: 'L01.photon-stream', ms: 8000,
    caption: b('Light travels as photons — packets of energy. Plants will capture some of it to build food.', 'روشنی فوٹان کی صورت میں سفر کرتی ہے — یہ توانائی کے پیکٹ ہیں۔ پودے اس توانائی کا کچھ حصہ پکڑ کر غذا بناتے ہیں۔') },
  { level: 'L02', focus: 'L02.forest-canopy', ms: 10000,
    caption: b('Zoom into Earth’s surface: an ecosystem. Green plants are producers — they make the food that food chains depend on.', 'زمین کی سطح کی طرف آئیں: ایک ماحولیاتی نظام۔ سبز پودے پیداکار ہیں — وہ وہ غذا بناتے ہیں جس پر غذائی زنجیریں قائم ہیں۔') },
  { level: 'L02', focus: 'L02.oxygen-release', ms: 8000,
    caption: b('In light they take in carbon dioxide and release oxygen — the oxygen we breathe.', 'روشنی میں وہ کاربن ڈائی آکسائیڈ لیتے اور آکسیجن خارج کرتے ہیں — وہی آکسیجن جس میں ہم سانس لیتے ہیں۔') },
  { level: 'L03', focus: 'L03.stem-xylem', ms: 10000,
    caption: b('One plant: roots absorb water, and xylem carries it up to the leaves.', 'ایک پودا: جڑیں پانی جذب کرتی ہیں اور زائلم اسے اوپر پتوں تک پہنچاتا ہے۔') },
  { level: 'L03', focus: 'L03.phloem', ms: 8000,
    caption: b('Sugars made in the leaves travel through the phloem to roots, fruits and growing tips.', 'پتوں میں بننے والی شکر فلوئم کے ذریعے جڑوں، پھلوں اور بڑھتے سروں تک جاتی ہے۔') },
  { level: 'L04', focus: 'L04.palisade-mesophyll', ms: 10000,
    caption: b('Inside a leaf, only 0.1–0.5 mm thick: tightly packed palisade cells hold the most chloroplasts.', 'پتے کے اندر، جس کی موٹائی صرف 0.1 سے 0.5 ملی میٹر ہے: گنجان پیلی سیڈ خلیوں میں سب سے زیادہ کلوروپلاسٹ ہوتے ہیں۔') },
  { level: 'L04', focus: 'L04.stoma', ms: 8000,
    caption: b('Tiny pores called stomata let CO₂ in, and oxygen and water vapour out.', 'روزنے نامی چھوٹے سوراخ CO₂ کو اندر آنے اور آکسیجن و آبی بخارات کو باہر نکلنے دیتے ہیں۔') },
  { level: 'L05', focus: 'L05.guard-cell', ms: 10000, sim: { lightPct: 95, waterPct: 90 },
    caption: b('Two guard cells control each pore. In light they take up K⁺, water follows by osmosis, turgor rises and the pore opens.', 'ہر روزن کو دو محافظ خلیے کنٹرول کرتے ہیں۔ روشنی میں وہ K⁺ لیتے ہیں، تناضح سے پانی آتا ہے، تناؤ بڑھتا ہے اور روزن کھل جاتا ہے۔') },
  { level: 'L05', focus: 'L05.aba-signal', ms: 8000, sim: { waterPct: 12 },
    caption: b('In drought the hormone ABA makes guard cells lose K⁺ and water — the pore closes to save water.', 'خشک سالی میں ہارمون ABA محافظ خلیوں سے K⁺ اور پانی نکلوا دیتا ہے — پانی بچانے کے لیے روزن بند ہو جاتا ہے۔') },
  { level: 'L06', focus: 'L06.chloroplast', ms: 10000,
    caption: b('Inside a plant cell: wall, vacuole, nucleus, mitochondria — and chloroplasts, where photosynthesis happens. One mesophyll cell holds about 20–100.', 'پودے کے خلیے کے اندر: خلوی دیوار، ویکیول، مرکزہ، مائٹوکانڈریا — اور کلوروپلاسٹ، جہاں ضیائی تالیف ہوتی ہے۔ ایک میزوفل خلیے میں تقریباً 20 سے 100 ہوتے ہیں۔') },
  { level: 'L07', focus: 'L07.granum', ms: 10000,
    caption: b('A chloroplast is only 4–10 µm long. Stacks of thylakoid discs, the grana, hold the light-capturing machinery.', 'کلوروپلاسٹ صرف 4 سے 10 مائیکرو میٹر لمبا ہوتا ہے۔ تھائلاکوئڈ کی ٹکیوں کے ڈھیر، یعنی گرینا، روشنی پکڑنے کی مشینری رکھتے ہیں۔') },
  { level: 'L07', focus: 'L07.stroma', ms: 8000,
    caption: b('Around them is the stroma, where the sugar-making Calvin cycle runs.', 'ان کے گرد سٹروما ہے، جہاں شکر بنانے والا کیلون سائیکل چلتا ہے۔') },
  { level: 'L08', focus: 'L08.psii', ms: 10000, sim: { lightPct: 100 },
    caption: b('One thylakoid membrane, about 7–8 nm thick. Photosystem II uses light to split water, releasing electrons, H⁺ and oxygen.', 'تھائلاکوئڈ کی ایک جھلی، تقریباً 7 سے 8 نینو میٹر موٹی۔ فوٹو سسٹم II روشنی سے پانی توڑتا ہے اور الیکٹران، H⁺ اور آکسیجن نکلتے ہیں۔') },
  { level: 'L08', focus: 'L08.atp-synthase', ms: 9000, sim: { lightPct: 100 },
    caption: b('Electrons flow along a transport chain while H⁺ builds up in the lumen. H⁺ flowing back through ATP synthase makes ATP; NADPH forms at the end.', 'الیکٹران ٹرانسپورٹ زنجیر میں بہتے ہیں اور لیومن میں H⁺ جمع ہوتے ہیں۔ H⁺ کے اے ٹی پی سنتھیز سے واپس بہنے پر ATP بنتا ہے؛ آخر میں NADPH بنتا ہے۔') },
  { level: 'L09', focus: 'L09.p680', ms: 10000, sim: { lightPct: 100 },
    caption: b('Molecular scale: light energy reaches the P680 reaction centre of chlorophyll a and excites an electron.', 'سالماتی پیمانہ: روشنی کی توانائی کلوروفل a کے P680 تعاملی مرکز تک پہنچ کر ایک الیکٹران کو برانگیختہ کرتی ہے۔') },
  { level: 'L09', focus: 'L09.oec-mn-cluster', ms: 9000, sim: { lightPct: 100 },
    caption: b('The oxygen-evolving complex splits 2H₂O into O₂, 4H⁺ and 4e⁻. The oxygen comes from water, not from CO₂.', 'آکسیجن خارج کرنے والا مرکب 2H₂O کو O₂، 4H⁺ اور 4e⁻ میں توڑتا ہے۔ آکسیجن پانی سے آتی ہے، CO₂ سے نہیں۔') },
  { level: 'L10', focus: 'L10.rubisco', ms: 10000,
    caption: b('Back in the stroma, RuBisCO attaches CO₂ to RuBP (5C). The unstable 6C product splits into two 3-PGA.', 'واپس سٹروما میں، RuBisCO خامرہ CO₂ کو RuBP (5 کاربن) سے جوڑتا ہے۔ غیر مستحکم 6 کاربن مرکب دو 3-PGA میں ٹوٹ جاتا ہے۔') },
  { level: 'L10', focus: 'L10.g3p', ms: 9000,
    caption: b('ATP and NADPH from the light reactions turn 3-PGA into G3P. Three CO₂ give one net G3P, using 9 ATP and 6 NADPH.', 'روشنی والے تعاملات کے ATP اور NADPH 3-PGA کو G3P میں بدلتے ہیں۔ تین CO₂ سے ایک خالص G3P بنتا ہے، جس پر 9 ATP اور 6 NADPH خرچ ہوتے ہیں۔') },
  { level: 'L10', focus: 'L10.glucose-synthesis', ms: 9000,
    caption: b('Six turns make one glucose: 6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂.', 'چھ چکروں سے ایک گلوکوز بنتا ہے: 6CO₂ + 6H₂O + روشنی → C₆H₁₂O₆ + 6O₂۔') },
  { level: 'L10', ms: 9000,
    caption: b('From a star 150 million km away to a molecule inside a leaf — photosynthesis feeds almost all life on Earth.', '15 کروڑ کلومیٹر دور ستارے سے پتے کے اندر ایک مالیکیول تک — ضیائی تالیف زمین پر تقریباً تمام زندگی کو غذا دیتی ہے۔') },
];

export const TOUR_TOTAL_MS = BEATS.reduce((a, x) => a + x.ms, 0);
