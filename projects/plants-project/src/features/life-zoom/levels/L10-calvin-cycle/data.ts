import type { Bi, LevelMeta, NodeDef, NodeKind, QuizItem, Vec3 } from '../../core/types';
/** PURE DATA (no React / three). Level 10 — Calvin–Benson cycle, photorespiration, C4 & CAM. Positions = C3 "home" layout (see layout.ts). */

const b = (en: string, ur: string): Bi => ({ en, ur });

export const meta: LevelMeta = {
  id: 'L10', order: 10,
  title: b('Calvin Cycle', 'کیلون سائیکل'),
  tagline: b('Building sugar from CO₂ in the stroma', 'سٹروما میں CO₂ سے شکر کی تیاری'),
  scaleLog10m: -7.7, scaleLabel: '≈ 20 nm',
  theme: { sky: '#1a1033', accent: '#f472b6' },
  labelTargets: ['L10.rubisco', 'L10.co2-fixation', 'L10.rubp', 'L10.pga-3', 'L10.atp-use', 'L10.nadph-use', 'L10.g3p', 'L10.rubp-regeneration'],
};

interface Spec {
  id: string; label: Bi; kind: NodeKind; pos: Vec3; focus?: number;
  summary: Bi; role: Bi; facts: Bi[]; formula?: string; size?: string; tags?: string[];
  adv: { summary: Bi; facts: Bi[]; formula?: string };
}
const node = (s: Spec): NodeDef => ({
  id: s.id, label: s.label, kind: s.kind, position: s.pos, focusDistance: s.focus,
  card: { summary: s.summary, role: s.role, facts: s.facts, formula: s.formula, sizeLabel: s.size, boardTags: s.tags ?? ['Calvin cycle'], advanced: s.adv },
});

