import type { Bi, LevelMeta, NodeDef, NodeKind, QuizItem, Vec3, LevelId } from '../../core/types';
/** PURE DATA — no React/three imports. Level 6: the plant cell (≈ 40 µm). */

type P = [string, string];
const B = (p: P): Bi => ({ en: p[0], ur: p[1] });

interface Spec {
  id: string; kind: NodeKind; label: P; position: Vec3; focusDistance?: number; zoomTo?: LevelId;
  summary: P; role: P; facts: P[]; formula?: string; size?: string; tags?: string[];
  adv: { summary: P; facts: P[]; formula?: string };
}
const make = (s: Spec): NodeDef => ({
  id: s.id, label: B(s.label), kind: s.kind, position: s.position, focusDistance: s.focusDistance, zoomTo: s.zoomTo,
  card: {
    summary: B(s.summary), role: B(s.role), facts: s.facts.map(B), formula: s.formula, sizeLabel: s.size, boardTags: s.tags,
    advanced: { summary: B(s.adv.summary), facts: s.adv.facts.map(B), formula: s.adv.formula },
  },
});

export const meta: LevelMeta = {
  id: 'L06', order: 6,
  title: { en: 'Plant Cell', ur: 'نباتی خلیہ' },
  tagline: { en: 'A city inside a wall', ur: 'دیوار کے اندر ایک شہر' },
  scaleLog10m: -4.4, scaleLabel: '≈ 40 µm',
  theme: { sky: '#071a14', accent: '#a3e635' },
  labelTargets: ['L06.cell-wall', 'L06.plasma-membrane', 'L06.central-vacuole', 'L06.nucleus', 'L06.mitochondrion', 'L06.chloroplast', 'L06.er-golgi', 'L06.peroxisome'],
};

