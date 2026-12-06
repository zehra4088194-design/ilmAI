import type { Bi, LevelMeta, NodeDef, NodeKind, QuizItem, Vec3 } from '../../core/types';
import { POS } from './layout';
/** PURE DATA — no React/three imports. Session 5. Orientation: LUMEN on top (pH ≈ 4–5), STROMA below (pH ≈ 8). */

const b = (en: string, ur: string): Bi => ({ en, ur });

export const meta: LevelMeta = {
  id: 'L08', order: 8,
  title: b('Thylakoid Membrane', 'تھائلاکوئڈ جھلی'),
  tagline: b('The light-reaction assembly line', 'روشنی کے تعاملات کی اسمبلی لائن'),
  scaleLog10m: -6.3, scaleLabel: '≈ 500 nm',
  theme: { sky: '#0b1f33', accent: '#38bdf8' },
  labelTargets: ['L08.thylakoid-membrane', 'L08.lumen', 'L08.stroma-side', 'L08.psii', 'L08.cytochrome-b6f', 'L08.psi', 'L08.atp-synthase', 'L08.plastoquinone'],
};

interface Spec {
  id: string; label: Bi; kind: NodeKind; pos: Vec3; zoomTo?: 'L09'; focus?: number;
  summary: Bi; role: Bi; facts: Bi[]; formula?: string; size?: string; tags?: string[];
  adv: { summary: Bi; facts: Bi[]; formula?: string };
}
const node = (s: Spec): NodeDef => ({
  id: s.id, label: s.label, kind: s.kind, position: s.pos, zoomTo: s.zoomTo, focusDistance: s.focus ?? 7,
  card: { summary: s.summary, role: s.role, facts: s.facts, formula: s.formula, sizeLabel: s.size, boardTags: s.tags, advanced: s.adv },
});

