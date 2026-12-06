import type { Bi, LevelMeta, NodeDef, NodeKind, QuizItem, Vec3, LevelId } from '../../core/types';

/** PURE DATA — no React / three / DOM imports. */
const b = (en: string, ur: string): Bi => ({ en, ur });

interface N {
  id: string; label: Bi; kind: NodeKind; position: Vec3; zoomTo?: LevelId; focusDistance?: number;
  summary: Bi; role: Bi; facts: Bi[]; formula?: string; sizeLabel?: string; tags?: string[];
  adv: { summary: Bi; facts: Bi[]; formula?: string };
}
const mk = (n: N): NodeDef => ({
  id: n.id, label: n.label, kind: n.kind, position: n.position, zoomTo: n.zoomTo, focusDistance: n.focusDistance,
  card: { summary: n.summary, role: n.role, facts: n.facts, formula: n.formula, sizeLabel: n.sizeLabel, boardTags: n.tags, advanced: n.adv },
});

export const meta: LevelMeta = {
  id: 'L03', order: 3,
  title: b('Whole Plant', 'مکمل پودا'),
  tagline: b('Roots drink, leaves cook, veins deliver', 'جڑیں پانی پیتی ہیں، پتے غذا پکاتے ہیں، نالیاں پہنچاتی ہیں'),
  scaleLog10m: 0, scaleLabel: '≈ 1 m',
  theme: { sky: '#071a2b', fog: '#071a2b', accent: '#4ade80' },
  labelTargets: ['L03.roots', 'L03.root-hair', 'L03.stem-xylem', 'L03.phloem', 'L03.leaf', 'L03.sunlight-in', 'L03.transpiration-stream', 'L03.fruit-storage'],
};

