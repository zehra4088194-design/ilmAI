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
  id: 'L02', order: 2,
  title: b('Ecosystem', 'ماحولیاتی نظام'),
  tagline: b('Where sunlight becomes food for everyone', 'جہاں دھوپ سب کی غذا بنتی ہے'),
  scaleLog10m: 3, scaleLabel: '≈ 1 km',
  theme: { sky: '#0b1d3a', fog: '#0b1d3a', accent: '#34d399' },
  labelTargets: ['L02.sunlight', 'L02.forest-canopy', 'L02.plant', 'L02.soil', 'L02.water-cycle', 'L02.atmosphere-co2', 'L02.herbivore', 'L02.oxygen-release'],
};

export const nodes: NodeDef[] = [
  mk({
    id: 'L02.tree-trunk', kind: 'structure', position: [3.1, 0.7, -1.2], focusDistance: 4, zoomTo: 'L11',
    label: b('Tree trunk · wood', 'درخت کا تنا · لکڑی'),
    summary: b('Explore the woody tissue of any tree trunk, then its cell-wall material and atoms.', 'کسی بھی درخت کے تنے کی لکڑی میں جائیں، پھر خلوی دیوار کے مادے اور ایٹموں تک پہنچیں۔'),
    role: b('Wood supports the tree and contains pathways that conduct water from roots toward leaves.', 'لکڑی درخت کو سہارا دیتی ہے اور اس میں جڑوں سے پتوں کی طرف پانی پہنچانے کے راستے ہوتے ہیں۔'),
    facts: [
      b('Wood has a cellular structure; its walls contain cellulose, hemicelluloses and lignin.', 'لکڑی خلیوں سے بنی ہوتی ہے؛ ان کی دیواروں میں سیلولوز، ہیمی سیلولوز اور لگنن ہوتے ہیں۔'),
      b('Cellulose consists of long chains made from glucose units.', 'سیلولوز گلوکوز کی اکائیوں سے بنی لمبی زنجیروں پر مشتمل ہے۔'),
      b('Lignin helps strengthen woody cell walls.', 'لگنن لکڑی کے خلیوں کی دیواروں کو مضبوط بنانے میں مدد دیتا ہے۔'),
      b('The material view uses cellulose as one representative component; wood is a mixture.', 'مادے کے منظر میں سیلولوز ایک نمائندہ جزو ہے؛ لکڑی کئی مادوں کا آمیزہ ہے۔'),
    ],
    sizeLabel: 'wood cells → cellulose → atoms', tags: ['Wood', 'Cell walls', 'Matter'],
    adv: {
      summary: b('The structure of wood connects the size of whole trees to cellular networks and cell-wall polymers.', 'لکڑی کی ساخت پورے درخت کے پیمانے کو خلوی جال اور خلوی دیوار کے پولیمرز سے جوڑتی ہے۔'),
      facts: [b('Cellulose microfibrils, hemicelluloses and lignin form a composite cell wall.', 'سیلولوز کے باریک ریشے، ہیمی سیلولوز اور لگنن مل کر مرکب خلوی دیوار بناتے ہیں۔')],
    },
  }),
  mk({
    id: 'L02.sunlight', kind: 'environment', position: [0, 3.2, -3.5], focusDistance: 7,
    label: b('Sunlight', 'دھوپ (سورج کی روشنی)'),
    summary: b('Light from the Sun that reaches the plants. Its angle and strength change with the time of day.', 'سورج کی وہ روشنی جو پودوں تک پہنچتی ہے۔ اس کا زاویہ اور شدت دن کے وقت کے ساتھ بدلتی رہتی ہے۔'),
    role: b('The energy input of the ecosystem: producers capture it in photosynthesis.', 'ماحولیاتی نظام کی توانائی کا ذریعہ: پیدا کنندہ اسے ضیائی تالیف میں پکڑتے ہیں۔'),
    facts: [
      b('Light is strongest around noon and absent at night, so photosynthesis follows the day.', 'روشنی دوپہر کے قریب سب سے تیز ہوتی ہے اور رات کو نہیں ہوتی، اس لیے ضیائی تالیف دن کے ساتھ چلتی ہے۔'),
      b('Leaves in the sunny top of the canopy receive far more light than shaded leaves below.', 'چھتری کے دھوپ والے اوپری پتوں کو نیچے کے سایہ دار پتوں سے کہیں زیادہ روشنی ملتی ہے۔'),
      b('Clouds and shade reduce the light a leaf receives.', 'بادل اور سایہ پتے تک پہنچنے والی روشنی کو کم کر دیتے ہیں۔'),
      b('Only light of about 400–700 nm (visible light) is used for photosynthesis.', 'ضیائی تالیف میں صرف تقریباً 400 تا 700 nm (مرئی روشنی) استعمال ہوتی ہے۔'),
    ],
    sizeLabel: 'covers the whole landscape', tags: ['Light', 'Limiting factors'],
    adv: {
      summary: b('Light intensity is a limiting factor at low values; at high values other factors (CO₂, temperature, stomatal conductance) set the ceiling.', 'کم شدت پر روشنی محدود کنندہ عامل ہوتی ہے؛ زیادہ شدت پر CO₂، درجۂ حرارت اور روزنوں کی ترسیل جیسے عوامل حد مقرر کرتے ہیں۔'),
      facts: [
        b('Sun leaves are thicker with more palisade cells than shade leaves, which have larger, thinner blades.', 'دھوپ کے پتے موٹے اور زیادہ پیلی سیڈ خلیوں والے ہوتے ہیں جبکہ سایے کے پتے بڑے اور پتلے ہوتے ہیں۔'),
        b('Light saturation of many C₃ leaves occurs well below full sunlight (≈ 25–50 % of it).', 'بہت سے C₃ پتوں میں روشنی کی سیری مکمل دھوپ سے کافی کم (تقریباً 25 تا 50 فیصد) پر آ جاتی ہے۔'),
      ],
    },
  }),
  mk({
    id: 'L02.forest-canopy', kind: 'environment', position: [3.1, 1.5, -1.0], focusDistance: 7,
    label: b('Forest Canopy', 'درختوں کی چھتری'),
    summary: b('The leafy top layer of trees. Millions of leaves here capture light and exchange gases with the air.', 'درختوں کی پتوں بھری بالائی تہ۔ یہاں لاکھوں پتے روشنی پکڑتے اور ہوا سے گیسوں کا تبادلہ کرتے ہیں۔'),
    role: b('The main place where a forest carries out photosynthesis.', 'جنگل میں ضیائی تالیف کی اصل جگہ۔'),
    facts: [
      b('Leaf area of a forest can be several times its ground area (Leaf Area Index).', 'جنگل کے پتوں کا کل رقبہ زمین کے رقبے سے کئی گنا زیادہ ہو سکتا ہے (لیف ایریا انڈیکس)۔'),
      b('Canopy leaves take in CO₂ and release O₂ and water vapour through stomata.', 'چھتری کے پتے روزنوں سے CO₂ لیتے اور O₂ اور آبی بخارات خارج کرتے ہیں۔'),
      b('The canopy shades the ground and keeps the forest cooler and more humid.', 'چھتری زمین پر سایہ کرتی ہے اور جنگل کو ٹھنڈا اور مرطوب رکھتی ہے۔'),
      b('Forests store large amounts of carbon in wood and leaves.', 'جنگل لکڑی اور پتوں میں کاربن کی بڑی مقدار ذخیرہ کرتے ہیں۔'),
    ],
    sizeLabel: 'tens of metres tall', tags: ['Producers', 'Canopy'],
    adv: {
      summary: b('Canopy layers form light gradients; leaf adaptation (sun vs shade leaves) optimises carbon gain across the gradient.', 'چھتری کی تہیں روشنی کا میلان بناتی ہیں؛ پتوں کی موافقت (دھوپ اور سایے کے پتے) اس میلان میں کاربن کے حصول کو بہتر بناتی ہے۔'),
      facts: [b('Gross primary production (GPP) = total carbon fixed; net primary production (NPP) = GPP − plant respiration.', 'مجموعی بنیادی پیداوار (GPP) = کل تثبیت شدہ کاربن؛ خالص بنیادی پیداوار (NPP) = GPP − پودوں کا تنفس۔')],
      formula: 'NPP = GPP − R',
    },
  }),
  mk({
    id: 'L02.plant', kind: 'organism', position: [1.1, 0.8, 1.8], zoomTo: 'L03', focusDistance: 5,
    label: b('Hero Plant (double-tap to zoom in)', 'نمایاں پودا (اندر جانے کے لیے دو بار ٹیپ کریں)'),
    summary: b('One whole plant in the field. Its leaves make food from light, CO₂ and water. Zoom in to see the plant.', 'کھیت میں ایک مکمل پودا۔ اس کے پتے روشنی، CO₂ اور پانی سے غذا بناتے ہیں۔ پودے کو دیکھنے کے لیے زوم کریں۔'),
    role: b('A producer (autotroph): it makes its own food by photosynthesis.', 'یہ پیدا کنندہ (خود غذا ساز) ہے: ضیائی تالیف سے اپنی غذا خود بناتا ہے۔'),
    facts: [
      b('Producers are autotrophs; they begin every food chain.', 'پیدا کنندہ خود غذا ساز ہوتے ہیں اور ہر غذائی زنجیر کا آغاز کرتے ہیں۔'),
      b('Roots absorb water and minerals; leaves absorb light and CO₂.', 'جڑیں پانی اور معدنیات جذب کرتی ہیں؛ پتے روشنی اور CO₂ جذب کرتے ہیں۔'),
      b('Sugars made in leaves are used for growth, respiration or stored as starch.', 'پتوں میں بننے والی شکر نشوونما، تنفس میں استعمال ہوتی ہے یا نشاستے کی صورت میں ذخیرہ ہوتی ہے۔'),
      b('This plant is highlighted so you can find it; it is drawn larger than real scale.', 'اس پودے کو نمایاں کیا گیا ہے تاکہ آپ اسے ڈھونڈ سکیں؛ اسے اصل پیمانے سے بڑا دکھایا گیا ہے۔'),
    ],
    formula: '6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂', sizeLabel: '≈ 1 m (zoom target)', tags: ['Producer', 'Autotroph'],
    adv: {
      summary: b('At this scale a plant is a unit of carbon gain; its rate depends on light, CO₂, temperature and water supply through the stomata.', 'اس پیمانے پر پودا کاربن حاصل کرنے کی اکائی ہے؛ اس کی شرح روشنی، CO₂، درجۂ حرارت اور روزنوں کے ذریعے پانی کی فراہمی پر منحصر ہے۔'),
      facts: [b('C₃, C₄ and CAM plants differ in how they fix CO₂ and in water-use efficiency.', 'C₃، C₄ اور CAM پودے CO₂ کی تثبیت اور پانی کے استعمال کی کارکردگی میں مختلف ہوتے ہیں۔')],
    },
  }),
  mk({
    id: 'L02.soil', kind: 'environment', position: [-0.9, -1.1, 2.3], focusDistance: 6, zoomTo: 'L11',
    label: b('Soil (cutaway)', 'مٹی (کٹی ہوئی تہیں)'),
    summary: b('Soil holds water and minerals and anchors the roots. The cutaway shows its layers and the roots.', 'مٹی پانی اور معدنیات رکھتی ہے اور جڑوں کو جماتی ہے۔ کٹاؤ میں اس کی تہیں اور جڑیں نظر آتی ہیں۔'),
    role: b('Source of the water and mineral ions that roots take up.', 'پانی اور معدنی آئنوں کا منبع جو جڑیں جذب کرتی ہیں۔'),
    facts: [
      b('Topsoil is rich in humus (decayed organic matter) and minerals.', 'اوپر کی مٹی ہیومس (گلی سڑی نامیاتی شے) اور معدنیات سے بھرپور ہوتی ہے۔'),
      b('Plants need nitrates, phosphates and magnesium; magnesium is part of chlorophyll.', 'پودوں کو نائٹریٹ، فاسفیٹ اور میگنیشیم چاہییں؛ میگنیشیم کلوروفل کا حصہ ہے۔'),
      b('Soil air spaces supply oxygen to root cells for respiration.', 'مٹی کی ہوائی جگہیں جڑ کے خلیوں کو تنفس کے لیے آکسیجن دیتی ہیں۔'),
      b('Waterlogged soil has little air, so roots can suffocate.', 'پانی بھری مٹی میں ہوا کم ہوتی ہے، اس لیے جڑوں کا دم گھٹ سکتا ہے۔'),
    ],
    sizeLabel: 'roots reach centimetres to metres deep', tags: ['Soil', 'Minerals'],
    adv: {
      summary: b('Mineral ions enter root cells by active transport; water follows by osmosis down the water-potential gradient.', 'معدنی آئن فعال نقل سے جڑ کے خلیوں میں داخل ہوتے ہیں؛ پانی پانی کی صلاحیت کے میلان کے ساتھ تناضح سے آتا ہے۔'),
      facts: [b('Nitrogen deficiency causes chlorosis (yellow leaves); magnesium deficiency also reduces chlorophyll.', 'نائٹروجن کی کمی سے پتے زرد ہو جاتے ہیں (کلوروسس)؛ میگنیشیم کی کمی بھی کلوروفل گھٹاتی ہے۔')],
    },
  }),
  mk({
    id: 'L02.water-cycle', kind: 'process', position: [-1.9, 3.1, -1.6], focusDistance: 7,
    label: b('Water Cycle', 'آبی چکر'),
    summary: b('Water evaporates, forms clouds, falls as rain and flows back. Plants add vapour by transpiration.', 'پانی بخارات بن کر اٹھتا ہے، بادل بناتا ہے، بارش بن کر گرتا ہے اور واپس بہتا ہے۔ پودے عملِ تبخیر سے بخارات شامل کرتے ہیں۔'),
    role: b('Delivers the water that roots absorb and leaves use in photosynthesis.', 'وہ پانی پہنچاتا ہے جسے جڑیں جذب کرتی اور پتے ضیائی تالیف میں استعمال کرتے ہیں۔'),
    facts: [
      b('Evaporation from rivers, oceans and soil, plus transpiration from leaves, puts vapour in the air.', 'دریاؤں، سمندروں اور مٹی سے تبخیر اور پتوں سے عملِ تبخیر ہوا میں بخارات پہنچاتے ہیں۔'),
      b('Vapour cools, condenses into clouds and falls as rain.', 'بخارات ٹھنڈے ہو کر بادل بنتے ہیں اور بارش کی شکل میں گرتے ہیں۔'),
      b('Only a very small part of the water a plant absorbs is used to make sugar; most is lost by transpiration.', 'پودے کے جذب کیے ہوئے پانی کا بہت تھوڑا حصہ شکر بنانے میں لگتا ہے؛ زیادہ تر عملِ تبخیر سے خارج ہو جاتا ہے۔'),
      b('A large tree can release hundreds of litres of water vapour in a day.', 'ایک بڑا درخت ایک دن میں سینکڑوں لیٹر آبی بخارات خارج کر سکتا ہے۔'),
    ],
    formula: 'liquid water ⇄ water vapour', sizeLabel: 'global cycle', tags: ['Water cycle', 'Transpiration'],
    adv: {
      summary: b('Transpiration is driven by the water-potential gradient from soil to air (cohesion–tension); it cools leaves and moves minerals but is also the cost of keeping stomata open for CO₂.', 'عملِ تبخیر مٹی سے ہوا تک پانی کی صلاحیت کے میلان (ادغام–تناؤ) سے چلتا ہے؛ یہ پتوں کو ٹھنڈا کرتا اور معدنیات اوپر لے جاتا ہے مگر CO₂ کے لیے روزنے کھلے رکھنے کی قیمت بھی ہے۔'),
      facts: [b('Water-use efficiency: C₃ plants lose roughly 400–500 water molecules per CO₂ fixed; C₄ roughly 250–300.', 'پانی کے استعمال کی کارکردگی: C₃ پودے ایک CO₂ کی تثبیت پر تقریباً 400–500 پانی کے سالمے کھوتے ہیں؛ C₄ تقریباً 250–300۔')],
    },
  }),
  mk({
    id: 'L02.atmosphere-co2', kind: 'molecule', position: [-0.6, 3.5, 0.8], focusDistance: 7,
    label: b('Atmospheric CO₂', 'فضا کی CO₂'),
    summary: b('Carbon dioxide in the air. Plants draw it in through their leaves to build sugars.', 'ہوا میں موجود کاربن ڈائی آکسائیڈ۔ پودے اسے پتوں سے کھینچ کر شکر بناتے ہیں۔'),
    role: b('The carbon source for photosynthesis.', 'ضیائی تالیف کے لیے کاربن کا ذریعہ۔'),
    facts: [
      b('CO₂ is only ≈ 0.04 % of air, so it often limits photosynthesis.', 'ہوا میں CO₂ صرف ≈ 0.04 فیصد ہے، اس لیے یہ اکثر ضیائی تالیف کو محدود کرتی ہے۔'),
      b('Grey-violet particles show CO₂ moving into the leaves.', 'سرمئی-بنفشی ذرات CO₂ کو پتوں کی طرف جاتا دکھاتے ہیں۔'),
      b('Respiration, burning fuels and decay return CO₂ to the air.', 'تنفس، ایندھن جلانے اور سڑنے سے CO₂ واپس ہوا میں آتی ہے۔'),
      b('Higher CO₂ raises photosynthesis only until another factor becomes limiting.', 'CO₂ بڑھنے سے ضیائی تالیف اسی وقت تک بڑھتی ہے جب تک کوئی اور عامل محدود نہ ہو جائے۔'),
    ],
    formula: 'CO₂ ≈ 420 ppm', sizeLabel: '≈ 0.04 % of air', tags: ['CO₂', 'Limiting factor'],
    adv: {
      summary: b('CO₂ enters via stomata and diffuses to chloroplasts; it is fixed by RuBisCO in the Calvin cycle.', 'CO₂ روزنوں سے داخل ہو کر کلوروپلاسٹ تک پھیلتی ہے اور کیلون سائیکل میں RuBisCO اسے تثبیت کرتا ہے۔'),
      facts: [b('Doubling CO₂ from today’s level raises C₃ photosynthesis more than C₄, because C₄ plants already concentrate CO₂.', 'موجودہ سطح سے CO₂ دگنی کرنے سے C₃ کی ضیائی تالیف C₄ سے زیادہ بڑھتی ہے، کیونکہ C₄ پودے CO₂ پہلے ہی مرتکز کرتے ہیں۔')],
    },
  }),
  mk({
    id: 'L02.herbivore', kind: 'organism', position: [-0.9, 0.5, 1.3], focusDistance: 5,
    label: b('Herbivore (primary consumer)', 'سبزی خور (ابتدائی صارف)'),
    summary: b('An animal that eats plants. It gets the chemical energy that producers stored.', 'پودے کھانے والا جانور۔ اسے وہ کیمیائی توانائی ملتی ہے جو پیدا کنندہ نے ذخیرہ کی تھی۔'),
    role: b('Moves energy from producers to the next level of the food chain.', 'توانائی کو پیدا کنندہ سے غذائی زنجیر کی اگلی سطح تک پہنچاتا ہے۔'),
    facts: [
      b('Food chain: grass → herbivore → carnivore.', 'غذائی زنجیر: گھاس ← سبزی خور ← گوشت خور۔'),
      b('A herbivore is a primary consumer; it cannot make its own food (heterotroph).', 'سبزی خور ابتدائی صارف ہے؛ وہ اپنی غذا خود نہیں بنا سکتا (دوسروں پر منحصر)۔'),
      b('It breathes in the O₂ that plants release and breathes out the CO₂ that plants use.', 'یہ وہ O₂ سانس میں لیتا ہے جو پودے خارج کرتے ہیں اور وہ CO₂ چھوڑتا ہے جو پودے استعمال کرتے ہیں۔'),
      b('Most of the energy eaten is used or lost as heat; only a small part becomes new body mass.', 'کھائی ہوئی توانائی کا بڑا حصہ استعمال ہو جاتا ہے یا حرارت بن کر ضائع ہوتا ہے؛ تھوڑا سا حصہ نئی جسمانی کمیت بنتا ہے۔'),
    ],
    sizeLabel: '≈ 1 m tall (here drawn larger)', tags: ['Consumer', 'Food chain'],
    adv: {
      summary: b('Only about 10 % of the energy at one trophic level is passed to the next (10 % rule, an approximation), so food chains are short.', 'ایک غذائی سطح کی توانائی کا تقریباً 10 فیصد اگلی سطح تک پہنچتا ہے (10 فیصد کا اصول، ایک تخمینہ)، اس لیے غذائی زنجیریں مختصر ہوتی ہیں۔'),
      facts: [b('Pyramids of energy are always upright; pyramids of numbers or biomass can be inverted.', 'توانائی کے اہرام ہمیشہ سیدھے ہوتے ہیں؛ تعداد یا حیاتی کمیت کے اہرام الٹے بھی ہو سکتے ہیں۔')],
    },
  }),
  mk({
    id: 'L02.oxygen-release', kind: 'molecule', position: [3.0, 3.3, -0.6], focusDistance: 7,
    label: b('Oxygen Release', 'آکسیجن کا اخراج'),
    summary: b('Leaves release oxygen into the air. Pink-red particles show O₂ leaving the canopy.', 'پتے ہوا میں آکسیجن خارج کرتے ہیں۔ گلابی-سرخ ذرات چھتری سے نکلتی O₂ دکھاتے ہیں۔'),
    role: b('The by-product of the light reactions that animals and plants breathe.', 'روشنی پر منحصر تعاملات کا ضمنی حاصل جسے جانور اور پودے سانس میں لیتے ہیں۔'),
    facts: [
      b('The O₂ comes from the splitting of water, not from CO₂.', 'O₂ پانی کے ٹوٹنے سے آتی ہے، CO₂ سے نہیں۔'),
      b('Leaves release more O₂ in bright light, when photosynthesis is fast.', 'تیز روشنی میں جب ضیائی تالیف تیز ہوتی ہے تو پتے زیادہ O₂ خارج کرتے ہیں۔'),
      b('Plants also use some O₂ for their own respiration day and night.', 'پودے اپنے تنفس کے لیے بھی دن رات کچھ O₂ استعمال کرتے ہیں۔'),
      b('Oceans’ algae and cyanobacteria provide a large share of Earth’s O₂ too.', 'سمندروں کی الجی اور سائنو بیکٹیریا بھی زمین کی O₂ کا بڑا حصہ دیتے ہیں۔'),
    ],
    formula: '2H₂O → O₂ + 4H⁺ + 4e⁻', tags: ['O₂', 'Water splitting'],
    adv: {
      summary: b('Photosynthetic O₂ release is measured as the net O₂ evolution after subtracting the O₂ used in respiration.', 'ضیائی تالیف سے O₂ کا اخراج، تنفس میں خرچ ہونے والی O₂ منفی کرنے کے بعد خالص O₂ اخراج کے طور پر ناپا جاتا ہے۔'),
      facts: [b('The photosynthetic quotient (O₂ released ÷ CO₂ taken up) is about 1 for carbohydrate synthesis.', 'کاربوہائیڈریٹ بنانے میں ضیائی تالیف کا حاصل (خارج O₂ ÷ جذب CO₂) تقریباً 1 ہوتا ہے۔')],
    },
  }),
  /* ---- extra nodes ---- */
  mk({
    id: 'L02.river', kind: 'environment', position: [-3.5, 0.2, -0.4], focusDistance: 6,
    label: b('River (water source)', 'دریا (پانی کا ذریعہ)'),
    summary: b('Rivers and streams carry water across the land and recharge the soil water that roots absorb.', 'دریا اور ندیاں زمین پر پانی پہنچاتے ہیں اور مٹی کے اس پانی کو بھرتے ہیں جسے جڑیں جذب کرتی ہیں۔'),
    role: b('Supplies water to the ecosystem and feeds evaporation.', 'ماحولیاتی نظام کو پانی دیتا اور تبخیر کو مواد فراہم کرتا ہے۔'),
    facts: [
      b('Rivers return water to the sea, completing the water cycle.', 'دریا پانی کو سمندر تک لوٹا کر آبی چکر مکمل کرتے ہیں۔'),
      b('Pakistan’s agriculture relies heavily on the Indus river system.', 'پاکستان کی زراعت کا بڑا انحصار دریائے سندھ کے نظام پر ہے۔'),
      b('Water plants and algae in rivers also photosynthesise and release O₂.', 'دریاؤں کے آبی پودے اور الجی بھی ضیائی تالیف کرتے اور O₂ خارج کرتے ہیں۔'),
    ],
    sizeLabel: 'metres to kilometres wide', tags: ['Water', 'Ecosystem'],
    adv: {
      summary: b('Soil water is replenished by rain and river infiltration; water availability changes stomatal opening and hence CO₂ uptake.', 'بارش اور دریا کے رساؤ سے مٹی کا پانی بھرتا ہے؛ پانی کی دستیابی روزنوں کے کھلنے اور یوں CO₂ جذب پر اثر ڈالتی ہے۔'),
      facts: [b('Drought triggers abscisic acid (ABA), which closes stomata and reduces photosynthesis.', 'خشک سالی ایبسیسک ایسڈ (ABA) بناتی ہے جو روزنے بند کر کے ضیائی تالیف گھٹا دیتا ہے۔')],
    },
  }),
  mk({
    id: 'L02.energy-flow', kind: 'process', position: [0.2, 1.1, 1.6], focusDistance: 5,
    label: b('Energy Flow (food chain)', 'توانائی کا بہاؤ (غذائی زنجیر)'),
    summary: b('Gold arrows show energy moving from the plant to the herbivore. Energy flows one way; matter such as carbon cycles.', 'سنہری تیر توانائی کو پودے سے سبزی خور تک جاتا دکھاتے ہیں۔ توانائی ایک ہی سمت میں بہتی ہے؛ کاربن جیسا مادہ چکر لگاتا ہے۔'),
    role: b('Shows that all consumers depend on the energy producers captured.', 'دکھاتا ہے کہ تمام صارفین اس توانائی پر منحصر ہیں جو پیدا کنندہ نے پکڑی۔'),
    facts: [
      b('Energy enters as sunlight, passes along the food chain and leaves as heat.', 'توانائی دھوپ کی صورت میں داخل ہوتی، غذائی زنجیر میں چلتی اور حرارت بن کر نکل جاتی ہے۔'),
      b('Matter (carbon, nitrogen, water) is recycled by decomposers.', 'مادہ (کاربن، نائٹروجن، پانی) تحلیل کار واپس چکر میں لاتے ہیں۔'),
      b('That is why energy must keep arriving from the Sun, but atoms are reused.', 'اسی لیے سورج سے توانائی مسلسل آنی ضروری ہے، جبکہ ایٹم دوبارہ استعمال ہوتے ہیں۔'),
    ],
    formula: 'Sun → producer → consumer → heat', tags: ['Food chain', 'Energy flow'],
    adv: {
      summary: b('Energy transfer efficiency between trophic levels is low (~10 % is a common approximation) because of respiration, heat loss, undigested matter and unconsumed parts.', 'غذائی سطحوں کے درمیان توانائی کی منتقلی کی کارکردگی کم ہوتی ہے (عام تخمین ≈ 10 فیصد) کیونکہ تنفس، حرارت کا ضیاع، ہضم نہ ہونے والی شے اور نہ کھائے گئے حصے ہوتے ہیں۔'),
      facts: [b('Carbon cycles: CO₂ → sugar (producer) → consumer → CO₂ by respiration and decay.', 'کاربن کا چکر: CO₂ ← شکر (پیدا کنندہ) ← صارف ← تنفس اور سڑاؤ سے CO₂۔')],
    },
  }),
  mk({
    id: 'L02.decomposers', kind: 'organism', position: [-2.3, 0.25, 1.9], focusDistance: 5,
    label: b('Decomposers (fungi & bacteria)', 'تحلیل کار (پھپھوندی اور بیکٹیریا)'),
    summary: b('Fungi and bacteria break down dead plants and animals and return minerals to the soil.', 'پھپھوندی اور بیکٹیریا مردہ پودوں اور جانوروں کو توڑتے اور معدنیات کو مٹی میں لوٹاتے ہیں۔'),
    role: b('Recycle matter so that plants can take up minerals again.', 'مادے کو دوبارہ چکر میں لاتے ہیں تاکہ پودے معدنیات پھر جذب کر سکیں۔'),
    facts: [
      b('They release CO₂ by respiration as they decompose dead matter.', 'مردہ مادے کو توڑتے ہوئے تنفس سے CO₂ خارج کرتے ہیں۔'),
      b('Decomposition turns nitrogen compounds into ions that roots can absorb.', 'تحلیل نائٹروجن مرکبات کو ایسے آئنوں میں بدلتی ہے جنہیں جڑیں جذب کر سکتی ہیں۔'),
      b('Mushrooms are the visible fruiting bodies of fungi.', 'کھمبیاں پھپھوندی کے نظر آنے والے پھل دار حصے ہیں۔'),
    ],
    sizeLabel: 'microscopic to centimetres', tags: ['Decomposers', 'Nutrient cycling'],
    adv: {
      summary: b('Saprotrophic microbes secrete enzymes and absorb the digested products; nitrifying bacteria convert ammonium to nitrate, the form most plants absorb.', 'سیپروٹرافک خردبین خامرے خارج کر کے ہضم شدہ اجزا جذب کرتے ہیں؛ نائٹریفائنگ بیکٹیریا امونیم کو نائٹریٹ میں بدلتے ہیں جو زیادہ تر پودے جذب کرتے ہیں۔'),
      facts: [b('Mycorrhizal fungi form partnerships with roots, increasing water and phosphate uptake in exchange for sugars.', 'مائیکورائزل پھپھوندیاں جڑوں سے شراکت بنا کر شکر کے بدلے پانی اور فاسفیٹ کا جذب بڑھاتی ہیں۔')],
    },
  }),
  mk({
    id: 'L02.grass', kind: 'organism', position: [-1.6, 0.25, 0.2], focusDistance: 5,
    label: b('Grassland (producers)', 'گھاس کا میدان (پیدا کنندہ)'),
    summary: b('Grass is a producer too. Thousands of blades photosynthesise and feed grazing animals.', 'گھاس بھی پیدا کنندہ ہے۔ ہزاروں پتیاں ضیائی تالیف کرتی ہیں اور چرنے والے جانوروں کو غذا دیتی ہیں۔'),
    role: b('First link of the grazing food chain.', 'چرنے والی غذائی زنجیر کی پہلی کڑی۔'),
    facts: [
      b('Grass leaves grow from the base, so grazing does not kill the plant.', 'گھاس کے پتے بنیاد سے بڑھتے ہیں، اس لیے چرنے سے پودا مرتا نہیں۔'),
      b('Many grasses (maize, sugarcane) are C₄ plants.', 'بہت سی گھاسیں (مکئی، گنا) C₄ پودے ہیں۔'),
      b('Wheat, rice and maize are cultivated grasses that feed billions.', 'گندم، چاول اور مکئی کاشت شدہ گھاسیں ہیں جو اربوں لوگوں کو کھلاتی ہیں۔'),
    ],
    sizeLabel: 'blades ≈ 10 cm – 1 m', tags: ['Producers', 'Grass'],
    adv: {
      summary: b('Grass stomata have dumb-bell guard cells flanked by subsidiary cells, a faster-responding design than the kidney-shaped guard cells of dicots.', 'گھاس کے روزنوں میں ڈمبل نما محافظ خلیے اور ان کے ساتھ ذیلی خلیے ہوتے ہیں، جو دو بیج پتی پودوں کے گردے نما محافظ خلیوں سے تیز ردِعمل دیتے ہیں۔'),
      facts: [b('C₄ grasses dominate hot, sunny, high-light grasslands because they limit photorespiration.', 'C₄ گھاسیں گرم، دھوپ والے میدانوں میں غالب رہتی ہیں کیونکہ وہ ضیائی تنفس کو کم کرتی ہیں۔')],
    },
  }),
];