export const nodes: NodeDef[] = [
  node({
    id: 'L08.thylakoid-membrane', label: b('Thylakoid Membrane', 'تھائلاکوئڈ جھلی'), kind: 'structure', pos: [-2.4, 0, 1.4], size: '≈ 7–8 nm thick', tags: ['Ch: Photosynthesis'],
    summary: b('A lipid bilayer that holds the protein machines of the light reactions and separates the lumen from the stroma.', 'لپڈ کی دوہری تہ جو روشنی والے تعاملات کی پروٹینی مشینوں کو تھامے رکھتی ہے اور لیومن کو سٹروما سے الگ کرتی ہے۔'),
    role: b('Keeps H⁺ on one side so a proton gradient can build up.', 'H⁺ کو ایک طرف روکتی ہے تاکہ پروٹان گریڈینٹ بن سکے۔'),
    facts: [
      b('It is a bilayer: water-loving heads face the lumen and stroma, fatty-acid tails face inward.', 'یہ دوہری تہ ہے: پانی پسند سر لیومن اور سٹروما کی طرف اور چکنائی والی دمیں اندر کی طرف ہوتی ہیں۔'),
      b('Thylakoid lipids are mostly galactolipids, not phospholipids.', 'تھائلاکوئڈ کے لپڈ زیادہ تر گیلیکٹولپڈ ہوتے ہیں، فاسفولپڈ نہیں۔'),
      b('The bilayer is almost impermeable to H⁺, so H⁺ can cross only through channels such as ATP synthase.', 'یہ تہ H⁺ کے لیے تقریباً ناقابلِ نفوذ ہے، اس لیے H⁺ صرف ATP سنتھیز جیسے راستوں سے گزر سکتے ہیں۔'),
      b('Everything in this scene is drawn schematically: the proteins are enlarged and packed closer than in a real membrane.', 'اس منظر کی ہر چیز خاکے کی صورت میں ہے: پروٹینیں بڑی اور حقیقی جھلی سے زیادہ قریب دکھائی گئی ہیں۔'),
    ],
    adv: {
      summary: b('The membrane is a fluid mosaic: mobile carriers (PQ, PC, Fd) diffuse while big complexes are sorted into regions.', 'جھلی سیال موزیک ہے: متحرک کیریئر (PQ, PC, Fd) تیرتے ہیں اور بڑے مرکبات مخصوص علاقوں میں ترتیب پاتے ہیں۔'),
      facts: [
        b('PSII–LHCII sit mostly in stacked (appressed) grana; PSI and ATP synthase are in unstacked stroma lamellae and grana margins.', 'PSII–LHCII زیادہ تر تہ بہ تہ گرینا میں اور PSI اور ATP سنتھیز کھلی سٹروما لیمیلی اور گرینا کے کناروں پر ہوتے ہیں۔'),
        b('This lateral heterogeneity means PQ and PC must diffuse between regions.', 'اس جانبی تقسیم کی وجہ سے PQ اور PC کو علاقوں کے درمیان تیرنا پڑتا ہے۔'),
        b('Membrane potential (Δψ) as well as ΔpH contributes to the proton-motive force.', 'پروٹان حرکی قوت میں ΔpH کے ساتھ جھلی کا پوٹینشل (Δψ) بھی حصہ ڈالتا ہے۔'),
      ],
    },
  }),
  node({
    id: 'L08.lumen', label: b('Lumen', 'لیومن'), kind: 'environment', pos: [-6.5, 3.4, 0.5],
    summary: b('The inner space of the thylakoid (shown on top). It becomes acidic as H⁺ accumulate.', 'تھائلاکوئڈ کا اندرونی خلا (اوپر دکھایا گیا)۔ H⁺ جمع ہونے سے یہ تیزابی ہو جاتا ہے۔'),
    role: b('Collects H⁺ from water splitting and from b₆f.', 'پانی کے ٹوٹنے اور b₆f سے H⁺ جمع کرتا ہے۔'),
    facts: [
      b('Textbook value: lumen pH ≈ 4–5 in the light (acidic).', 'نصابی قدر: روشنی میں لیومن کا pH ≈ 4–5 (تیزابی)۔'),
      b('Water splitting happens on the lumen side of PSII, so its H⁺ are released here.', 'پانی کا ٹوٹنا PSII کے لیومن والے رخ پر ہوتا ہے، اس لیے اس کے H⁺ یہیں چھوٹتے ہیں۔'),
      b('Plastocyanin moves through the lumen carrying electrons from b₆f to PSI.', 'پلاسٹوسائنن لیومن میں الیکٹران b₆f سے PSI تک لے جاتا ہے۔'),
      b('The thylakoid lumen is continuous inside one thylakoid network, so H⁺ spread through it.', 'تھائلاکوئڈ کا لیومن ایک ہی نیٹ ورک کے اندر جڑا ہوتا ہے، اس لیے H⁺ اس میں پھیل جاتے ہیں۔'),
    ],
    adv: {
      summary: b('Lumen acidification also triggers photoprotection (qE) and slows b₆f.', 'لیومن کے تیزابی ہونے سے ضیائی تحفظ (qE) بھی شروع ہوتا ہے اور b₆f سست ہو جاتا ہے۔'),
      facts: [
        b('Low lumen pH protonates PsbS and activates violaxanthin de-epoxidase → heat dissipation of excess light.', 'کم pH PsbS کو پروٹونیٹ کرتا ہے اور وائلاگزینتھن ڈی-ایپوکسیڈیز کو فعال کرتا ہے ← زائد روشنی حرارت بن کر خارج ہوتی ہے۔'),
        b('Direct measurements in leaves often give a smaller ΔpH (≈ 2–3 units) than the textbook 4–5 vs 8 picture.', 'پتوں میں براہِ راست پیمائش اکثر نصابی 4–5 بمقابلہ 8 سے چھوٹا ΔpH (≈ 2–3 اکائیاں) دیتی ہے۔'),
        b('Very low pH would damage the oxygen-evolving complex, so plants limit acidification.', 'بہت کم pH آکسیجن خارج کرنے والے مرکب کو نقصان پہنچائے گا، اس لیے پودے تیزابیت کو محدود رکھتے ہیں۔'),
      ],
    },
  }),
  node({
    id: 'L08.stroma-side', label: b('Stroma Side', 'سٹروما کا رخ'), kind: 'environment', pos: [-6.5, -3.4, 0.5],
    summary: b('The outer face of the thylakoid (shown below), facing the stroma where the Calvin cycle runs.', 'تھائلاکوئڈ کا بیرونی رخ (نیچے دکھایا گیا) جو سٹروما کی طرف ہے جہاں کیلون سائیکل چلتا ہے۔'),
    role: b('Supplies H⁺ and NADP⁺ and receives ATP and NADPH.', 'H⁺ اور NADP⁺ فراہم کرتا ہے اور ATP و NADPH وصول کرتا ہے۔'),
    facts: [
      b('Stroma pH ≈ 8 in the light (alkaline).', 'روشنی میں سٹروما کا pH ≈ 8 (قلوی)۔'),
      b('Ferredoxin, FNR and the F₁ head of ATP synthase are all on this side.', 'فیریڈاکسن، FNR اور ATP سنتھیز کا F₁ سر اسی رخ پر ہیں۔'),
      b('Plastoquinone takes up H⁺ from here when it becomes PQH₂.', 'پلاسٹوکوئنون PQH₂ بنتے وقت H⁺ یہیں سے لیتا ہے۔'),
      b('ATP and NADPH made here are used immediately by the Calvin cycle enzymes in the stroma.', 'یہاں بننے والے ATP اور NADPH کو سٹروما کے کیلون سائیکل کے خامرے فوراً استعمال کرتے ہیں۔'),
    ],
    adv: {
      summary: b('Light makes the stroma more alkaline and raises Mg²⁺, which switches on Calvin-cycle enzymes.', 'روشنی سٹروما کو زیادہ قلوی بناتی ہے اور Mg²⁺ بڑھاتی ہے جو کیلون سائیکل کے خامرے فعال کرتا ہے۔'),
      facts: [
        b('RuBisCO and several Calvin enzymes work best near pH 8 and with high Mg²⁺.', 'RuBisCO اور کئی خامرے pH 8 کے قریب اور زیادہ Mg²⁺ میں بہترین کام کرتے ہیں۔'),
        b('Reduced ferredoxin also reduces thioredoxin, which activates these enzymes and ATP synthase.', 'تخفیف شدہ فیریڈاکسن تھائیوریڈاکسن کو بھی کم کرتا ہے جو ان خامروں اور ATP سنتھیز کو فعال کرتا ہے۔'),
        b('Stroma uptake of H⁺ (into PQH₂, and into NADPH) contributes to the pH difference.', 'سٹروما سے H⁺ کا جذب (PQH₂ اور NADPH میں) pH کے فرق میں حصہ ڈالتا ہے۔'),
      ],
    },
  }),
  node({
    id: 'L08.psii', label: b('Photosystem II (PSII)', 'فوٹو سسٹم II (PSII)'), kind: 'molecule', pos: [-5.3, 0.3, 0], zoomTo: 'L09', focus: 6, size: '≈ 20 nm (dimer)', tags: ['Light reactions'],
    summary: b('A protein complex with the reaction centre P680. It uses light to split water and start the electron flow. Double-tap to zoom into its molecules.', 'پروٹین مرکب جس میں تعاملی مرکز P680 ہے۔ یہ روشنی سے پانی توڑتا ہے اور الیکٹران کا بہاؤ شروع کرتا ہے۔ اندر جھانکنے کے لیے دو بار ٹیپ کریں۔'),
    role: b('Photon → excited P680 → electron to plastoquinone; electrons replaced from water.', 'فوٹان ← برانگیختہ P680 ← الیکٹران پلاسٹوکوئنون کو؛ الیکٹران پانی سے پورے ہوتے ہیں۔'),
    formula: '2H₂O → O₂ + 4H⁺ + 4e⁻',
    facts: [
      b('PSII works as a dimer; its reaction centre chlorophyll a is called P680 (absorbs best at 680 nm).', 'PSII جوڑے (ڈائمر) کی شکل میں کام کرتا ہے؛ اس کا تعاملی مرکز کلوروفل a P680 کہلاتا ہے (680 nm پر بہترین جذب)۔'),
      b('Light-harvesting complex LHCII passes captured energy to P680.', 'روشنی جمع کرنے والا مرکب LHCII حاصل شدہ توانائی P680 کو دیتا ہے۔'),
      b('P680⁺ is the strongest biological oxidant — strong enough to take electrons from water.', 'P680⁺ سب سے طاقتور حیاتیاتی تکسیدی ایجنٹ ہے — اتنا کہ پانی سے الیکٹران چھین لے۔'),
      b('Water splitting happens on the lumen side; 4 photons are needed for each O₂ made.', 'پانی کا ٹوٹنا لیومن کے رخ پر ہوتا ہے؛ ہر O₂ کے لیے 4 فوٹان درکار ہیں۔'),
      b('Electrons go P680* → pheophytin → plastoquinone (QA → QB).', 'الیکٹران P680* ← فیوفائٹن ← پلاسٹوکوئنون (QA ← QB) کو جاتے ہیں۔'),
    ],
    adv: {
      summary: b('PSII core = D1/D2 proteins carrying P680, Pheo, QA, QB and the Mn₄CaO₅ cluster, with CP43/CP47 antennas.', 'PSII کا مرکز D1/D2 پروٹینیں ہیں جن پر P680، Pheo، QA، QB اور Mn₄CaO₅ کلسٹر ہیں؛ ساتھ CP43/CP47 اینٹینا۔'),
      facts: [
        b('Electron route inside D1/D2: Mn₄CaO₅ → tyrosine Yz → P680 → Pheo → QA → QB.', 'D1/D2 کے اندر راستہ: Mn₄CaO₅ ← ٹائروسین Yz ← P680 ← Pheo ← QA ← QB۔'),
        b('QB accepts two electrons one at a time and 2 H⁺ from the stroma, then leaves as PQH₂.', 'QB دو الیکٹران باری باری اور سٹروما سے 2 H⁺ لے کر PQH₂ بن کر نکلتا ہے۔'),
        b('D1 is damaged by light and replaced every ~30 min in strong light (repair cycle).', 'D1 تیز روشنی میں خراب ہوتا ہے اور تقریباً ہر 30 منٹ میں بدلا جاتا ہے (مرمتی چکر)۔'),
      ],
      formula: 'P680* → Pheo → Q_A → Q_B',
    },
  }),
  node({
    id: 'L08.cytochrome-b6f', label: b('Cytochrome b₆f', 'سائٹوکروم b₆f'), kind: 'molecule', pos: [-0.1, 0.3, 0], size: '≈ 10 nm', tags: ['Electron transport'],
    summary: b('A complex between the two photosystems. It passes electrons from PQH₂ to plastocyanin and pumps H⁺ into the lumen.', 'دونوں فوٹو سسٹمز کے درمیان مرکب جو PQH₂ سے الیکٹران پلاسٹوسائنن کو دیتا ہے اور H⁺ لیومن میں پمپ کرتا ہے۔'),
    role: b('Builds the proton gradient and links PSII to PSI.', 'پروٹان گریڈینٹ بناتا ہے اور PSII کو PSI سے جوڑتا ہے۔'),
    facts: [
      b('It oxidises PQH₂ on the lumen side and releases its H⁺ into the lumen.', 'یہ لیومن کے رخ پر PQH₂ کی تکسید کرتا ہے اور اس کے H⁺ لیومن میں چھوڑتا ہے۔'),
      b('Its electrons go on to plastocyanin (PC) in the lumen.', 'اس کے الیکٹران لیومن میں پلاسٹوسائنن (PC) کو جاتے ہیں۔'),
      b('It is the slowest step of linear electron flow, so it controls the overall rate.', 'یہ خطی الیکٹران بہاؤ کا سب سے سست مرحلہ ہے، اس لیے مجموعی رفتار یہی طے کرتا ہے۔'),
      b('It contains haem groups and an iron–sulfur (Rieske) centre.', 'اس میں ہیم گروپ اور آئرن–سلفر (رِیسکے) مرکز ہوتا ہے۔'),
    ],
    adv: {
      summary: b('The Q-cycle makes b₆f pump about 2 H⁺ per electron delivered to PC.', 'Q-سائیکل کی وجہ سے b₆f ہر الیکٹران کے بدلے تقریباً 2 H⁺ پمپ کرتا ہے۔'),
      facts: [
        b('Per 2 e⁻ passed to PC, 4 H⁺ are released into the lumen and 2 H⁺ are taken from the stroma at the Qi site.', 'PC کو دیے گئے ہر 2 e⁻ پر 4 H⁺ لیومن میں چھوٹتے اور Qi مقام پر سٹروما سے 2 H⁺ لیے جاتے ہیں۔'),
        b('Adding 1 H⁺ per electron from water splitting gives ≈ 3 H⁺ per electron in linear flow.', 'پانی کے ٹوٹنے سے فی الیکٹران 1 H⁺ ملانے پر خطی بہاؤ میں ≈ 3 H⁺ فی الیکٹران بنتے ہیں۔'),
        b('Cytochrome f and the Rieske protein face the lumen; cytochromes b are in the membrane.', 'سائٹوکروم f اور رِیسکے پروٹین لیومن کی طرف اور سائٹوکروم b جھلی میں ہیں۔'),
      ],
      formula: 'PQH₂ + 2PC(Cu²⁺) → PQ + 2PC(Cu⁺) + 2H⁺(lumen)',
    },
  }),
  node({
    id: 'L08.psi', label: b('Photosystem I (PSI)', 'فوٹو سسٹم I (PSI)'), kind: 'molecule', pos: [3.3, 0.2, 0], size: '≈ 15 nm (with LHCI)', tags: ['Light reactions'],
    summary: b('Reaction centre P700. A second photon re-energises the electron so it can reduce ferredoxin.', 'تعاملی مرکز P700۔ دوسرا فوٹان الیکٹران کو دوبارہ توانائی دیتا ہے تاکہ وہ فیریڈاکسن کو کم کر سکے۔'),
    role: b('Boosts electrons from plastocyanin to ferredoxin (→ NADPH).', 'پلاسٹوسائنن کے الیکٹران کو فیریڈاکسن (← NADPH) تک بلند توانائی دیتا ہے۔'),
    facts: [
      b('Its reaction centre chlorophyll a is P700 (absorbs best at 700 nm).', 'اس کا تعاملی مرکز کلوروفل a P700 ہے (700 nm پر بہترین جذب)۔'),
      b('P700⁺ is refilled with an electron from plastocyanin.', 'P700⁺ کو پلاسٹوسائنن سے الیکٹران مل کر پُر کیا جاتا ہے۔'),
      b('LHCI antenna proteins surround it and pass light energy to P700.', 'LHCI اینٹینا پروٹینیں اسے گھیرے رکھتی ہیں اور روشنی کی توانائی P700 کو دیتی ہیں۔'),
      b('PSI does NOT split water and makes no oxygen.', 'PSI پانی نہیں توڑتا اور آکسیجن نہیں بناتا۔'),
    ],
    adv: {
      summary: b('PSI is the strongest reductant in the chain: P700* is about −1.3 V.', 'PSI زنجیر کا سب سے طاقتور تخفیفی ایجنٹ ہے: P700* تقریباً −1.3 V۔'),
      facts: [
        b('Electron route: P700* → A₀ (chlorophyll) → A₁ (phylloquinone) → FX → FA/FB (Fe–S) → ferredoxin.', 'راستہ: P700* ← A₀ (کلوروفل) ← A₁ (فائلوکوئنون) ← FX ← FA/FB (Fe–S) ← فیریڈاکسن۔'),
        b('In cyclic flow, PSI electrons return to b₆f instead of reducing NADP⁺.', 'دائری بہاؤ میں PSI کے الیکٹران NADP⁺ کو کم کرنے کے بجائے b₆f کو لوٹتے ہیں۔'),
        b('The P700 pair is a chlorophyll a / a′ heterodimer.', 'P700 جوڑا کلوروفل a / a′ ہیٹرو ڈائمر ہے۔'),
      ],
    },
  }),
  node({
    id: 'L08.atp-synthase', label: b('ATP Synthase', 'اے ٹی پی سنتھیز'), kind: 'molecule', pos: [7.9, -1.4, 0], size: '≈ 20 nm tall', tags: ['Photophosphorylation'],
    summary: b('A rotary enzyme. H⁺ flowing down the gradient from lumen to stroma turn its rotor and make ATP.', 'گھومنے والا خامرہ۔ گریڈینٹ کے ساتھ لیومن سے سٹروما کی طرف بہتے H⁺ اس کا روٹر گھماتے ہیں اور ATP بناتے ہیں۔'),
    role: b('Photophosphorylation: ADP + Pᵢ → ATP.', 'ضیائی فاسفوریلیشن: ADP + Pᵢ ← ATP۔'),
    formula: 'ADP + Pᵢ → ATP',
    facts: [
      b('Also called CF₀CF₁: CF₀ is in the membrane, the CF₁ head sticks out into the STROMA.', 'اسے CF₀CF₁ بھی کہتے ہیں: CF₀ جھلی میں اور CF₁ سر سٹروما میں باہر نکلا ہوتا ہے۔'),
      b('H⁺ move from the acidic lumen to the stroma through CF₀, turning the c-ring.', 'H⁺ تیزابی لیومن سے CF₀ کے ذریعے سٹروما میں جا کر c-رِنگ کو گھماتے ہیں۔'),
      b('The rotor turns the central shaft inside the F₁ head; this squeezes ADP + Pᵢ into ATP.', 'روٹر F₁ سر کے اندر مرکزی ڈنڈی گھماتا ہے؛ اس سے ADP + Pᵢ مل کر ATP بنتا ہے۔'),
      b('One full turn makes 3 ATP. The animation is slowed a lot; real rotors spin over 100 times a second.', 'ایک مکمل چکر 3 ATP بناتا ہے۔ اینیمیشن بہت سست ہے؛ اصل روٹر ایک سیکنڈ میں 100 سے زیادہ چکر لگاتا ہے۔'),
    ],
    adv: {
      summary: b('Chloroplast ATP synthase has a c₁₄ ring: 14 H⁺ per full turn → 3 ATP (≈ 4.7 H⁺ per ATP).', 'کلوروپلاسٹ ATP سنتھیز میں c₁₄ رِنگ ہے: ایک چکر پر 14 H⁺ ← 3 ATP (≈ 4.7 H⁺ فی ATP)۔'),
      facts: [
        b('Each H⁺ advances the ring by one c-subunit = 360°/14 ≈ 25.7°; every 120° one ATP is released (binding-change mechanism).', 'ہر H⁺ رِنگ کو ایک c-ذیلی اکائی = 360°/14 ≈ 25.7° آگے بڑھاتا ہے؛ ہر 120° پر ایک ATP نکلتا ہے (بائنڈنگ-چینج طریقہ)۔'),
        b('The F₁ head is α₃β₃; catalytic sites are on the β subunits, and the γ shaft rotates inside.', 'F₁ سر α₃β₃ ہے؛ فعال مقامات β اکائیوں پر ہیں اور γ ڈنڈی اندر گھومتی ہے۔'),
        b('c-ring size differs between species, so the H⁺/ATP ratio is not universal (c₁₄ is for spinach chloroplasts).', 'c-رِنگ کا سائز انواع میں مختلف ہے، اس لیے H⁺/ATP تناسب عالمگیر نہیں (c₁₄ پالک کے کلوروپلاسٹ کے لیے ہے)۔'),
        b('It is switched on in light by reduced thioredoxin acting on the γ subunit.', 'روشنی میں تخفیف شدہ تھائیوریڈاکسن γ اکائی پر عمل کر کے اسے فعال کرتا ہے۔'),
      ],
      formula: '14 H⁺ → 1 turn → 3 ATP',
    },
  }),
  node({
    id: 'L08.plastoquinone', label: b('Plastoquinone (PQ)', 'پلاسٹوکوئنون (PQ)'), kind: 'molecule', pos: [-2.3, 0, 0.8], size: '≈ 2–5 nm', tags: ['Electron carrier'],
    summary: b('A small mobile carrier that swims inside the lipid bilayer, carrying electrons and H⁺ from PSII to b₆f.', 'چھوٹا متحرک کیریئر جو لپڈ تہ کے اندر تیرتا ہوا الیکٹران اور H⁺ PSII سے b₆f تک لے جاتا ہے۔'),
    role: b('Shuttle between PSII and cytochrome b₆f.', 'PSII اور سائٹوکروم b₆f کے درمیان شٹل۔'),
    facts: [
      b('At PSII it takes 2 electrons and 2 H⁺ from the stroma and becomes PQH₂.', 'PSII پر یہ 2 الیکٹران اور سٹروما سے 2 H⁺ لے کر PQH₂ بنتا ہے۔'),
      b('PQH₂ diffuses through the membrane to b₆f and gives up its electrons.', 'PQH₂ جھلی میں تیر کر b₆f تک جاتا اور اپنے الیکٹران دیتا ہے۔'),
      b('Its H⁺ are released into the lumen — this adds to the gradient.', 'اس کے H⁺ لیومن میں چھوٹتے ہیں — یوں گریڈینٹ بڑھتا ہے۔'),
      b('Because it is not fixed to a complex, there is a “pool” of many PQ molecules.', 'یہ کسی مرکب سے جڑا نہیں ہوتا، اس لیے بہت سے PQ مالیکیولوں کا “پول” ہوتا ہے۔'),
    ],
    adv: {
      summary: b('The PQ pool redox state signals the light conditions and drives state transitions.', 'PQ پول کی تکسیدی حالت روشنی کے حالات کا اشارہ دیتی اور حالتی تبدیلیاں چلاتی ہے۔'),
      facts: [
        b('A reduced PQ pool activates the STN7 kinase, which phosphorylates LHCII so it moves toward PSI.', 'تخفیف شدہ PQ پول STN7 کائنیز کو فعال کرتا ہے جو LHCII کو فاسفوریلیٹ کر کے PSI کی طرف لے جاتا ہے۔'),
        b('PQ → PQH₂ : E°′ ≈ +0.1 V.', 'PQ ← PQH₂ : E°′ ≈ +0.1 V۔'),
        b('PQ is a quinone with a long isoprenoid tail, which keeps it inside the lipid core.', 'PQ لمبی آئسوپرینائڈ دم والا کوئنون ہے جو اسے لپڈ کے اندر رکھتی ہے۔'),
      ],
      formula: 'PQ + 2e⁻ + 2H⁺(stroma) → PQH₂',
    },
  }),
  node({
    id: 'L08.plastocyanin', label: b('Plastocyanin (PC)', 'پلاسٹوسائنن (PC)'), kind: 'molecule', pos: [1.2, 1.9, 0.45], size: '≈ 4 nm', tags: ['Electron carrier'],
    summary: b('A small blue copper protein dissolved in the lumen. It carries one electron at a time from b₆f to PSI.', 'لیومن میں گھلی ہوئی چھوٹی نیلی تانبے والی پروٹین جو ایک وقت میں ایک الیکٹران b₆f سے PSI تک لے جاتی ہے۔'),
    role: b('Delivers electrons to P700⁺.', 'الیکٹران P700⁺ تک پہنچاتی ہے۔'),
    facts: [
      b('It has one copper atom that switches between Cu²⁺ and Cu⁺.', 'اس میں ایک تانبے کا ایٹم ہے جو Cu²⁺ اور Cu⁺ کے درمیان بدلتا ہے۔'),
      b('It is soluble and moves by diffusion inside the lumen.', 'یہ گھلنشیل ہے اور لیومن میں پھیلاؤ سے حرکت کرتی ہے۔'),
      b('It carries only ONE electron at a time (PQ carries two).', 'یہ ایک وقت میں صرف ایک الیکٹران لے جاتی ہے (PQ دو لے جاتا ہے)۔'),
      b('Without copper, plants cannot run electron flow properly.', 'تانبے کے بغیر پودے الیکٹران بہاؤ ٹھیک سے نہیں چلا سکتے۔'),
    ],
    adv: {
      summary: b('PC docks near cytochrome f and then near the PsaF side of PSI.', 'PC پہلے سائٹوکروم f کے قریب اور پھر PSI کے PsaF والے حصے کے قریب جڑتی ہے۔'),
      facts: [
        b('E°′ ≈ +0.37 V, between cytochrome f (≈ +0.35 V) and P700 (≈ +0.45 V).', 'E°′ ≈ +0.37 V، سائٹوکروم f (≈ +0.35 V) اور P700 (≈ +0.45 V) کے بیچ۔'),
        b('Some algae and cyanobacteria use cytochrome c₆ instead when copper is scarce.', 'کچھ الجی اور سائنوبیکٹیریا تانبے کی کمی میں اس کی جگہ سائٹوکروم c₆ استعمال کرتے ہیں۔'),
        b('Docking is guided by electrostatic and hydrophobic patches on both partners.', 'جڑنے کی رہنمائی دونوں ساتھیوں پر برقی اور آب گریز حصے کرتے ہیں۔'),
      ],
    },
  }),
  node({
    id: 'L08.ferredoxin', label: b('Ferredoxin (Fd)', 'فیریڈاکسن (Fd)'), kind: 'molecule', pos: [4.5, -1.8, 0.5], size: '≈ 3 nm', tags: ['Electron carrier'],
    summary: b('A small iron–sulfur protein in the stroma that takes electrons from PSI and hands them on to FNR.', 'سٹروما میں چھوٹی آئرن–سلفر پروٹین جو PSI سے الیکٹران لے کر FNR کو دیتی ہے۔'),
    role: b('Carries electrons from PSI to FNR.', 'الیکٹران PSI سے FNR تک لے جاتی ہے۔'),
    facts: [
      b('It sits on the stroma side of PSI.', 'یہ PSI کے سٹروما والے رخ پر ہوتی ہے۔'),
      b('It carries one electron at a time on a [2Fe–2S] cluster.', 'یہ ایک وقت میں ایک الیکٹران [2Fe–2S] کلسٹر پر لے جاتی ہے۔'),
      b('It is also the starting point of cyclic electron flow.', 'یہ دائری الیکٹران بہاؤ کا نقطۂ آغاز بھی ہے۔'),
      b('Reduced Fd can also pass electrons to nitrite reductase and thioredoxin.', 'تخفیف شدہ Fd نائٹرائٹ ریڈکٹیز اور تھائیوریڈاکسن کو بھی الیکٹران دے سکتی ہے۔'),
    ],
    adv: {
      summary: b('Fd is the branch point: linear flow (to FNR/NADPH) or cyclic flow (back to the PQ pool).', 'Fd شاخ کا مقام ہے: خطی بہاؤ (FNR/NADPH کی طرف) یا دائری بہاؤ (PQ پول کی طرف واپس)۔'),
      facts: [
        b('E°′ ≈ −0.43 V, more negative than NADP⁺/NADPH (−0.32 V), so electron transfer is downhill.', 'E°′ ≈ −0.43 V، NADP⁺/NADPH (−0.32 V) سے زیادہ منفی، اس لیے منتقلی ڈھلوان کی طرف ہے۔'),
        b('Cyclic return uses PGR5/PGRL1 or the NDH complex.', 'دائری واپسی PGR5/PGRL1 یا NDH مرکب کے ذریعے ہوتی ہے۔'),
        b('Fd levels and NADP⁺ supply decide how much flow goes cyclic.', 'Fd کی مقدار اور NADP⁺ کی فراہمی طے کرتی ہے کہ کتنا بہاؤ دائری ہو۔'),
      ],
    },
  }),
  node({
    id: 'L08.fnr-nadp-reductase', label: b('FNR (Ferredoxin–NADP⁺ reductase)', 'FNR (فیریڈاکسن–NADP⁺ ریڈکٹیز)'), kind: 'molecule', pos: [...POS.fnr] as Vec3, size: '≈ 5 nm', tags: ['NADPH'],
    summary: b('An enzyme on the stroma side that uses electrons from ferredoxin to make NADPH.', 'سٹروما کے رخ پر خامرہ جو فیریڈاکسن کے الیکٹران سے NADPH بناتا ہے۔'),
    role: b('NADP⁺ + 2e⁻ + H⁺ → NADPH.', 'NADP⁺ + 2e⁻ + H⁺ ← NADPH۔'),
    formula: 'NADP⁺ + 2e⁻ + H⁺ → NADPH',
    facts: [
      b('Two reduced ferredoxins give it two electrons.', 'دو تخفیف شدہ فیریڈاکسن اسے دو الیکٹران دیتی ہیں۔'),
      b('It transfers the electrons (as a hydride) to NADP⁺ forming NADPH.', 'یہ الیکٹران (ہائیڈرائیڈ کی صورت) NADP⁺ کو دے کر NADPH بناتا ہے۔'),
      b('NADPH is sent to the Calvin cycle to reduce 3-PGA to G3P.', 'NADPH کیلون سائیکل میں 3-PGA کو G3P میں کم کرنے کے لیے بھیجا جاتا ہے۔'),
      b('Making NADPH takes up one H⁺ from the stroma.', 'NADPH بنانے میں سٹروما سے ایک H⁺ جذب ہوتا ہے۔'),
    ],
    adv: {
      summary: b('FNR is a flavoprotein (FAD): it takes electrons one at a time and delivers a hydride (H⁻) to NADP⁺.', 'FNR فلیوپروٹین (FAD) ہے: یہ الیکٹران ایک ایک کر کے لیتا ہے اور NADP⁺ کو ہائیڈرائیڈ (H⁻) دیتا ہے۔'),
      facts: [
        b('FAD → FADH• → FADH⁻ after two electrons, then hydride transfer.', 'دو الیکٹران کے بعد FAD ← FADH• ← FADH⁻، پھر ہائیڈرائیڈ کی منتقلی۔'),
        b('FNR is partly bound to b₆f/PSI and partly free in the stroma.', 'FNR کچھ b₆f/PSI سے جڑا اور کچھ سٹروما میں آزاد ہوتا ہے۔'),
        b('Per O₂ released at PSII, 2 NADPH are produced (4 e⁻).', 'PSII پر نکلنے والے ہر O₂ کے مقابل 2 NADPH بنتے ہیں (4 e⁻)۔'),
      ],
    },
  }),
  node({
    id: 'L08.lhcii', label: b('LHCII (light-harvesting complex)', 'LHCII (روشنی جمع کرنے والا مرکب)'), kind: 'molecule', pos: [-8.3, 0.1, 0.1], size: '≈ 6 nm (trimer)', tags: ['Antenna'],
    summary: b('Antenna protein trimers packed with chlorophyll a, chlorophyll b and carotenoids. They catch light and pass the energy to the reaction centre.', 'کلوروفل a، کلوروفل b اور کیروٹینائڈ سے بھرے اینٹینا پروٹین ٹرائمر۔ یہ روشنی پکڑ کر توانائی تعاملی مرکز کو دیتے ہیں۔'),
    role: b('Increases the light captured by PSII.', 'PSII کے لیے پکڑی جانے والی روشنی بڑھاتا ہے۔'),
    facts: [
      b('It is the most abundant membrane protein on Earth.', 'یہ زمین پر سب سے زیادہ پائی جانے والی جھلی کی پروٹین ہے۔'),
      b('Each LHCII monomer holds about 14 chlorophylls and some carotenoids.', 'ہر LHCII مونومر میں تقریباً 14 کلوروفل اور کچھ کیروٹینائڈ ہوتے ہیں۔'),
      b('Chlorophyll b and carotenoids widen the colours of light that can be used.', 'کلوروفل b اور کیروٹینائڈ قابلِ استعمال روشنی کے رنگوں کا دائرہ بڑھاتے ہیں۔'),
      b('Energy hops from molecule to molecule until it reaches P680 — electrons are not moving here.', 'توانائی ایک مالیکیول سے دوسرے تک کودتی ہوئی P680 تک پہنچتی ہے — یہاں الیکٹران نہیں چلتے۔'),
    ],
    adv: {
      summary: b('Energy transfer is by resonance (Förster) transfer downhill to chlorophylls absorbing at longer wavelengths.', 'توانائی کی منتقلی گونج (فورسٹر) کے ذریعے ہے اور لمبی طول موج جذب کرنے والے کلوروفل کی طرف ڈھلوان پر ہوتی ہے۔'),
      facts: [
        b('A monomer binds ≈ 8 Chl a, 6 Chl b and 4 carotenoids.', 'ایک مونومر ≈ 8 Chl a، 6 Chl b اور 4 کیروٹینائڈ باندھتا ہے۔'),
        b('Phosphorylated LHCII can detach from PSII and serve PSI (state transitions).', 'فاسفوریلیٹ شدہ LHCII PSII سے الگ ہو کر PSI کی خدمت کر سکتا ہے (حالتی تبدیلی)۔'),
        b('Under excess light, LHCII with PsbS turns energy into heat (non-photochemical quenching).', 'زائد روشنی میں PsbS کے ساتھ LHCII توانائی کو حرارت میں بدل دیتا ہے (غیر ضیائی کیمیائی بجھاؤ)۔'),
      ],
    },
  }),
  node({
    id: 'L08.proton-gradient', label: b('Proton Gradient', 'پروٹان گریڈینٹ'), kind: 'process', pos: [-1.4, 3.1, 0.2], tags: ['Chemiosmosis'],
    summary: b('More H⁺ in the lumen than in the stroma. This stored energy drives ATP synthase.', 'لیومن میں سٹروما کے مقابلے میں زیادہ H⁺۔ یہ ذخیرہ شدہ توانائی ATP سنتھیز کو چلاتی ہے۔'),
    role: b('Converts electron flow into a form that can make ATP.', 'الیکٹران کے بہاؤ کو ایسی شکل میں بدلتا ہے جو ATP بنا سکے۔'),
    facts: [
      b('Three things add H⁺ to the lumen: water splitting, the b₆f pump and PQH₂ oxidation.', 'لیومن میں H⁺ تین چیزیں بڑھاتی ہیں: پانی کا ٹوٹنا، b₆f پمپ اور PQH₂ کی تکسید۔'),
      b('Textbook pH: lumen ≈ 4–5, stroma ≈ 8. Watch the gauge climb when light is on.', 'نصابی pH: لیومن ≈ 4–5، سٹروما ≈ 8۔ روشنی کے ساتھ پیمائش بڑھتی دیکھیں۔'),
      b('Dim light or darkness → fewer H⁺ pumped → the gradient fades.', 'مدھم روشنی یا اندھیرا ← کم H⁺ پمپ ← گریڈینٹ مدھم۔'),
      b('This idea is called chemiosmosis (Mitchell). In animation, time is sped up so you can see it build.', 'اس تصور کو کیموآسموسس (مچل) کہتے ہیں۔ اینیمیشن میں وقت تیز ہے تاکہ بننا نظر آئے۔'),
    ],
    adv: {
      summary: b('The proton-motive force has two parts: ΔpH and the electrical potential Δψ.', 'پروٹان حرکی قوت کے دو حصے ہیں: ΔpH اور برقی پوٹینشل Δψ۔'),
      facts: [
        b('pmf = Δψ − (2.3RT/F)·ΔpH; in chloroplasts ΔpH usually dominates (Δψ is dissipated by ion movements).', 'pmf = Δψ − (2.3RT/F)·ΔpH؛ کلوروپلاسٹ میں عموماً ΔpH غالب ہوتا ہے (Δψ آئنوں کی حرکت سے کم ہو جاتا ہے)۔'),
        b('Linear flow: ≈ 3 H⁺ per electron → 6 H⁺ per NADPH; at 14 H⁺/3 ATP this gives ≈ 1.3 ATP per NADPH.', 'خطی بہاؤ: ≈ 3 H⁺ فی الیکٹران ← 6 H⁺ فی NADPH؛ 14 H⁺/3 ATP پر ≈ 1.3 ATP فی NADPH۔'),
        b('The Calvin cycle needs 3 ATP : 2 NADPH = 1.5; cyclic flow and other routes make up the shortfall.', 'کیلون سائیکل کو 3 ATP : 2 NADPH = 1.5 چاہیے؛ کمی دائری بہاؤ اور دیگر راستے پوری کرتے ہیں۔'),
      ],
      formula: 'ΔpH ≈ 3–4 (textbook)',
    },
  }),
  /* ---------------- extra nodes ---------------- */
  node({
    id: 'L08.oec-water-splitting', label: b('Oxygen-evolving complex (water splitting)', 'آکسیجن خارج کرنے والا مرکب (پانی کا ٹوٹنا)'), kind: 'process', pos: [-4.45, 1.38, 0.62], focus: 4, size: '≈ 1 nm cluster', tags: ['Photolysis'],
    summary: b('A Mn₄CaO₅ cluster on the lumen side of PSII that splits water, releasing O₂, H⁺ and electrons.', 'PSII کے لیومن والے رخ پر Mn₄CaO₅ کلسٹر جو پانی توڑ کر O₂، H⁺ اور الیکٹران آزاد کرتا ہے۔'),
    role: b('Supplies the electrons that PSII keeps losing.', 'وہ الیکٹران فراہم کرتا ہے جو PSII مسلسل کھوتا ہے۔'),
    formula: '2H₂O → O₂ + 4H⁺ + 4e⁻',
    facts: [
      b('The oxygen we breathe comes from WATER, not from CO₂.', 'ہم جو آکسیجن سانس میں لیتے ہیں وہ پانی سے آتی ہے، CO₂ سے نہیں۔'),
      b('4 photons at PSII → 4 electrons → 1 O₂ and 4 H⁺ released into the lumen.', 'PSII پر 4 فوٹان ← 4 الیکٹران ← 1 O₂ اور لیومن میں 4 H⁺۔'),
      b('In this scene a pink-red bubble leaves after every 4th electron.', 'اس منظر میں ہر چوتھے الیکٹران کے بعد گلابی-سرخ بلبلہ نکلتا ہے۔'),
      b('Zoom into PSII (next level) to see the atoms rearrange.', 'ایٹموں کی تبدیلی دیکھنے کے لیے PSII میں زوم کریں (اگلی سطح)۔'),
    ],
    adv: {
      summary: b('Kok cycle: the cluster steps through S₀ → S₁ → S₂ → S₃ → S₄ → S₀, one photon per step; O₂ is released at S₃→S₀.', 'کوک چکر: کلسٹر S₀ ← S₁ ← S₂ ← S₃ ← S₄ ← S₀ سے گزرتا ہے، ہر قدم پر ایک فوٹان؛ O₂ S₃←S₀ پر نکلتا ہے۔'),
      facts: [
        b('Commonly reported H⁺ release pattern per step: 1 : 0 : 1 : 2.', 'ہر قدم پر H⁺ کے اخراج کا عام طور پر رپورٹ شدہ نمونہ: 1 : 0 : 1 : 2۔'),
        b('S₁ is the dark-stable state; flash experiments show O₂ peaks on the 3rd flash (then every 4th).', 'S₁ تاریکی میں مستحکم حالت ہے؛ فلیش تجربات میں O₂ تیسرے فلیش پر عروج پاتی ہے (پھر ہر چوتھے پر)۔'),
        b('An average of about 1 H⁺ per electron enters the lumen from water oxidation.', 'پانی کی تکسید سے اوسطاً ≈ 1 H⁺ فی الیکٹران لیومن میں داخل ہوتا ہے۔'),
      ],
    },
  }),
  node({
    id: 'L08.c-ring', label: b('c-ring (ATP synthase rotor)', 'c-رِنگ (ATP سنتھیز کا روٹر)'), kind: 'molecule', pos: [7.9, 0, 0], focus: 4, size: '≈ 6 nm across', tags: ['Photophosphorylation'],
    summary: b('A ring of 14 small c-subunits in the membrane. It spins as H⁺ pass through and turns the shaft in the F₁ head.', 'جھلی میں 14 چھوٹی c-اکائیوں کا چھلا۔ H⁺ کے گزرنے سے گھومتا ہے اور F₁ سر کی ڈنڈی کو گھماتا ہے۔'),
    role: b('Converts H⁺ flow into mechanical rotation.', 'H⁺ کے بہاؤ کو میکانکی گردش میں بدلتا ہے۔'),
    facts: [
      b('Each c-subunit carries one H⁺ on its way round the ring.', 'ہر c-اکائی چھلے کے گرد چلتے ہوئے ایک H⁺ ساتھ لے جاتی ہے۔'),
      b('One marked (amber) subunit lets you see the rotation.', 'ایک نشان زد (عنبری) اکائی گردش دکھانے کے لیے ہے۔'),
      b('Each H⁺ turns the ring by 360°/14 ≈ 25.7°.', 'ہر H⁺ چھلے کو 360°/14 ≈ 25.7° گھماتا ہے۔'),
      b('The ring and shaft rotate; the α₃β₃ head stays still.', 'چھلا اور ڈنڈی گھومتے ہیں؛ α₃β₃ سر ساکن رہتا ہے۔'),
    ],
    adv: {
      summary: b('H⁺ enter from the lumen via the a-subunit half-channel, protonate a conserved Glu/Asp, ride almost a full turn, and exit to the stroma.', 'H⁺ لیومن سے a-اکائی کی آدھی نالی میں داخل ہو کر ایک محفوظ Glu/Asp کو پروٹونیٹ کرتے، تقریباً پورا چکر لگاتے اور سٹروما میں نکلتے ہیں۔'),
      facts: [
        b('Chloroplast c-ring: 14 subunits (c₁₄) → 4.67 H⁺ per ATP; mitochondria of vertebrates have c₈ → 2.7 H⁺ per ATP.', 'کلوروپلاسٹ c-رِنگ: 14 اکائیاں (c₁₄) ← 4.67 H⁺ فی ATP؛ فقاریہ کے مائٹوکانڈریا میں c₈ ← 2.7 H⁺ فی ATP۔'),
        b('A bigger ring wastes more H⁺ per ATP but works at a smaller pmf.', 'بڑا چھلا فی ATP زیادہ H⁺ لیتا ہے لیکن کم pmf پر کام کر لیتا ہے۔'),
      ],
    },
  }),
  node({
    id: 'L08.z-scheme', label: b('Z-scheme (energy diagram)', 'زیڈ اسکیم (توانائی خاکہ)'), kind: 'process', pos: [5.4, 3.5, 0.2], tags: ['Light reactions'],
    summary: b('A graph of electron energy along the chain. It looks like a sideways “Z”: two light boosts with downhill steps between.', 'زنجیر کے ساتھ الیکٹران کی توانائی کا گراف۔ یہ لیٹے ہوئے “Z” جیسا لگتا ہے: دو بار روشنی سے اضافہ اور درمیان میں ڈھلوان۔'),
    role: b('Shows where light adds energy and where the energy is used.', 'دکھاتا ہے کہ روشنی توانائی کہاں دیتی ہے اور وہ کہاں استعمال ہوتی ہے۔'),
    facts: [
      b('Photon 1 lifts the electron at P680; photon 2 lifts it again at P700.', 'پہلا فوٹان P680 پر اور دوسرا P700 پر الیکٹران کو بلند کرتا ہے۔'),
      b('Between the two lifts the electron falls, and the energy released pumps H⁺ for ATP.', 'دو اضافوں کے بیچ الیکٹران نیچے آتا ہے اور نکلنے والی توانائی ATP کے لیے H⁺ پمپ کرتی ہے۔'),
      b('The cyan dot on the graph follows the electron you see in the scene.', 'گراف پر نیلا نقطہ منظر کے الیکٹران کے ساتھ چلتا ہے۔'),
      b('Values are approximate textbook numbers (volts, at pH 7).', 'اقدار تقریباً نصابی ہیں (وولٹ، pH 7 پر)۔'),
    ],
    adv: {
      summary: b('Midpoint potentials E°′ (V): H₂O/O₂ +0.82; P680 ≈ +1.0 → P680* ≈ −0.7; PQ ≈ +0.1; cyt f ≈ +0.35; PC ≈ +0.37; P700 ≈ +0.45 → P700* ≈ −1.3; Fd ≈ −0.43; NADP⁺/NADPH −0.32.', 'درمیانی پوٹینشل E°′ (V): H₂O/O₂ +0.82؛ P680 ≈ +1.0 ← P680* ≈ −0.7؛ PQ ≈ +0.1؛ cyt f ≈ +0.35؛ PC ≈ +0.37؛ P700 ≈ +0.45 ← P700* ≈ −1.3؛ Fd ≈ −0.43؛ NADP⁺/NADPH −0.32۔'),
      facts: [
        b('Exact numbers vary between sources and conditions; the shape of the Z is what matters.', 'درست اعداد ماخذ اور حالات سے بدلتے ہیں؛ اہم “Z” کی شکل ہے۔'),
        b('In cyclic flow only the PSI half of the diagram is used.', 'دائری بہاؤ میں خاکے کا صرف PSI والا نصف استعمال ہوتا ہے۔'),
      ],
    },
  }),
  node({
    id: 'L08.cyclic-flow', label: b('Cyclic electron flow', 'دائری الیکٹران بہاؤ'), kind: 'process', pos: [7.0, 2.6, 0.2], tags: ['Advanced'],
    summary: b('Electrons from PSI go back to the b₆f complex instead of making NADPH. Press “Cyclic flow” to see it.', 'PSI کے الیکٹران NADPH بنانے کے بجائے b₆f مرکب کو لوٹتے ہیں۔ دیکھنے کے لیے “دائری بہاؤ” دبائیں۔'),
    role: b('Makes extra ATP only.', 'صرف اضافی ATP بناتا ہے۔'),
    facts: [
      b('Path: PSI → ferredoxin → (PQ) → b₆f → plastocyanin → PSI.', 'راستہ: PSI ← فیریڈاکسن ← (PQ) ← b₆f ← پلاسٹوسائنن ← PSI۔'),
      b('b₆f still pumps H⁺, so ATP is made.', 'b₆f پھر بھی H⁺ پمپ کرتا ہے، اس لیے ATP بنتا ہے۔'),
      b('PSII is not used: no water splitting, so NO O₂ and NO NADPH.', 'PSII استعمال نہیں ہوتا: پانی نہیں ٹوٹتا، اس لیے O₂ نہیں اور NADPH نہیں۔'),
      b('It adjusts the ATP : NADPH ratio to match the Calvin cycle.', 'یہ ATP : NADPH کا تناسب کیلون سائیکل کی ضرورت کے مطابق کرتا ہے۔'),
    ],
    adv: {
      summary: b('Linear flow gives ≈ 1.3 ATP per NADPH, but the Calvin cycle needs 1.5; cyclic flow (and other routes) fills the gap.', 'خطی بہاؤ ≈ 1.3 ATP فی NADPH دیتا ہے مگر کیلون سائیکل کو 1.5 چاہیے؛ دائری بہاؤ (اور دیگر راستے) کمی پوری کرتے ہیں۔'),
      facts: [
        b('Two routes in plants: PGR5/PGRL1-dependent and the NDH complex route.', 'پودوں میں دو راستے: PGR5/PGRL1 پر منحصر اور NDH مرکب والا۔'),
        b('It also helps acidify the lumen for photoprotection when NADP⁺ is scarce.', 'جب NADP⁺ کم ہو تو یہ ضیائی تحفظ کے لیے لیومن کو تیزابی بنانے میں بھی مدد دیتا ہے۔'),
      ],
    },
  }),
];