export const nodes: NodeDef[] = [
  mk({
    id: 'L03.soil-mineral', kind: 'environment', position: [0, -1.2, -0.7], focusDistance: 6, zoomTo: 'L11',
    label: b('Soil · mineral grains', 'مٹی · معدنی ذرات'),
    summary: b('Zoom into the solid soil around the roots to inspect a representative mineral grain.', 'جڑوں کے گرد ٹھوس مٹی میں زوم کر کے ایک نمائندہ معدنی ذرّہ دیکھیں۔'),
    role: b('Soil supports roots and holds water, air and dissolved mineral nutrients around them.', 'مٹی جڑوں کو سہارا دیتی ہے اور ان کے گرد پانی، ہوا اور حل شدہ معدنی غذائی اجزا رکھتی ہے۔'),
    facts: [
      b('Soil is a mixture of mineral particles, organic matter, water and air.', 'مٹی معدنی ذرات، نامیاتی مادے، پانی اور ہوا کا آمیزہ ہے۔'),
      b('Solid mineral grains and the water between them are different parts of soil.', 'ٹھوس معدنی ذرات اور ان کے درمیان موجود پانی مٹی کے الگ اجزا ہیں۔'),
      b('This route uses silica as a representative mineral; it does not mean all soil is pure silica.', 'اس راستے میں سلیکا ایک نمائندہ معدنی مادہ ہے؛ اس کا مطلب یہ نہیں کہ پوری مٹی خالص سلیکا ہے۔'),
      b('Choose the separate soil-water marker to inspect water molecules instead.', 'پانی کے سالمات دیکھنے کے لیے مٹی کے پانی کا الگ نشان منتخب کریں۔'),
    ],
    sizeLabel: 'mineral grain → atomic network', tags: ['Soil', 'Minerals', 'Matter'],
    adv: {
      summary: b('A solid mineral can form an extended atomic network rather than separate small molecules.', 'ٹھوس معدنی مادہ الگ چھوٹے سالمات کے بجائے ایٹموں کا پھیلا ہوا جال بنا سکتا ہے۔'),
      facts: [b('The silica fragment in the material viewer is a schematic sample of a larger structure.', 'مادے کے منظر میں سلیکا کا ٹکڑا ایک بڑی ساخت کا وضاحتی نمونہ ہے۔')],
    },
  }),
  mk({
    id: 'L03.roots', kind: 'structure', position: [0, -1.3, 0], focusDistance: 6,
    label: b('Roots', 'جڑیں'),
    summary: b('Roots hold the plant in the soil and absorb water and mineral ions. The cutaway shows the branching root system.', 'جڑیں پودے کو مٹی میں جماتی ہیں اور پانی اور معدنی آئن جذب کرتی ہیں۔ کٹاؤ میں جڑوں کا شاخ دار نظام نظر آتا ہے۔'),
    role: b('Absorb water and minerals that the leaves need for photosynthesis.', 'پانی اور معدنیات جذب کرتی ہیں جو پتوں کو ضیائی تالیف کے لیے چاہییں۔'),
    facts: [
      b('Roots anchor the plant and may store food (e.g. carrot, radish).', 'جڑیں پودے کو جماتی ہیں اور غذا بھی ذخیرہ کر سکتی ہیں (جیسے گاجر، مولی)۔'),
      b('Most absorption happens near the root tips, where root hairs are found.', 'زیادہ تر جذب جڑ کے سروں کے قریب ہوتا ہے جہاں جڑ کے رُوئیں ہوتے ہیں۔'),
      b('Roots do not photosynthesise; they get sugars from the leaves and respire them.', 'جڑیں ضیائی تالیف نہیں کرتیں؛ انہیں شکر پتوں سے ملتی ہے جسے وہ تنفس میں جلاتی ہیں۔'),
      b('A branching root system gives a very large surface area for absorption.', 'شاخ دار جڑی نظام جذب کے لیے بہت بڑا سطحی رقبہ فراہم کرتا ہے۔'),
    ],
    sizeLabel: '≈ 0.2 – 1 m deep', tags: ['Roots', 'Absorption'],
    adv: {
      summary: b('Water moves from the epidermis through the cortex (apoplast and symplast routes) to the endodermis, where the Casparian strip forces it through cell membranes before it enters the xylem.', 'پانی بشرہ سے کارٹیکس (ایپوپلاسٹ اور سمپلاسٹ راستوں) سے ہو کر اینڈوڈرمس تک پہنچتا ہے جہاں کیسپیرین پٹی اسے خلوی جھلی سے گزرنے پر مجبور کرتی ہے، پھر وہ زائلم میں داخل ہوتا ہے۔'),
      facts: [b('Tap roots (dicots) and fibrous roots (monocots such as grasses) are two common root systems.', 'تاپ جڑیں (دو بیج پتی) اور ریشہ دار جڑیں (یک بیج پتی جیسے گھاسیں) دو عام جڑی نظام ہیں۔')],
    },
  }),
  mk({
    id: 'L03.root-hair', kind: 'structure', position: [2.4, -1.3, 1.25], focusDistance: 4,
    label: b('Root Hair (magnified)', 'جڑ کا رُواں (بڑھا ہوا منظر)'),
    summary: b('A root hair is a thin extension of a root epidermal cell. It greatly increases the surface for absorbing water (by osmosis) and minerals.', 'جڑ کا رُواں جڑ کے بشرے کے خلیے کی باریک توسیع ہے۔ یہ پانی (تناضح سے) اور معدنیات جذب کرنے کی سطح کو بہت بڑھاتا ہے۔'),
    role: b('Absorbs water by osmosis and mineral ions by active transport.', 'پانی تناضح سے اور معدنی آئن فعال نقل سے جذب کرتا ہے۔'),
    facts: [
      b('It has a thin wall and a large surface area, so absorption is fast.', 'اس کی دیوار پتلی اور سطحی رقبہ بڑا ہوتا ہے، اس لیے جذب تیز ہوتا ہے۔'),
      b('Soil water has a higher water potential than the cell sap, so water enters by osmosis.', 'مٹی کے پانی کی صلاحیت خلوی رس سے زیادہ ہوتی ہے، اس لیے پانی تناضح سے اندر آتا ہے۔'),
      b('Mineral ions such as nitrate are often taken up against their concentration gradient by active transport, which uses energy (ATP).', 'نائٹریٹ جیسے معدنی آئن اکثر ارتکاز کے خلاف فعال نقل سے جذب ہوتے ہیں جس میں توانائی (ATP) خرچ ہوتی ہے۔'),
      b('This view is magnified; real root hairs are about 0.1–1 mm long.', 'یہ منظر بڑا کر کے دکھایا گیا ہے؛ حقیقی جڑ کے رُوئیں تقریباً 0.1 تا 1 mm لمبے ہوتے ہیں۔'),
    ],
    formula: 'water: high → low water potential (osmosis)', sizeLabel: '≈ 0.1 – 1 mm long, ≈ 10 µm wide', tags: ['Root hair', 'Osmosis', 'Active transport'],
    adv: {
      summary: b('A root hair cell is a single epidermal cell; its large vacuole keeps water potential low and H⁺-ATPase pumps energise ion uptake.', 'جڑ کا رُواں بشرے کا ایک ہی خلیہ ہے؛ اس کی بڑی ویکیول پانی کی صلاحیت کم رکھتی ہے اور H⁺-ATPase پمپ آئن کے جذب کو توانائی دیتے ہیں۔'),
      facts: [b('Root hairs live only days to weeks and are replaced as the root tip grows.', 'جڑ کے رُوئیں صرف دنوں سے ہفتوں تک زندہ رہتے ہیں اور جڑ کا سرا بڑھنے پر بدلتے رہتے ہیں۔'), b('Water potential Ψ = Ψs + Ψp; water moves to the more negative Ψ.', 'پانی کی صلاحیت Ψ = Ψs + Ψp؛ پانی زیادہ منفی Ψ کی طرف جاتا ہے۔')],
      formula: 'Ψ = Ψs + Ψp',
    },
  }),
  mk({
    id: 'L03.stem-xylem', kind: 'structure', position: [0.05, 1.0, 0], focusDistance: 5,
    label: b('Stem & Xylem', 'تنا اور زائلم'),
    summary: b('The stem holds the leaves up to the light. Inside, xylem tubes carry water and minerals upward from the roots.', 'تنا پتوں کو روشنی کی طرف اٹھائے رکھتا ہے۔ اس کے اندر زائلم نالیاں جڑوں سے پانی اور معدنیات اوپر لے جاتی ہیں۔'),
    role: b('Supplies the water (and minerals) used in the light reactions, and supports the plant.', 'روشنی پر منحصر تعاملات میں استعمال ہونے والا پانی (اور معدنیات) پہنچاتا ہے اور پودے کو سہارا دیتا ہے۔'),
    facts: [
      b('Xylem vessels are dead, hollow tubes strengthened with lignin.', 'زائلم کی نالیاں مردہ، کھوکھلی ہوتی ہیں اور لگنن سے مضبوط ہوتی ہیں۔'),
      b('Xylem carries water and minerals in one direction only: upward.', 'زائلم پانی اور معدنیات صرف ایک سمت — اوپر کی طرف — لے جاتا ہے۔'),
      b('The pull of transpiration draws the water column up, like a drinking straw.', 'عملِ تبخیر کی کھنچاؤ پانی کے ستون کو اوپر کھینچتی ہے، جیسے اسٹرا سے مشروب۔'),
      b('Blue particles show water rising; speed follows how open the stomata are.', 'نیلے ذرات پانی کو چڑھتا دکھاتے ہیں؛ رفتار روزنوں کے کھلنے پر منحصر ہے۔'),
      b('Turn on “X-ray” to see the vessels inside the stem.', '“ایکس رے” آن کریں تاکہ تنے کے اندر کی نالیاں نظر آئیں۔'),
    ],
    sizeLabel: 'vessels ≈ 20–200 µm wide', tags: ['Xylem', 'Transport'],
    adv: {
      summary: b('Water rises by the cohesion–tension mechanism: evaporation from leaf cells creates negative pressure that pulls a continuous column held together by hydrogen bonds (cohesion) and adhesion to vessel walls.', 'پانی ادغام–تناؤ کے طریقے سے چڑھتا ہے: پتے کے خلیوں سے تبخیر منفی دباؤ بناتی ہے جو ہائیڈروجن بانڈز (ادغام) اور نالی کی دیواروں سے چپکاؤ سے جڑے مسلسل ستون کو کھینچتا ہے۔'),
      facts: [b('Root pressure contributes only a little; transpiration pull is the main driving force in tall plants.', 'جڑی دباؤ کا حصہ تھوڑا ہے؛ اونچے پودوں میں اصل قوت عملِ تبخیر کی کھنچاؤ ہے۔'), b('Xylem consists of vessel elements and tracheids; lignin prevents collapse under tension.', 'زائلم ویسل عناصر اور ٹریکیڈز پر مشتمل ہے؛ لگنن تناؤ میں دھنسنے سے بچاتا ہے۔')],
    },
  }),
  mk({
    id: 'L03.phloem', kind: 'structure', position: [-0.6, 1.0, 0.1], focusDistance: 5,
    label: b('Phloem (sugar transport)', 'فلوئم (شکر کی نقل)'),
    summary: b('Phloem tubes carry the sugar made in leaves to places that need it: roots, fruits, buds. Gold particles show the flow.', 'فلوئم کی نالیاں پتوں میں بننے والی شکر کو ان جگہوں تک لے جاتی ہیں جہاں ضرورت ہے: جڑیں، پھل، کونپلیں۔ سنہری ذرات بہاؤ دکھاتے ہیں۔'),
    role: b('Moves the products of photosynthesis (as sucrose) from source to sink.', 'ضیائی تالیف کی پیداوار کو (سکروز کی صورت میں) منبع سے مصرف کی جگہ تک پہنچاتا ہے۔'),
    facts: [
      b('Phloem is made of living sieve tube cells with companion cells.', 'فلوئم زندہ چھلنی نما نالی خلیوں اور ساتھی خلیوں سے بنتا ہے۔'),
      b('The sugar is mainly sucrose; it can move up or down (different tubes, different directions).', 'شکر بنیادی طور پر سکروز ہوتی ہے؛ یہ اوپر یا نیچے جا سکتی ہے (مختلف نالیوں میں مختلف سمت)۔'),
      b('Movement from source (leaf) to sink (root, fruit, growing bud) is called translocation.', 'منبع (پتہ) سے مصرف (جڑ، پھل، بڑھتی کونپل) تک منتقلی کو ٹرانسلوکیشن کہتے ہیں۔'),
      b('Unlike xylem, phloem needs energy because its cells are alive.', 'زائلم کے برعکس فلوئم کو توانائی چاہیے کیونکہ اس کے خلیے زندہ ہیں۔'),
    ],
    formula: 'source (leaf) → sucrose → sink (root, fruit)', sizeLabel: 'sieve tubes ≈ 10–50 µm wide', tags: ['Phloem', 'Translocation'],
    adv: {
      summary: b('Pressure-flow (Münch) hypothesis: sucrose is actively loaded into sieve tubes at the source, water follows by osmosis raising turgor, and the pressure gradient drives bulk flow to the sink where sucrose is unloaded.', 'دباؤ-بہاؤ (مُنچ) مفروضہ: منبع پر سکروز فعال طور پر چھلنی نالیوں میں لادی جاتی ہے، پانی تناضح سے آتا ہے اور تناؤ بڑھتا ہے، پھر دباؤ کے فرق سے مجموعی بہاؤ مصرف کی جگہ تک چلتا ہے جہاں سکروز اتار دی جاتی ہے۔'),
      facts: [b('Sieve plates connect sieve tube elements; companion cells supply ATP for loading.', 'چھلنی پلیٹیں چھلنی نالی عناصر کو جوڑتی ہیں؛ ساتھی خلیے لدائی کے لیے ATP دیتے ہیں۔'), b('Aphid stylet studies show the contents are under positive pressure.', 'افڈ کی سونڈ کے مطالعے بتاتے ہیں کہ مواد مثبت دباؤ میں ہوتا ہے۔')],
    },
  }),
  mk({
    id: 'L03.leaf', kind: 'organism', position: [1.15, 2.35, 0.3], zoomTo: 'L04', focusDistance: 4,
    label: b('Leaf (double-tap to zoom in)', 'پتہ (اندر جانے کے لیے دو بار ٹیپ کریں)'),
    summary: b('The leaf is the main food factory. Its broad, thin blade catches light and takes in CO₂. Zoom in to see inside it.', 'پتہ غذا بنانے کا اصل کارخانہ ہے۔ اس کی چوڑی، پتلی پھیلی ہوئی پٹی روشنی پکڑتی اور CO₂ لیتی ہے۔ اندر دیکھنے کے لیے زوم کریں۔'),
    role: b('Carries out most photosynthesis in the plant.', 'پودے کی زیادہ تر ضیائی تالیف انجام دیتا ہے۔'),
    facts: [
      b('A leaf is flat and thin, so light reaches every cell and gases diffuse quickly.', 'پتہ چپٹا اور پتلا ہوتا ہے، اس لیے روشنی ہر خلیے تک پہنچتی ہے اور گیسیں جلدی پھیلتی ہیں۔'),
      b('It contains veins (xylem and phloem) that bring water and carry sugar away.', 'اس میں رگیں (زائلم اور فلوئم) ہوتی ہیں جو پانی لاتی اور شکر لے جاتی ہیں۔'),
      b('Stomata on the lower surface let CO₂ in and O₂ and water vapour out.', 'نچلی سطح کے روزنے CO₂ اندر آنے اور O₂ اور آبی بخارات باہر جانے دیتے ہیں۔'),
      b('Chloroplasts in leaf cells hold the chlorophyll that captures light.', 'پتے کے خلیوں کے کلوروپلاسٹ میں کلوروفل ہوتا ہے جو روشنی پکڑتا ہے۔'),
    ],
    formula: '6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂', sizeLabel: 'blade ≈ 5–30 cm, ≈ 0.1–0.5 mm thick', tags: ['Leaf', 'Photosynthesis'],
    adv: {
      summary: b('Leaf anatomy balances light capture, CO₂ supply and water loss: palisade cells absorb light, spongy mesophyll has air spaces for gas diffusion, and the cuticle limits water loss.', 'پتے کی ساخت روشنی کے حصول، CO₂ کی فراہمی اور پانی کے ضیاع میں توازن رکھتی ہے: پیلی سیڈ خلیے روشنی جذب کرتے ہیں، سپنجی میزوفل میں گیس کے پھیلاؤ کے لیے ہوائی جگہیں ہیں اور کیوٹیکل پانی کا ضیاع روکتی ہے۔'),
      facts: [b('Leaf area index and leaf angle control how much light the whole plant intercepts.', 'پتوں کا رقبہ اور زاویہ طے کرتے ہیں کہ پورا پودا کتنی روشنی پکڑتا ہے۔')],
    },
  }),
  mk({
    id: 'L03.sunlight-in', kind: 'signal', position: [-1.3, 3.2, 1.0], focusDistance: 6,
    label: b('Sunlight Reaching the Leaves', 'پتوں تک پہنچتی دھوپ'),
    summary: b('Golden rays fall on the leaves. Leaves spread out and turn toward the light so they do not shade each other.', 'سنہری شعاعیں پتوں پر پڑتی ہیں۔ پتے پھیل کر اور روشنی کی طرف مڑ کر ایک دوسرے پر سایہ کم کرتے ہیں۔'),
    role: b('Provides the energy that chlorophyll absorbs.', 'وہ توانائی فراہم کرتی ہے جو کلوروفل جذب کرتا ہے۔'),
    facts: [
      b('Shoots grow toward light: this is phototropism.', 'ٹہنیاں روشنی کی طرف بڑھتی ہیں: اسے فوٹوٹروپزم کہتے ہیں۔'),
      b('Leaves are arranged in a leaf mosaic to catch as much light as possible.', 'پتے لیف موزیک کی ترتیب میں ہوتے ہیں تاکہ زیادہ سے زیادہ روشنی پکڑ سکیں۔'),
      b('More light speeds up photosynthesis until another factor becomes limiting.', 'زیادہ روشنی ضیائی تالیف تیز کرتی ہے جب تک کوئی اور عامل محدود نہ ہو جائے۔'),
      b('Ray brightness follows the light % set in the simulation.', 'شعاعوں کی چمک سمیولیشن میں مقرر روشنی کی فیصد کے مطابق ہے۔'),
    ],
    sizeLabel: 'PAR 400–700 nm', tags: ['Light', 'Phototropism'],
    adv: {
      summary: b('Phototropism is mediated by blue-light photoreceptors (phototropins) that redistribute auxin so the shaded side elongates more.', 'فوٹوٹروپزم نیلی روشنی کے ریسیپٹرز (فوٹوٹروپن) سے ہوتا ہے جو آکسن کو تقسیم کرتے ہیں تاکہ سایے والی طرف زیادہ لمبائی بڑھے۔'),
      facts: [b('Shaded leaves become larger and thinner; sun leaves are thicker with more palisade tissue.', 'سایے کے پتے بڑے اور پتلے ہوتے ہیں؛ دھوپ کے پتے موٹے اور زیادہ پیلی سیڈ بافت والے ہوتے ہیں۔')],
    },
  }),
  mk({
    id: 'L03.transpiration-stream', kind: 'process', position: [1.9, 3.0, 0.3], focusDistance: 5,
    label: b('Transpiration Stream', 'عملِ تبخیر کی دھار'),
    summary: b('Water vapour leaves through the leaf stomata. This loss pulls more water up from the roots.', 'آبی بخارات پتے کے روزنوں سے نکلتے ہیں۔ یہ نقصان جڑوں سے مزید پانی اوپر کھینچتا ہے۔'),
    role: b('Drives the upward flow in xylem and cools the leaf.', 'زائلم میں اوپر کے بہاؤ کو چلاتی ہے اور پتے کو ٹھنڈا کرتی ہے۔'),
    facts: [
      b('Over 95 % of the water a plant absorbs is lost by transpiration.', 'پودے کے جذب کردہ پانی کا 95 فیصد سے زیادہ عملِ تبخیر میں نکل جاتا ہے۔'),
      b('Transpiration is faster in hot, dry, windy, bright conditions.', 'گرم، خشک، ہوا دار اور روشن حالات میں عملِ تبخیر تیز ہوتا ہے۔'),
      b('Stomata must open for CO₂ to enter, so some water loss is unavoidable.', 'CO₂ کے داخلے کے لیے روزنے کھلنے ضروری ہیں، اس لیے کچھ پانی کا ضیاع ناگزیر ہے۔'),
      b('Light-blue particles leaving the leaf show the vapour.', 'پتے سے نکلتے ہلکے نیلے ذرات بخارات دکھاتے ہیں۔'),
    ],
    formula: 'liquid water → water vapour (via stomata)', tags: ['Transpiration', 'Stomata'],
    adv: {
      summary: b('Transpiration rate depends on the water-potential gradient between leaf air spaces (≈ saturated) and the drier air, and on stomatal and boundary-layer conductance.', 'عملِ تبخیر کی شرح پتے کی ہوائی جگہوں (تقریباً سیر شدہ) اور خشک ہوا کے درمیان پانی کی صلاحیت کے فرق اور روزنوں اور سرحدی تہ کی ترسیل پر منحصر ہے۔'),
      facts: [b('When water is short, ABA closes stomata, which saves water but also cuts CO₂ uptake.', 'پانی کی کمی میں ABA روزنے بند کر دیتا ہے جس سے پانی بچتا ہے مگر CO₂ کا جذب بھی گھٹ جاتا ہے۔')],
    },
  }),
  mk({
    id: 'L03.fruit-storage', kind: 'structure', position: [-1.2, 0.6, 0.15], focusDistance: 4,
    label: b('Fruit (food storage)', 'پھل (غذا کا ذخیرہ)'),
    summary: b('A fruit is a sink: sugar arrives through the phloem and is stored. Cream dots show starch building up inside.', 'پھل ایک مصرف کی جگہ ہے: شکر فلوئم سے آتی اور ذخیرہ ہوتی ہے۔ کریم رنگ کے نقطے اندر نشاستہ جمع ہوتا دکھاتے ہیں۔'),
    role: b('Stores the food made by photosynthesis (as starch or sugar).', 'ضیائی تالیف سے بنی غذا (نشاستہ یا شکر کی صورت میں) ذخیرہ کرتا ہے۔'),
    facts: [
      b('Excess sugar is changed into insoluble starch for storage.', 'اضافی شکر ذخیرے کے لیے ناحل پذیر نشاستے میں بدل جاتی ہے۔'),
      b('Plants also store starch in tubers (potato), seeds (wheat) and roots (sweet potato).', 'پودے نشاستہ کندوں (آلو)، بیجوں (گندم) اور جڑوں (شکرقندی) میں بھی رکھتے ہیں۔'),
      b('Starch is insoluble, so it does not change the water balance of cells.', 'نشاستہ ناحل پذیر ہے، اس لیے خلیوں کے پانی کے توازن پر اثر نہیں ڈالتا۔'),
      b('Starch can be detected with iodine solution (blue-black).', 'نشاستہ آئیوڈین محلول سے پہچانا جاتا ہے (نیلا-کالا)۔'),
    ],
    formula: 'glucose → starch (stored)', sizeLabel: 'fruit ≈ 3 – 15 cm', tags: ['Starch', 'Storage', 'Sink'],
    adv: {
      summary: b('Sucrose is unloaded from the phloem into sink cells, converted to ADP-glucose and polymerised into starch inside amyloplasts.', 'سکروز فلوئم سے مصرف کے خلیوں میں اتاری جاتی ہے، ADP-گلوکوز میں بدلتی ہے اور ایمائیلوپلاسٹ کے اندر نشاستے میں جڑتی ہے۔'),
      facts: [b('Many fruits (e.g. banana) store starch while unripe; ripening enzymes convert it to sugars.', 'بہت سے پھل (جیسے کیلا) کچے ہونے پر نشاستہ رکھتے ہیں؛ پکنے پر خامرے اسے شکر میں بدل دیتے ہیں۔')],
    },
  }),
  /* ---- extra nodes ---- */
  mk({
    id: 'L03.soil-water', kind: 'environment', position: [-2.2, -1.2, 0.5], focusDistance: 5,
    label: b('Soil Water & Minerals', 'مٹی کا پانی اور معدنیات'),
    summary: b('Water held between soil particles, with dissolved mineral ions, is what the roots take up.', 'مٹی کے ذرات کے درمیان رکا ہوا پانی اور اس میں حل شدہ معدنی آئن وہی ہیں جو جڑیں جذب کرتی ہیں۔'),
    role: b('The supply of water for photosynthesis and of ions such as nitrate and magnesium.', 'ضیائی تالیف کے لیے پانی اور نائٹریٹ، میگنیشیم جیسے آئنوں کی فراہمی۔'),
    facts: [
      b('Magnesium is needed to make chlorophyll; nitrate to make proteins.', 'کلوروفل بنانے کے لیے میگنیشیم اور پروٹین بنانے کے لیے نائٹریٹ چاہیے۔'),
      b('Water-logged soil has little air, so roots cannot respire well.', 'پانی بھری مٹی میں ہوا کم ہوتی ہے، اس لیے جڑیں اچھی طرح تنفس نہیں کر پاتیں۔'),
      b('Dry soil holds water tightly, making uptake difficult: plants wilt.', 'خشک مٹی پانی کو مضبوطی سے پکڑتی ہے جس سے جذب مشکل ہوتا ہے: پودا مرجھا جاتا ہے۔'),
    ],
    tags: ['Soil', 'Minerals'],
    adv: {
      summary: b('Plant-available water lies between field capacity and the permanent wilting point; falling soil water lowers Ψsoil and triggers ABA signalling.', 'پودے کے لیے دستیاب پانی فیلڈ کیپیسٹی اور مستقل مرجھاؤ نقطے کے درمیان ہوتا ہے؛ مٹی کا پانی گھٹنے سے Ψمٹی گرتی ہے اور ABA کا اشارہ شروع ہوتا ہے۔'),
      facts: [b('Nitrate is absorbed via H⁺-coupled transporters; magnesium deficiency causes interveinal chlorosis in older leaves.', 'نائٹریٹ H⁺ سے جڑے ٹرانسپورٹرز سے جذب ہوتا ہے؛ میگنیشیم کی کمی سے پرانے پتوں کی رگوں کے درمیان زردی (کلوروسس) ہوتی ہے۔')],
    },
  }),
  mk({
    id: 'L03.shoot-bud', kind: 'structure', position: [0.0, 3.0, 0], focusDistance: 4,
    label: b('Shoot Tip (apical bud)', 'سرا (انتہائی کونپل)'),
    summary: b('The growing tip of the shoot. New leaves form here, so the plant keeps growing toward the light.', 'ٹہنی کا بڑھتا ہوا سرا۔ یہاں نئے پتے بنتے ہیں، اس لیے پودا روشنی کی طرف بڑھتا رہتا ہے۔'),
    role: b('A strong sink: it receives sugar from the phloem for growth.', 'ایک مضبوط مصرف: نشوونما کے لیے فلوئم سے شکر وصول کرتا ہے۔'),
    facts: [
      b('Cells here divide quickly (meristem).', 'یہاں کے خلیے تیزی سے تقسیم ہوتے ہیں (میرسٹم)۔'),
      b('Young leaves import sugar until they grow big enough to export it.', 'نوجوان پتے شکر درآمد کرتے ہیں جب تک اتنے بڑے نہ ہو جائیں کہ برآمد کر سکیں۔'),
      b('Cutting the tip makes the plant branch more (it removes apical dominance).', 'سرا کاٹنے سے پودا زیادہ شاخیں نکالتا ہے (انتہائی غلبہ ختم ہو جاتا ہے)۔'),
    ],
    tags: ['Growth', 'Meristem'],
    adv: {
      summary: b('The shoot apical meristem produces auxin that suppresses lateral buds (apical dominance); cytokinin from roots promotes lateral bud growth.', 'ٹہنی کی انتہائی میرسٹم آکسن بناتی ہے جو پہلو کی کونپلوں کو دباتا ہے (انتہائی غلبہ)؛ جڑوں کا سائٹوکائنن پہلو کی کونپلوں کی نشوونما بڑھاتا ہے۔'),
      facts: [b('A leaf switches from sink to source when it exports more carbon than it imports.', 'پتہ اس وقت مصرف سے منبع بن جاتا ہے جب وہ درآمد سے زیادہ کاربن برآمد کرنے لگتا ہے۔')],
    },
  }),
  mk({
    id: 'L03.flower', kind: 'organism', position: [-0.9, 2.5, 0.3], focusDistance: 4,
    label: b('Flower', 'پھول'),
    summary: b('The flower is the reproductive organ. After fertilisation its ovary develops into a fruit that stores food.', 'پھول تولیدی عضو ہے۔ باروری کے بعد اس کا بیضہ دان پھل بن جاتا ہے جو غذا ذخیرہ کرتا ہے۔'),
    role: b('Links photosynthesis to reproduction: the sugar made in leaves feeds flower and fruit growth.', 'ضیائی تالیف کو تولید سے جوڑتا ہے: پتوں کی بنائی شکر پھول اور پھل کی نشوونما کو غذا دیتی ہے۔'),
    facts: [
      b('Flowers are usually coloured or scented to attract pollinators.', 'پھول عموماً رنگین یا خوشبو دار ہوتے ہیں تاکہ زیرگی کرنے والوں کو بلائیں۔'),
      b('Pollination → fertilisation → seed and fruit formation.', 'زیرگی ← باروری ← بیج اور پھل کی تشکیل۔'),
      b('Flowers and fruits are strong sinks for phloem sugar.', 'پھول اور پھل فلوئم کی شکر کے مضبوط مصرف ہیں۔'),
    ],
    tags: ['Flower', 'Reproduction'],
    adv: {
      summary: b('Flower and fruit set depend on the carbon supply from source leaves; when light or CO₂ is low, plants may abort fruits.', 'پھول اور پھل لگنا منبع پتوں سے کاربن کی فراہمی پر منحصر ہے؛ روشنی یا CO₂ کم ہو تو پودا پھل گرا دیتا ہے۔'),
      facts: [b('Source–sink balance (source strength vs. sink demand) determines yield in crops.', 'فصلوں کی پیداوار منبع اور مصرف کے توازن (منبع کی قوت بمقابلہ مصرف کی طلب) سے طے ہوتی ہے۔')],
    },
  }),
];

