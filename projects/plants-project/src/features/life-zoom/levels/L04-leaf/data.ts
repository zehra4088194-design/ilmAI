import type { Bi, LevelMeta, NodeDef, NodeKind, QuizItem, Vec3, LevelId } from '../../core/types';
/** PURE DATA — L04 Leaf cross-section (≈ 0.3 mm). No React / three imports. */

const b = (en: string, ur: string): Bi => ({ en, ur });

export const meta: LevelMeta = {
  id: 'L04', order: 4,
  title: b('Inside the Leaf', 'پتے کے اندر'),
  tagline: b('A solar factory in cross-section', 'سولر فیکٹری کا کراس سیکشن'),
  scaleLog10m: -3.3, scaleLabel: '≈ 0.3 mm',
  theme: { sky: '#0a2a1c', accent: '#86efac' },
  labelTargets: ['L04.cuticle', 'L04.upper-epidermis', 'L04.palisade-mesophyll', 'L04.spongy-mesophyll', 'L04.vein', 'L04.xylem', 'L04.phloem', 'L04.lower-epidermis', 'L04.stoma', 'L04.air-space'],
};

interface N {
  id: string; label: Bi; kind: NodeKind; position: Vec3; zoomTo?: LevelId; focusDistance?: number;
  summary: Bi; role: Bi; facts: Bi[]; formula?: string; sizeLabel?: string; boardTags?: string[];
  adv: { summary: Bi; facts: Bi[]; formula?: string };
}
const mk = (n: N): NodeDef => ({
  id: n.id, label: n.label, kind: n.kind, position: n.position, zoomTo: n.zoomTo, focusDistance: n.focusDistance,
  card: { summary: n.summary, role: n.role, facts: n.facts, formula: n.formula, sizeLabel: n.sizeLabel, boardTags: n.boardTags, advanced: n.adv },
});