/* ============================== QUIZ ============================== */
const q = (
  n: number, depth: 'basic' | 'advanced', nodeId: string, question: Bi, options: [Bi, Bi, Bi, Bi], correct: 0 | 1 | 2 | 3, explanation: Bi, boardStyle = false,
): QuizItem => ({ id: `L08-q${n}`, levelId: 'L08', question, options, correct, explanation, depth, nodeId, boardStyle });

export const quiz: QuizItem[] = [
  q(1, 'basic', 'L08.lumen', b('Which side of the thylakoid membrane becomes acidic in the light?', 'روشنی میں تھائلاکوئڈ جھلی کا کون سا رخ تیزابی ہو جاتا ہے؟'),
    [b('Lumen (inside)', 'لیومن (اندر)'), b('Stroma (outside)', 'سٹروما (باہر)'), b('Outer chloroplast membrane', 'کلوروپلاسٹ کی بیرونی جھلی'), b('Cytoplasm', 'سائٹوپلازم')], 0,
    b('H⁺ are pumped and released into the lumen, so its pH drops to about 4–5 while the stroma rises to about 8.', 'H⁺ لیومن میں پمپ اور آزاد ہوتے ہیں، اس لیے اس کا pH تقریباً 4–5 ہو جاتا ہے جبکہ سٹروما کا تقریباً 8 ہو جاتا ہے۔'), true),
  q(2, 'basic', 'L08.atp-synthase', b('Which enzyme makes ATP using the flow of H⁺?', 'H⁺ کے بہاؤ سے ATP کون سا خامرہ بناتا ہے؟'),
    [b('RuBisCO', 'RuBisCO'), b('ATP synthase', 'اے ٹی پی سنتھیز'), b('FNR', 'FNR'), b('Cytochrome b₆f', 'سائٹوکروم b₆f')], 1,
    b('ATP synthase (CF₀CF₁) turns as H⁺ flow from lumen to stroma and joins ADP and Pᵢ.', 'ATP سنتھیز (CF₀CF₁) لیومن سے سٹروما کی طرف H⁺ کے بہنے پر گھومتا اور ADP اور Pᵢ کو جوڑتا ہے۔'), true),
  q(3, 'basic', 'L08.oec-water-splitting', b('Where does the oxygen released in photosynthesis come from?', 'ضیائی تالیف میں خارج ہونے والی آکسیجن کہاں سے آتی ہے؟'),
    [b('Carbon dioxide', 'کاربن ڈائی آکسائیڈ'), b('Glucose', 'گلوکوز'), b('Water', 'پانی'), b('Air in the stroma', 'سٹروما کی ہوا')], 2,
    b('Water is split at PSII: 2H₂O → O₂ + 4H⁺ + 4e⁻.', 'PSII پر پانی ٹوٹتا ہے: 2H₂O ← O₂ + 4H⁺ + 4e⁻۔'), true),
  q(4, 'basic', 'L08.fnr-nadp-reductase', b('The final product of linear electron flow that carries electrons to the Calvin cycle is…', 'خطی الیکٹران بہاؤ کی آخری پیداوار جو الیکٹران کیلون سائیکل تک لے جاتی ہے…'),
    [b('NADPH', 'NADPH'), b('Glucose', 'گلوکوز'), b('CO₂', 'CO₂'), b('Chlorophyll', 'کلوروفل')], 0,
    b('FNR reduces NADP⁺ to NADPH using electrons from ferredoxin.', 'FNR فیریڈاکسن کے الیکٹران سے NADP⁺ کو NADPH میں کم کرتا ہے۔')),
  q(5, 'basic', 'L08.psi', b('Which photosystem does NOT split water?', 'کون سا فوٹو سسٹم پانی نہیں توڑتا؟'),
    [b('Photosystem II', 'فوٹو سسٹم II'), b('Photosystem I', 'فوٹو سسٹم I'), b('Both', 'دونوں'), b('Neither', 'کوئی نہیں')], 1,
    b('Only PSII has the oxygen-evolving complex. PSI gets electrons from plastocyanin.', 'صرف PSII میں آکسیجن خارج کرنے والا مرکب ہے۔ PSI کو الیکٹران پلاسٹوسائنن سے ملتے ہیں۔')),
  q(6, 'basic', 'L08.plastoquinone', b('What do plastoquinone and plastocyanin have in common?', 'پلاسٹوکوئنون اور پلاسٹوسائنن میں کیا مشترک ہے؟'),
    [b('Both are fixed in PSII', 'دونوں PSII میں جڑے ہیں'), b('Both are mobile electron carriers', 'دونوں متحرک الیکٹران کیریئر ہیں'), b('Both make ATP', 'دونوں ATP بناتے ہیں'), b('Both split water', 'دونوں پانی توڑتے ہیں')], 1,
    b('PQ moves inside the membrane and PC in the lumen, each shuttling electrons between complexes.', 'PQ جھلی کے اندر اور PC لیومن میں حرکت کر کے مرکبات کے درمیان الیکٹران پہنچاتے ہیں۔')),
  q(7, 'advanced', 'L08.cyclic-flow', b('Which statement about cyclic electron flow is correct?', 'دائری الیکٹران بہاؤ کے بارے میں کون سا بیان درست ہے؟'),
    [b('It makes NADPH but no ATP', 'یہ NADPH بناتا ہے مگر ATP نہیں'), b('It makes ATP but no NADPH and no O₂', 'یہ ATP بناتا ہے مگر NADPH اور O₂ نہیں'), b('It needs PSII and water', 'اسے PSII اور پانی چاہیے'), b('It makes O₂ and NADPH but no ATP', 'یہ O₂ اور NADPH بناتا ہے مگر ATP نہیں')], 1,
    b('Cyclic flow uses only PSI, Fd, b₆f and PC: b₆f still pumps H⁺ (ATP), but PSII is not used (no O₂) and Fd does not reduce NADP⁺ (no NADPH).', 'دائری بہاؤ میں صرف PSI، Fd، b₆f اور PC ہوتے ہیں: b₆f پھر بھی H⁺ پمپ کرتا ہے (ATP)، مگر PSII استعمال نہیں (O₂ نہیں) اور Fd NADP⁺ کو کم نہیں کرتا (NADPH نہیں)۔')),
  q(8, 'advanced', 'L08.atp-synthase', b('A chloroplast ATP synthase has a c₁₄ ring. How many H⁺ are needed per ATP?', 'کلوروپلاسٹ ATP سنتھیز میں c₁₄ رِنگ ہے۔ فی ATP کتنے H⁺ درکار ہیں؟'),
    [b('≈ 2.7', '≈ 2.7'), b('≈ 4.7', '≈ 4.7'), b('14', '14'), b('3', '3')], 1,
    b('One turn = 14 H⁺ and makes 3 ATP: 14/3 ≈ 4.7.', 'ایک چکر = 14 H⁺ اور 3 ATP: 14/3 ≈ 4.7۔')),
  q(9, 'advanced', 'L08.cytochrome-b6f', b('With the Q-cycle, how many H⁺ does b₆f release into the lumen per electron passed to plastocyanin?', 'Q-سائیکل کے ساتھ b₆f پلاسٹوسائنن کو دیے گئے ہر الیکٹران پر لیومن میں کتنے H⁺ چھوڑتا ہے؟'),
    [b('0.5', '0.5'), b('1', '1'), b('2', '2'), b('4', '4')], 2,
    b('4 H⁺ per 2 electrons = 2 H⁺ per electron.', '2 الیکٹران پر 4 H⁺ = 2 H⁺ فی الیکٹران۔')),
  q(10, 'advanced', 'L08.z-scheme', b('On the Z-scheme, which excited state has the most negative potential (highest energy)?', 'زیڈ اسکیم میں کس برانگیختہ حالت کا پوٹینشل سب سے زیادہ منفی (سب سے زیادہ توانائی) ہے؟'),
    [b('P680*', 'P680*'), b('P700*', 'P700*'), b('Plastocyanin', 'پلاسٹوسائنن'), b('NADPH', 'NADPH')], 1,
    b('P700* ≈ −1.3 V versus P680* ≈ −0.7 V, because PSI re-boosts an electron that has already lost energy.', 'P700* ≈ −1.3 V جبکہ P680* ≈ −0.7 V، کیونکہ PSI اس الیکٹران کو دوبارہ بلند کرتا ہے جو توانائی کھو چکا ہو۔')),
  q(11, 'advanced', 'L08.oec-water-splitting', b('How many photons must PSII absorb for each O₂ molecule released?', 'ہر O₂ مالیکیول کے اخراج کے لیے PSII کو کتنے فوٹان جذب کرنے ہوتے ہیں؟'),
    [b('1', '1'), b('2', '2'), b('4', '4'), b('8', '8')], 2,
    b('Four electrons are removed from 2 H₂O, one per photon. (8 photons in total are used by PSII + PSI per O₂.)', '2 H₂O سے چار الیکٹران نکلتے ہیں، ایک فی فوٹان۔ (PSII + PSI مل کر فی O₂ کل 8 فوٹان استعمال کرتے ہیں۔)'), true),
  q(12, 'advanced', 'L08.proton-gradient', b('In linear flow, about how many ATP are made per NADPH, and what does the Calvin cycle need?', 'خطی بہاؤ میں فی NADPH تقریباً کتنے ATP بنتے ہیں اور کیلون سائیکل کو کتنا درکار ہے؟'),
    [b('≈ 1.3 made; 1.5 needed', '≈ 1.3 بنتے ہیں؛ 1.5 درکار'), b('≈ 3 made; 1.5 needed', '≈ 3 بنتے ہیں؛ 1.5 درکار'), b('≈ 1.5 made; 3 needed', '≈ 1.5 بنتے ہیں؛ 3 درکار'), b('1 made; 1 needed', '1 بنتا ہے؛ 1 درکار')], 0,
    b('6 H⁺ per NADPH ÷ 4.67 H⁺ per ATP ≈ 1.3; the Calvin cycle uses 9 ATP : 6 NADPH = 1.5.', 'فی NADPH 6 H⁺ ÷ 4.67 H⁺ فی ATP ≈ 1.3؛ کیلون سائیکل 9 ATP : 6 NADPH = 1.5 استعمال کرتا ہے۔')),
];