export const nodes: NodeDef[] = [
  make({
    id: 'L06.cell-wall', kind: 'structure', label: ['Cell Wall', 'خلوی دیوار'], position: [-3.35, 1.4, 1.45], focusDistance: 4.5,
    summary: ['A rigid outer layer of cellulose fibres, hemicellulose and pectin that surrounds every plant cell.', 'سیلولوز ریشوں، ہیمی سیلولوز اور پیکٹن سے بنی سخت بیرونی تہ جو ہر نباتی خلیے کو گھیرے رکھتی ہے۔'],
    role: ['Gives the cell its fixed shape and strength and resists turgor pressure so the cell does not burst.', 'خلیے کو مستقل شکل اور مضبوطی دیتی ہے اور تناؤِ خلیہ (ٹرگر) کو سہارتی ہے تاکہ خلیہ پھٹ نہ جائے۔'],
    facts: [
      ['It is made mainly of cellulose microfibrils embedded in a gel of hemicellulose and pectin.', 'یہ بنیادی طور پر سیلولوز کے باریک ریشوں سے بنی ہے جو ہیمی سیلولوز اور پیکٹن کے جیل میں جڑے ہوتے ہیں۔'],
      ['The wall is fully permeable: water, CO₂ and dissolved salts pass through freely. The cell membrane, not the wall, is selective.', 'دیوار مکمل طور پر قابلِ نفوذ ہے: پانی، CO₂ اور محلول نمکیات آسانی سے گزرتے ہیں۔ انتخابی جھلی خلوی جھلی ہے، دیوار نہیں۔'],
      ['Neighbouring cells are glued together by a pectin layer called the middle lamella.', 'پڑوسی خلیے پیکٹن کی ایک تہ سے جڑے ہوتے ہیں جسے درمیانی لیمیلا (middle lamella) کہتے ہیں۔'],
      ['Animal cells have no cell wall. A young plant cell wall is only about 0.1–0.5 µm thick (drawn much thicker here).', 'حیوانی خلیوں میں خلوی دیوار نہیں ہوتی۔ نوجوان نباتی خلیے کی دیوار صرف 0.1 تا 0.5 µm موٹی ہوتی ہے (یہاں واضح کرنے کے لیے بہت موٹی دکھائی گئی ہے)۔'],
    ],
    size: '≈ 0.1–0.5 µm thick', tags: ['Class 9 Biology', 'Cell structure'],
    adv: {
      summary: ['Cellulose synthase rosettes in the plasma membrane spin β‑1,4‑glucan chains into microfibrils guided by cortical microtubules.', 'پلازما جھلی میں موجود سیلولوز سنتھیز روزیٹ β‑1,4 گلوکان زنجیروں کو کارٹیکل مائیکروٹیوبیولز کی رہنمائی میں مائیکروفائبرل میں بُنتے ہیں۔'],
      facts: [
        ['Expansins loosen the wall under acidic conditions (acid-growth, driven by auxin-activated H⁺ pumping) so turgor can stretch the cell.', 'ایکسپینسن تیزابی ماحول میں دیوار کو ڈھیلا کرتے ہیں (آکسن سے فعال H⁺ پمپنگ)، یوں ٹرگر خلیے کو پھیلا سکتا ہے۔'],
        ['Secondary walls of xylem and fibres are strengthened by lignin; the wall network is also the apoplast pathway for water movement.', 'زائلم اور ریشوں کی ثانوی دیواریں لگنن سے مضبوط ہوتی ہیں؛ دیواروں کا جال پانی کی حرکت کا اپوپلاسٹ راستہ بھی ہے۔'],
      ],
    },
  }),
  make({
    id: 'L06.plasma-membrane', kind: 'structure', label: ['Plasma Membrane', 'خلوی جھلی'], position: [-3.14, -1.0, 1.4], focusDistance: 4,
    summary: ['A thin phospholipid bilayer with proteins lying just inside the cell wall.', 'پروٹینز سمیت فاسفولپڈ کی باریک دوہری تہ جو خلوی دیوار کے بالکل اندر ہوتی ہے۔'],
    role: ['Controls what enters and leaves the cell (selectively permeable) and holds the cytoplasm together.', 'طے کرتی ہے کہ کیا خلیے میں آئے اور کیا نکلے (انتخابی نفوذ پذیر) اور سائٹوپلازم کو سمیٹے رکھتی ہے۔'],
    facts: [
      ['It is about 7–8 nm thick: two layers of phospholipids with embedded proteins (fluid mosaic model).', 'اس کی موٹائی تقریباً 7 تا 8 nm ہے: فاسفولپڈ کی دو تہیں جن میں پروٹینز جڑے ہوتے ہیں (سیال موزیک ماڈل)۔'],
      ['Water crosses by osmosis, partly through aquaporin channels; ions need special transport proteins.', 'پانی تناضح (اوسموسس) سے گزرتا ہے، جزوی طور پر ایکوا پورن نالیوں کے ذریعے؛ آئنوں کو خاص ٹرانسپورٹ پروٹینز چاہییں۔'],
      ['Turgor pressure normally presses the membrane tightly against the cell wall.', 'تناؤِ خلیہ (ٹرگر) عام طور پر جھلی کو دیوار کے ساتھ مضبوطی سے دبائے رکھتا ہے۔'],
      ['In strong salt solution the membrane pulls away from the wall — this is plasmolysis (try the button below the cell).', 'نمک کے گاڑھے محلول میں جھلی دیوار سے الگ ہو جاتی ہے — اسے پلازمولائسس کہتے ہیں (خلیے کے نیچے بٹن آزمائیں)۔'],
    ],
    size: '≈ 7–8 nm thick', tags: ['Class 9 Biology', 'Osmosis'],
    adv: {
      summary: ['Proton-pumping H⁺‑ATPases hyperpolarise the membrane, powering secondary transport of K⁺, sucrose and nitrate.', 'پروٹان پمپ کرنے والے H⁺‑ATPase جھلی کو ہائپرپولرائز کرتے ہیں اور K⁺، سکروز اور نائٹریٹ کی ثانوی ٹرانسپورٹ کو توانائی دیتے ہیں۔'],
      facts: [
        ['Cellulose synthase complexes sit in this membrane and extrude cellulose into the wall.', 'سیلولوز سنتھیز کمپلیکس اسی جھلی میں ہوتے ہیں اور سیلولوز کو دیوار میں خارج کرتے ہیں۔'],
        ['Guard cells control stomata by moving ions across their plasma membranes (see Level 5).', 'محافظ خلیے اپنی پلازما جھلی کے آر پار آئن منتقل کر کے روزنوں کو کنٹرول کرتے ہیں (لیول 5 دیکھیں)۔'],
      ],
    },
  }),
  make({
    id: 'L06.central-vacuole', kind: 'structure', label: ['Central Vacuole', 'مرکزی ویکیول'], position: [-0.2, 0, 0.3], focusDistance: 6,
    summary: ['A huge fluid-filled sac that fills most of a mature plant cell and is wrapped by the tonoplast.', 'مائع سے بھرا ایک بہت بڑا تھیلا جو پختہ نباتی خلیے کا بیشتر حصہ بھر دیتا ہے اور ٹونوپلاسٹ میں لپٹا ہوتا ہے۔'],
    role: ['Stores water and cell sap and builds turgor pressure; pushes the chloroplasts to the thin outer layer near light and CO₂.', 'پانی اور خلوی رس ذخیرہ کرتا اور ٹرگر پیدا کرتا ہے؛ کلوروپلاسٹ کو روشنی اور CO₂ کے قریب بیرونی پتلی تہ میں دھکیل دیتا ہے۔'],
    facts: [
      ['In a mature cell the vacuole can take up 80–90 % of the cell volume.', 'پختہ خلیے میں ویکیول خلیے کے حجم کا 80 تا 90 فیصد گھیر سکتا ہے۔'],
      ['Cell sap holds water, sugars, salts, organic acids and pigments such as anthocyanins (red/blue colours).', 'خلوی رس میں پانی، شکر، نمکیات، نامیاتی تیزاب اور اینتھوسائینن جیسے رنگ (سرخ/نیلے) ہوتے ہیں۔'],
      ['A full vacuole presses the cytoplasm against the wall, keeping the cell firm (turgid).', 'بھرا ہوا ویکیول سائٹوپلازم کو دیوار سے دباتا ہے اور خلیے کو سخت (ٹرگڈ) رکھتا ہے۔'],
      ['It also stores waste products and, in CAM plants like cactus, malic acid made from CO₂ taken in at night.', 'یہ فضلہ مادے بھی جمع کرتا ہے اور کیکٹس جیسے CAM پودوں میں رات کو جذب شدہ CO₂ سے بنا میلک ایسڈ بھی رکھتا ہے۔'],
    ],
    size: '≈ 20–35 µm across', tags: ['Class 9 Biology', 'Turgor'],
    adv: {
      summary: ['V‑ATPase and V‑PPase acidify the vacuole (pH ≈ 5.5) and drive solute uptake; water follows through aquaporins (TIPs).', 'V‑ATPase اور V‑PPase ویکیول کو تیزابی (pH ≈ 5.5) بناتے اور محلول اندر کھینچتے ہیں؛ پانی ایکوا پورنز (TIPs) کے ذریعے پیچھے آتا ہے۔'],
      facts: [
        ['Water potential: Ψ = Ψs + Ψp. Solutes make Ψs negative; wall pressure makes Ψp positive.', 'آبی پوٹینشل: Ψ = Ψs + Ψp۔ محلول Ψs کو منفی کرتے ہیں اور دیوار کا دباؤ Ψp کو مثبت بناتا ہے۔'],
        ['CAM: malate²⁻ accumulates in the vacuole at night and is decarboxylated by day, releasing CO₂ for the Calvin cycle.', 'CAM: رات کو میلیٹ ویکیول میں جمع ہوتا ہے اور دن میں ڈی کاربوکسیلیٹ ہو کر کیلون سائیکل کے لیے CO₂ چھوڑتا ہے۔'],
      ],
      formula: 'Ψ = Ψs + Ψp',
    },
  }),
  make({
    id: 'L06.nucleus', kind: 'structure', label: ['Nucleus', 'مرکزہ'], position: [-1.7, 1.45, -0.1], focusDistance: 3.2,
    summary: ['A double-membrane organelle that holds the cell’s chromosomes and controls its activities.', 'دوہری جھلی والا عضو جو خلیے کے کروموسوم رکھتا اور اس کی سرگرمیوں کو کنٹرول کرتا ہے۔'],
    role: ['Stores the DNA; nuclear genes code for the great majority of chloroplast proteins, which are made in the cytoplasm and imported.', 'DNA محفوظ رکھتا ہے؛ نیوکلیائی جینز کلوروپلاسٹ کے بیشتر پروٹینز کو کوڈ کرتے ہیں جو سائٹوپلازم میں بنتے اور اندر درآمد ہوتے ہیں۔'],
    facts: [
      ['It is surrounded by a double nuclear envelope pierced by nuclear pores.', 'اس کے گرد دوہرا نیوکلیائی غلاف ہوتا ہے جس میں مرکزی مسام (nuclear pores) ہوتے ہیں۔'],
      ['Inside are chromatin (DNA + histone proteins) and the nucleolus.', 'اندر کروماٹن (DNA + ہسٹون پروٹینز) اور نیوکلیولس ہوتے ہیں۔'],
      ['A typical plant nucleus is about 5–10 µm across.', 'عام نباتی مرکزہ تقریباً 5 تا 10 µm چوڑا ہوتا ہے۔'],
      ['In a mature cell the nucleus is pushed to the edge by the large vacuole.', 'پختہ خلیے میں بڑا ویکیول مرکزے کو کنارے کی طرف دھکیل دیتا ہے۔'],
    ],
    size: '≈ 5–10 µm', tags: ['Class 9 Biology', 'Cell structure'],
    adv: {
      summary: ['Light-regulated nuclear genes (e.g. LHCB, rbcS) are switched on by phytochrome and cryptochrome signalling.', 'روشنی سے منضبط نیوکلیائی جینز (مثلاً LHCB، rbcS) فائٹوکروم اور کرپٹوکروم سگنلنگ سے فعال ہوتے ہیں۔'],
      facts: [
        ['Chloroplast proteins made on cytosolic 80S ribosomes carry a transit peptide and enter through the TOC/TIC translocons.', 'سائٹوسولک 80S رائبوسومز پر بنے کلوروپلاسٹ پروٹینز ٹرانزٹ پیپٹائیڈ رکھتے ہیں اور TOC/TIC ٹرانسلوکون سے اندر جاتے ہیں۔'],
        ['The chloroplast genome (plastome) codes for only ~100 genes; the rest are nuclear (e.g. RuBisCO small subunit rbcS).', 'کلوروپلاسٹ جینوم (پلاسٹوم) صرف تقریباً 100 جینز کوڈ کرتا ہے؛ باقی نیوکلیائی ہیں (مثلاً RuBisCO کا چھوٹا ذیلی یونٹ rbcS)۔'],
      ],
    },
  }),
  make({
    id: 'L06.mitochondrion', kind: 'structure', label: ['Mitochondrion', 'مائٹوکانڈریا'], position: [1.55, 1.5, 0.5], focusDistance: 3,
    summary: ['A double-membrane “powerhouse” whose inner membrane is folded into cristae.', 'دوہری جھلی والا “پاور ہاؤس” جس کی اندرونی جھلی تہوں (کرسٹی) میں مڑی ہوتی ہے۔'],
    role: ['Respires day and night: uses O₂ and sugar to make ATP and releases CO₂ — the opposite gas exchange to photosynthesis.', 'دن رات تنفس کرتا ہے: O₂ اور شکر سے ATP بناتا اور CO₂ چھوڑتا ہے — یعنی ضیائی تالیف کے برعکس گیسوں کا تبادلہ۔'],
    facts: [
      ['Cristae greatly increase the inner surface where ATP is made.', 'کرسٹی اندرونی سطح کو بہت بڑھا دیتی ہیں جہاں ATP بنتا ہے۔'],
      ['Typically 0.5–1 µm wide and 1–10 µm long; a plant cell can have hundreds.', 'عموماً 0.5 تا 1 µm چوڑے اور 1 تا 10 µm لمبے؛ ایک نباتی خلیے میں سینکڑوں ہو سکتے ہیں۔'],
      ['Plants respire in the dark and in the light. At night respiration is the only gas exchange left.', 'پودے اندھیرے اور روشنی دونوں میں تنفس کرتے ہیں۔ رات کو صرف تنفس ہی گیسوں کا تبادلہ رہ جاتا ہے۔'],
      ['Like chloroplasts, mitochondria have their own DNA and 70S ribosomes.', 'کلوروپلاسٹ کی طرح مائٹوکانڈریا کا اپنا DNA اور 70S رائبوسومز ہوتے ہیں۔'],
    ],
    formula: 'C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + ATP', size: '≈ 1–10 µm long', tags: ['Class 9 Biology', 'Respiration'],
    adv: {
      summary: ['The Krebs cycle runs in the matrix; the electron transport chain and ATP synthase sit in the cristae membrane.', 'کریبز سائیکل میٹرکس میں چلتا ہے؛ الیکٹران ٹرانسپورٹ زنجیر اور ATP سنتھیز کرسٹی جھلی میں ہوتے ہیں۔'],
      facts: [
        ['In the light, mitochondria also take part in photorespiration (glycine → serine releases CO₂ and NH₃).', 'روشنی میں مائٹوکانڈریا ضیائی تنفس میں بھی حصہ لیتے ہیں (گلائسین → سیرین، CO₂ اور NH₃ خارج ہوتی ہیں)۔'],
        ['Chloroplasts and mitochondria exchange reductant through shuttles (e.g. malate–oxaloacetate), balancing ATP/NADPH needs.', 'کلوروپلاسٹ اور مائٹوکانڈریا شٹلز (مثلاً میلیٹ–آکسالواسیٹیٹ) کے ذریعے ریڈیوسنٹ کا تبادلہ کر کے ATP/NADPH کی ضرورت کو متوازن رکھتے ہیں۔'],
      ],
    },
  }),
  make({
    id: 'L06.chloroplast', kind: 'structure', label: ['Chloroplast', 'کلوروپلاسٹ'], position: [-2.65, -0.45, 0.7], focusDistance: 2.6, zoomTo: 'L07',
    summary: ['The green, lens-shaped organelle where photosynthesis takes place. Double-tap to zoom inside.', 'سبز، عدسے نما عضو جہاں ضیائی تالیف ہوتی ہے۔ اندر جانے کے لیے ڈبل ٹیپ کریں۔'],
    role: ['Captures light energy and uses it to turn CO₂ and water into sugar, releasing O₂.', 'روشنی کی توانائی پکڑ کر CO₂ اور پانی سے شکر بناتا اور O₂ خارج کرتا ہے۔'],
    facts: [
      ['Size about 4–10 µm long and 2–3 µm wide; a mesophyll cell has roughly 20–100 of them.', 'سائز تقریباً 4 تا 10 µm لمبا اور 2 تا 3 µm چوڑا؛ میزوفل خلیے میں تقریباً 20 تا 100 ہوتے ہیں۔'],
      ['It is wrapped by two membranes and contains stacks of thylakoids (grana) in a fluid called stroma.', 'اس پر دو جھلیاں ہوتی ہیں اور اندر سٹروما نامی مائع میں تھائلاکوئڈ کے ڈھیر (گرینا) ہوتے ہیں۔'],
      ['It has its own circular DNA and 70S ribosomes, so it can make some of its own proteins.', 'اس کا اپنا دائرہ نما DNA اور 70S رائبوسومز ہیں، اس لیے یہ اپنے کچھ پروٹینز خود بنا سکتا ہے۔'],
      ['Chlorophyll in its thylakoid membranes absorbs mainly blue and red light and reflects green.', 'اس کی تھائلاکوئڈ جھلیوں میں موجود کلوروفل زیادہ تر نیلی اور سرخ روشنی جذب کرتا اور سبز منعکس کرتا ہے۔'],
    ],
    formula: '6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂', size: '≈ 4–10 µm × 2–3 µm', tags: ['Class 9 Biology', 'Photosynthesis'],
    adv: {
      summary: ['Chloroplasts descend from an endosymbiotic cyanobacterium; they divide by fission and are usually inherited maternally.', 'کلوروپلاسٹ ایک اندرونی ہم زیست سائینو بیکٹیریم کی اولاد ہیں؛ یہ تقسیم (fission) سے بڑھتے ہیں اور عموماً ماں سے وراثت میں ملتے ہیں۔'],
      facts: [
        ['Chloroplast position and shape respond to light: chloroplasts spread in dim light and edge-on in strong light (avoidance movement, blue-light photoreceptor phototropin).', 'کلوروپلاسٹ کی جگہ روشنی پر ردِعمل دیتی ہے: مدھم روشنی میں پھیلتے اور تیز روشنی میں کنارے کے رخ ہو جاتے ہیں (فوٹوٹروپن)۔'],
        ['The plastid family also includes amyloplasts (starch), chromoplasts (pigments) and leucoplasts.', 'پلاسٹڈ خاندان میں امائلوپلاسٹ (نشاستہ)، کرومو پلاسٹ (رنگ) اور لیوکو پلاسٹ بھی شامل ہیں۔'],
      ],
      formula: '6CO₂ + 12H₂O + light → C₆H₁₂O₆ + 6O₂ + 6H₂O',
    },
  }),
  make({
    id: 'L06.cytoplasm', kind: 'structure', label: ['Cytoplasm', 'سائٹوپلازم'], position: [-1.0, -0.3, -1.2], focusDistance: 5,
    summary: ['The jelly-like fluid (cytosol) between the cell membrane and the organelles.', 'خلوی جھلی اور عضویات کے درمیان جیلی نما سیال (سائٹوسول)۔'],
    role: ['Holds the organelles, hosts many enzyme reactions and carries them around by cytoplasmic streaming.', 'عضویات کو تھامتا ہے، بہت سے خامراتی تعاملات کی جگہ ہے اور سائٹوپلازمک بہاؤ سے انہیں گھماتا ہے۔'],
    facts: [
      ['It is about 80 % water with dissolved enzymes, salts, sugars and amino acids.', 'یہ تقریباً 80 فیصد پانی ہے جس میں خامرے، نمکیات، شکر اور امائنو ایسڈ حل ہوتے ہیں۔'],
      ['In a mature plant cell it is squeezed into a thin layer around the big vacuole.', 'پختہ نباتی خلیے میں یہ بڑے ویکیول کے گرد پتلی تہ میں سمٹ جاتا ہے۔'],
      ['Cytoplasmic streaming (cyclosis) circulates chloroplasts and other organelles; it is faster in warm cells.', 'سائٹوپلازمک بہاؤ (سائیکلوسس) کلوروپلاسٹ اور دوسری عضویات کو گھماتا ہے؛ گرم خلیوں میں یہ تیز ہوتا ہے۔'],
      ['Sucrose is made in the cytoplasm from sugar exported by chloroplasts; glycolysis also happens here.', 'سکروز سائٹوپلازم میں کلوروپلاسٹ سے برآمد شدہ شکر سے بنتا ہے؛ گلائکولائسس بھی یہیں ہوتی ہے۔'],
    ],
    tags: ['Class 9 Biology', 'Cell structure'],
    adv: {
      summary: ['Myosin motors walk along actin filaments, dragging organelles and generating streaming — up to ~50–100 µm/s in giant algal cells such as Chara.', 'مائیوسن موٹرز ایکٹن تاروں پر چل کر عضویات کو کھینچتے ہیں؛ چارا جیسے دیو ہیکل الجی خلیوں میں رفتار تقریباً 50 تا 100 µm/s تک ہوتی ہے۔'],
      facts: [
        ['Streaming speeds up mixing, so metabolites reach chloroplasts and the wall faster than diffusion alone would allow.', 'بہاؤ ملاپ تیز کرتا ہے، یوں میٹابولائٹس صرف پھیلاؤ کے مقابلے میں جلد کلوروپلاسٹ اور دیوار تک پہنچتے ہیں۔'],
        ['Cytosol pH ≈ 7.3–7.5 with K⁺ the main cation; free Ca²⁺ is kept at ~100 nM as a signalling messenger.', 'سائٹوسول کا pH ≈ 7.3–7.5 ہے اور K⁺ اہم کیٹائن ہے؛ آزاد Ca²⁺ تقریباً 100 nM رکھا جاتا ہے تاکہ پیغام رساں کا کام دے۔'],
      ],
    },
  }),
  make({
    id: 'L06.er-golgi', kind: 'structure', label: ['ER & Golgi', 'ER اور گالجی'], position: [-0.5, 1.55, 0.45], focusDistance: 3.4,
    summary: ['The endoplasmic reticulum is a network of membrane tubes; Golgi bodies are stacks of flat sacs that sort and package products.', 'اینڈوپلازمک ریٹیکولم جھلی کی نالیوں کا جال ہے؛ گالجی اجسام چپٹی تھیلیوں کے ڈھیر ہیں جو اشیا کو چھانٹ کر پیک کرتے ہیں۔'],
    role: ['Make, fold and ship proteins and lipids; in plants the Golgi builds cell-wall pectin and hemicellulose.', 'پروٹینز اور لپڈز بناتے، تہہ کرتے اور بھیجتے ہیں؛ پودوں میں گالجی دیوار کا پیکٹن اور ہیمی سیلولوز بناتا ہے۔'],
    facts: [
      ['Rough ER has ribosomes on its surface and makes proteins; smooth ER makes lipids.', 'کھردرا ER اپنی سطح پر رائبوسومز رکھتا اور پروٹینز بناتا ہے؛ ہموار ER لپڈز بناتا ہے۔'],
      ['The ER is continuous with the nuclear envelope.', 'ER مرکزی غلاف سے جڑا ہوتا ہے۔'],
      ['A plant cell contains many small Golgi stacks (dictyosomes) that move with cytoplasmic streaming.', 'نباتی خلیے میں بہت سے چھوٹے گالجی ڈھیر (ڈکٹیوسومز) ہوتے ہیں جو سائٹوپلازمک بہاؤ کے ساتھ حرکت کرتے ہیں۔'],
      ['Vesicles carry material from ER to Golgi and from Golgi to the cell wall and vacuole.', 'ویسیکلز مواد کو ER سے گالجی تک اور گالجی سے دیوار اور ویکیول تک لے جاتے ہیں۔'],
    ],
    tags: ['Class 9 Biology', 'Cell structure'],
    adv: {
      summary: ['Part of the chloroplast’s galactolipids are made via an ER-derived (“eukaryotic”) pathway and transferred to the plastid envelope.', 'کلوروپلاسٹ کے گیلیکٹولپڈز کا کچھ حصہ ER سے آنے والے (“یوکیریوٹک”) راستے سے بنتا اور پلاسٹڈ غلاف میں منتقل ہوتا ہے۔'],
      facts: [
        ['ER strands run through plasmodesmata as desmotubules, linking the ER of neighbouring cells.', 'ER کی تاریں پلازموڈیسمیٹا میں ڈیسموٹیوبیول بن کر گزرتی اور پڑوسی خلیوں کے ER کو جوڑتی ہیں۔'],
        ['Golgi cisternae make non-cellulose wall polysaccharides; cellulose itself is made at the plasma membrane.', 'گالجی تھیلیاں سیلولوز کے علاوہ دیواری پولی سیکرائیڈ بناتی ہیں؛ سیلولوز خود پلازما جھلی پر بنتا ہے۔'],
      ],
    },
  }),
  make({
    id: 'L06.peroxisome', kind: 'structure', label: ['Peroxisome', 'پیروکسی سوم'], position: [-2.2, -1.5, 0.6], focusDistance: 2.6,
    summary: ['A small single-membrane organelle packed with oxidative enzymes such as catalase.', 'ایک چھوٹا اکہری جھلی والا عضو جس میں کیٹالیز جیسے آکسیڈیٹو خامرے بھرے ہوتے ہیں۔'],
    role: ['Destroys toxic hydrogen peroxide and, in leaves, helps recycle the by-product of photorespiration.', 'زہریلی ہائیڈروجن پرآکسائیڈ کو تباہ کرتا ہے اور پتوں میں ضیائی تنفس کے ضمنی حاصل کو دوبارہ قابلِ استعمال بنانے میں مدد دیتا ہے۔'],
    facts: [
      ['It is only about 0.5–1 µm across and is bounded by a single membrane.', 'یہ صرف تقریباً 0.5 تا 1 µm چوڑا ہوتا ہے اور ایک جھلی میں گھرا ہوتا ہے۔'],
      ['Catalase splits hydrogen peroxide into water and oxygen.', 'کیٹالیز ہائیڈروجن پرآکسائیڈ کو پانی اور آکسیجن میں توڑتا ہے۔'],
      ['In leaf cells peroxisomes sit next to chloroplasts and mitochondria.', 'پتے کے خلیوں میں پیروکسی سوم کلوروپلاسٹ اور مائٹوکانڈریا کے قریب ہوتے ہیں۔'],
      ['Photorespiration is shared between chloroplast, peroxisome and mitochondrion.', 'ضیائی تنفس کلوروپلاسٹ، پیروکسی سوم اور مائٹوکانڈریا میں بٹا ہوتا ہے۔'],
    ],
    formula: '2H₂O₂ → 2H₂O + O₂', size: '≈ 0.5–1 µm', tags: ['Class 11 Biology', 'Photorespiration'],
    adv: {
      summary: ['Leaf peroxisomes convert glycolate (from RuBisCO’s oxygenase reaction) to glyoxylate and then glycine, producing H₂O₂ that catalase removes.', 'پتے کے پیروکسی سوم گلائکولیٹ (RuBisCO کے آکسیجنیز عمل سے) کو گلائی آکسیلیٹ اور پھر گلائسین میں بدلتے ہیں؛ بننے والی H₂O₂ کو کیٹالیز ہٹاتا ہے۔'],
      facts: [
        ['Glycine goes to the mitochondrion, where two glycines make serine and release CO₂ — this is the CO₂ lost in photorespiration.', 'گلائسین مائٹوکانڈریا میں جاتی ہے جہاں دو گلائسین سے سیرین بنتی اور CO₂ خارج ہوتی ہے — یہی ضیائی تنفس میں ضائع ہونے والی CO₂ ہے۔'],
        ['Glyoxysomes, a related type in germinating oil seeds, convert fat to sugar by the glyoxylate cycle.', 'گلائی آکسی سوم، جو اگتے تیل دار بیجوں میں ملتے ہیں، گلائی آکسیلیٹ سائیکل سے چکنائی کو شکر میں بدلتے ہیں۔'],
      ],
    },
  }),
  make({
    id: 'L06.plasmodesmata', kind: 'structure', label: ['Plasmodesmata', 'پلازموڈیسمیٹا'], position: [2.85, 0.35, 1.6], focusDistance: 3.2,
    summary: ['Tiny channels through the cell walls that connect the cytoplasm of neighbouring plant cells.', 'خلوی دیواروں میں باریک نالیاں جو پڑوسی نباتی خلیوں کے سائٹوپلازم کو آپس میں جوڑتی ہیں۔'],
    role: ['Let sugars, ions and signals pass from cell to cell without crossing a wall.', 'شکر، آئن اور اشارے ایک خلیے سے دوسرے میں بغیر دیوار پار کیے پہنچنے دیتی ہیں۔'],
    facts: [
      ['Each channel is only tens of nanometres wide and lined with plasma membrane.', 'ہر نالی صرف دسیوں نینو میٹر چوڑی ہوتی ہے اور پلازما جھلی سے استر ہوتی ہے۔'],
      ['A thin strand of ER, the desmotubule, runs through the middle.', 'درمیان سے ER کی ایک باریک تار، ڈیسموٹیوبیول، گزرتی ہے۔'],
      ['The whole network of connected cytoplasm is called the symplast.', 'جڑے ہوئے سائٹوپلازم کے پورے جال کو سمپلاسٹ کہتے ہیں۔'],
      ['Sugar made in mesophyll cells can travel through plasmodesmata towards the phloem.', 'میزوفل خلیوں میں بنی شکر پلازموڈیسمیٹا کے ذریعے فلوئم کی طرف جا سکتی ہے۔'],
    ],
    size: '≈ 30–50 nm wide', tags: ['Class 11 Biology', 'Transport'],
    adv: {
      summary: ['Callose deposits at the neck regulate the size exclusion limit; viruses and some proteins can open the channels.', 'گردن پر کیلوس کا جماؤ سائز کی حد کو منضبط کرتا ہے؛ وائرس اور کچھ پروٹینز نالیوں کو کھول سکتے ہیں۔'],
      facts: [
        ['In many species sucrose is loaded into phloem through plasmodesmata (symplastic loading).', 'کئی انواع میں سکروز پلازموڈیسمیٹا کے ذریعے فلوئم میں لادی جاتی ہے (سمپلاسٹی لوڈنگ)۔'],
        ['Short-range RNA and transcription factors also move through them, coordinating development.', 'چھوٹے RNA اور ٹرانسکرپشن فیکٹرز بھی ان سے گزر کر نشوونما کو ہم آہنگ کرتے ہیں۔'],
      ],
    },
  }),
  /* ---------- extra nodes ---------- */
  make({
    id: 'L06.nucleolus', kind: 'structure', label: ['Nucleolus', 'نیوکلیولس'], position: [-1.7, 1.5, 0.16], focusDistance: 2.2,
    summary: ['A dense, membrane-less spot inside the nucleus.', 'مرکزے کے اندر گھنا، بغیر جھلی کا دھبہ۔'],
    role: ['Makes ribosomal RNA and assembles ribosome subunits.', 'رائبوسومل RNA بناتا اور رائبوسوم کے ذیلی حصے تیار کرتا ہے۔'],
    facts: [
      ['It is not surrounded by a membrane.', 'اس کے گرد جھلی نہیں ہوتی۔'],
      ['Cells making lots of protein have a large nucleolus.', 'جو خلیے زیادہ پروٹین بناتے ہیں ان کا نیوکلیولس بڑا ہوتا ہے۔'],
      ['The finished ribosome subunits leave through nuclear pores.', 'تیار رائبوسومی ذیلی حصے مرکزی مسام سے باہر نکلتے ہیں۔'],
      ['Cytoplasmic ribosomes are 80S; chloroplast ribosomes are smaller 70S.', 'سائٹوپلازمک رائبوسومز 80S ہیں؛ کلوروپلاسٹ کے رائبوسومز چھوٹے 70S ہیں۔'],
    ],
    size: '≈ 1–3 µm', tags: ['Class 9 Biology'],
    adv: {
      summary: ['rDNA repeats are transcribed here by RNA polymerase I into a 45S precursor that is cut into 18S, 5.8S and 25S rRNA.', 'rDNA کی تکرار یہاں RNA پولیمریز I سے 45S پیش رو میں نقل ہوتی ہے جو 18S، 5.8S اور 25S rRNA میں کٹتا ہے۔'],
      facts: [
        ['Ribosome assembly takes place in three zones: fibrillar centre, dense fibrillar component and granular component.', 'رائبوسوم کی اسمبلی تین علاقوں میں ہوتی ہے: فائبریلر مرکز، گھنا فائبریلر حصہ اور دانے دار حصہ۔'],
        ['Chloroplast 70S ribosomes have 16S/23S/5S rRNA like bacteria.', 'کلوروپلاسٹ کے 70S رائبوسومز میں بیکٹیریا کی طرح 16S/23S/5S rRNA ہوتے ہیں۔'],
      ],
    },
  }),
  make({
    id: 'L06.nuclear-pore', kind: 'structure', label: ['Nuclear Pore', 'مرکزی مسام'], position: [-1.7, 1.45, 0.34], focusDistance: 2.2,
    summary: ['Ring-shaped protein gates in the double nuclear envelope.', 'دوہرے نیوکلیائی غلاف میں پروٹین کے حلقہ نما دروازے۔'],
    role: ['Control traffic between nucleus and cytoplasm: mRNA and ribosome subunits out, proteins in.', 'مرکزے اور سائٹوپلازم کے درمیان آمد و رفت کو کنٹرول کرتے ہیں: mRNA اور رائبوسومی حصے باہر، پروٹینز اندر۔'],
    facts: [
      ['Each pore is a large complex of about 30 different proteins (nucleoporins).', 'ہر مسام تقریباً 30 مختلف پروٹینز (نیوکلیوپورنز) کا بڑا کمپلیکس ہے۔'],
      ['The pore has eight-fold symmetry and is about 100 nm across.', 'مسام آٹھ گنا تشاکل رکھتا ہے اور تقریباً 100 nm چوڑا ہوتا ہے۔'],
      ['Histones and transcription factors enter; mRNA leaves to be translated.', 'ہسٹون اور ٹرانسکرپشن فیکٹرز اندر آتے ہیں؛ mRNA ترجمے کے لیے باہر جاتی ہے۔'],
      ['Thousands of pores can perforate one nucleus.', 'ایک مرکزے میں ہزاروں مسام ہو سکتے ہیں۔'],
    ],
    size: '≈ 100 nm', tags: ['Class 11 Biology'],
    adv: {
      summary: ['Large cargo needs importin/exportin carriers and the Ran‑GTP gradient; small molecules (< ~40 kDa) diffuse through.', 'بڑے کارگو کو امپورٹن/ایکسپورٹن اور Ran‑GTP گریڈینٹ چاہیے؛ چھوٹے مالیکیول (تقریباً 40 kDa سے کم) پھیل کر گزر جاتے ہیں۔'],
      facts: [
        ['FG-repeat nucleoporins form a selective hydrophobic mesh in the central channel.', 'FG-ریپیٹ نیوکلیوپورنز مرکزی نالی میں انتخابی آبگریز جالی بناتے ہیں۔'],
        ['Chloroplast proteins made from nuclear mRNA depend on this export before being imported into the plastid.', 'نیوکلیائی mRNA سے بننے والے کلوروپلاسٹ پروٹینز پلاسٹڈ میں درآمد سے پہلے اسی برآمد پر منحصر ہیں۔'],
      ],
    },
  }),
  make({
    id: 'L06.tonoplast', kind: 'structure', label: ['Tonoplast', 'ٹونوپلاسٹ'], position: [1.45, 0.5, 0.5], focusDistance: 4,
    summary: ['The single membrane that wraps the central vacuole.', 'مرکزی ویکیول کو لپیٹنے والی اکہری جھلی۔'],
    role: ['Pumps solutes into the vacuole so that water follows by osmosis and turgor builds up.', 'محلول کو ویکیول میں پمپ کرتی ہے تاکہ پانی تناضح سے پیچھے آئے اور ٹرگر بنے۔'],
    facts: [
      ['It is selectively permeable like the cell membrane.', 'یہ خلوی جھلی کی طرح انتخابی نفوذ پذیر ہے۔'],
      ['Transport proteins here include H⁺ pumps, ion channels and aquaporins.', 'یہاں ٹرانسپورٹ پروٹینز میں H⁺ پمپ، آئن چینل اور ایکوا پورن شامل ہیں۔'],
      ['Sugars and ions collect inside, lowering the water potential of the sap.', 'شکر اور آئن اندر جمع ہو کر رس کا آبی پوٹینشل کم کرتے ہیں۔'],
      ['In CAM plants it lets malic acid in at night.', 'CAM پودوں میں یہ رات کو میلک ایسڈ اندر آنے دیتی ہے۔'],
    ],
    size: '≈ 7–10 nm thick', tags: ['Class 11 Biology', 'Transport'],
    adv: {
      summary: ['V‑ATPase and V‑PPase generate a proton gradient across the tonoplast; antiporters use it to accumulate Na⁺, Ca²⁺ and sugars.', 'V‑ATPase اور V‑PPase ٹونوپلاسٹ پر پروٹان گریڈینٹ بناتے ہیں؛ اینٹی پورٹرز اسے Na⁺، Ca²⁺ اور شکر جمع کرنے کے لیے استعمال کرتے ہیں۔'],
      facts: [
        ['Salt-tolerant plants sequester Na⁺ in the vacuole via NHX antiporters.', 'نمک برداشت کرنے والے پودے NHX اینٹی پورٹرز سے Na⁺ کو ویکیول میں الگ کر دیتے ہیں۔'],
        ['Tonoplast aquaporins (TIPs) allow very fast water flux, matching the plasma membrane.', 'ٹونوپلاسٹ ایکوا پورنز (TIPs) پانی کا بہت تیز بہاؤ ممکن بناتے ہیں۔'],
      ],
    },
  }),
  make({
    id: 'L06.turgor-pressure', kind: 'process', label: ['Turgor Pressure', 'تناؤِ خلیہ (ٹرگر)'], position: [-2.95, 0.0, 1.0], focusDistance: 4,
    summary: ['The outward push of the swollen protoplast against the cell wall.', 'پھولے ہوئے پروٹوپلاسٹ کا دیوار پر باہر کی طرف دباؤ۔'],
    role: ['Keeps leaves and stems firm and powers growth and stomatal opening.', 'پتوں اور تنوں کو سخت رکھتا اور بڑھوتری اور روزنوں کے کھلنے کو قوت دیتا ہے۔'],
    facts: [
      ['A plant cell in pure water takes in water by osmosis until the wall pushes back; it becomes turgid, not burst.', 'خالص پانی میں نباتی خلیہ تناضح سے پانی لیتا ہے جب تک دیوار پیچھے نہ دھکیلے؛ یہ ٹرگڈ ہوتا ہے، پھٹتا نہیں۔'],
      ['In strong salt or sugar solution water leaves and the protoplast shrinks away from the wall: plasmolysis.', 'نمک یا شکر کے گاڑھے محلول میں پانی نکل جاتا ہے اور پروٹوپلاسٹ دیوار سے سکڑ جاتا ہے: پلازمولائسس۔'],
      ['Plasmolysis can be shown in an onion or Rhoeo peel; putting it back in pure water reverses it.', 'پلازمولائسس پیاز یا رہیو کے چھلکے میں دکھایا جا سکتا ہے؛ خالص پانی میں رکھنے سے یہ الٹ جاتا ہے۔'],
      ['Without enough water, cells lose turgor and the plant wilts.', 'پانی کم ہو تو خلیے ٹرگر کھو دیتے ہیں اور پودا مرجھا جاتا ہے۔'],
    ],
    tags: ['Class 9 Biology', 'Osmosis', 'Board topic'],
    adv: {
      summary: ['At full turgor Ψ = 0 (in pure water): the solute potential Ψs is balanced by an equal and opposite pressure potential Ψp.', 'مکمل ٹرگر پر (خالص پانی میں) Ψ = 0 ہوتا ہے: محلول پوٹینشل Ψs کو برابر اور الٹا پریشر پوٹینشل Ψp متوازن کرتا ہے۔'],
      facts: [
        ['Typical turgor pressures are 0.3–1.0 MPa — comparable to or higher than the pressure in a car tyre (≈ 0.2–0.25 MPa gauge).', 'عام ٹرگر دباؤ 0.3 تا 1.0 MPa ہوتا ہے — جو گاڑی کے ٹائر کے دباؤ (تقریباً 0.2 تا 0.25 MPa گیج) کے برابر یا اس سے زیادہ ہے۔'],
        ['At incipient plasmolysis Ψp = 0 and Ψ = Ψs; in a strongly hypertonic solution the protoplast shrinks away and the gap fills with the external solution.', 'ابتدائی پلازمولائسس پر Ψp = 0 اور Ψ = Ψs ہوتا ہے؛ بہت گاڑھے محلول میں پروٹوپلاسٹ سکڑ جاتا ہے اور خلا بیرونی محلول سے بھر جاتا ہے۔'],
      ],
      formula: 'Ψ = Ψs + Ψp',
    },
  }),
];