const q = (n: number, depth: 'basic' | 'advanced', question: Bi, options: [Bi, Bi, Bi, Bi], correct: 0 | 1 | 2 | 3, explanation: Bi, nodeId?: string, boardStyle = false): QuizItem => ({
  id: `L02-q${n}`, levelId: 'L02', depth, question, options, correct, explanation, nodeId, boardStyle,
});

export const quiz: QuizItem[] = [
  q(1, 'basic', b('Organisms that make their own food by photosynthesis are called…', 'جو جاندار ضیائی تالیف سے اپنی غذا خود بناتے ہیں انہیں کیا کہتے ہیں؟'),
    [b('Producers', 'پیدا کنندہ'), b('Consumers', 'صارف'), b('Decomposers', 'تحلیل کار'), b('Parasites', 'طفیلی')], 0,
    b('Producers (autotrophs) start every food chain.', 'پیدا کنندہ (خود غذا ساز) ہر غذائی زنجیر کا آغاز کرتے ہیں۔'), 'L02.plant', true),
  q(2, 'basic', b('Which is a correct food chain?', 'درست غذائی زنجیر کون سی ہے؟'),
    [b('Goat → grass → lion', 'بکری ← گھاس ← شیر'), b('Grass → goat → lion', 'گھاس ← بکری ← شیر'), b('Lion → goat → grass', 'شیر ← بکری ← گھاس'), b('Grass → lion → goat', 'گھاس ← شیر ← بکری')], 1,
    b('Arrows show the direction of energy flow: producer → herbivore → carnivore.', 'تیر توانائی کے بہاؤ کی سمت دکھاتے ہیں: پیدا کنندہ ← سبزی خور ← گوشت خور۔'), 'L02.energy-flow', true),
  q(3, 'basic', b('In an ecosystem, energy…', 'ماحولیاتی نظام میں توانائی…'),
    [b('flows in one direction', 'ایک ہی سمت میں بہتی ہے'), b('cycles forever', 'ہمیشہ چکر لگاتی رہتی ہے'), b('is created by consumers', 'صارفین بناتے ہیں'), b('is not needed', 'ضروری ہی نہیں')], 0,
    b('Energy flows from the Sun through food chains and is lost as heat; matter cycles.', 'توانائی سورج سے غذائی زنجیروں سے گزر کر حرارت بن کر ضائع ہوتی ہے؛ مادہ چکر لگاتا ہے۔'), 'L02.energy-flow', true),
  q(4, 'basic', b('Which process puts water vapour into the air from leaves?', 'کون سا عمل پتوں سے آبی بخارات ہوا میں پہنچاتا ہے؟'),
    [b('Respiration', 'تنفس'), b('Transpiration', 'عملِ تبخیر'), b('Digestion', 'ہضم'), b('Fertilisation', 'باروری')], 1,
    b('Transpiration is evaporation of water from leaves, mainly through stomata.', 'عملِ تبخیر پتوں سے، بنیادی طور پر روزنوں کے ذریعے پانی کا بخارات بننا ہے۔'), 'L02.water-cycle', true),
  q(5, 'basic', b('A herbivore is a…', 'سبزی خور کیا ہوتا ہے؟'),
    [b('Primary consumer', 'ابتدائی صارف'), b('Producer', 'پیدا کنندہ'), b('Decomposer', 'تحلیل کار'), b('Secondary consumer', 'ثانوی صارف')], 0,
    b('It eats producers directly.', 'یہ پیدا کنندہ کو براہِ راست کھاتا ہے۔'), 'L02.herbivore', true),
  q(6, 'basic', b('Which gas do leaves take in from the air for photosynthesis?', 'پتے ضیائی تالیف کے لیے ہوا سے کون سی گیس لیتے ہیں؟'),
    [b('Oxygen', 'آکسیجن'), b('Carbon dioxide', 'کاربن ڈائی آکسائیڈ'), b('Nitrogen', 'نائٹروجن'), b('Methane', 'میتھین')], 1,
    b('CO₂ provides the carbon for sugars.', 'CO₂ شکر کے لیے کاربن دیتی ہے۔'), 'L02.atmosphere-co2', true),
  q(7, 'basic', b('Which organisms recycle minerals from dead matter back to the soil?', 'کون سے جاندار مردہ مادے سے معدنیات مٹی میں واپس لاتے ہیں؟'),
    [b('Fungi and bacteria', 'پھپھوندی اور بیکٹیریا'), b('Herbivores', 'سبزی خور'), b('Green plants', 'سبز پودے'), b('Clouds', 'بادل')], 0,
    b('Decomposers break down dead organisms.', 'تحلیل کار مردہ جانداروں کو توڑتے ہیں۔'), 'L02.decomposers'),
  q(8, 'basic', b('Why does soil need air spaces?', 'مٹی میں ہوا کی جگہیں کیوں ضروری ہیں؟'),
    [b('Roots need oxygen for respiration', 'جڑوں کو تنفس کے لیے آکسیجن چاہیے'), b('Roots photosynthesise', 'جڑیں ضیائی تالیف کرتی ہیں'), b('Air makes soil heavy', 'ہوا مٹی کو بھاری کرتی ہے'), b('Air gives roots light', 'ہوا جڑوں کو روشنی دیتی ہے')], 0,
    b('Root cells respire and need O₂; waterlogged soil lacks it.', 'جڑ کے خلیے تنفس کرتے ہیں اور O₂ مانگتے ہیں؛ پانی بھری مٹی میں یہ نہیں ہوتی۔'), 'L02.soil'),
  q(9, 'advanced', b('Net primary production (NPP) equals…', 'خالص بنیادی پیداوار (NPP) برابر ہے…'),
    [b('GPP − plant respiration', 'GPP − پودوں کا تنفس'), b('GPP + respiration', 'GPP + تنفس'), b('Only the biomass of consumers', 'صرف صارفین کی حیاتی کمیت'), b('Light energy × 100', 'روشنی کی توانائی × 100')], 0,
    b('NPP is the carbon gain left after plants use some for their own respiration.', 'NPP وہ کاربن ہے جو پودوں کے اپنے تنفس کے بعد بچتا ہے۔'), 'L02.forest-canopy'),
  q(10, 'advanced', b('Approximately what fraction of energy is passed to the next trophic level (10 % rule)?', 'تقریباً کتنا حصہ توانائی اگلی غذائی سطح کو منتقل ہوتی ہے (10 فیصد کا اصول)؟'),
    [b('≈ 10 %', '≈ 10 فیصد'), b('≈ 50 %', '≈ 50 فیصد'), b('≈ 90 %', '≈ 90 فیصد'), b('100 %', '100 فیصد')], 0,
    b('Most energy is lost as heat in respiration and other processes.', 'زیادہ تر توانائی تنفس اور دوسرے عمل میں حرارت بن کر ضائع ہو جاتی ہے۔'), 'L02.energy-flow'),
  q(11, 'advanced', b('Which statement about the water a plant absorbs is correct?', 'پودے کے جذب کردہ پانی کے بارے میں کون سا بیان درست ہے؟'),
    [b('Most is lost by transpiration; only a small part is used in photosynthesis', 'زیادہ تر عملِ تبخیر میں نکل جاتا ہے؛ ضیائی تالیف میں تھوڑا سا استعمال ہوتا ہے'), b('Almost all is used to make glucose', 'تقریباً سارا گلوکوز بنانے میں لگتا ہے'), b('None is lost', 'کچھ بھی ضائع نہیں ہوتا'), b('It all becomes oxygen', 'سارا آکسیجن بن جاتا ہے')], 0,
    b('Stomata must open for CO₂, and open stomata lose water vapour.', 'CO₂ کے لیے روزنے کھلنے چاہییں اور کھلے روزنوں سے بخارات نکلتے ہیں۔'), 'L02.water-cycle'),
  q(12, 'advanced', b('Why are C₄ grasses (e.g., sugarcane, maize) successful in hot, bright grasslands?', 'گرم، تیز دھوپ والے میدانوں میں C₄ گھاسیں (جیسے گنا، مکئی) کامیاب کیوں ہیں؟'),
    [b('They reduce photorespiration by concentrating CO₂ near RuBisCO', 'وہ RuBisCO کے قریب CO₂ مرتکز کر کے ضیائی تنفس گھٹاتی ہیں'), b('They need no light', 'انہیں روشنی نہیں چاہیے'), b('They have no stomata', 'ان میں روزنے نہیں ہوتے'), b('They do not use CO₂', 'وہ CO₂ استعمال نہیں کرتیں')], 0,
    b('The C₄ pathway (Kranz anatomy) minimises RuBisCO’s oxygenase reaction.', 'C₄ راستہ (کرانز ساخت) RuBisCO کے آکسیجنیز عمل کو کم کرتا ہے۔'), 'L02.grass'),
  q(13, 'advanced', b('The oxygen released by plants originates from…', 'پودوں کی خارج کردہ آکسیجن کہاں سے آتی ہے؟'),
    [b('Water (photolysis)', 'پانی (فوٹولائسس)'), b('Carbon dioxide', 'کاربن ڈائی آکسائیڈ'), b('Glucose', 'گلوکوز'), b('Soil minerals', 'مٹی کے معدنیات')], 0,
    b('Labelled ¹⁸O in water appears in O₂ (Ruben–Kamen ¹⁸O experiments).', 'پانی میں ¹⁸O ہو تو وہ O₂ میں ظاہر ہوتی ہے (روبن–کامن کے ¹⁸O تجربات)۔'), 'L02.oxygen-release'),
];