const q = (n: number, depth: 'basic' | 'advanced', question: Bi, options: [Bi, Bi, Bi, Bi], correct: 0 | 1 | 2 | 3, explanation: Bi, nodeId?: string, boardStyle = false): QuizItem => ({
  id: `L03-q${n}`, levelId: 'L03', depth, question, options, correct, explanation, nodeId, boardStyle,
});

export const quiz: QuizItem[] = [
  q(1, 'basic', b('Which tissue carries water and minerals from roots to leaves?', 'کون سی بافت پانی اور معدنیات جڑوں سے پتوں تک لے جاتی ہے؟'),
    [b('Xylem', 'زائلم'), b('Phloem', 'فلوئم'), b('Epidermis', 'بشرہ'), b('Cuticle', 'کیوٹیکل')], 0,
    b('Xylem vessels carry water and minerals upward.', 'زائلم کی نالیاں پانی اور معدنیات اوپر لے جاتی ہیں۔'), 'L03.stem-xylem', true),
  q(2, 'basic', b('Which tissue carries sugar made in the leaves to other parts?', 'کون سی بافت پتوں میں بنی شکر کو دوسرے حصوں تک پہنچاتی ہے؟'),
    [b('Xylem', 'زائلم'), b('Phloem', 'فلوئم'), b('Stomata', 'روزنے'), b('Root hair', 'جڑ کا رُواں')], 1,
    b('Phloem transports sucrose from sources to sinks.', 'فلوئم سکروز کو منبع سے مصرف کی جگہ تک پہنچاتا ہے۔'), 'L03.phloem', true),
  q(3, 'basic', b('The main function of root hairs is to…', 'جڑ کے رُوؤں کا بنیادی کام کیا ہے؟'),
    [b('absorb water and minerals', 'پانی اور معدنیات جذب کرنا'), b('make food', 'غذا بنانا'), b('release oxygen', 'آکسیجن خارج کرنا'), b('store starch', 'نشاستہ ذخیرہ کرنا')], 0,
    b('They increase the surface area for absorption.', 'یہ جذب کے لیے سطحی رقبہ بڑھاتے ہیں۔'), 'L03.root-hair', true),
  q(4, 'basic', b('Water enters a root hair mainly by…', 'پانی جڑ کے رُوئیں میں بنیادی طور پر کیسے داخل ہوتا ہے؟'),
    [b('Osmosis', 'تناضح (اوسموسس)'), b('Photosynthesis', 'ضیائی تالیف'), b('Digestion', 'ہضم'), b('Evaporation', 'تبخیر')], 0,
    b('Water moves into the cell sap, which has lower water potential than soil water.', 'پانی خلوی رس میں جاتا ہے جس کی پانی کی صلاحیت مٹی کے پانی سے کم ہوتی ہے۔'), 'L03.root-hair', true),
  q(5, 'basic', b('The loss of water vapour from leaves through stomata is called…', 'پتوں سے روزنوں کے ذریعے آبی بخارات کے نکلنے کو کیا کہتے ہیں؟'),
    [b('Transpiration', 'عملِ تبخیر'), b('Respiration', 'تنفس'), b('Translocation', 'ٹرانسلوکیشن'), b('Germination', 'اگاؤ')], 0,
    b('Transpiration pulls water up the xylem.', 'عملِ تبخیر پانی کو زائلم میں اوپر کھینچتا ہے۔'), 'L03.transpiration-stream', true),
  q(6, 'basic', b('Plants store extra glucose mainly as…', 'پودے اضافی گلوکوز بنیادی طور پر کس شکل میں رکھتے ہیں؟'),
    [b('Starch', 'نشاستہ'), b('Protein', 'پروٹین'), b('Oxygen', 'آکسیجن'), b('Chlorophyll', 'کلوروفل')], 0,
    b('Starch is insoluble and compact, ideal for storage.', 'نشاستہ ناحل پذیر اور مجتمع ہے، ذخیرے کے لیے موزوں۔'), 'L03.fruit-storage', true),
  q(7, 'basic', b('Which part of the plant is the main site of photosynthesis?', 'پودے کا کون سا حصہ ضیائی تالیف کا بنیادی مقام ہے؟'),
    [b('Leaf', 'پتہ'), b('Root', 'جڑ'), b('Seed coat', 'بیج کا چھلکا'), b('Bark', 'چھال')], 0,
    b('Leaves are flat, thin and full of chloroplasts.', 'پتے چپٹے، پتلے اور کلوروپلاسٹ سے بھرے ہوتے ہیں۔'), 'L03.leaf'),
  q(8, 'basic', b('What do we call a plant’s growth toward light?', 'پودے کے روشنی کی طرف بڑھنے کو کیا کہتے ہیں؟'),
    [b('Phototropism', 'فوٹوٹروپزم'), b('Geotropism', 'جیوٹروپزم'), b('Hydrotropism', 'ہائیڈروٹروپزم'), b('Transpiration', 'عملِ تبخیر')], 0,
    b('Shoots are positively phototropic.', 'ٹہنیاں مثبت فوٹوٹروپک ہوتی ہیں۔'), 'L03.sunlight-in'),
  q(9, 'advanced', b('According to the cohesion–tension theory, water rises in xylem mainly because…', 'ادغام–تناؤ کے نظریے کے مطابق زائلم میں پانی بنیادی طور پر کیوں چڑھتا ہے؟'),
    [b('transpiration creates tension that pulls a cohesive water column', 'عملِ تبخیر تناؤ پیدا کرتا ہے جو جڑے ہوئے پانی کے ستون کو کھینچتا ہے'), b('the heart pumps it', 'دل پمپ کرتا ہے'), b('phloem pushes it', 'فلوئم دھکیلتا ہے'), b('root pressure alone lifts it 100 m', 'صرف جڑی دباؤ اسے 100 میٹر اٹھاتا ہے')], 0,
    b('Hydrogen bonds hold water molecules together (cohesion) and to vessel walls (adhesion).', 'ہائیڈروجن بانڈز پانی کے سالموں کو آپس میں (ادغام) اور نالی کی دیواروں سے (چپکاؤ) جوڑتے ہیں۔'), 'L03.stem-xylem'),
  q(10, 'advanced', b('In the pressure-flow hypothesis, sucrose is first…', 'دباؤ-بہاؤ مفروضے میں سکروز سب سے پہلے…'),
    [b('actively loaded into sieve tubes at the source', 'منبع پر چھلنی نالیوں میں فعال طور پر لادی جاتی ہے'), b('burned in the xylem', 'زائلم میں جلتی ہے'), b('pumped out of the stomata', 'روزنوں سے نکالی جاتی ہے'), b('turned into water', 'پانی بن جاتی ہے')], 0,
    b('Loading lowers water potential, so water enters by osmosis and builds pressure.', 'لدائی سے پانی کی صلاحیت کم ہوتی ہے، پانی تناضح سے آتا اور دباؤ بناتا ہے۔'), 'L03.phloem'),
  q(11, 'advanced', b('Which structure forces water to cross a membrane before it reaches the xylem in the root?', 'جڑ میں زائلم تک پہنچنے سے پہلے کون سی ساخت پانی کو جھلی سے گزرنے پر مجبور کرتی ہے؟'),
    [b('Casparian strip of the endodermis', 'اینڈوڈرمس کی کیسپیرین پٹی'), b('Guard cell', 'محافظ خلیہ'), b('Cuticle', 'کیوٹیکل'), b('Sieve plate', 'چھلنی پلیٹ')], 0,
    b('The waxy strip blocks the apoplast route and gives the plant control over what enters.', 'موم نما پٹی ایپوپلاسٹ راستہ روکتی ہے اور پودے کو یہ کنٹرول دیتی ہے کہ کیا اندر جائے۔'), 'L03.roots'),
  q(12, 'advanced', b('Mineral ions are often absorbed by root hairs against a concentration gradient. This is…', 'معدنی آئن اکثر جڑ کے رُوؤں سے ارتکاز کے خلاف جذب ہوتے ہیں۔ یہ ہے…'),
    [b('active transport (uses ATP)', 'فعال نقل (ATP خرچ ہوتی ہے)'), b('osmosis', 'تناضح'), b('simple diffusion', 'سادہ پھیلاؤ'), b('transpiration', 'عملِ تبخیر')], 0,
    b('Pumps in the membrane move ions using energy, so well-aerated soil (oxygen for respiration) helps.', 'جھلی کے پمپ توانائی سے آئن منتقل کرتے ہیں، اس لیے ہوادار مٹی (تنفس کے لیے آکسیجن) مددگار ہے۔'), 'L03.root-hair'),
  q(13, 'advanced', b('A developing fruit or tuber is called a metabolic ______ in source–sink terms.', 'منبع–مصرف کی اصطلاح میں بڑھتے ہوئے پھل یا کند کو ______ کہتے ہیں۔'),
    [b('sink', 'مصرف (سنک)'), b('source', 'منبع (سورس)'), b('catalyst', 'محرک'), b('carrier', 'حامل')], 0,
    b('Sinks import sucrose from phloem; mature photosynthetic leaves are sources.', 'مصرف کی جگہیں فلوئم سے سکروز درآمد کرتی ہیں؛ بالغ ضیائی تالیف کرنے والے پتے منبع ہیں۔'), 'L03.fruit-storage'),
  q(14, 'advanced', b('When a plant is short of water, abscisic acid (ABA)…', 'پانی کی کمی پر ایبسیسک ایسڈ (ABA)…'),
    [b('closes stomata, reducing transpiration and CO₂ uptake', 'روزنے بند کرتا ہے جس سے عملِ تبخیر اور CO₂ جذب دونوں گھٹتے ہیں'), b('opens stomata fully', 'روزنے پورے کھول دیتا ہے'), b('makes more chlorophyll', 'زیادہ کلوروفل بناتا ہے'), b('has no effect on stomata', 'روزنوں پر کوئی اثر نہیں ڈالتا')], 0,
    b('This saves water but lowers photosynthesis.', 'اس سے پانی بچتا ہے مگر ضیائی تالیف گھٹتی ہے۔'), 'L03.transpiration-stream'),
];