const q = (n: number, depth: 'basic' | 'advanced', question: P, opts: [P, P, P, P], correct: 0 | 1 | 2 | 3, explanation: P, nodeId: string, boardStyle = false): QuizItem => ({
  id: `L06-q${n}`, levelId: 'L06', question: B(question), options: opts.map(B) as QuizItem['options'], correct, explanation: B(explanation), depth, nodeId, boardStyle,
});

export const quiz: QuizItem[] = [
  q(1, 'basic', ['Which structure gives a plant cell a fixed shape and is absent in animal cells?', 'کون سا ڈھانچا نباتی خلیے کو مستقل شکل دیتا ہے اور حیوانی خلیوں میں نہیں ہوتا؟'],
    [['Cell membrane', 'خلوی جھلی'], ['Cell wall', 'خلوی دیوار'], ['Nucleus', 'مرکزہ'], ['Mitochondrion', 'مائٹوکانڈریا']], 1,
    ['The rigid cellulose cell wall supports the cell; animal cells have only a flexible membrane.', 'سخت سیلولوزی خلوی دیوار خلیے کو سہارا دیتی ہے؛ حیوانی خلیوں میں صرف لچکدار جھلی ہوتی ہے۔'], 'L06.cell-wall', true),
  q(2, 'basic', ['Where does photosynthesis take place in a plant cell?', 'نباتی خلیے میں ضیائی تالیف کہاں ہوتی ہے؟'],
    [['Mitochondria', 'مائٹوکانڈریا'], ['Nucleus', 'مرکزہ'], ['Chloroplasts', 'کلوروپلاسٹ'], ['Vacuole', 'ویکیول']], 2,
    ['Chloroplasts contain chlorophyll and the enzymes for both stages of photosynthesis.', 'کلوروپلاسٹ میں کلوروفل اور ضیائی تالیف کے دونوں مرحلوں کے خامرے ہوتے ہیں۔'], 'L06.chloroplast', true),
  q(3, 'basic', ['What is the main job of the large central vacuole?', 'بڑے مرکزی ویکیول کا بنیادی کام کیا ہے؟'],
    [['Make ATP', 'ATP بنانا'], ['Store cell sap and keep the cell turgid', 'خلوی رس ذخیرہ کرنا اور خلیے کو ٹرگڈ رکھنا'], ['Store DNA', 'DNA محفوظ رکھنا'], ['Make proteins', 'پروٹینز بنانا']], 1,
    ['The vacuole holds water and dissolved substances; its pressure keeps the cell firm.', 'ویکیول پانی اور محلول اشیا رکھتا ہے؛ اس کا دباؤ خلیے کو سخت رکھتا ہے۔'], 'L06.central-vacuole', true),
  q(4, 'basic', ['Which organelle respires in a leaf cell both in the day and at night?', 'پتے کے خلیے میں دن اور رات دونوں میں تنفس کون سا عضو کرتا ہے؟'],
    [['Chloroplast only', 'صرف کلوروپلاسٹ'], ['Mitochondrion', 'مائٹوکانڈریا'], ['Golgi body', 'گالجی جسم'], ['Cell wall', 'خلوی دیوار']], 1,
    ['Mitochondria use O₂ and sugar to make ATP all the time; plants respire in light and dark.', 'مائٹوکانڈریا ہر وقت O₂ اور شکر سے ATP بناتے ہیں؛ پودے روشنی اور اندھیرے دونوں میں تنفس کرتے ہیں۔'], 'L06.mitochondrion'),
  q(5, 'basic', ['Why does a plant cell in pure water become firm but not burst?', 'خالص پانی میں نباتی خلیہ سخت کیوں ہو جاتا ہے مگر پھٹتا کیوں نہیں؟'],
    [['The wall resists the swelling protoplast', 'دیوار پھولتے پروٹوپلاسٹ کو روکتی ہے'], ['The nucleus absorbs water', 'مرکزہ پانی جذب کرتا ہے'], ['Chloroplasts release O₂', 'کلوروپلاسٹ O₂ خارج کرتے ہیں'], ['The membrane is rigid', 'جھلی سخت ہوتی ہے']], 0,
    ['Water enters by osmosis until turgor pressure from the wall balances it.', 'پانی تناضح سے اندر آتا ہے جب تک دیوار کا ٹرگر دباؤ اسے متوازن نہ کر دے۔'], 'L06.turgor-pressure', true),
  q(6, 'basic', ['A plant cell placed in strong salt solution shows…', 'نمک کے گاڑھے محلول میں رکھا گیا نباتی خلیہ دکھاتا ہے…'],
    [['Bursting', 'پھٹ جانا'], ['Plasmolysis', 'پلازمولائسس'], ['Photosynthesis', 'ضیائی تالیف'], ['Cell division', 'خلوی تقسیم']], 1,
    ['Water leaves by osmosis and the membrane pulls away from the wall.', 'پانی تناضح سے نکلتا ہے اور جھلی دیوار سے الگ ہو جاتی ہے۔'], 'L06.plasma-membrane', true),
  q(7, 'basic', ['At night, which gas exchange still occurs in the cell?', 'رات کو خلیے میں گیسوں کا کون سا تبادلہ جاری رہتا ہے؟'],
    [['CO₂ in, O₂ out by chloroplasts', 'کلوروپلاسٹ سے CO₂ اندر، O₂ باہر'], ['O₂ in, CO₂ out by mitochondria', 'مائٹوکانڈریا سے O₂ اندر، CO₂ باہر'], ['No gas exchange at all', 'گیسوں کا کوئی تبادلہ نہیں'], ['N₂ in, O₂ out', 'N₂ اندر، O₂ باہر']], 1,
    ['Light reactions stop in darkness but respiration continues.', 'اندھیرے میں ضیائی تعاملات رک جاتے ہیں مگر تنفس جاری رہتا ہے۔'], 'L06.mitochondrion'),
  q(8, 'advanced', ['Plasmodesmata are best described as…', 'پلازموڈیسمیٹا کی بہترین وضاحت ہے…'],
    [['Pores in the nuclear envelope', 'مرکزی غلاف کے مسام'], ['Plasma-membrane-lined channels with an ER desmotubule through cell walls', 'خلوی دیواروں سے گزرتی پلازما جھلی سے استر نالیاں جن میں ER کا ڈیسموٹیوبیول ہو'], ['Stomatal openings', 'روزنوں کے سوراخ'], ['Cellulose fibres', 'سیلولوز ریشے']], 1,
    ['They link the cytoplasm of adjacent cells into the symplast.', 'یہ پڑوسی خلیوں کے سائٹوپلازم کو سمپلاسٹ میں جوڑتی ہیں۔'], 'L06.plasmodesmata', true),
  q(9, 'advanced', ['Photorespiration involves which three organelles?', 'ضیائی تنفس میں کون سی تین عضویات شامل ہیں؟'],
    [['Nucleus, ER, Golgi', 'مرکزہ، ER، گالجی'], ['Chloroplast, peroxisome, mitochondrion', 'کلوروپلاسٹ، پیروکسی سوم، مائٹوکانڈریا'], ['Vacuole, wall, membrane', 'ویکیول، دیوار، جھلی'], ['Ribosome, nucleolus, cytoplasm', 'رائبوسوم، نیوکلیولس، سائٹوپلازم']], 1,
    ['Glycolate leaves the chloroplast, is converted in the peroxisome and mitochondrion, and CO₂ is released.', 'گلائکولیٹ کلوروپلاسٹ سے نکلتا ہے، پیروکسی سوم اور مائٹوکانڈریا میں بدلتا ہے اور CO₂ خارج ہوتی ہے۔'], 'L06.peroxisome', true),
  q(10, 'advanced', ['Why are chloroplasts of a mature cell found in the thin peripheral cytoplasm?', 'پختہ خلیے کے کلوروپلاسٹ پتلی بیرونی سائٹوپلازم میں کیوں ہوتے ہیں؟'],
    [['They are attached to the nucleus', 'وہ مرکزے سے جڑے ہوتے ہیں'], ['The big vacuole pushes the cytoplasm outward, near light and CO₂ supply', 'بڑا ویکیول سائٹوپلازم کو باہر دھکیلتا ہے، جو روشنی اور CO₂ کے قریب ہوتا ہے'], ['They avoid water', 'وہ پانی سے بچتے ہیں'], ['The wall attracts them', 'دیوار انہیں کھینچتی ہے']], 1,
    ['The central vacuole leaves only a thin layer of cytoplasm at the cell edge, short for diffusion of CO₂ and light capture.', 'مرکزی ویکیول سائٹوپلازم کی صرف پتلی تہ کنارے پر چھوڑتا ہے جو CO₂ کے پھیلاؤ اور روشنی کے حصول کے لیے مناسب ہے۔'], 'L06.central-vacuole'),
  q(11, 'advanced', ['At full turgor in pure water, a plant cell has…', 'خالص پانی میں مکمل ٹرگر پر نباتی خلیے میں…'],
    [['Ψ = 0, with Ψs equal and opposite to Ψp', 'Ψ = 0، اور Ψs اور Ψp برابر مگر الٹے ہوتے ہیں'], ['Ψp = 0', 'Ψp = 0'], ['Ψs = 0 and Ψp = 0', 'Ψs = 0 اور Ψp = 0'], ['Ψ strongly negative', 'Ψ بہت منفی']], 0,
    ['At equilibrium with pure water Ψ = Ψs + Ψp = 0.', 'خالص پانی کے ساتھ توازن میں Ψ = Ψs + Ψp = 0 ہوتا ہے۔'], 'L06.turgor-pressure'),
  q(12, 'advanced', ['Most chloroplast proteins are…', 'کلوروپلاسٹ کے بیشتر پروٹینز…'],
    [['Coded by chloroplast DNA only', 'صرف کلوروپلاسٹ DNA سے کوڈ ہوتے ہیں'], ['Coded by nuclear genes, made in the cytosol and imported', 'نیوکلیائی جینز سے کوڈ، سائٹوسول میں بنتے اور درآمد ہوتے ہیں'], ['Made in mitochondria', 'مائٹوکانڈریا میں بنتے ہیں'], ['Made in the vacuole', 'ویکیول میں بنتے ہیں']], 1,
    ['The plastome codes for only about 100 genes; the rest are nuclear and imported via TOC/TIC.', 'پلاسٹوم صرف تقریباً 100 جینز کوڈ کرتا ہے؛ باقی نیوکلیائی ہیں اور TOC/TIC سے درآمد ہوتے ہیں۔'], 'L06.nucleus'),
  q(13, 'advanced', ['The tonoplast helps build turgor mainly by…', 'ٹونوپلاسٹ ٹرگر بنانے میں بنیادی طور پر کیسے مدد کرتا ہے؟'],
    [['Making cellulose', 'سیلولوز بنا کر'], ['Pumping solutes into the vacuole so water follows by osmosis', 'محلول کو ویکیول میں پمپ کر کے تاکہ پانی تناضح سے پیچھے آئے'], ['Splitting water', 'پانی کو توڑ کر'], ['Releasing CO₂', 'CO₂ خارج کر کے']], 1,
    ['Active solute uptake lowers Ψs inside the vacuole, drawing water in.', 'فعال محلول جذب ہونے سے ویکیول میں Ψs کم ہوتا ہے اور پانی اندر کھنچتا ہے۔'], 'L06.tonoplast'),
];