export const nodes: NodeDef[] = [
  mk({
    id: 'L04.cuticle', label: b('Cuticle', 'کیوٹیکل (موم کی تہ)'), kind: 'structure', position: [2.2, 2.07, 0.6], focusDistance: 5,
    summary: b('A thin, waxy, waterproof layer covering the outside of the upper epidermis.', 'بالائی بشرے کے باہر موم جیسی پتلی، پانی روک تہ۔'),
    role: b('Cuts water loss from the leaf surface while letting light pass through.', 'پتے کی سطح سے پانی کے ضیاع کو کم کرتی ہے اور روشنی کو گزرنے دیتی ہے۔'),
    facts: [
      b('It is secreted by the epidermal cells and is made mainly of cutin and wax.', 'یہ بشرے کے خلیات سے خارج ہوتی ہے اور بنیادی طور پر کیوٹن اور موم پر مشتمل ہے۔'),
      b('It is transparent, so sunlight reaches the chloroplasts underneath.', 'یہ شفاف ہوتی ہے، اس لیے سورج کی روشنی نیچے کلوروپلاسٹ تک پہنچ جاتی ہے۔'),
      b('It is thickest on the sun-facing upper surface, where evaporation is greatest.', 'یہ دھوپ والی بالائی سطح پر سب سے موٹی ہوتی ہے جہاں تبخیر سب سے زیادہ ہوتی ہے۔'),
      b('Plants of dry habitats usually have a thicker cuticle than plants of wet habitats.', 'خشک مقامات کے پودوں میں عموماً نم مقامات کے پودوں کی نسبت موٹی کیوٹیکل ہوتی ہے۔'),
      b('Gases cannot cross it easily, which is why stomata are needed.', 'گیسیں اس میں سے آسانی سے نہیں گزر سکتیں، اسی لیے روزنوں کی ضرورت ہے۔'),
    ],
    sizeLabel: '≈ 0.1–10 µm thick', boardTags: ['leaf structure', 'adaptation'],
    adv: {
      summary: b('A lipid-polyester matrix (cutin) with embedded and surface waxes; it is the main barrier to non-stomatal water loss.', 'لپڈ پالیسٹر میٹرکس (کیوٹن) جس میں موم شامل اور سطح پر موجود ہوتا ہے؛ روزنوں کے علاوہ پانی کے ضیاع کی بڑی رکاوٹ۔'),
      facts: [
        b('Cuticular conductance to water is far lower than stomatal conductance when stomata are open, but it sets the water loss rate once they are closed.', 'روزن کھلے ہوں تو کیوٹیکل کی آبی موصلیت روزنوں سے بہت کم ہوتی ہے، مگر روزن بند ہونے پر پانی کے ضیاع کی شرح یہی طے کرتی ہے۔'),
        b('Epicuticular wax crystals can scatter light and make the surface water-repellent.', 'سطحی موم کے قلمی ذرات روشنی کو بکھیر سکتے اور سطح کو پانی سے دور رکھ سکتے ہیں۔'),
        b('Wax is built from very-long-chain fatty acid derivatives made in epidermal cells.', 'موم بہت لمبی زنجیر والے چکنائی کے تیزابوں کے مشتقات سے بنتا ہے جو بشرے کے خلیات میں تیار ہوتے ہیں۔'),
      ],
    },
  }),
  mk({
    id: 'L04.upper-epidermis', label: b('Upper Epidermis', 'بالائی بشرہ'), kind: 'structure', position: [2.2, 1.77, 0.6], focusDistance: 5,
    summary: b('A single layer of tightly packed, transparent cells protecting the top of the leaf.', 'مضبوطی سے جڑے شفاف خلیات کی ایک تہ جو پتے کے اوپری حصے کی حفاظت کرتی ہے۔'),
    role: b('Protects the tissues below and lets light through to the palisade layer.', 'نیچے کے بافتوں کی حفاظت کرتا ہے اور روشنی کو پیلی سیڈ تہ تک پہنچنے دیتا ہے۔'),
    facts: [
      b('Its cells fit closely together with no gaps and have no chloroplasts in most species.', 'اس کے خلیات بغیر خلا کے جڑے ہوتے ہیں اور اکثر انواع میں ان میں کلوروپلاسٹ نہیں ہوتے۔'),
      b('Its cells are transparent so that light passes straight through.', 'اس کے خلیات شفاف ہوتے ہیں تاکہ روشنی سیدھی گزر جائے۔'),
      b('It secretes the waxy cuticle on its outer face.', 'یہ اپنی بیرونی سطح پر موم والی کیوٹیکل بناتا ہے۔'),
      b('It has few or no stomata in most dicot leaves.', 'زیادہ تر دو لپکی (ڈائی کاٹ) پتوں میں اس میں روزن کم یا بالکل نہیں ہوتے۔'),
      b('It is the first barrier against dust, germs and water loss.', 'یہ گرد، جراثیم اور پانی کے ضیاع کے خلاف پہلی رکاوٹ ہے۔'),
    ],
    sizeLabel: '≈ 15–30 µm thick', boardTags: ['leaf structure'],
    adv: {
      summary: b('The adaxial epidermis can also act as a lens, focusing light onto chloroplasts in the palisade cells below.', 'بالائی بشرہ عدسے کی طرح کام کر کے روشنی کو نیچے پیلی سیڈ خلیات کے کلوروپلاسٹ پر مرکوز بھی کر سکتا ہے۔'),
      facts: [
        b('Some species have bulging (convex) epidermal cells that concentrate light in the palisade.', 'بعض انواع میں ابھرے ہوئے (محدب) بشرہ خلیات روشنی کو پیلی سیڈ میں مرکوز کرتے ہیں۔'),
        b('Epidermal cells have wavy, interlocking anticlinal walls in many dicots, giving mechanical strength.', 'کئی دو لپکی پودوں میں بشرہ خلیات کی دیواریں لہر دار اور آپس میں پیوست ہوتی ہیں جو میکانی مضبوطی دیتی ہیں۔'),
        b('Hairs (trichomes) arise from epidermal cells and can reflect light and slow air movement.', 'بال (ٹرائیکوم) بشرہ خلیات سے نکلتے ہیں اور روشنی منعکس اور ہوا کی حرکت کم کر سکتے ہیں۔'),
      ],
    },
  }),
  mk({
    id: 'L04.palisade-mesophyll', label: b('Palisade Mesophyll', 'پیلی سیڈ میزوفل'), kind: 'structure', position: [1.5, 0.75, 0.9], zoomTo: 'L06', focusDistance: 5,
    summary: b('Tall, column-shaped cells packed just below the upper epidermis, loaded with chloroplasts.', 'بالائی بشرے کے ٹھیک نیچے قطار میں جمی لمبوتری خلیات جن میں کلوروپلاسٹ بھرے ہوتے ہیں۔'),
    role: b('The main site of photosynthesis: it absorbs most of the light.', 'ضیائی تالیف کا بنیادی مقام: یہ زیادہ تر روشنی جذب کرتی ہے۔'),
    facts: [
      b('Cells are long and upright, arranged side by side like a fence (palisade).', 'خلیات لمبے اور سیدھے ہوتے ہیں اور باڑ (پیلی سیڈ) کی طرح پہلو بہ پہلو لگے ہوتے ہیں۔'),
      b('They contain the most chloroplasts of any leaf tissue.', 'پتے کے تمام بافتوں میں ان میں سب سے زیادہ کلوروپلاسٹ ہوتے ہیں۔'),
      b('Their position near the top means they receive light first.', 'اوپر کی طرف ہونے کی وجہ سے انہیں روشنی سب سے پہلے ملتی ہے۔'),
      b('Small gaps between the cells let CO₂ reach every cell surface.', 'خلیات کے درمیان چھوٹے خلا کاربن ڈائی آکسائیڈ کو ہر خلیے کی سطح تک پہنچنے دیتے ہیں۔'),
      b('Double-tap to zoom into one of these cells.', 'ان میں سے ایک خلیے کے اندر جانے کے لیے ڈبل ٹیپ کریں۔'),
    ],
    sizeLabel: '≈ 100 µm tall layer', boardTags: ['leaf structure', 'photosynthesis site'], formula: '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂',
    adv: {
      summary: b('Elongated cells channel light deep into the leaf (light-guide effect), while the vertical layout shortens the CO₂ diffusion path to chloroplasts lining the cell wall.', 'لمبوتری خلیات روشنی کو پتے میں گہرائی تک پہنچاتے ہیں، اور عمودی ترتیب دیوار سے لگے کلوروپلاسٹ تک CO₂ کا راستہ مختصر کرتی ہے۔'),
      facts: [
        b('Chloroplasts sit along the cell wall facing air spaces, where CO₂ dissolves and enters.', 'کلوروپلاسٹ اس دیوار کے ساتھ ہوتے ہیں جو ہوائی خلا کی طرف ہو، جہاں CO₂ حل ہو کر اندر جاتی ہے۔'),
        b('Chloroplasts move within the cell: they gather along upper/lower walls in weak light and slide to side walls in strong light.', 'کلوروپلاسٹ خلیے میں حرکت کرتے ہیں: کم روشنی میں اوپر/نیچے کی دیواروں پر اور تیز روشنی میں بغلی دیواروں پر آ جاتے ہیں۔'),
        b('Palisade layers can be one to several cells deep; sun leaves have thicker palisade than shade leaves.', 'پیلی سیڈ تہ ایک یا کئی خلیوں گہری ہو سکتی ہے؛ دھوپ کے پتوں میں سایہ کے پتوں سے موٹی ہوتی ہے۔'),
        b('Mesophyll internal surface area is many times the leaf surface area, improving CO₂ uptake.', 'میزوفل کی اندرونی سطح پتے کی بیرونی سطح سے کئی گنا زیادہ ہوتی ہے جس سے CO₂ کا جذب بہتر ہوتا ہے۔'),
      ],
      formula: '6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂',
    },
  }),
  mk({
    id: 'L04.spongy-mesophyll', label: b('Spongy Mesophyll', 'سپنجی میزوفل'), kind: 'structure', position: [-0.2, -0.8, 0.9], focusDistance: 5,
    summary: b('Loosely arranged, irregular cells with large air spaces between them, below the palisade layer.', 'پیلی سیڈ تہ کے نیچے بے ترتیب ڈھیلے خلیات جن کے درمیان بڑے ہوائی خلا ہوتے ہیں۔'),
    role: b('Lets gases diffuse quickly through the leaf and still photosynthesises with its chloroplasts.', 'گیسوں کو پتے میں تیزی سے پھیلنے دیتی ہے اور اپنے کلوروپلاسٹ سے ضیائی تالیف بھی کرتی ہے۔'),
    facts: [
      b('Its cells are rounded or irregular and loosely packed.', 'اس کے خلیات گول یا بے ترتیب اور ڈھیلے جڑے ہوتے ہیں۔'),
      b('Large intercellular air spaces connect with the stomata.', 'بڑے بین الخلوی ہوائی خلا روزنوں سے جڑے ہوتے ہیں۔'),
      b('Cell surfaces are covered by a thin film of moisture in which gases dissolve.', 'خلیات کی سطح پر نمی کی پتلی تہ ہوتی ہے جس میں گیسیں حل ہوتی ہیں۔'),
      b('It has fewer chloroplasts than the palisade layer.', 'اس میں پیلی سیڈ تہ کی نسبت کم کلوروپلاسٹ ہوتے ہیں۔'),
      b('Water evaporates from its wet cell walls and leaves through the stomata (transpiration).', 'اس کی گیلی خلوی دیواروں سے پانی بخارات بن کر روزنوں سے نکل جاتا ہے (عملِ تبخیر)۔'),
    ],
    sizeLabel: '≈ 100 µm thick layer', boardTags: ['leaf structure', 'gas exchange'],
    adv: {
      summary: b('Air spaces can make up 10–40 % of leaf volume; they scatter light, lengthening its path and increasing absorption.', 'ہوائی خلا پتے کے حجم کا 10 تا 40 فیصد ہو سکتے ہیں؛ یہ روشنی کو بکھیر کر اس کا راستہ لمبا اور جذب زیادہ کرتے ہیں۔'),
      facts: [
        b('Air–water interfaces at cell walls scatter light, so more photons are absorbed per leaf thickness.', 'خلوی دیواروں پر ہوا اور پانی کی حد روشنی بکھیرتی ہے، اس لیے ہر موٹائی میں زیادہ فوٹان جذب ہوتے ہیں۔'),
        b('CO₂ diffuses about 10 000 times faster in air than in water, which is why wide air spaces matter.', 'CO₂ ہوا میں پانی کی نسبت تقریباً 10 000 گنا تیز پھیلتی ہے، اسی لیے چوڑے ہوائی خلا اہم ہیں۔'),
        b('Mesophyll conductance (air space plus cell wall plus liquid phase) limits CO₂ supply to RuBisCO.', 'میزوفل موصلیت (ہوائی خلا، خلوی دیوار اور مائع مرحلہ) RuBisCO تک CO₂ کی رسد کو محدود کرتی ہے۔'),
      ],
    },
  }),
  mk({
    id: 'L04.vein', label: b('Vein (Vascular Bundle)', 'رگ (نالی دار بنڈل)'), kind: 'structure', position: [-2.1, 0.0, 0.0], focusDistance: 4,
    summary: b('A bundle of xylem and phloem wrapped in bundle-sheath cells; it runs through the leaf like a pipe network.', 'زائلم اور فلوئم کا بنڈل جو بنڈل شیتھ خلیات میں لپٹا ہوتا ہے اور پتے میں نلیوں کے جال کی طرح پھیلا ہے۔'),
    role: b('Brings water and minerals in and carries sugars out.', 'پانی اور معدنیات اندر لاتی ہے اور شکر باہر لے جاتی ہے۔'),
    facts: [
      b('Each vein contains xylem (above) and phloem (below).', 'ہر رگ میں زائلم (اوپر) اور فلوئم (نیچے) ہوتا ہے۔'),
      b('Veins branch into a fine network so that every mesophyll cell is close to a vein.', 'رگیں باریک جال میں بٹ جاتی ہیں تاکہ ہر میزوفل خلیہ کسی رگ کے قریب ہو۔'),
      b('Veins also support the leaf blade and keep it spread out to the light.', 'رگیں پتے کی پھیلی ہوئی سطح کو سہارا دیتی ہیں تاکہ وہ روشنی کی طرف کھلا رہے۔'),
      b('A ring of bundle-sheath cells surrounds the vascular tissue.', 'نالی دار بافت کے گرد بنڈل شیتھ خلیات کا حلقہ ہوتا ہے۔'),
    ],
    sizeLabel: '≈ 50–200 µm across', boardTags: ['transport', 'leaf structure'],
    adv: {
      summary: b('Minor veins are the interface between mesophyll and long-distance transport: xylem unloading and phloem loading both happen here.', 'چھوٹی رگیں میزوفل اور طویل فاصلے کی نقل و حمل کے درمیان رابطہ ہیں: زائلم سے اخراج اور فلوئم میں لدائی یہیں ہوتی ہے۔'),
      facts: [
        b('Vein density (length of vein per leaf area) is higher in leaves that lose water fast and photosynthesise fast.', 'جن پتوں میں پانی کا ضیاع اور ضیائی تالیف تیز ہو ان میں رگوں کی کثافت (فی رقبہ رگ کی لمبائی) زیادہ ہوتی ہے۔'),
        b('Dicot leaves have reticulate (net) venation; monocot leaves usually have parallel venation.', 'دو لپکی پتوں میں جالی دار اور یک لپکی میں عموماً متوازی رگیں ہوتی ہیں۔'),
        b('In C4 leaves, bundle-sheath cells are enlarged and chloroplast-rich (Kranz anatomy).', 'C4 پتوں میں بنڈل شیتھ خلیات بڑے اور کلوروپلاسٹ سے بھرپور ہوتے ہیں (کرانز ساخت)۔'),
      ],
    },
  }),
  mk({
    id: 'L04.xylem', label: b('Xylem', 'زائلم'), kind: 'structure', position: [-2.2, 0.3, 0.0], focusDistance: 3.5,
    summary: b('Dead, hollow tubes with thick lignified walls that carry water and minerals upward.', 'مردہ کھوکھلی نلیاں جن کی دیواریں لگنن سے موٹی ہوتی ہیں اور جو پانی و معدنیات کو اوپر لے جاتی ہیں۔'),
    role: b('Delivers water to the leaf for photosynthesis and for transpiration.', 'ضیائی تالیف اور عملِ تبخیر کے لیے پتے کو پانی پہنچاتا ہے۔'),
    facts: [
      b('Xylem vessels are dead at maturity and have no cross-walls between cells.', 'پختہ زائلم ویسلز مردہ ہوتی ہیں اور ان کے خلیات کے درمیان آڑی دیواریں نہیں ہوتیں۔'),
      b('Their walls are strengthened with lignin, so they do not collapse under suction.', 'ان کی دیواریں لگنن سے مضبوط ہوتی ہیں، اس لیے کھچاؤ سے بیٹھتی نہیں۔'),
      b('Water moves upward only, from root to leaf.', 'پانی صرف اوپر کی طرف جڑ سے پتے تک جاتا ہے۔'),
      b('Evaporation from leaf cells pulls water up the xylem (transpiration pull).', 'پتے کے خلیات سے تبخیر پانی کو زائلم میں اوپر کھینچتی ہے (ٹرانسپائریشنل پُل)۔'),
      b('In a vein, xylem lies on the upper side, towards the palisade layer.', 'رگ میں زائلم بالائی طرف، پیلی سیڈ تہ کی جانب ہوتا ہے۔'),
    ],
    sizeLabel: '≈ 10–50 µm wide vessels', boardTags: ['transport', 'xylem'],
    adv: {
      summary: b('Water is pulled through xylem under tension (negative pressure) by cohesion between water molecules and adhesion to lignified walls.', 'پانی کو تناؤ (منفی دباؤ) کے تحت زائلم میں کھینچا جاتا ہے، جس میں پانی کے سالموں کی باہمی چپک (کوہیژن) اور لگنن دیواروں سے چپک (ایڈہیژن) کام کرتی ہے۔'),
      facts: [
        b('Cohesion–tension theory: the driving force is the water potential gradient from soil to atmosphere.', 'کوہیژن–ٹینشن نظریہ: محرک قوت مٹی سے فضا تک آبی پوٹینشل کا فرق ہے۔'),
        b('Wall thickenings can be annular, spiral, pitted or reticulate; they stop vessels collapsing.', 'دیواروں کی موٹائی حلقہ دار، مرغولہ دار، گڑھوں والی یا جالی دار ہو سکتی ہے؛ یہ ویسلز کو بیٹھنے سے بچاتی ہے۔'),
        b('Air bubbles (embolisms) can break the water column; plants refill or bypass blocked vessels.', 'ہوا کے بلبلے (ایمبولزم) پانی کی لڑی توڑ سکتے ہیں؛ پودے رکی ہوئی ویسلز کو بھرتے یا ان کو چھوڑ کر آگے بڑھتے ہیں۔'),
      ],
    },
  }),
  mk({
    id: 'L04.phloem', label: b('Phloem', 'فلوئم'), kind: 'structure', position: [-2.13, -0.3, 0.0], focusDistance: 3.5,
    summary: b('Living sieve tubes with companion cells that carry sugars (mainly sucrose) away from the leaf.', 'زندہ چھلنی نلیاں اور ساتھی خلیات جو شکر (بنیادی طور پر سکروز) کو پتے سے باہر لے جاتی ہیں۔'),
    role: b('Exports the sugar made in photosynthesis to roots, fruits and growing parts.', 'ضیائی تالیف میں بنی شکر کو جڑوں، پھلوں اور بڑھتے حصوں تک پہنچاتا ہے۔'),
    facts: [
      b('Sieve tube cells are living but have no nucleus at maturity; their end walls are perforated sieve plates.', 'چھلنی نلی کے خلیات زندہ ہوتے ہیں مگر پختگی پر ان میں مرکزہ نہیں ہوتا؛ ان کی سرے کی دیواروں میں سوراخ (سیو پلیٹ) ہوتے ہیں۔'),
      b('Companion cells supply energy and proteins to the sieve tubes.', 'ساتھی خلیات چھلنی نلیوں کو توانائی اور پروٹین فراہم کرتے ہیں۔'),
      b('Phloem carries sugars from sources (leaves) to sinks (roots, fruit, buds); the flow is translocation.', 'فلوئم شکر کو منبع (پتوں) سے ہدف (جڑ، پھل، کلیاں) تک لے جاتا ہے؛ اس عمل کو انتقال (ٹرانسلوکیشن) کہتے ہیں۔'),
      b('Flow can go up or down, unlike xylem.', 'بہاؤ اوپر یا نیچے دونوں طرف ہو سکتا ہے، زائلم کے برعکس۔'),
      b('In a vein, phloem lies on the lower side, below the xylem.', 'رگ میں فلوئم زائلم کے نیچے، نچلی طرف ہوتا ہے۔'),
    ],
    sizeLabel: '≈ 10–30 µm sieve tubes', boardTags: ['transport', 'phloem'],
    adv: {
      summary: b('Pressure-flow (Münch) model: sucrose loading raises osmotic pressure at the source, water follows in, and the resulting turgor pushes sap to low-pressure sinks.', 'دباؤ کے بہاؤ (مُنخ) ماڈل کے مطابق: منبع پر سکروز بھرنے سے تناضحی دباؤ بڑھتا ہے، پانی اندر آتا ہے اور اس سے پیدا ہونے والا ٹرگر رس کو کم دباؤ والے ہدف کی طرف دھکیلتا ہے۔'),
      facts: [
        b('Sucrose is loaded into the phloem against its gradient using H⁺-sucrose co-transporters (apoplastic loading) in many species.', 'کئی انواع میں سکروز کو H⁺–سکروز ہم نقل کنندوں سے گریڈینٹ کے خلاف فلوئم میں بھرا جاتا ہے (ایپوپلاسٹک لدائی)۔'),
        b('Companion cells and sieve elements are linked by plasmodesmata.', 'ساتھی خلیات اور چھلنی عناصر پلازموڈیسمیٹا کے ذریعے جڑے ہوتے ہیں۔'),
        b('Phloem sap also carries amino acids, hormones (including ABA) and signalling RNAs.', 'فلوئم رس میں امائنو ایسڈ، ہارمون (بشمول ABA) اور اشاراتی RNA بھی ہوتے ہیں۔'),
      ],
    },
  }),
  mk({
    id: 'L04.lower-epidermis', label: b('Lower Epidermis', 'زیریں بشرہ'), kind: 'structure', position: [1.9, -1.85, 0.4], focusDistance: 5,
    summary: b('The bottom layer of the leaf, with a thinner cuticle and most of the stomata.', 'پتے کی نچلی تہ جس پر کیوٹیکل پتلی اور زیادہ تر روزنے ہوتے ہیں۔'),
    role: b('Protects the underside and holds the stomata for gas exchange.', 'نچلی سطح کی حفاظت کرتا ہے اور گیسوں کے تبادلے کے لیے روزنوں کو سنبھالتا ہے۔'),
    facts: [
      b('Most stomata are found here in typical dicot leaves.', 'عام دو لپکی پتوں میں زیادہ تر روزنے یہیں ہوتے ہیں۔'),
      b('The underside is shaded and cooler, so less water evaporates through the stomata.', 'نچلی سطح سایہ دار اور ٹھنڈی ہوتی ہے، اس لیے روزنوں سے کم پانی اڑتا ہے۔'),
      b('Its cuticle is thinner than on the upper surface.', 'اس کی کیوٹیکل بالائی سطح کی نسبت پتلی ہوتی ہے۔'),
      b('Guard cells are the only epidermal cells with chloroplasts in most species.', 'اکثر انواع میں بشرے کے خلیات میں صرف محافظ خلیات میں کلوروپلاسٹ ہوتے ہیں۔'),
    ],
    sizeLabel: '≈ 10–20 µm thick', boardTags: ['leaf structure', 'stomata'],
    adv: {
      summary: b('Stomatal density is usually higher on the abaxial surface (hypostomatous leaves); floating leaves such as water lilies have stomata only on the upper surface.', 'عام طور پر روزنوں کی کثافت نچلی سطح پر زیادہ ہوتی ہے (ہائپو سٹومیٹس پتے)؛ پانی پر تیرتے پتوں (جیسے کنول) میں روزنے صرف اوپر ہوتے ہیں۔'),
      facts: [
        b('Amphistomatous leaves (stomata on both sides) are common in grasses and in many fast-growing sun plants.', 'دونوں سطحوں پر روزنوں والے (ایمفی سٹومیٹس) پتے گھاسوں اور کئی تیز بڑھنے والے دھوپ پسند پودوں میں عام ہیں۔'),
        b('Stomatal density rises in high light and falls with rising atmospheric CO₂ over long periods.', 'تیز روشنی میں روزنوں کی کثافت بڑھتی اور طویل عرصے میں فضا میں CO₂ بڑھنے سے کم ہوتی ہے۔'),
        b('Typical stomatal density is in the range of tens to hundreds per mm².', 'عام طور پر روزنوں کی کثافت فی مربع ملی میٹر درجنوں سے سینکڑوں تک ہوتی ہے۔'),
      ],
    },
  }),
  mk({
    id: 'L04.stoma', label: b('Stoma (Stomatal Opening)', 'روزن'), kind: 'structure', position: [0.9, -1.85, 0.7], zoomTo: 'L05', focusDistance: 3.5,
    summary: b('A tiny pore in the lower epidermis, bordered by two guard cells that open and close it.', 'زیریں بشرے میں ایک چھوٹا سوراخ جس کے دونوں طرف دو محافظ خلیات اسے کھولتے اور بند کرتے ہیں۔'),
    role: b('Lets CO₂ in and lets O₂ and water vapour out.', 'CO₂ کو اندر آنے دیتا ہے اور O₂ و آبی بخارات کو باہر نکالتا ہے۔'),
    facts: [
      b('Open in light when water is available; closed at night or in drought.', 'روشنی اور پانی کی دستیابی میں کھلا اور رات یا خشک سالی میں بند ہوتا ہے۔'),
      b('A typical pore is only about 10–30 µm long.', 'ایک عام روزن کا سوراخ صرف تقریباً 10 تا 30 مائیکرومیٹر لمبا ہوتا ہے۔'),
      b('Below the stoma lies a large air chamber, the sub-stomatal cavity.', 'روزن کے نیچے ایک بڑا ہوائی خانہ ہوتا ہے جسے زیر روزنی گہا کہتے ہیں۔'),
      b('Gases cross the pore by diffusion, from high to low concentration.', 'گیسیں زیادہ ارتکاز سے کم ارتکاز کی طرف پھیلاؤ (ڈفیوژن) سے سوراخ عبور کرتی ہیں۔'),
      b('Double-tap to zoom in on the guard cells.', 'محافظ خلیات کو قریب سے دیکھنے کے لیے ڈبل ٹیپ کریں۔'),
    ],
    sizeLabel: '≈ 10–30 µm', boardTags: ['stomata', 'gas exchange'], formula: 'CO₂ in · O₂ + H₂O(vapour) out',
    adv: {
      summary: b('Stomata are the main control point trading CO₂ uptake against water loss: both gases pass through the same pore.', 'روزنے وہ بنیادی نقطہ ہیں جہاں CO₂ کے حصول اور پانی کے ضیاع میں سودا ہوتا ہے: دونوں گیسیں ایک ہی سوراخ سے گزرتی ہیں۔'),
      facts: [
        b('Water vapour diffuses out much faster than CO₂ diffuses in because the gradient for water is far steeper.', 'آبی بخارات CO₂ کے اندر آنے سے کہیں تیز باہر نکلتے ہیں کیونکہ پانی کا گریڈینٹ بہت زیادہ ہوتا ہے۔'),
        b('A leaf may lose hundreds of water molecules for each CO₂ molecule it fixes.', 'ایک پتہ ایک CO₂ سالمہ حاصل کرنے کے لیے سینکڑوں پانی کے سالمے کھو سکتا ہے۔'),
        b('Stomatal conductance (gs) is regulated by light, CO₂, humidity and ABA.', 'روزنی موصلیت (gs) روشنی، CO₂، نمی اور ABA سے قابو ہوتی ہے۔'),
      ],
    },
  }),
  mk({
    id: 'L04.air-space', label: b('Air Space', 'ہوائی خلا'), kind: 'structure', position: [0.9, -1.25, 0.7], focusDistance: 4,
    summary: b('Connected gaps between mesophyll cells, including the large chamber under each stoma.', 'میزوفل خلیات کے درمیان باہم جڑے خلا، جن میں ہر روزن کے نیچے بڑا خانہ بھی شامل ہے۔'),
    role: b('Forms a network through which CO₂ diffuses in and O₂ and water vapour diffuse out.', 'ایسا جال بناتے ہیں جس میں CO₂ اندر اور O₂ و آبی بخارات باہر پھیلتے ہیں۔'),
    facts: [
      b('Gases diffuse much faster through air than through water or cells.', 'گیسیں ہوا میں پانی یا خلیات کی نسبت کہیں تیز پھیلتی ہیں۔'),
      b('The air spaces are largest in the spongy layer.', 'ہوائی خلا سپنجی تہ میں سب سے بڑے ہوتے ہیں۔'),
      b('They give every cell a moist surface that is in contact with air.', 'یہ ہر خلیے کو ہوا سے ملنے والی نم سطح فراہم کرتے ہیں۔'),
      b('CO₂ dissolves in the moisture on cell walls before entering the cell.', 'CO₂ خلیے میں داخل ہونے سے پہلے خلوی دیواروں کی نمی میں حل ہوتی ہے۔'),
      b('Air in the spaces is almost saturated with water vapour.', 'ان خلا کی ہوا میں آبی بخارات تقریباً سیر شدہ ہوتے ہیں۔'),
    ],
    sizeLabel: '≈ 10–100 µm', boardTags: ['gas exchange'],
    adv: {
      summary: b('The intercellular airspace is the gaseous phase of the CO₂ pathway: ambient air → stomatal pore → sub-stomatal cavity → cell wall → plasma membrane → chloroplast.', 'بین الخلوی ہوائی خلا CO₂ کے راستے کا گیسی مرحلہ ہے: فضا ← روزنی سوراخ ← زیر روزنی گہا ← خلوی دیوار ← پلازما جھلی ← کلوروپلاسٹ۔'),
      facts: [
        b('Internal CO₂ (Ci) is lower than ambient CO₂ whenever photosynthesis is active.', 'جب ضیائی تالیف جاری ہو تو اندرونی CO₂ (Ci) فضائی CO₂ سے کم ہوتی ہے۔'),
        b('Aquatic plants have aerenchyma, large gas channels that carry O₂ to submerged roots.', 'آبی پودوں میں ایرنکائمہ (بڑی گیسی نالیاں) ہوتا ہے جو ڈوبی جڑوں تک O₂ پہنچاتا ہے۔'),
        b('Dissolved CO₂ and HCO₃⁻ equilibrate in cell water; carbonic anhydrase speeds this up.', 'حل شدہ CO₂ اور HCO₃⁻ خلیے کے پانی میں توازن میں رہتے ہیں؛ کاربونک اینہائیڈریز اسے تیز کرتا ہے۔'),
      ],
    },
  }),

  /* ---------------- extra nodes ---------------- */
  mk({
    id: 'L04.chloroplasts', label: b('Chloroplasts', 'کلوروپلاسٹ'), kind: 'structure', position: [3.2, 0.75, 1.15], focusDistance: 3.5,
    summary: b('Green organelles inside mesophyll cells where photosynthesis takes place.', 'میزوفل خلیات کے اندر سبز عضیے جہاں ضیائی تالیف ہوتی ہے۔'),
    role: b('Capture light energy with chlorophyll and use it to make sugar from CO₂ and water.', 'کلوروفل سے روشنی کی توانائی پکڑ کر CO₂ اور پانی سے شکر بناتے ہیں۔'),
    facts: [
      b('Palisade cells hold the most chloroplasts (roughly 30–70 per cell in many species).', 'پیلی سیڈ خلیات میں سب سے زیادہ کلوروپلاسٹ ہوتے ہیں (کئی انواع میں فی خلیہ تقریباً 30 تا 70)۔'),
      b('They contain chlorophyll, which absorbs mainly blue and red light.', 'ان میں کلوروفل ہوتا ہے جو بنیادی طور پر نیلی اور سرخ روشنی جذب کرتا ہے۔'),
      b('They have their own DNA and ribosomes and can divide.', 'ان کا اپنا DNA اور رائبوسوم ہوتے ہیں اور یہ تقسیم ہو سکتے ہیں۔'),
      b('In this scene they glow brighter in stronger light.', 'اس منظر میں تیز روشنی میں یہ زیادہ روشن ہو جاتے ہیں۔'),
    ],
    sizeLabel: '≈ 4–10 µm long', boardTags: ['organelle'],
    adv: {
      summary: b('Chloroplasts reposition within the cell in response to light (chloroplast avoidance and accumulation movements), controlled by blue-light phototropins.', 'کلوروپلاسٹ روشنی کے جواب میں خلیے کے اندر جگہ بدلتے ہیں (اجتناب اور اجتماع کی حرکات) جو نیلی روشنی کے فوٹوٹروپن سے قابو ہوتی ہیں۔'),
      facts: [
        b('A mesophyll cell typically holds about 20–100 chloroplasts, each about 4–10 µm long.', 'میزوفل خلیے میں عموماً تقریباً 20 تا 100 کلوروپلاسٹ ہوتے ہیں، ہر ایک تقریباً 4 تا 10 مائیکرومیٹر لمبا۔'),
        b('Light-reaction membranes (thylakoids) and Calvin-cycle enzymes (stroma) are both inside the chloroplast.', 'روشنی والے تعاملات کی جھلیاں (تھائلاکوئڈ) اور کیلون سائیکل کے خامرے (سٹروما) دونوں کلوروپلاسٹ کے اندر ہوتے ہیں۔'),
        b('Zoom further (Plant cell → Chloroplast) to see them from inside.', 'مزید زوم کر کے (پودے کا خلیہ ← کلوروپلاسٹ) انہیں اندر سے دیکھیں۔'),
      ],
    },
  }),
  mk({
    id: 'L04.bundle-sheath', label: b('Bundle Sheath', 'بنڈل شیتھ'), kind: 'structure', position: [-1.32, 0.0, 0.0], focusDistance: 3.5,
    summary: b('A ring of cells wrapped around the vascular bundle.', 'نالی دار بنڈل کے گرد لپٹے خلیات کا حلقہ۔'),
    role: b('Controls the exchange between the vein and the mesophyll; in C4 plants it holds the Calvin cycle.', 'رگ اور میزوفل کے درمیان تبادلہ قابو کرتا ہے؛ C4 پودوں میں کیلون سائیکل یہیں ہوتا ہے۔'),
    facts: [
      b('Water leaving the xylem passes through the sheath on its way to mesophyll cells.', 'زائلم سے نکلنے والا پانی میزوفل خلیات تک جاتے ہوئے شیتھ سے گزرتا ہے۔'),
      b('Sugars made in mesophyll cells cross it to reach the phloem.', 'میزوفل میں بنی شکر فلوئم تک پہنچنے کے لیے اسے عبور کرتی ہے۔'),
      b('In maize and sugarcane (C4 plants) its cells are chloroplast-rich.', 'مکئی اور گنے (C4 پودوں) میں اس کے خلیات کلوروپلاسٹ سے بھرپور ہوتے ہیں۔'),
      b('In C3 plants such as wheat or rice its cells have fewer chloroplasts.', 'گندم یا چاول جیسے C3 پودوں میں اس کے خلیات میں کلوروپلاسٹ کم ہوتے ہیں۔'),
    ],
    sizeLabel: '≈ 10–30 µm cells', boardTags: ['transport', 'C4'],
    adv: {
      summary: b('In C4 plants (Kranz anatomy) CO₂ fixed into malate in mesophyll cells is decarboxylated in the sheath, concentrating CO₂ around RuBisCO.', 'C4 پودوں (کرانز ساخت) میں میزوفل میں میلیٹ کی شکل میں جمع CO₂ شیتھ میں آزاد ہو کر RuBisCO کے گرد مرتکز ہوتی ہے۔'),
      facts: [
        b('This CO₂-concentrating mechanism greatly lowers photorespiration in hot, bright conditions.', 'یہ CO₂ کو مرتکز کرنے کا نظام گرم اور روشن حالات میں ضیائی تنفس کو بہت کم کر دیتا ہے۔'),
        b('Sheath cells may be suberised, limiting back-leakage of CO₂.', 'شیتھ خلیات پر سیوبرن چڑھا ہو سکتا ہے جو CO₂ کے واپس رسنے کو روکتا ہے۔'),
        b('Sheath extensions can connect the vein to the epidermis, moving water straight to the surface.', 'شیتھ کی توسیعیں رگ کو بشرے سے جوڑ کر پانی سیدھا سطح تک پہنچا سکتی ہیں۔'),
      ],
    },
  }),
  mk({
    id: 'L04.light-absorption', label: b('Light Absorption Zone', 'روشنی جذب ہونے کا علاقہ'), kind: 'process', position: [0.0, 1.3, 1.35], focusDistance: 4.5,
    summary: b('Most photons are absorbed in the palisade layer within the top third of the leaf.', 'زیادہ تر فوٹان پتے کے اوپری ایک تہائی حصے میں پیلی سیڈ تہ میں جذب ہو جاتے ہیں۔'),
    role: b('Shows where light energy enters the leaf: it starts the light-dependent reactions.', 'دکھاتا ہے کہ روشنی کی توانائی پتے میں کہاں داخل ہوتی ہے: یہیں سے روشنی پر منحصر تعاملات شروع ہوتے ہیں۔'),
    facts: [
      b('Chlorophyll absorbs mainly blue (about 430–450 nm) and red (about 640–680 nm) light.', 'کلوروفل بنیادی طور پر نیلی (تقریباً 430–450 nm) اور سرخ (تقریباً 640–680 nm) روشنی جذب کرتا ہے۔'),
      b('Green light is absorbed less, so more of it is reflected or passes through, and the leaf looks green.', 'سبز روشنی کم جذب ہوتی ہے، اس لیے زیادہ منعکس ہوتی یا گزر جاتی ہے اور پتہ سبز نظر آتا ہے۔'),
      b('Light that is not absorbed in the palisade layer is scattered in the spongy layer.', 'جو روشنی پیلی سیڈ میں جذب نہ ہو وہ سپنجی تہ میں بکھر جاتی ہے۔'),
      b('Brighter light means more photons per second, so more photosynthesis, until another factor limits it.', 'تیز روشنی کا مطلب فی سیکنڈ زیادہ فوٹان ہے، اس لیے ضیائی تالیف بڑھتی ہے جب تک کوئی دوسرا عامل حد نہ لگا دے۔'),
    ],
    sizeLabel: '≈ top 100–150 µm', boardTags: ['light', 'limiting factors'],
    adv: {
      summary: b('Light intensity falls roughly exponentially with depth (Beer–Lambert), but scattering in the spongy layer lets weakly absorbed green light penetrate and drive photosynthesis deeper in the leaf.', 'گہرائی کے ساتھ روشنی کی شدت تقریباً قوت نمائی طور پر کم ہوتی ہے (بیئر–لیمبرٹ)، مگر سپنجی تہ میں بکھراؤ کی وجہ سے کم جذب ہونے والی سبز روشنی گہرائی تک پہنچ کر ضیائی تالیف چلاتی ہے۔'),
      facts: [
        b('A whole leaf absorbs roughly 85–90 % of photosynthetically active radiation.', 'پورا پتہ ضیائی تالیف کے لیے فعال تابکاری کا تقریباً 85 تا 90 فیصد جذب کرتا ہے۔'),
        b('Green light penetrates deeper into the leaf than blue or red.', 'سبز روشنی نیلی یا سرخ کی نسبت پتے میں زیادہ گہرائی تک جاتی ہے۔'),
        b('Excess light is dissipated as heat by non-photochemical quenching to protect the photosystems.', 'زائد روشنی کو غیر ضیائی کیمیائی بجھاؤ سے حرارت بنا کر ضائع کیا جاتا ہے تاکہ فوٹو سسٹم محفوظ رہیں۔'),
      ],
    },
  }),
  mk({
    id: 'L04.gas-exchange', label: b('Gas Exchange', 'گیسوں کا تبادلہ'), kind: 'process', position: [1.7, -2.45, 0.7], focusDistance: 4.5,
    summary: b('CO₂ diffuses in through open stomata while O₂ and water vapour diffuse out.', 'کھلے روزنوں سے CO₂ اندر اور O₂ و آبی بخارات باہر پھیلتے ہیں۔'),
    role: b('Supplies the raw material CO₂ and removes the by-product O₂.', 'خام مال CO₂ فراہم کرتا اور ضمنی پیداوار O₂ کو ہٹاتا ہے۔'),
    facts: [
      b('Gases move by diffusion, from where they are more concentrated to where they are less.', 'گیسیں پھیلاؤ سے حرکت کرتی ہیں، یعنی زیادہ ارتکاز سے کم ارتکاز کی طرف۔'),
      b('In light, photosynthesis uses up CO₂ inside the leaf, keeping the gradient steep.', 'روشنی میں ضیائی تالیف پتے کے اندر CO₂ خرچ کرتی ہے جس سے گریڈینٹ تیز رہتا ہے۔'),
      b('The O₂ released in photosynthesis comes from water, not from CO₂.', 'ضیائی تالیف میں خارج ہونے والی O₂ پانی سے آتی ہے، CO₂ سے نہیں۔'),
      b('If the stomata close, CO₂ intake and water loss both fall.', 'روزنے بند ہوں تو CO₂ کا حصول اور پانی کا ضیاع دونوں کم ہو جاتے ہیں۔'),
      b('Particle numbers in this scene follow the simulation: open stomata, more particles.', 'اس منظر میں ذرات کی تعداد سمولیشن کے مطابق ہے: روزنے زیادہ کھلے تو ذرات زیادہ۔'),
    ],
    formula: '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂', boardTags: ['gas exchange', 'diffusion'],
    adv: {
      summary: b('Net CO₂ flux = stomatal conductance × (Ca − Ci); photosynthesis lowers Ci, and stomata balance this demand against transpiration.', 'خالص CO₂ بہاؤ = روزنی موصلیت × (Ca − Ci)؛ ضیائی تالیف Ci کم کرتی ہے اور روزنے اس مانگ کو تبخیر سے متوازن رکھتے ہیں۔'),
      facts: [
        b('At night respiration reverses the net exchange: the leaf releases CO₂ and takes up O₂.', 'رات کو تنفس خالص تبادلہ الٹ دیتا ہے: پتہ CO₂ خارج اور O₂ جذب کرتا ہے۔'),
        b('The light compensation point is where photosynthetic CO₂ uptake equals respiratory CO₂ release.', 'روشنی کا معاوضہ نقطہ وہ ہے جہاں ضیائی تالیف سے CO₂ کا جذب تنفس سے CO₂ کے اخراج کے برابر ہو۔'),
        b('Water-use efficiency is the CO₂ gained per unit of water lost.', 'پانی کے استعمال کی کارکردگی ہر اکائی ضائع پانی کے بدلے حاصل شدہ CO₂ ہے۔'),
      ],
    },
  }),
];