export const nodes: NodeDef[] = [
  node({
    id: 'L10.rubisco', label: b('RuBisCO enzyme', 'رُوبِسکو (RuBisCO) خامرہ'), kind: 'molecule', pos: [1, 3.6, 0], focus: 4, size: '≈ 11 nm · ≈ 550 kDa',
    summary: b('RuBisCO is the giant enzyme that grabs CO₂ and attaches it to RuBP. It is the gateway through which almost all carbon enters living things.', 'رُوبِسکو وہ بڑا خامرہ ہے جو CO₂ کو پکڑ کر RuBP سے جوڑتا ہے۔ تقریباً تمام جاندار اسی دروازے سے کاربن حاصل کرتے ہیں۔'),
    role: b('Fixes CO₂ onto RuBP (carboxylase); also reacts with O₂ (oxygenase).', 'CO₂ کو RuBP سے جوڑتا ہے (کاربوکسیلیز)؛ O₂ سے بھی تعامل کر سکتا ہے (آکسیجنیز)۔'),
    facts: [
      b('Full name: ribulose-1,5-bisphosphate carboxylase/oxygenase.', 'پورا نام: رائبیولوز 1,5-بائی فاسفیٹ کاربوکسیلیز/آکسیجنیز۔'),
      b('It is built from 8 large and 8 small subunits (L₈S₈), about 550 kDa.', 'یہ 8 بڑی اور 8 چھوٹی ذیلی اکائیوں (L₈S₈) سے بنا ہے، وزن تقریباً 550 kDa۔'),
      b('It is slow (a few CO₂ per second per active site), so leaves make huge amounts of it — probably the most abundant enzyme on Earth.', 'یہ سست ہے (فی فعال مقام چند CO₂ فی سیکنڈ)، اس لیے پتے اسے بہت زیادہ مقدار میں بناتے ہیں — غالباً زمین کا سب سے وافر خامرہ۔'),
      b('It works in the stroma, next to the thylakoids that supply the ATP needed to make its substrate RuBP.', 'یہ سٹروما میں تھائلاکوئڈ کے قریب کام کرتا ہے جو اس کے مادّے RuBP کی تیاری کے لیے ATP فراہم کرتے ہیں۔'),
      b('In the model the gold dots are its 8 active sites.', 'ماڈل میں سنہری نقطے اس کے 8 فعال مقامات ہیں۔'),
    ],
    formula: 'RuBP + CO₂ → 2 × 3-PGA',
    adv: {
      summary: b('Large subunits (rbcL) are made in the chloroplast, small ones (rbcS) in the cytosol; assembly needs chaperonins. Activation needs carbamylation of a lysine by CO₂ plus Mg²⁺, helped by RuBisCO activase (uses ATP).', 'بڑی اکائیاں (rbcL) کلوروپلاسٹ میں اور چھوٹی (rbcS) سائٹوپلازم میں بنتی ہیں؛ جوڑنے کے لیے چیپیرونن چاہییں۔ فعال ہونے کے لیے لائسین کا CO₂ اور Mg²⁺ سے کاربمائیلیشن ضروری ہے، جس میں RuBisCO ایکٹیویز (ATP سے) مدد دیتا ہے۔'),
      facts: [
        b('Active sites sit at the interface of large-subunit dimers; small subunits tune activity.', 'فعال مقامات بڑی اکائیوں کے جوڑوں کے سنگم پر ہوتے ہیں؛ چھوٹی اکائیاں سرگرمی کو ہم آہنگ کرتی ہیں۔'),
        b('Its specificity for CO₂ over O₂ falls as temperature rises, which is why photorespiration increases in heat.', 'درجۂ حرارت بڑھنے پر O₂ کے مقابلے میں CO₂ کے لیے اس کی ترجیح کم ہو جاتی ہے، اسی لیے گرمی میں ضیائی تنفس بڑھتا ہے۔'),
        b('Light switches it on through stroma pH/Mg²⁺ changes and RuBisCO activase.', 'روشنی سٹروما کے pH/Mg²⁺ اور RuBisCO ایکٹیویز کے ذریعے اسے فعال کرتی ہے۔'),
      ],
    },
  }),
  node({
    id: 'L10.co2-fixation', label: b('CO₂ fixation (6C intermediate)', 'CO₂ کی تثبیت (6C درمیانی مرکب)'), kind: 'process', pos: [1, 2.2, 0], focus: 4,
    summary: b('Carbon fixation: CO₂ (1C) joins RuBP (5C) to make one unstable 6-carbon compound, which splits at once into two 3-PGA.', 'کاربن کی تثبیت: CO₂ (1C) RuBP (5C) سے جڑ کر ایک غیر مستحکم 6 کاربنی مرکب بناتی ہے جو فوراً دو 3-PGA میں ٹوٹ جاتا ہے۔'),
    role: b('Phase 1 of the cycle — turns inorganic CO₂ into organic carbon.', 'سائیکل کا پہلا مرحلہ — غیر نامیاتی CO₂ کو نامیاتی کاربن میں بدلنا۔'),
    facts: [
      b('5 C (RuBP) + 1 C (CO₂) = 6 C: the carbon count is conserved.', '5 C (RuBP) + 1 C (CO₂) = 6 C: کاربن کی تعداد برقرار رہتی ہے۔'),
      b('The 6C intermediate lasts only a moment, then splits into 3C + 3C.', '6C مرکب صرف لمحہ بھر رہتا ہے، پھر 3C + 3C میں ٹوٹ جاتا ہے۔'),
      b('This step needs no ATP or NADPH itself.', 'اس مرحلے میں خود ATP یا NADPH صرف نہیں ہوتا۔'),
      b('The violet carbon in the model is the one that came from CO₂; it ends up as the carboxyl carbon of one 3-PGA.', 'ماڈل میں بنفشی کاربن وہ ہے جو CO₂ سے آیا؛ وہ ایک 3-PGA کا کاربوکسل کاربن بنتا ہے۔'),
    ],
    formula: 'RuBP (5C) + CO₂ → [6C] → 2 × 3-PGA (3C)',
    adv: {
      summary: b('RuBP is first enolised, CO₂ adds to the enediol to give 2-carboxy-3-keto-arabinitol-1,5-bisphosphate, which is hydrated and cleaved between C2 and C3.', 'پہلے RuBP اینول بنتا ہے، پھر CO₂ اینی ڈائیول سے جڑ کر 2-کاربوکسی-3-کیٹو-اربینیٹول-1,5-بائی فاسفیٹ بناتی ہے، جو پانی لے کر C2 اور C3 کے درمیان ٹوٹتا ہے۔'),
      facts: [
        b('Calvin traced this with ¹⁴CO₂: the first labelled stable product was 3-PGA.', 'کیلون نے ¹⁴CO₂ سے ثابت کیا کہ پہلا نشان زدہ مستحکم مرکب 3-PGA ہے۔'),
        b('The reaction is strongly exergonic, so fixation is essentially irreversible.', 'یہ تعامل شدید توانائی خارج کرنے والا ہے، اس لیے تثبیت عملاً الٹ نہیں سکتی۔'),
        b('Fixing one CO₂ needs one RuBP; 3 CO₂ per net G3P means 3 RuBP are consumed and 3 regenerated.', 'ایک CO₂ کے لیے ایک RuBP چاہیے؛ ایک خالص G3P کے لیے 3 RuBP صرف اور 3 دوبارہ تیار ہوتے ہیں۔'),
      ],
    },
  }),
  node({
    id: 'L10.rubp', label: b('RuBP (5C acceptor)', 'RuBP (5C قبول کنندہ)'), kind: 'molecule', pos: [4.5, 2.15, 0], focus: 4,
    summary: b('RuBP (ribulose 1,5-bisphosphate) is the 5-carbon sugar that accepts CO₂. It must be rebuilt every turn, or the cycle stops.', 'RuBP (رائبیولوز 1,5-بائی فاسفیٹ) 5 کاربنی شکر ہے جو CO₂ کو قبول کرتی ہے۔ اسے ہر چکر میں دوبارہ بنانا پڑتا ہے ورنہ سائیکل رک جاتا ہے۔'),
    role: b('The CO₂ acceptor; the cycle starts and ends with it.', 'CO₂ قبول کرنے والا مرکب؛ سائیکل اسی سے شروع اور اسی پر ختم ہوتا ہے۔'),
    facts: [
      b('It has 5 carbons and 2 phosphate groups (amber balls).', 'اس میں 5 کاربن اور 2 فاسفیٹ گروپ (سنہری گولے) ہیں۔'),
      b('For 3 CO₂ the cycle uses 3 RuBP = 15 carbons.', '3 CO₂ کے لیے سائیکل 3 RuBP = 15 کاربن استعمال کرتا ہے۔'),
      b('It is regenerated from G3P using ATP.', 'یہ G3P سے ATP کی مدد سے دوبارہ بنتا ہے۔'),
      b('Fewer RuBP molecules means slower CO₂ fixation, so RuBP supply can limit photosynthesis.', 'RuBP کم ہو تو CO₂ کی تثبیت سست ہو جاتی ہے، یوں RuBP کی فراہمی ضیائی تالیف کو محدود کر سکتی ہے۔'),
    ],
    formula: 'C₅ sugar bisphosphate',
    adv: {
      summary: b('RuBP is made from ribulose-5-phosphate by phosphoribulokinase (PRK), the step that uses regeneration ATP.', 'RuBP، رائبیولوز-5-فاسفیٹ سے فاسفوربیولوکائنیز (PRK) بناتا ہے؛ یہی وہ مرحلہ ہے جس میں ری جنریشن کا ATP صرف ہوتا ہے۔'),
      facts: [
        b('PRK is switched on in light via ferredoxin–thioredoxin, so the cycle does not run wastefully in the dark.', 'PRK روشنی میں فیرڈاکسن–تھائیوریڈاکسن کے ذریعے فعال ہوتا ہے، اس لیے اندھیرے میں سائیکل بیکار نہیں چلتا۔'),
        b('RuBP is also the substrate of the oxygenase reaction.', 'RuBP آکسیجنیز تعامل کا بھی مادہ ہے۔'),
      ],
    },
  }),
  node({
    id: 'L10.pga-3', label: b('3-PGA (first stable product)', '3-PGA (پہلا مستحکم حاصل)'), kind: 'molecule', pos: [-2.05, 2.1, 0], focus: 4,
    summary: b('3-phosphoglycerate (3-PGA) is a 3-carbon acid. It is the first stable product of CO₂ fixation, made two at a time.', '3-فاسفوگلیسریٹ (3-PGA) 3 کاربنی تیزاب ہے۔ یہ CO₂ کی تثبیت کا پہلا مستحکم حاصل ہے اور ہمیشہ جوڑے میں بنتا ہے۔'),
    role: b('Receives phosphate from ATP and electrons from NADPH on its way to G3P.', 'G3P بننے کے راستے میں ATP سے فاسفیٹ اور NADPH سے الیکٹران لیتا ہے۔'),
    facts: [
      b('One CO₂ fixed gives 2 × 3-PGA (6 C in total).', 'ایک CO₂ کی تثبیت سے 2 × 3-PGA (کل 6 C) بنتے ہیں۔'),
      b('Because the first stable product has 3 carbons, ordinary plants are called C3 plants.', 'پہلا مستحکم حاصل 3 کاربنی ہونے کی وجہ سے عام پودے C3 پودے کہلاتے ہیں۔'),
      b('3-PGA is a carboxylic acid; it is still not a sugar until reduced.', '3-PGA کاربوکسلی تیزاب ہے؛ تخفیف کے بغیر یہ شکر نہیں بنتا۔'),
      b('3-PGA is also made when RuBisCO reacts with O₂ (photorespiration).', 'جب RuBisCO O₂ سے تعامل کرتا ہے (ضیائی تنفس) تو بھی 3-PGA بنتا ہے۔'),
    ],
    formula: 'C₃H₇O₇P (3-phosphoglycerate)',
    adv: {
      summary: b('3-PGA is the branch point between the reduction phase and, via other pathways, amino-acid and fatty-acid synthesis.', '3-PGA وہ موڑ ہے جہاں سے تخفیف کا مرحلہ اور دیگر راستوں سے امینو ایسڈ و چکنائی کی تیاری نکلتی ہے۔'),
      facts: [
        b('Phosphoglycerate kinase transfers the phosphate from ATP to 3-PGA.', 'فاسفوگلیسریٹ کائنیز ATP سے فاسفیٹ 3-PGA کو منتقل کرتا ہے۔'),
        b('Pᵢ/3-PGA ratios in the stroma also regulate starch synthesis (ADP-glucose pyrophosphorylase).', 'سٹروما میں Pᵢ/3-PGA کا تناسب نشاستہ کی تیاری (ADP-گلوکوز پائروفاسفوریلیز) کو بھی قابو کرتا ہے۔'),
      ],
    },
  }),
  node({
    id: 'L10.bpg-13', label: b('1,3-BPG', '1,3-بائی فاسفوگلیسریٹ (1,3-BPG)'), kind: 'molecule', pos: [-2.3, -1.15, 0], focus: 4,
    summary: b('1,3-bisphosphoglycerate is 3-PGA with a second phosphate added from ATP. This high-energy compound is ready to be reduced.', '1,3-بائی فاسفوگلیسریٹ وہ 3-PGA ہے جس پر ATP سے دوسرا فاسفیٹ لگ چکا ہو۔ یہ بلند توانائی والا مرکب تخفیف کے لیے تیار ہوتا ہے۔'),
    role: b('The activated intermediate between 3-PGA and G3P.', '3-PGA اور G3P کے درمیان فعال شدہ درمیانی مرکب۔'),
    facts: [
      b('Still 3 carbons per molecule — only a phosphate is added.', 'ہر سالمے میں اب بھی 3 کاربن؛ صرف فاسفیٹ کا اضافہ ہوتا ہے۔'),
      b('Making it uses ATP (ATP → ADP).', 'اسے بنانے میں ATP صرف ہوتا ہے (ATP → ADP)۔'),
      b('2 × 1,3-BPG appear for every CO₂ fixed.', 'ہر CO₂ کی تثبیت پر 2 × 1,3-BPG بنتے ہیں۔'),
      b('It is short-lived: NADPH reduces it straight away.', 'یہ بہت عارضی ہے؛ NADPH فوراً اس کی تخفیف کر دیتا ہے۔'),
    ],
    adv: {
      summary: b('The acyl-phosphate bond has a very negative hydrolysis free energy, which drives the otherwise unfavourable reduction of the carboxyl group.', 'ایسائل فاسفیٹ بانڈ کی آبی تحلیل کی آزاد توانائی بہت منفی ہے، جو کاربوکسل گروپ کی بصورتِ دیگر ناموافق تخفیف کو آگے بڑھاتی ہے۔'),
      facts: [
        b('Reduction is catalysed by NADP-dependent glyceraldehyde-3-phosphate dehydrogenase (loses Pᵢ).', 'تخفیف NADP پر منحصر گلیسر ایلڈی ہائیڈ-3-فاسفیٹ ڈی ہائیڈروجنیز کرتا ہے (Pᵢ خارج ہوتا ہے)۔'),
        b('Per CO₂: 2 ATP for this phosphorylation (6 of the 9 ATP per 3 CO₂).', 'ہر CO₂ کے لیے اس فاسفوریلیشن میں 2 ATP؛ یعنی 3 CO₂ کے 9 ATP میں سے 6۔'),
      ],
    },
  }),
  node({
    id: 'L10.atp-use', label: b('ATP use (phosphorylation)', 'ATP کا استعمال (فاسفوریلیشن)'), kind: 'process', pos: [-0.95, 0.5, 0], focus: 4,
    summary: b('ATP from the light reactions gives its phosphate to 3-PGA (reduction phase) and drives RuBP regeneration. ATP turns into ADP + Pᵢ and returns to the thylakoid.', 'روشنی کے تعاملات کا ATP اپنا فاسفیٹ 3-PGA کو دیتا ہے (مرحلۂ تخفیف) اور RuBP کی دوبارہ تیاری چلاتا ہے۔ ATP، ADP + Pᵢ بن کر تھائلاکوئڈ کو لوٹ جاتا ہے۔'),
    role: b('Supplies energy: 6 ATP in reduction + 3 ATP in regeneration for 3 CO₂.', 'توانائی دیتا ہے: 3 CO₂ کے لیے تخفیف میں 6 ATP اور ری جنریشن میں 3 ATP۔'),
    facts: [
      b('9 ATP are used for 3 CO₂ (3 ATP per CO₂).', '3 CO₂ کے لیے 9 ATP صرف ہوتے ہیں (فی CO₂ 3 ATP)۔'),
      b('For 1 glucose (6 CO₂) the total is 18 ATP.', '1 گلوکوز (6 CO₂) کے لیے کل 18 ATP درکار ہیں۔'),
      b('ADP and Pᵢ go back to the thylakoid to be turned into ATP again by ATP synthase.', 'ADP اور Pᵢ تھائلاکوئڈ کو لوٹتے ہیں جہاں اے ٹی پی سنتھیز انہیں دوبارہ ATP بناتا ہے۔'),
      b('No light means no new ATP, so the cycle slows down in the dark.', 'روشنی نہ ہو تو نیا ATP نہیں بنتا، اس لیے اندھیرے میں سائیکل سست ہو جاتا ہے۔'),
    ],
    formula: 'ATP → ADP + Pᵢ',
    adv: {
      summary: b('ATP is used by phosphoglycerate kinase (2 per CO₂) and phosphoribulokinase (1 per CO₂). The ATP : NADPH need is 3 : 2, but linear flow gives about 2.6 : 2, so cyclic flow and other sinks make up the difference.', 'ATP فاسفوگلیسریٹ کائنیز (فی CO₂ دو) اور فاسفوربیولوکائنیز (فی CO₂ ایک) میں صرف ہوتا ہے۔ ضرورت ATP:NADPH = 3:2 ہے مگر خطی بہاؤ تقریباً 2.6:2 دیتا ہے، کمی سائیکلک بہاؤ وغیرہ پوری کرتے ہیں۔'),
      facts: [
        b('In the model, ATP particles stream in at a rate set by the light-reaction activity of the simulation.', 'ماڈل میں ATP ذرات کی آمد کی رفتار سمولیشن کی روشنی کے تعاملات کی سرگرمی سے طے ہوتی ہے۔'),
        b('Regeneration ATP is used when Ru5P is phosphorylated to RuBP.', 'ری جنریشن کا ATP اس وقت صرف ہوتا ہے جب Ru5P فاسفوریلیٹ ہو کر RuBP بنتا ہے۔'),
      ],
    },
  }),
  node({
    id: 'L10.nadph-use', label: b('NADPH use (reduction)', 'NADPH کا استعمال (تخفیف)'), kind: 'process', pos: [-0.09, -1.28, 0], focus: 4,
    summary: b('NADPH donates electrons (and H) to 1,3-BPG, reducing it to the sugar G3P. NADPH becomes NADP⁺ and returns to the thylakoid.', 'NADPH الیکٹران (اور H) 1,3-BPG کو دے کر اسے شکر G3P میں تبدیل کرتا ہے۔ NADPH، NADP⁺ بن کر تھائلاکوئڈ کو لوٹ جاتا ہے۔'),
    role: b('The reducing power: turns the acid into a sugar.', 'تخفیف کی قوت: تیزاب کو شکر میں بدلتی ہے۔'),
    facts: [
      b('6 NADPH are used for 3 CO₂ (2 per CO₂).', '3 CO₂ کے لیے 6 NADPH صرف ہوتے ہیں (فی CO₂ دو)۔'),
      b('For 1 glucose (6 CO₂) the total is 12 NADPH.', '1 گلوکوز (6 CO₂) کے لیے کل 12 NADPH درکار ہیں۔'),
      b('NADP⁺ is the oxidised form that is reduced again at PSI/FNR in the light reactions.', 'NADP⁺ اس کی تکسیدی شکل ہے جو روشنی کے تعاملات میں PSI/FNR پر دوبارہ تخفیف پاتی ہے۔'),
      b('Only the reduction phase uses NADPH; regeneration uses ATP only.', 'صرف مرحلۂ تخفیف میں NADPH صرف ہوتا ہے؛ ری جنریشن میں صرف ATP۔'),
    ],
    formula: 'NADPH + H⁺ → NADP⁺ (2 e⁻ donated)',
    adv: {
      summary: b('Each NADPH carries two electrons from ferredoxin/FNR at PSI; two electrons are needed per 1,3-BPG, so two NADPH per CO₂.', 'ہر NADPH PSI پر فیرڈاکسن/FNR سے دو الیکٹران لاتا ہے؛ ہر 1,3-BPG کو دو الیکٹران چاہییں، یوں فی CO₂ دو NADPH۔'),
      facts: [
        b('The stroma is ~pH 8 in light, which activates NADP-GAPDH.', 'روشنی میں سٹروما کا pH تقریباً 8 ہوتا ہے جو NADP-GAPDH کو فعال کرتا ہے۔'),
        b('Net electron bookkeeping: 12 NADPH = 24 e⁻ for one glucose.', 'الیکٹرانوں کا حساب: ایک گلوکوز کے لیے 12 NADPH = 24 الیکٹران۔'),
      ],
    },
  }),
  node({
    id: 'L10.g3p', label: b('G3P (triose phosphate)', 'G3P (ٹرائیوز فاسفیٹ)'), kind: 'molecule', pos: [1, -3.15, 0], focus: 4,
    summary: b('Glyceraldehyde-3-phosphate (G3P) is the true sugar product of the Calvin cycle, not glucose. 1 in 6 leaves the cycle; 5 in 6 are recycled.', 'گلیسر ایلڈی ہائیڈ-3-فاسفیٹ (G3P) کیلون سائیکل کا اصل شکری حاصل ہے، گلوکوز نہیں۔ ہر 6 میں سے 1 باہر جاتا ہے اور 5 دوبارہ استعمال ہوتے ہیں۔'),
    role: b('The exported product from which sugars, starch, amino acids and lipids are built.', 'برآمد ہونے والا حاصل جس سے شکر، نشاستہ، امینو ایسڈ اور چکنائیاں بنتی ہیں۔'),
    facts: [
      b('3 CO₂ → 6 G3P (18 C): 1 G3P (3 C) is the net gain, 5 G3P (15 C) go to regeneration.', '3 CO₂ ← 6 G3P (18 C): 1 G3P (3 C) خالص حاصل ہے اور 5 G3P (15 C) ری جنریشن میں جاتے ہیں۔'),
      b('Two G3P can join to make a 6-carbon sugar such as glucose or fructose.', 'دو G3P مل کر 6 کاربنی شکر مثلاً گلوکوز یا فرکٹوز بنا سکتے ہیں۔'),
      b('It is a 3-carbon sugar (triose) with one phosphate group.', 'یہ ایک فاسفیٹ والی 3 کاربنی شکر (ٹرائیوز) ہے۔'),
      b('Never say "the Calvin cycle makes glucose directly" — glucose is made from G3P afterwards.', 'یہ کہنا درست نہیں کہ کیلون سائیکل براہِ راست گلوکوز بناتا ہے — گلوکوز بعد میں G3P سے بنتا ہے۔'),
    ],
    formula: 'C₃H₇O₆P',
    adv: {
      summary: b('G3P and DHAP interconvert (triose-phosphate isomerase). In the model the violet carbon is traced only through one turn; atoms are indistinguishable afterwards.', 'G3P اور DHAP ایک دوسرے میں بدلتے ہیں (ٹرائیوز-فاسفیٹ آئسومیریز)۔ ماڈل میں بنفشی کاربن صرف ایک چکر تک ٹریس ہوتا ہے؛ بعد میں ایٹم ایک جیسے ہو جاتے ہیں۔'),
      facts: [
        b('Net: 3 CO₂ + 9 ATP + 6 NADPH → G3P + 9 ADP + 8 Pᵢ + 6 NADP⁺.', 'خالص: 3 CO₂ + 9 ATP + 6 NADPH → G3P + 9 ADP + 8 Pᵢ + 6 NADP⁺۔'),
        b('Triose-P is the starting material for amino acids and lipids too, not only sugars.', 'ٹرائیوز-P صرف شکر ہی نہیں، امینو ایسڈ اور چکنائیوں کی بھی ابتدائی خام شکل ہے۔'),
      ],
    },
  }),
  node({
    id: 'L10.rubp-regeneration', label: b('RuBP regeneration', 'RuBP کی دوبارہ تیاری'), kind: 'process', pos: [3.22, -0.64, 0], focus: 4,
    summary: b('Five of every six G3P are rearranged through 4C, 5C, 6C and 7C sugar phosphates into three RuBP, using 3 ATP. This closes the cycle.', 'ہر چھ میں سے پانچ G3P، 4C، 5C، 6C اور 7C شکری فاسفیٹ کے راستے ازسرِ نو ترتیب پا کر تین RuBP بنتے ہیں، جس میں 3 ATP صرف ہوتے ہیں۔ یوں سائیکل مکمل ہوتا ہے۔'),
    role: b('Phase 3 — rebuilds the CO₂ acceptor so fixation can continue.', 'تیسرا مرحلہ — CO₂ قبول کنندہ دوبارہ بناتا ہے تاکہ تثبیت جاری رہے۔'),
    facts: [
      b('5 × 3 C = 15 C → 3 × 5 C = 15 C: no carbon is lost or gained.', '5 × 3 C = 15 C ← 3 × 5 C = 15 C: کوئی کاربن ضائع یا شامل نہیں ہوتا۔'),
      b('It uses 3 ATP (1 per RuBP formed).', 'اس میں 3 ATP صرف ہوتے ہیں (ہر بننے والے RuBP پر ایک)۔'),
      b('It needs no NADPH.', 'اس میں NADPH درکار نہیں۔'),
      b('Without regeneration the cycle would run out of RuBP after a few CO₂.', 'ری جنریشن نہ ہو تو چند CO₂ کے بعد RuBP ختم ہو جائے اور سائیکل رک جائے۔'),
    ],
    formula: '5 G3P (15 C) + 3 ATP → 3 RuBP (15 C) + 3 ADP',
    adv: {
      summary: b('A series of aldolase, transketolase, SBPase, isomerase and epimerase reactions (the "sugar shuffle") makes ribulose-5-phosphate, which PRK phosphorylates to RuBP.', 'ایلڈولیز، ٹرانسکیٹولیز، SBPase، آئسومیریز اور ایپیمیریز کے تعاملات کا سلسلہ ("شکر کی ترتیبِ نو") رائبیولوز-5-فاسفیٹ بناتا ہے جسے PRK فاسفوریلیٹ کر کے RuBP بناتا ہے۔'),
      facts: [
        b('Typical steps: 3C + 3C → 6C; 6C + 3C → 4C + 5C; 4C + 3C → 7C; 7C + 3C → 5C + 5C.', 'عام مراحل: 3C + 3C ← 6C؛ 6C + 3C ← 4C + 5C؛ 4C + 3C ← 7C؛ 7C + 3C ← 5C + 5C۔'),
        b('SBPase and PRK are light-activated by thioredoxin.', 'SBPase اور PRK تھائیوریڈاکسن سے روشنی میں فعال ہوتے ہیں۔'),
      ],
    },
  }),
  node({
    id: 'L10.glucose-synthesis', label: b('Glucose synthesis', 'گلوکوز کی تیاری'), kind: 'process', pos: [1, -4.35, 0], focus: 4,
    summary: b('Two exported G3P (from 6 CO₂) are joined into one 6-carbon hexose, glucose. Making one glucose takes 6 turns of the cycle.', 'برآمد شدہ دو G3P (6 CO₂ سے) مل کر ایک 6 کاربنی ہیکسوز، گلوکوز بناتے ہیں۔ ایک گلوکوز کے لیے سائیکل کے 6 چکر لگتے ہیں۔'),
    role: b('Turns triose phosphate into the familiar sugar of the overall equation.', 'ٹرائیوز فاسفیٹ کو اس شکر میں بدلتی ہے جو مجموعی مساوات میں لکھی ہوتی ہے۔'),
    facts: [
      b('6 CO₂ → 2 G3P → 1 glucose (6 C).', '6 CO₂ ← 2 G3P ← 1 گلوکوز (6 C)۔'),
      b('Total cost: 18 ATP + 12 NADPH.', 'کل لاگت: 18 ATP + 12 NADPH۔'),
      b('Overall equation: 6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂.', 'مجموعی مساوات: 6CO₂ + 6H₂O + روشنی ← C₆H₁₂O₆ + 6O₂۔'),
      b('The O₂ comes from water in the light reactions, not from CO₂.', 'O₂ روشنی کے تعاملات میں پانی سے آتی ہے، CO₂ سے نہیں۔'),
    ],
    formula: '2 G3P → C₆H₁₂O₆ (+ 2 Pᵢ)',
    adv: {
      summary: b('G3P ⇌ DHAP, aldolase makes fructose-1,6-bisphosphate, FBPase gives fructose-6-phosphate, then glucose-6-phosphate and glucose-1-phosphate for starch or sucrose.', 'G3P ⇌ DHAP، ایلڈولیز سے فرکٹوز-1,6-بائی فاسفیٹ، FBPase سے فرکٹوز-6-فاسفیٹ، پھر نشاستہ یا سکروز کے لیے گلوکوز-6-فاسفیٹ اور گلوکوز-1-فاسفیٹ بنتے ہیں۔'),
      facts: [
        b('Sugar phosphates, not free glucose, are the usual metabolic intermediates.', 'عموماً آزاد گلوکوز نہیں بلکہ شکری فاسفیٹ درمیانی مرکب ہوتے ہیں۔'),
        b('Glucose itself is rarely the transport sugar; sucrose is.', 'گلوکوز خود شاذ ہی ترسیلی شکر ہوتا ہے؛ یہ کام سکروز کرتی ہے۔'),
      ],
    },
  }),
  node({
    id: 'L10.starch-sucrose', label: b('Starch & sucrose', 'نشاستہ اور سکروز'), kind: 'molecule', pos: [-2.5, -3.9, 0], focus: 5,
    summary: b('G3P is turned into starch (stored inside the chloroplast) or into sucrose (made in the cytosol and exported by the phloem).', 'G3P یا تو نشاستہ بنتا ہے (کلوروپلاسٹ کے اندر ذخیرہ) یا سکروز (سائٹوپلازم میں بن کر فلوئم کے ذریعے برآمد)۔'),
    role: b('Storage (starch) and transport (sucrose) forms of the carbon fixed.', 'مستحکم کاربن کی ذخیرہ (نشاستہ) اور ترسیلی (سکروز) شکلیں۔'),
    facts: [
      b('Starch is a polymer of glucose that builds up as a granule in the stroma during the day.', 'نشاستہ گلوکوز کا بڑا سالمہ ہے جو دن میں سٹروما میں دانے کی صورت جمع ہوتا ہے۔'),
      b('Sucrose is glucose + fructose; it is carried by phloem to roots, fruits and growing tips.', 'سکروز = گلوکوز + فرکٹوز؛ اسے فلوئم جڑوں، پھلوں اور بڑھتے سروں تک لے جاتا ہے۔'),
      b('At night starch is broken down again and exported, so the plant keeps feeding even in the dark.', 'رات کو نشاستہ دوبارہ ٹوٹ کر برآمد ہوتا ہے، یوں پودا اندھیرے میں بھی خوراک پاتا رہتا ہے۔'),
      b('Sachs showed starch in illuminated parts of a leaf with iodine.', 'سیکس نے آیوڈین سے پتے کے روشن حصوں میں نشاستہ ثابت کیا۔'),
    ],
    formula: 'n glucose → starch;  glucose + fructose → sucrose',
    adv: {
      summary: b('Starch is made in the stroma via ADP-glucose; sucrose is made in the cytosol from exported triose-P (sucrose-phosphate synthase) — the two pathways compete for the same triose-P.', 'نشاستہ سٹروما میں ADP-گلوکوز سے بنتا ہے؛ سکروز سائٹوپلازم میں برآمد شدہ ٹرائیوز-P سے (سکروز-فاسفیٹ سنتھیز) — دونوں راستے ایک ہی ٹرائیوز-P کے لیے مقابلہ کرتے ہیں۔'),
      facts: [
        b('High Pᵢ favours export; low Pᵢ and high 3-PGA favour starch.', 'زیادہ Pᵢ برآمد کو اور کم Pᵢ مع زیادہ 3-PGA نشاستہ کو ترجیح دیتا ہے۔'),
        b('Fructose-2,6-bisphosphate regulates sucrose synthesis in the cytosol.', 'فرکٹوز-2,6-بائی فاسفیٹ سائٹوپلازم میں سکروز کی تیاری کو قابو کرتا ہے۔'),
      ],
    },
  }),
  node({
    id: 'L10.tpt-export', label: b('Triose-phosphate translocator (TPT)', 'ٹرائیوز فاسفیٹ ٹرانسلوکیٹر (TPT)'), kind: 'structure', pos: [4.6, -4.35, 0], focus: 5,
    summary: b('A carrier protein in the chloroplast inner membrane that swaps triose phosphate going out for phosphate (Pᵢ) coming in.', 'کلوروپلاسٹ کی اندرونی جھلی کا کیریئر پروٹین جو باہر جانے والے ٹرائیوز فاسفیٹ کے بدلے فاسفیٹ (Pᵢ) اندر لاتا ہے۔'),
    role: b('The export door: carries G3P/DHAP to the cytosol for sucrose synthesis.', 'برآمد کا دروازہ: G3P/DHAP کو سکروز بنانے کے لیے سائٹوپلازم تک پہنچاتا ہے۔'),
    facts: [
      b('It is a counter-exchange: 1 triose-P out, 1 Pᵢ in.', 'یہ تبادلہ ہے: 1 ٹرائیوز-P باہر، 1 Pᵢ اندر۔'),
      b('The returning Pᵢ is needed for making ATP in the thylakoid.', 'واپس آنے والا Pᵢ تھائلاکوئڈ میں ATP بنانے کے کام آتا ہے۔'),
      b('Sucrose is then made in the cytosol and loaded into phloem.', 'پھر سکروز سائٹوپلازم میں بنتی اور فلوئم میں لدتی ہے۔'),
      b('If Pᵢ cannot return, the cycle slows down.', 'اگر Pᵢ واپس نہ آ سکے تو سائیکل سست ہو جاتا ہے۔'),
    ],
    adv: {
      summary: b('TPT also exchanges 3-PGA; it is the main link between chloroplast and cytosolic carbon metabolism and helps export reducing power (shuttle).', 'TPT 3-PGA کا بھی تبادلہ کرتا ہے؛ یہ کلوروپلاسٹ اور سائٹوپلازم کے کاربن میٹابولزم کی مرکزی کڑی ہے اور تخفیفی قوت کی برآمد (شٹل) میں مدد دیتا ہے۔'),
      facts: [
        b('Pᵢ limitation ("end-product limitation") can reduce photosynthesis when sucrose use is slow.', 'سکروز کا استعمال سست ہو تو Pᵢ کی کمی ("اختتامی حاصل کی حد بندی") ضیائی تالیف گھٹا دیتی ہے۔'),
      ],
    },
  }),
  node({
    id: 'L10.light-link', label: b('Light reactions → Calvin cycle link', 'روشنی کے تعاملات ← کیلون سائیکل کا رشتہ'), kind: 'process', pos: [-6.3, 0.4, 0], focus: 6,
    summary: b('Thylakoids make ATP and NADPH in light; they stream into the stroma and are used up by the Calvin cycle. ADP and NADP⁺ return to be recharged.', 'تھائلاکوئڈ روشنی میں ATP اور NADPH بناتے ہیں؛ یہ سٹروما میں بہہ کر کیلون سائیکل میں صرف ہوتے ہیں۔ ADP اور NADP⁺ دوبارہ بھرنے کے لیے لوٹتے ہیں۔'),
    role: b('Shows why the Calvin cycle depends on light even though it needs no photons itself.', 'دکھاتا ہے کہ کیلون سائیکل کو خود فوٹان نہیں چاہییں مگر پھر بھی وہ روشنی پر منحصر ہے۔'),
    facts: [
      b('Particle speed in the model follows the simulation’s light-reaction activity.', 'ماڈل میں ذرات کی رفتار سمولیشن میں روشنی کے تعاملات کی سرگرمی کے مطابق ہے۔'),
      b('The Calvin cycle is "light-independent", not "dark reaction": it slows when ATP/NADPH stop arriving.', 'کیلون سائیکل "روشنی سے آزاد" ہے، "تاریک تعامل" نہیں: ATP/NADPH آنا بند ہوں تو یہ سست ہو جاتا ہے۔'),
      b('ATP is made by ATP synthase; NADPH by ferredoxin–NADP⁺ reductase (FNR).', 'ATP، اے ٹی پی سنتھیز بناتا ہے اور NADPH فیرڈاکسن–NADP⁺ ریڈکٹیز (FNR)۔'),
      b('The stroma is lit-up chemistry: pH ≈ 8 in light, ≈ 7 in dark.', 'روشنی میں سٹروما کا pH ≈ 8 اور اندھیرے میں ≈ 7 ہوتا ہے۔'),
    ],
    adv: {
      summary: b('Light also activates Calvin-cycle enzymes: reduced ferredoxin → thioredoxin → FBPase, SBPase, PRK, GAPDH; plus the pH and Mg²⁺ rise of the stroma.', 'روشنی کیلون سائیکل کے خامروں کو بھی فعال کرتی ہے: تخفیف یافتہ فیرڈاکسن → تھائیوریڈاکسن → FBPase، SBPase، PRK، GAPDH؛ ساتھ سٹروما کے pH اور Mg²⁺ میں اضافہ۔'),
      facts: [
        b('Cyclic flow around PSI adds ATP without NADPH to balance the 3 : 2 demand.', 'PSI کے گرد سائیکلک بہاؤ NADPH کے بغیر ATP بڑھا کر 3:2 مانگ کو متوازن کرتا ہے۔'),
      ],
    },
  }),
  node({
    id: 'L10.photorespiration', label: b('Photorespiration', 'ضیائی تنفس (فوٹو ریسپائریشن)'), kind: 'process', pos: [4.2, 4.95, 0], focus: 5,
    summary: b('When RuBisCO grabs O₂ instead of CO₂, it makes one 3-PGA and one 2-carbon 2-phosphoglycolate, which must be salvaged at a cost. This wastes energy and some fixed carbon.', 'جب RuBisCO CO₂ کی بجائے O₂ پکڑے تو ایک 3-PGA اور ایک 2 کاربنی 2-فاسفوگلائیکولیٹ بنتا ہے جسے خرچ کر کے بچانا پڑتا ہے۔ اس سے توانائی اور کچھ مستحکم کاربن ضائع ہوتا ہے۔'),
    role: b('The wasteful side-reaction of RuBisCO that C4 and CAM plants avoid.', 'RuBisCO کا نقصان دہ ضمنی تعامل جس سے C4 اور CAM پودے بچتے ہیں۔'),
    facts: [
      b('RuBP + O₂ → 3-PGA + 2-phosphoglycolate (2 C).', 'RuBP + O₂ ← 3-PGA + 2-فاسفوگلائیکولیٹ (2 C)۔'),
      b('It rises with high temperature and with low CO₂ inside the leaf (for example when stomata close in drought).', 'یہ زیادہ درجۂ حرارت اور پتے کے اندر کم CO₂ (مثلاً خشکی میں روزنے بند ہونے پر) سے بڑھتا ہے۔'),
      b('It is not respiration: it makes no useful ATP, and uses ATP.', 'یہ تنفس نہیں؛ اس میں مفید ATP نہیں بنتا بلکہ ATP خرچ ہوتا ہے۔'),
      b('In hot C3 crops it can cost up to about a quarter of the fixed carbon.', 'گرم C3 فصلوں میں یہ مستحکم کاربن کا تقریباً چوتھائی حصہ ضائع کر سکتا ہے۔'),
      b('In the model its glow follows temperature, CO₂ and stomatal closure.', 'ماڈل میں اس کی چمک درجۂ حرارت، CO₂ اور روزنوں کے بند ہونے کے ساتھ بدلتی ہے۔'),
    ],
    formula: 'RuBP + O₂ → 3-PGA + 2-phosphoglycolate',
    adv: {
      summary: b('Salvage: 2-PG → glycolate (chloroplast) → glycine (peroxisome) → serine + CO₂ + NH₃ (mitochondrion) → glycerate → 3-PGA (chloroplast). Two 2-PG (4 C) give one 3-PGA (3 C) + 1 CO₂: 75 % of the carbon is recovered.', 'بحالی: 2-PG ← گلائیکولیٹ (کلوروپلاسٹ) ← گلائسین (پیراکسی سوم) ← سیرین + CO₂ + NH₃ (مائٹوکانڈریا) ← گلیسریٹ ← 3-PGA (کلوروپلاسٹ)۔ دو 2-PG (4 C) سے ایک 3-PGA (3 C) + ایک CO₂ بنتا ہے: 75 فیصد کاربن بحال ہوتا ہے۔'),
      facts: [
        b('Rising temperature lowers RuBisCO’s CO₂/O₂ specificity and the CO₂ : O₂ solubility ratio.', 'درجۂ حرارت بڑھنے سے RuBisCO کی CO₂/O₂ ترجیح اور CO₂ : O₂ حلالیت کا تناسب دونوں کم ہوتے ہیں۔'),
        b('Photorespiration may protect against photodamage by using excess ATP/NADPH.', 'ضیائی تنفس زائد ATP/NADPH استعمال کر کے روشنی سے ہونے والے نقصان سے بچا سکتا ہے۔'),
      ],
    },
  }),
  node({
    id: 'L10.glycolate-salvage', label: b('Peroxisome & mitochondrion detour', 'پیراکسی سوم اور مائٹوکانڈریا کا چکر'), kind: 'structure', pos: [7.7, 2.3, -0.6], focus: 5,
    summary: b('Phosphoglycolate leaves the chloroplast, passes through a peroxisome and a mitochondrion, loses one CO₂, and comes back as 3-PGA. Three organelles cooperate.', 'فاسفوگلائیکولیٹ کلوروپلاسٹ سے نکل کر پیراکسی سوم اور مائٹوکانڈریا سے گزرتا ہے، ایک CO₂ کھوتا ہے اور 3-PGA بن کر لوٹتا ہے۔ تین اعضا مل کر کام کرتے ہیں۔'),
    role: b('The salvage route that recovers most of the carbon lost to the oxygenase reaction.', 'بحالی کا راستہ جو آکسیجنیز تعامل میں ضائع ہونے والے کاربن کا بڑا حصہ واپس لاتا ہے۔'),
    facts: [
      b('Peroxisome: glycolate → glycine.', 'پیراکسی سوم: گلائیکولیٹ ← گلائسین۔'),
      b('Mitochondrion: 2 glycine → serine + CO₂ + NH₃ (this CO₂ is the lost carbon).', 'مائٹوکانڈریا: 2 گلائسین ← سیرین + CO₂ + NH₃ (یہی CO₂ ضائع ہونے والا کاربن ہے)۔'),
      b('Serine returns to the peroxisome and chloroplast and ends up as 3-PGA.', 'سیرین پیراکسی سوم اور کلوروپلاسٹ کو لوٹ کر 3-PGA بنتی ہے۔'),
      b('The pathway costs ATP and reducing power and releases NH₃ that must be re-fixed.', 'اس راستے میں ATP اور تخفیفی قوت خرچ ہوتی ہے اور NH₃ خارج ہوتی ہے جسے دوبارہ جذب کرنا پڑتا ہے۔'),
    ],
    adv: {
      summary: b('Also called the C2 (glycolate) cycle; the glycine decarboxylase step in mitochondria is the main site of photorespiratory CO₂ release.', 'اسے C2 (گلائیکولیٹ) سائیکل بھی کہتے ہیں؛ مائٹوکانڈریا میں گلائسین ڈی کاربوکسیلیز مرحلہ ضیائی تنفسی CO₂ خارج ہونے کا بنیادی مقام ہے۔'),
      facts: [b('Net: 2 glycolate (4C) → 1 PGA (3C) + CO₂ (1C).', 'خالص: 2 گلائیکولیٹ (4C) ← 1 PGA (3C) + CO₂ (1C)۔')],
    },
  }),
  node({
    id: 'L10.c4-bundle-sheath', label: b('C4: bundle-sheath cell (Kranz)', 'C4: بنڈل شیتھ خلیہ (کرانز)'), kind: 'structure', pos: [4, 0.1, -1.6], focus: 8,
    summary: b('In C4 plants (maize, sugarcane) CO₂ is first fixed in mesophyll cells into a 4-carbon acid, which is carried into ring-shaped bundle-sheath cells. There it releases CO₂ right around RuBisCO.', 'C4 پودوں (مکئی، گنا) میں CO₂ پہلے میزوفل خلیوں میں 4 کاربنی تیزاب میں مستحکم ہوتی ہے، جو چھلّے کی طرح بنڈل شیتھ خلیوں میں جاتا ہے۔ وہاں رُوبِسکو کے عین گرد CO₂ آزاد ہوتی ہے۔'),
    role: b('Concentrates CO₂ at RuBisCO so that photorespiration is very small.', 'RuBisCO کے پاس CO₂ مرتکز کرتا ہے تاکہ ضیائی تنفس بہت کم رہے۔'),
    facts: [
      b('Kranz ("wreath") anatomy: mesophyll cells form a ring around the bundle-sheath cells, which surround the vein.', 'کرانز (حلقہ نما) ساخت: میزوفل خلیے بنڈل شیتھ خلیوں کے گرد حلقہ بناتے ہیں اور وہ رگ کو گھیرے ہوتے ہیں۔'),
      b('Calvin cycle runs only in the bundle-sheath chloroplasts.', 'کیلون سائیکل صرف بنڈل شیتھ کے کلوروپلاسٹوں میں چلتا ہے۔'),
      b('Malate (4C) → CO₂ + pyruvate (3C); pyruvate goes back to the mesophyll.', 'میلیٹ (4C) ← CO₂ + پائروویٹ (3C)؛ پائروویٹ واپس میزوفل میں جاتا ہے۔'),
      b('C4 plants do best in hot, bright conditions (about 30–40 °C).', 'C4 پودے گرم اور تیز روشنی میں (تقریباً 30–40 °C) بہترین کارکردگی دکھاتے ہیں۔'),
      b('Choose C4 in the model: the ring moves into this cell and the CO₂ cloud around RuBisCO gets dense.', 'ماڈل میں C4 چنیں: سائیکل اس خلیے میں چلا جاتا ہے اور رُوبِسکو کے گرد CO₂ کا بادل گھنا ہو جاتا ہے۔'),
    ],
    formula: 'malate → CO₂ + pyruvate',
    adv: {
      summary: b('Spatial separation of initial fixation (PEPC, mesophyll) from the Calvin cycle (RuBisCO, bundle sheath). NADP-malic-enzyme type (maize, sugarcane) is shown; other C4 types use NAD-ME or PEP-carboxykinase.', 'ابتدائی تثبیت (PEPC، میزوفل) اور کیلون سائیکل (RuBisCO، بنڈل شیتھ) کی مقامی علیحدگی۔ یہاں NADP-میلک اینزائم قسم (مکئی، گنا) دکھائی گئی ہے؛ دیگر قسمیں NAD-ME یا PEP-کاربوکسی کائنیز استعمال کرتی ہیں۔'),
      facts: [
        b('Pyruvate is turned back into PEP by PPDK, costing 2 ATP-equivalents: C4 needs ≈ 5 ATP + 2 NADPH per CO₂ (C3: 3 ATP + 2 NADPH).', 'PPDK پائروویٹ کو دوبارہ PEP بناتا ہے، جس میں 2 ATP کے برابر خرچ ہوتا ہے: C4 کو فی CO₂ ≈ 5 ATP + 2 NADPH چاہییں (C3: 3 ATP + 2 NADPH)۔'),
        b('Bundle-sheath CO₂ can be several-fold higher than in C3 chloroplasts, nearly eliminating oxygenation.', 'بنڈل شیتھ میں CO₂ C3 کلوروپلاسٹ سے کئی گنا زیادہ ہو سکتی ہے، جس سے آکسیجنیشن تقریباً ختم ہو جاتی ہے۔'),
      ],
    },
  }),
  node({
    id: 'L10.pep-carboxylase', label: b('PEP carboxylase (C4 / CAM)', 'PEP کاربوکسیلیز (C4 / CAM)'), kind: 'molecule', pos: [-6, 0.1, 0], focus: 5,
    summary: b('PEP carboxylase (PEPC) adds bicarbonate (HCO₃⁻) to PEP (3C) to make oxaloacetate (4C). Unlike RuBisCO it ignores O₂.', 'PEP کاربوکسیلیز (PEPC) بائی کاربونیٹ (HCO₃⁻) کو PEP (3C) سے جوڑ کر آکسالو ایسیٹیٹ (4C) بناتا ہے۔ رُوبِسکو کے برعکس یہ O₂ کو نظر انداز کرتا ہے۔'),
    role: b('The CO₂ "pre-fixer" of C4 mesophyll and of CAM cells at night.', 'C4 میزوفل اور رات کو CAM خلیوں کا CO₂ "پیشگی تثبیت کنندہ"۔'),
    facts: [
      b('PEP (3C) + HCO₃⁻ → oxaloacetate (4C) → malate (4C): the first product has 4 carbons, hence "C4".', 'PEP (3C) + HCO₃⁻ ← آکسالو ایسیٹیٹ (4C) ← میلیٹ (4C): پہلا حاصل 4 کاربنی ہے، اسی لیے "C4"۔'),
      b('It has a much higher affinity for inorganic carbon than RuBisCO, so it works even when CO₂ is low.', 'غیر نامیاتی کاربن کے لیے اس کی کشش رُوبِسکو سے بہت زیادہ ہے، اس لیے CO₂ کم ہو تو بھی کام کرتا ہے۔'),
      b('It needs no Calvin-cycle ATP directly but PEP must be regenerated.', 'یہ براہِ راست کیلون سائیکل کا ATP نہیں لیتا مگر PEP دوبارہ بنانا پڑتا ہے۔'),
      b('It lives in the cytosol of mesophyll cells (C4) and in CAM cells.', 'یہ C4 کے میزوفل خلیوں اور CAM خلیوں کے سائٹوپلازم میں ہوتا ہے۔'),
    ],
    formula: 'PEP + HCO₃⁻ → oxaloacetate + Pᵢ',
    adv: {
      summary: b('PEPC is regulated by phosphorylation (light in C4, night in CAM) and inhibited by malate, preventing overload.', 'PEPC کو فاسفوریلیشن سے قابو کیا جاتا ہے (C4 میں روشنی، CAM میں رات) اور میلیٹ اسے روکتا ہے تاکہ زیادتی نہ ہو۔'),
      facts: [b('Carbonic anhydrase first converts CO₂ to HCO₃⁻, the real PEPC substrate.', 'کاربونک اینہائیڈریز پہلے CO₂ کو HCO₃⁻ میں بدلتا ہے جو PEPC کا اصل مادہ ہے۔')],
    },
  }),
  node({
    id: 'L10.cam-vacuole', label: b('CAM: vacuole stores malic acid', 'CAM: ویکیول میں میلک ایسڈ کا ذخیرہ'), kind: 'structure', pos: [-3.9, -0.6, 0], focus: 8,
    summary: b('CAM plants (cactus, pineapple) open stomata at night, fix CO₂ into malic acid and store it in the big vacuole. By day, with stomata shut, malic acid releases CO₂ for the Calvin cycle.', 'CAM پودے (ناگ پھنی، انناس) رات کو روزنے کھولتے ہیں، CO₂ کو میلک ایسڈ میں بدل کر بڑے ویکیول میں رکھتے ہیں۔ دن کو روزنے بند ہونے پر میلک ایسڈ کیلون سائیکل کے لیے CO₂ دیتا ہے۔'),
    role: b('Separates CO₂ uptake (night) from the Calvin cycle (day) in time — saving water in deserts.', 'CO₂ کے حصول (رات) اور کیلون سائیکل (دن) کو وقت کے لحاظ سے الگ کرتا ہے — صحرا میں پانی کی بچت۔'),
    facts: [
      b('Night: stomata open in the cool, humid air, little water is lost.', 'رات: ٹھنڈی نم ہوا میں روزنے کھلتے ہیں اور پانی کم ضائع ہوتا ہے۔'),
      b('The vacuole becomes acidic (malic acid) by morning.', 'صبح تک ویکیول تیزابی (میلک ایسڈ) ہو جاتا ہے۔'),
      b('Day: stomata closed; malate → CO₂ is trapped inside and the light reactions supply ATP/NADPH.', 'دن: روزنے بند؛ میلیٹ ← CO₂ اندر ہی رہتی ہے اور روشنی کے تعاملات ATP/NADPH دیتے ہیں۔'),
      b('Growth is slow but water use is very low.', 'نشوونما سست مگر پانی کا استعمال بہت کم ہوتا ہے۔'),
      b('Choose CAM and press Night / Day to watch the vacuole fill and empty.', 'CAM چنیں اور رات / دن دبائیں تاکہ ویکیول بھرتا اور خالی ہوتا دکھائی دے۔'),
    ],
    formula: 'night: CO₂ → malic acid (vacuole);  day: malic acid → CO₂ → Calvin cycle',
    adv: {
      summary: b('Temporal separation of PEPC fixation and RuBisCO. Examples: Opuntia, Agave, pineapple, Kalanchoe. Some plants switch between C3 and CAM when stressed.', 'PEPC تثبیت اور RuBisCO کی زمانی علیحدگی۔ مثالیں: Opuntia، Agave، انناس، Kalanchoe۔ کچھ پودے دباؤ میں C3 اور CAM کے درمیان بدل جاتے ہیں۔'),
      facts: [
        b('Malate is moved into the vacuole by tonoplast transporters (energy from H⁺-ATPase).', 'میلیٹ کو ٹونوپلاسٹ ٹرانسپورٹر ویکیول میں منتقل کرتے ہیں (H⁺-ATPase کی توانائی سے)۔'),
        b('Water-use efficiency is several times that of C3 plants.', 'پانی کے استعمال کی استعداد C3 پودوں سے کئی گنا زیادہ ہوتی ہے۔'),
      ],
    },
  }),
  node({
    id: 'L10.cam-stoma', label: b('CAM stoma (open at night)', 'CAM روزن (رات کو کھلا)'), kind: 'structure', pos: [-3.9, 4.3, 0], focus: 6,
    summary: b('In CAM plants the stomata follow the opposite rhythm to ordinary plants: open at night, closed in the hot day.', 'CAM پودوں میں روزنے عام پودوں کے الٹ لَے پر چلتے ہیں: رات کو کھلے، گرم دن میں بند۔'),
    role: b('Lets CO₂ in when the air is cool, so little water vapour is lost.', 'ٹھنڈی ہوا میں CO₂ اندر آنے دیتا ہے تاکہ آبی بخارات کم ضائع ہوں۔'),
    facts: [
      b('Opening width in the model follows the simulation’s stomatal openness.', 'ماڈل میں کھلنے کی چوڑائی سمولیشن کی روزنوں کی کھلاوٹ کے مطابق ہے۔'),
      b('Closed stomata by day stop water loss but also stop CO₂ entering — so CO₂ must come from stored malic acid.', 'دن کو بند روزنے پانی کا ضیاع روکتے ہیں مگر CO₂ کا داخلہ بھی؛ اس لیے CO₂ ذخیرہ شدہ میلک ایسڈ سے آتی ہے۔'),
      b('Ordinary C3 and C4 plants open stomata mainly in light.', 'عام C3 اور C4 پودوں کے روزنے زیادہ تر روشنی میں کھلتے ہیں۔'),
      b('Guard cells still use K⁺ and turgor changes (see Level 5).', 'محافظ خلیے اب بھی K⁺ اور تناؤِ خلیہ کی تبدیلی استعمال کرتے ہیں (سطح 5 دیکھیں)۔'),
    ],
    adv: {
      summary: b('Low night-time CO₂ in the guard cells and the circadian clock favour opening; high internal CO₂ from malate decarboxylation by day keeps stomata shut.', 'رات کو محافظ خلیوں میں کم CO₂ اور حیاتیاتی گھڑی کھلنے کو سہارا دیتی ہے؛ دن کو میلیٹ سے زیادہ اندرونی CO₂ روزنوں کو بند رکھتی ہے۔'),
      facts: [b('Transpiration per CO₂ fixed is far lower than in C3.', 'فی CO₂ تثبیت تبخیر C3 سے کہیں کم ہے۔')],
    },
  }),
];

/* ---------------- quiz ---------------- */
const q = (n: number, depth: 'basic' | 'advanced', board: boolean, node: string, question: Bi, options: [Bi, Bi, Bi, Bi], correct: 0 | 1 | 2 | 3, explanation: Bi): QuizItem => ({
  id: `L10-q${n}`, levelId: 'L10', question, options, correct, explanation, depth, boardStyle: board, nodeId: node,
});

export const quiz: QuizItem[] = [
  q(1, 'basic', true, 'L10.rubisco', b('Which enzyme fixes CO₂ in the Calvin cycle?', 'کیلون سائیکل میں CO₂ کی تثبیت کون سا خامرہ کرتا ہے؟'), [b('ATP synthase', 'اے ٹی پی سنتھیز'), b('RuBisCO', 'رُوبِسکو'), b('Catalase', 'کیٹالیز'), b('Amylase', 'ایمائلیز')], 1, b('RuBisCO attaches CO₂ to RuBP.', 'رُوبِسکو CO₂ کو RuBP سے جوڑتا ہے۔')),
  q(2, 'basic', true, 'L10.rubp', b('How many carbon atoms does RuBP have?', 'RuBP میں کاربن ایٹموں کی تعداد کتنی ہے؟'), [b('3', '3'), b('4', '4'), b('5', '5'), b('6', '6')], 2, b('RuBP is a 5-carbon sugar bisphosphate.', 'RuBP 5 کاربنی شکر بائی فاسفیٹ ہے۔')),
  q(3, 'basic', true, 'L10.pga-3', b('The first stable product of CO₂ fixation is:', 'CO₂ کی تثبیت کا پہلا مستحکم حاصل ہے:'), [b('Glucose', 'گلوکوز'), b('Starch', 'نشاستہ'), b('3-PGA', '3-PGA'), b('Oxygen', 'آکسیجن')], 2, b('Two 3-PGA (3C each) form from the unstable 6C compound.', 'غیر مستحکم 6C مرکب سے دو 3-PGA (ہر ایک 3C) بنتے ہیں۔')),
  q(4, 'basic', true, 'L10.atp-use', b('For 3 CO₂ fixed (making 1 net G3P), the Calvin cycle uses:', '3 CO₂ کی تثبیت (1 خالص G3P) کے لیے کیلون سائیکل میں صرف ہوتے ہیں:'), [b('3 ATP + 3 NADPH', '3 ATP + 3 NADPH'), b('9 ATP + 6 NADPH', '9 ATP + 6 NADPH'), b('6 ATP + 9 NADPH', '6 ATP + 9 NADPH'), b('18 ATP + 12 NADPH', '18 ATP + 12 NADPH')], 1, b('6 ATP + 6 NADPH in reduction, plus 3 ATP in regeneration.', 'تخفیف میں 6 ATP + 6 NADPH اور ری جنریشن میں 3 ATP۔')),
  q(5, 'basic', true, 'L10.glucose-synthesis', b('How many CO₂ must be fixed to make one glucose (C₆H₁₂O₆)?', 'ایک گلوکوز (C₆H₁₂O₆) بنانے کے لیے کتنی CO₂ مستحکم کرنا ہوں گی؟'), [b('1', '1'), b('3', '3'), b('6', '6'), b('12', '12')], 2, b('Six carbons in glucose come from six CO₂ (18 ATP + 12 NADPH).', 'گلوکوز کے چھ کاربن چھ CO₂ سے آتے ہیں (18 ATP + 12 NADPH)۔')),
  q(6, 'basic', true, 'L10.g3p', b('Out of every 6 G3P made from 3 CO₂, how many leave the cycle?', '3 CO₂ سے بننے والے ہر 6 G3P میں سے کتنے سائیکل سے باہر جاتے ہیں؟'), [b('1', '1'), b('2', '2'), b('5', '5'), b('6', '6')], 0, b('1 G3P is the net gain; 5 are used to remake 3 RuBP.', '1 G3P خالص حاصل ہے؛ 5 سے 3 RuBP دوبارہ بنتے ہیں۔')),
  q(7, 'basic', true, 'L10.starch-sucrose', b('In which form is sugar transported through the phloem?', 'فلوئم میں شکر کس شکل میں منتقل ہوتی ہے؟'), [b('Starch', 'نشاستہ'), b('Sucrose', 'سکروز'), b('Cellulose', 'سیلولوز'), b('RuBP', 'RuBP')], 1, b('Starch stays in the chloroplast; sucrose is the transport sugar.', 'نشاستہ کلوروپلاسٹ میں رہتا ہے؛ سکروز ترسیلی شکر ہے۔')),
  q(8, 'advanced', false, 'L10.rubp-regeneration', b('Which phase of the cycle uses ATP but NO NADPH?', 'سائیکل کے کس مرحلے میں ATP صرف ہوتا ہے مگر NADPH بالکل نہیں؟'), [b('Fixation', 'تثبیت'), b('Reduction', 'تخفیف'), b('Regeneration of RuBP', 'RuBP کی دوبارہ تیاری'), b('Photolysis of water', 'پانی کی ضیائی تحلیل')], 2, b('Regeneration needs 3 ATP (PRK step) and no reducing power.', 'ری جنریشن میں 3 ATP (PRK مرحلہ) صرف ہوتا ہے اور تخفیفی قوت نہیں۔')),
  q(9, 'advanced', false, 'L10.photorespiration', b('Photorespiration is MOST likely to increase when:', 'ضیائی تنفس سب سے زیادہ کب بڑھتا ہے؟'), [b('It is cool and CO₂ is high', 'ٹھنڈک اور زیادہ CO₂ ہو'), b('It is hot and stomata are closed', 'گرمی ہو اور روزنے بند ہوں'), b('It is dark', 'اندھیرا ہو'), b('Water is abundant and light is low', 'پانی وافر اور روشنی کم ہو')], 1, b('Heat lowers RuBisCO’s CO₂ specificity and closed stomata lower internal CO₂, raising oxygenation.', 'گرمی RuBisCO کی CO₂ ترجیح گھٹاتی ہے اور بند روزنے اندرونی CO₂ کم کرتے ہیں جس سے آکسیجنیشن بڑھتی ہے۔')),
  q(10, 'advanced', false, 'L10.glycolate-salvage', b('Two molecules of 2-phosphoglycolate (4 C) are salvaged into:', 'دو 2-فاسفوگلائیکولیٹ (4 C) کی بحالی سے بنتے ہیں:'), [b('2 × 3-PGA', '2 × 3-PGA'), b('1 × 3-PGA + 1 CO₂', '1 × 3-PGA + 1 CO₂'), b('1 × glucose', '1 × گلوکوز'), b('2 × RuBP', '2 × RuBP')], 1, b('4 C → 3 C + 1 C: 75 % of the carbon is recovered, 1 CO₂ is lost.', '4 C ← 3 C + 1 C: 75 فیصد کاربن بحال، ایک CO₂ ضائع۔')),
  q(11, 'advanced', false, 'L10.c4-bundle-sheath', b('Why do C4 plants show very little photorespiration?', 'C4 پودوں میں ضیائی تنفس بہت کم کیوں ہوتا ہے؟'), [b('They have no RuBisCO', 'ان میں رُوبِسکو نہیں ہوتا'), b('CO₂ is concentrated around RuBisCO in bundle-sheath cells', 'بنڈل شیتھ خلیوں میں رُوبِسکو کے گرد CO₂ مرتکز ہوتی ہے'), b('They never open stomata', 'وہ روزنے کبھی نہیں کھولتے'), b('They use O₂ instead of CO₂', 'وہ CO₂ کی بجائے O₂ استعمال کرتے ہیں')], 1, b('PEPC pre-fixes CO₂ and the 4C acid releases it next to RuBisCO, so O₂ cannot compete.', 'PEPC پہلے CO₂ جذب کرتا ہے اور 4C تیزاب اسے رُوبِسکو کے پاس چھوڑتا ہے، اس لیے O₂ مقابلہ نہیں کر پاتی۔')),
  q(12, 'advanced', false, 'L10.pep-carboxylase', b('The first product of CO₂ fixation in the mesophyll of a C4 plant is:', 'C4 پودے کے میزوفل میں CO₂ کی تثبیت کا پہلا حاصل ہے:'), [b('3-PGA', '3-PGA'), b('Oxaloacetate (4C)', 'آکسالو ایسیٹیٹ (4C)'), b('RuBP', 'RuBP'), b('G3P', 'G3P')], 1, b('PEPC adds HCO₃⁻ to PEP (3C), giving the 4-carbon oxaloacetate.', 'PEPC، HCO₃⁻ کو PEP (3C) سے جوڑ کر 4 کاربنی آکسالو ایسیٹیٹ بناتا ہے۔')),
  q(13, 'advanced', false, 'L10.cam-vacuole', b('In a CAM plant, malic acid accumulates in the vacuole during the:', 'CAM پودے میں ویکیول میں میلک ایسڈ کب جمع ہوتا ہے؟'), [b('Day, with stomata open', 'دن میں، روزنے کھلے'), b('Night, with stomata open', 'رات میں، روزنے کھلے'), b('Day, with stomata closed', 'دن میں، روزنے بند'), b('Night, with stomata closed', 'رات میں، روزنے بند')], 1, b('CO₂ is taken up at night and stored as malic acid; by day it is released behind closed stomata.', 'رات کو CO₂ لے کر میلک ایسڈ میں رکھی جاتی ہے؛ دن کو بند روزنوں کے پیچھے آزاد ہوتی ہے۔')),
  q(14, 'advanced', false, 'L10.glucose-synthesis', b('How many ATP are needed per CO₂ in the Calvin cycle of a C3 plant, and how many NADPH?', 'C3 پودے کے کیلون سائیکل میں فی CO₂ کتنے ATP اور کتنے NADPH درکار ہیں؟'), [b('2 ATP, 3 NADPH', '2 ATP، 3 NADPH'), b('3 ATP, 2 NADPH', '3 ATP، 2 NADPH'), b('3 ATP, 3 NADPH', '3 ATP، 3 NADPH'), b('5 ATP, 2 NADPH', '5 ATP، 2 NADPH')], 1, b('9 ATP and 6 NADPH per 3 CO₂ = 3 ATP and 2 NADPH per CO₂ (C4 needs ≈ 5 ATP).', '3 CO₂ کے لیے 9 ATP اور 6 NADPH = فی CO₂ 3 ATP اور 2 NADPH (C4 کو ≈ 5 ATP)۔')),
];