/* ---------------- quiz ---------------- */
type Q = [question: Bi, options: [Bi, Bi, Bi, Bi], correct: 0 | 1 | 2 | 3, explanation: Bi, depth: 'basic' | 'advanced', node?: string, board?: boolean];
const mq = (n: number, q: Q): QuizItem => ({
  id: `L04-q${n}`, levelId: 'L04', question: q[0], options: q[1], correct: q[2], explanation: q[3], depth: q[4], nodeId: q[5], boardStyle: q[6] ?? q[4] === 'basic',
});

export const quiz: QuizItem[] = [
  mq(1, [b('Which tissue of the leaf contains the most chloroplasts?', 'پتے کے کس بافت میں سب سے زیادہ کلوروپلاسٹ ہوتے ہیں؟'),
    [b('Upper epidermis', 'بالائی بشرہ'), b('Palisade mesophyll', 'پیلی سیڈ میزوفل'), b('Spongy mesophyll', 'سپنجی میزوفل'), b('Cuticle', 'کیوٹیکل')], 1,
    b('Palisade cells are tall, packed together near the top and filled with chloroplasts.', 'پیلی سیڈ خلیات لمبے، اوپر کی طرف جمے ہوئے اور کلوروپلاسٹ سے بھرے ہوتے ہیں۔'), 'basic', 'L04.palisade-mesophyll']),
  mq(2, [b('What is the main function of the waxy cuticle?', 'موم والی کیوٹیکل کا بنیادی کام کیا ہے؟'),
    [b('To absorb sunlight', 'سورج کی روشنی جذب کرنا'), b('To reduce water loss', 'پانی کا ضیاع کم کرنا'), b('To make sugar', 'شکر بنانا'), b('To carry water', 'پانی لے جانا')], 1,
    b('The wax is waterproof and cuts evaporation from the leaf surface.', 'موم پانی روک ہے اور پتے کی سطح سے تبخیر کم کرتا ہے۔'), 'basic', 'L04.cuticle']),
  mq(3, [b('Most stomata of a typical dicot leaf are on the:', 'عام دو لپکی پتے کے زیادہ تر روزنے کہاں ہوتے ہیں؟'),
    [b('lower epidermis', 'زیریں بشرے پر'), b('upper epidermis', 'بالائی بشرے پر'), b('xylem', 'زائلم میں'), b('palisade layer', 'پیلی سیڈ تہ میں')], 0,
    b('The shaded, cooler lower surface loses less water through the stomata.', 'سایہ دار اور ٹھنڈی نچلی سطح روزنوں سے کم پانی کھوتی ہے۔'), 'basic', 'L04.lower-epidermis']),
  mq(4, [b('In a vein, which tissue carries water up from the roots?', 'رگ میں کون سا بافت جڑوں سے پانی اوپر لے جاتا ہے؟'),
    [b('Phloem', 'فلوئم'), b('Xylem', 'زائلم'), b('Cuticle', 'کیوٹیکل'), b('Guard cell', 'محافظ خلیہ')], 1,
    b('Xylem vessels transport water and minerals from root to leaf.', 'زائلم ویسلز پانی اور معدنیات جڑ سے پتے تک پہنچاتی ہیں۔'), 'basic', 'L04.xylem']),
  mq(5, [b('Which statement about the spongy mesophyll is correct?', 'سپنجی میزوفل کے بارے میں کون سا بیان درست ہے؟'),
    [b('Its cells are tightly packed with no spaces', 'اس کے خلیات بغیر خلا کے جڑے ہوتے ہیں'), b('It has large air spaces for gas diffusion', 'اس میں گیسوں کے پھیلاؤ کے لیے بڑے ہوائی خلا ہوتے ہیں'), b('It has no chloroplasts at all', 'اس میں بالکل کلوروپلاسٹ نہیں ہوتے'), b('It is the outermost layer', 'یہ سب سے بیرونی تہ ہے')], 1,
    b('Loosely packed spongy cells leave air spaces linked to the stomata.', 'ڈھیلے جڑے سپنجی خلیات روزنوں سے جڑے ہوائی خلا چھوڑتے ہیں۔'), 'basic', 'L04.spongy-mesophyll']),
  mq(6, [b('Which pair of gases passes OUT of a leaf through open stomata during photosynthesis in daylight?', 'دن میں ضیائی تالیف کے دوران کھلے روزنوں سے کون سی گیسیں پتے سے باہر نکلتی ہیں؟'),
    [b('CO₂ and N₂', 'CO₂ اور N₂'), b('O₂ and water vapour', 'O₂ اور آبی بخارات'), b('CO₂ and O₂ only', 'صرف CO₂ اور O₂'), b('N₂ and water vapour', 'N₂ اور آبی بخارات')], 1,
    b('Oxygen is released and water evaporates; CO₂ moves in.', 'آکسیجن خارج ہوتی ہے اور پانی تبخیر ہوتا ہے؛ CO₂ اندر آتی ہے۔'), 'basic', 'L04.gas-exchange']),
  mq(7, [b('Why is the palisade layer placed near the upper surface?', 'پیلی سیڈ تہ بالائی سطح کے قریب کیوں ہوتی ہے؟'),
    [b('To receive light first', 'تاکہ اسے روشنی سب سے پہلے ملے'), b('To store water', 'تاکہ پانی ذخیرہ کرے'), b('To open the stomata', 'تاکہ روزنے کھولے'), b('To make wax', 'تاکہ موم بنائے')], 0,
    b('The palisade cells sit where the most light arrives.', 'پیلی سیڈ خلیات وہاں ہیں جہاں سب سے زیادہ روشنی پہنچتی ہے۔'), 'basic', 'L04.palisade-mesophyll']),
  mq(8, [b('Phloem differs from xylem because it:', 'فلوئم زائلم سے اس طرح مختلف ہے کہ یہ:'),
    [b('is made of dead cells', 'مردہ خلیات سے بنا ہے'), b('carries sugars made in the leaf', 'پتے میں بنی شکر لے جاتا ہے'), b('has lignified walls only', 'صرف لگنن والی دیواروں پر مشتمل ہے'), b('lies on the upper side of the epidermis', 'بشرے کی بالائی سطح پر ہوتا ہے')], 1,
    b('Phloem translocates sugars from source leaves to sinks.', 'فلوئم شکر کو منبع پتوں سے ہدف تک پہنچاتا ہے۔'), 'basic', 'L04.phloem']),
  mq(9, [b('Why is the upper epidermis transparent?', 'بالائی بشرہ شفاف کیوں ہوتا ہے؟'),
    [b('To let light reach the mesophyll', 'تاکہ روشنی میزوفل تک پہنچے'), b('To hold chlorophyll', 'تاکہ کلوروفل رکھے'), b('To store starch', 'تاکہ نشاستہ جمع کرے'), b('To close stomata', 'تاکہ روزنے بند کرے')], 0,
    b('Light must pass through the epidermis to be absorbed by chloroplasts.', 'کلوروپلاسٹ کے جذب کرنے سے پہلے روشنی کو بشرے سے گزرنا ہوتا ہے۔'), 'basic', 'L04.upper-epidermis']),
  mq(10, [b('What name is given to the movement of sugars through phloem?', 'فلوئم میں شکر کی حرکت کو کیا کہتے ہیں؟'),
    [b('Transpiration', 'عملِ تبخیر'), b('Translocation', 'انتقال'), b('Osmosis', 'تناضح'), b('Respiration', 'تنفس')], 1,
    b('Translocation is the transport of sugars (assimilates) in phloem.', 'انتقال (ٹرانسلوکیشن) فلوئم میں شکر کی نقل و حمل ہے۔'), 'basic', 'L04.phloem']),
  mq(11, [b('Which statement best explains why CO₂ reaches palisade cells quickly even though they are far from the stomata?', 'پیلی سیڈ خلیات روزنوں سے دور ہوتے ہوئے بھی CO₂ جلد کیوں حاصل کرتے ہیں؟'),
    [b('CO₂ diffuses about 10 000 times faster in air than in water, and air spaces connect the stomata to the cells', 'CO₂ ہوا میں پانی کی نسبت تقریباً 10 000 گنا تیز پھیلتی ہے اور ہوائی خلا روزنوں کو خلیات سے جوڑتے ہیں'), b('Xylem pumps CO₂ to the palisade', 'زائلم CO₂ کو پیلی سیڈ تک پمپ کرتا ہے'), b('The cuticle absorbs CO₂', 'کیوٹیکل CO₂ جذب کرتی ہے'), b('Phloem carries CO₂ upwards', 'فلوئم CO₂ کو اوپر لے جاتا ہے')], 0,
    b('Gas-phase diffusion through the connected air spaces is very rapid compared with diffusion through liquid.', 'مائع میں پھیلاؤ کی نسبت جڑے ہوئے ہوائی خلا میں گیس کا پھیلاؤ بہت تیز ہے۔'), 'advanced', 'L04.air-space']),
  mq(12, [b('In the cohesion–tension theory, what mainly pulls water up the xylem in a leaf?', 'کوہیژن–ٹینشن نظریے کے مطابق پتے میں زائلم کے اندر پانی کو بنیادی طور پر کیا کھینچتا ہے؟'),
    [b('Active pumping by xylem cells', 'زائلم خلیات کا فعال پمپنگ'), b('Evaporation from mesophyll walls creating tension', 'میزوفل دیواروں سے تبخیر جو تناؤ پیدا کرتی ہے'), b('Pressure from phloem', 'فلوئم کا دباؤ'), b('Gravity', 'کشش ثقل')], 1,
    b('Evaporation lowers water potential at the leaf; cohesion transmits the tension down the water column.', 'تبخیر پتے میں آبی پوٹینشل کم کرتی ہے اور کوہیژن اس تناؤ کو پانی کی لڑی میں نیچے پہنچاتی ہے۔'), 'advanced', 'L04.xylem']),
  mq(13, [b('Which feature of C4 leaves is visible in a cross-section?', 'C4 پتوں کی کون سی خصوصیت کراس سیکشن میں نظر آتی ہے؟'),
    [b('No vascular bundles', 'نالی دار بنڈل نہیں ہوتے'), b('Enlarged, chloroplast-rich bundle-sheath cells (Kranz anatomy)', 'بڑے اور کلوروپلاسٹ سے بھرپور بنڈل شیتھ خلیات (کرانز ساخت)'), b('Stomata only on the upper surface', 'روزنے صرف بالائی سطح پر'), b('A very thick spongy layer only', 'صرف بہت موٹی سپنجی تہ')], 1,
    b('Kranz anatomy has a wreath of sheath cells where CO₂ is concentrated around RuBisCO.', 'کرانز ساخت میں شیتھ خلیات کا ہار ہوتا ہے جہاں RuBisCO کے گرد CO₂ مرتکز ہوتی ہے۔'), 'advanced', 'L04.bundle-sheath']),
  mq(14, [b('Scattering of light by air–water interfaces in the spongy layer mainly:', 'سپنجی تہ میں ہوا–پانی کی حد سے روشنی کے بکھراؤ کا بنیادی اثر کیا ہے؟'),
    [b('Destroys chlorophyll', 'کلوروفل کو تباہ کرنا'), b('Lengthens the light path so more photons are absorbed', 'روشنی کا راستہ لمبا کرنا تاکہ زیادہ فوٹان جذب ہوں'), b('Closes stomata', 'روزنے بند کرنا'), b('Pumps water', 'پانی پمپ کرنا')], 1,
    b('Scattering makes photons zig-zag, so they travel further inside the leaf and are more likely to be absorbed.', 'بکھراؤ فوٹان کو ٹیڑھا میڑھا چلاتا ہے، اس لیے وہ پتے میں زیادہ فاصلہ طے کر کے جذب ہوتے ہیں۔'), 'advanced', 'L04.light-absorption']),
  mq(15, [b('In the pressure-flow model, what creates high turgor in phloem at the source?', 'دباؤ کے بہاؤ کے ماڈل میں منبع پر فلوئم میں زیادہ ٹرگر کس چیز سے بنتا ہے؟'),
    [b('Loading of sucrose, so water enters by osmosis', 'سکروز کی لدائی، جس سے پانی تناضح سے اندر آتا ہے'), b('Evaporation from the cuticle', 'کیوٹیکل سے تبخیر'), b('Lignin deposition', 'لگنن کا جمع ہونا'), b('Closure of stomata', 'روزنوں کا بند ہونا')], 0,
    b('Sucrose lowers solute potential in sieve tubes, so water enters and pressure rises.', 'سکروز چھلنی نلیوں میں محلول پوٹینشل کم کرتی ہے، پانی اندر آتا ہے اور دباؤ بڑھتا ہے۔'), 'advanced', 'L04.phloem']),
  mq(16, [b('Why do sun leaves usually have a thicker palisade layer than shade leaves?', 'دھوپ کے پتوں میں سایہ کے پتوں سے موٹی پیلی سیڈ تہ کیوں ہوتی ہے؟'),
    [b('More light allows more chloroplast-bearing cell layers to be used productively', 'زیادہ روشنی میں زیادہ کلوروپلاسٹ والی خلوی تہیں مفید طور پر کام کر سکتی ہیں'), b('They have no stomata', 'ان میں روزنے نہیں ہوتے'), b('They lack a cuticle', 'ان میں کیوٹیکل نہیں ہوتی'), b('They have no veins', 'ان میں رگیں نہیں ہوتیں')], 0,
    b('Strong light penetrates deeper and supports more photosynthetic cell layers.', 'تیز روشنی زیادہ گہرائی تک جاتی ہے اور زیادہ ضیائی تالیفی خلوی تہوں کو سہارا دیتی ہے۔'), 'advanced', 'L04.palisade-mesophyll']),
];
