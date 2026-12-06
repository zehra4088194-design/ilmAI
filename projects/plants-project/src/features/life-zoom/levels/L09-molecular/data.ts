import type { Bi, LevelMeta, NodeDef, NodeKind, QuizItem, Vec3 } from '../../core/types';
import { P } from './layout';
/** PURE DATA — no React/three imports. Session 5. Orientation as in L08: +y = lumen side (water splitting), −y = stroma side (NADPH). */

const b = (en: string, ur: string): Bi => ({ en, ur });
const mid = (a: Vec3, c: Vec3, d: Vec3 = [0, 0, 0]): Vec3 => [(a[0] + c[0]) / 2 + d[0], (a[1] + c[1]) / 2 + d[1], (a[2] + c[2]) / 2 + d[2]];
const add = (a: Vec3, d: Vec3): Vec3 => [a[0] + d[0], a[1] + d[1], a[2] + d[2]];

export const meta: LevelMeta = {
  id: 'L09', order: 9,
  title: b('Molecular Machines', 'سالماتی مشینیں'),
  tagline: b('Photons, electrons and water — atom by atom', 'فوٹان، الیکٹران اور پانی — ایٹم بہ ایٹم'),
  scaleLog10m: -8.7, scaleLabel: '≈ 2 nm',
  theme: { sky: '#0a1030', accent: '#a78bfa' },
  labelTargets: ['L09.chlorophyll-a', 'L09.p680', 'L09.photon-absorption', 'L09.oec-mn-cluster', 'L09.water-molecule', 'L09.o2-release', 'L09.pheophytin', 'L09.nadph-formation'],
};

interface Spec {
  id: string; label: Bi; kind: NodeKind; pos: Vec3; focus?: number; zoomTo?: NodeDef['zoomTo'];
  summary: Bi; role: Bi; facts: Bi[]; formula?: string; size?: string; tags?: string[];
  adv: { summary: Bi; facts: Bi[]; formula?: string };
}
const node = (s: Spec): NodeDef => ({
  id: s.id, label: s.label, kind: s.kind, position: s.pos, focusDistance: s.focus ?? 6, zoomTo: s.zoomTo,
  card: { summary: s.summary, role: s.role, facts: s.facts, formula: s.formula, sizeLabel: s.size, boardTags: s.tags, advanced: s.adv },
});

export const nodes: NodeDef[] = [
  node({
    id: 'L09.chlorophyll-a', label: b('Chlorophyll a', 'کلوروفل a'), kind: 'molecule', pos: P.hero, focus: 5, size: '≈ 1 nm ring, ≈ 3 nm with tail', formula: 'C₅₅H₇₂O₅N₄Mg', tags: ['Ch: Photosynthesis'],
    summary: b('The main green pigment: a flat ring of carbon and nitrogen holding one magnesium ion, with a long oily tail.', 'مرکزی سبز رنگ دار مادہ: کاربن اور نائٹروجن کا ایک چپٹا چھلا جس کے بیچ میں میگنیشیم آیون ہے اور ایک لمبی چکنی دم لگی ہوتی ہے۔'),
    role: b('Captures light energy and starts the whole photosynthetic electron flow.', 'روشنی کی توانائی پکڑتا ہے اور ضیائی تالیف کے الیکٹران بہاؤ کا آغاز کرتا ہے۔'),
    facts: [
      b('The head is a porphyrin-type (chlorin) ring: four nitrogen atoms hold one Mg²⁺ ion at the centre.', 'سر پورفیرن قسم کا (کلورِن) چھلا ہے: چار نائٹروجن ایٹم بیچ میں ایک Mg²⁺ آیون کو تھامتے ہیں۔'),
      b('Alternating single and double bonds in the ring let its electrons spread out (delocalised π electrons) — this is why it absorbs visible light.', 'چھلے میں اکہرے اور دوہرے بندھن باری باری آتے ہیں، اس لیے الیکٹران پھیل جاتے ہیں (π الیکٹران) — اسی وجہ سے یہ نظر آنے والی روشنی جذب کرتا ہے۔'),
      b('The phytol tail (a 20-carbon chain) is fat-soluble and anchors the molecule in the membrane protein.', 'فائٹول دم (20 کاربن کی زنجیر) چکنائی میں حل ہونے والی ہے اور مالیکیول کو جھلی کی پروٹین میں جمائے رکھتی ہے۔'),
      b('It absorbs mostly blue-violet (≈ 430 nm) and red (≈ 662 nm) light and reflects green, so leaves look green.', 'یہ زیادہ تر نیلی-بنفشی (≈ 430 nm) اور سرخ (≈ 662 nm) روشنی جذب کرتا ہے اور سبز کو منعکس کرتا ہے، اس لیے پتے سبز نظر آتے ہیں۔'),
      b('In this picture: carbon grey, nitrogen blue, oxygen red, hydrogen white, magnesium green.', 'اس تصویر میں: کاربن سرمئی، نائٹروجن نیلا، آکسیجن سرخ، ہائیڈروجن سفید اور میگنیشیم سبز ہے۔'),
    ],
    adv: {
      summary: b('Chlorophyll a differs from chlorophyll b only by a –CHO group on ring B (instead of –CH₃), which shifts its absorption peaks.', 'کلوروفل a اور b میں فرق صرف چھلے B کی ایک جگہ کا ہے (–CH₃ کی جگہ –CHO)، جس سے جذب کی چوٹیاں کھسک جاتی ہیں۔'),
      facts: [
        b('Light excites an electron from the highest filled π orbital to the lowest empty one; the red band (Qy) is the S₀→S₁ transition, the blue band (Soret) is S₀→S₂.', 'روشنی π کے سب سے اونچے بھرے مدار سے الیکٹران کو سب سے نچلے خالی مدار تک پہنچاتی ہے؛ سرخ بینڈ (Qy) S₀→S₁ اور نیلا بینڈ (سوریٹ) S₀→S₂ منتقلی ہے۔'),
        b('A blue photon (≈ 2.9 eV) carries more energy than a red one (≈ 1.8 eV); the extra energy is lost as heat within picoseconds, so every absorbed photon ends up as the same S₁ excitation.', 'نیلا فوٹان (≈ 2.9 eV) سرخ (≈ 1.8 eV) سے زیادہ توانائی رکھتا ہے؛ اضافی توانائی چند پکوسیکنڈ میں حرارت بن جاتی ہے، اس لیے ہر جذب شدہ فوٹان آخر میں ایک ہی S₁ تحریک بن جاتا ہے۔'),
        b('Pheophytin is chlorophyll a with two H⁺ instead of Mg²⁺ — the same ring, a different job.', 'فیوفائٹن وہی کلوروفل a ہے جس میں Mg²⁺ کی جگہ دو H⁺ ہوں — وہی چھلا، مگر کام مختلف۔'),
      ],
    },
  }),
  node({
    id: 'L09.photon-absorption', label: b('Photon Absorption', 'فوٹان کا جذب ہونا'), kind: 'process', pos: add(P.hero, [-3.3, 4.6, 1.2]), focus: 6,
    summary: b('A photon is a packet of light energy. When its energy fits, chlorophyll absorbs it and one electron jumps to a higher energy level.', 'فوٹان روشنی کی توانائی کا ایک پیکٹ ہے۔ توانائی موزوں ہو تو کلوروفل اسے جذب کر لیتا ہے اور ایک الیکٹران اونچی توانائی سطح پر پہنچ جاتا ہے۔'),
    role: b('Converts light into an excited electron — the first step of photosynthesis.', 'روشنی کو برانگیختہ الیکٹران میں بدلتا ہے — ضیائی تالیف کا پہلا قدم۔'),
    facts: [
      b('Absorption happens in about a femtosecond (10⁻¹⁵ s): the electron jumps without any "travel time".', 'جذب تقریباً ایک فیمٹوسیکنڈ (10⁻¹⁵ s) میں ہوتا ہے: الیکٹران بغیر کسی "سفری وقت" کے چھلانگ لگا دیتا ہے۔'),
      b('Only photons whose energy matches the gap between two energy levels are absorbed; green photons mostly miss and are reflected.', 'صرف وہی فوٹان جذب ہوتے ہیں جن کی توانائی دو سطحوں کے فرق سے مطابقت رکھتی ہو؛ سبز فوٹان زیادہ تر چوک جاتے ہیں اور منعکس ہو جاتے ہیں۔'),
      b('Photon energy rises as wavelength falls: a 430 nm blue photon has more energy than a 680 nm red one.', 'طول موج گھٹنے سے فوٹان کی توانائی بڑھتی ہے: 430 nm کے نیلے فوٹان میں 680 nm کے سرخ سے زیادہ توانائی ہوتی ہے۔'),
      b('Use the photon-colour buttons: blue (430), green (550) and red (680) photons behave differently in this scene.', 'فوٹان کے رنگ والے بٹن آزمائیں: نیلے (430)، سبز (550) اور سرخ (680) فوٹان اس منظر میں مختلف برتاؤ کرتے ہیں۔'),
    ],
    formula: 'E = hc/λ',
    adv: {
      summary: b('Photon energy in electron-volts is E ≈ 1240 / λ(nm).', 'فوٹان کی توانائی الیکٹران وولٹ میں E ≈ 1240 / λ(nm) ہے۔'),
      facts: [
        b('430 nm → ≈ 2.9 eV; 550 nm → ≈ 2.3 eV; 680 nm → ≈ 1.8 eV.', '430 nm ← ≈ 2.9 eV؛ 550 nm ← ≈ 2.3 eV؛ 680 nm ← ≈ 1.8 eV۔'),
        b('The excited state is short-lived (nanoseconds), so the energy must be used or passed on quickly — otherwise it is lost as heat or fluorescence.', 'برانگیختہ حالت بہت مختصر (نینوسیکنڈ) ہوتی ہے، اس لیے توانائی جلد استعمال یا منتقل نہ ہو تو حرارت یا فلوروسینس بن کر ضائع ہو جاتی ہے۔'),
      ],
    },
  }),
  node({
    id: 'L09.absorption-spectrum', label: b('Absorption Spectrum', 'جذبی طیف'), kind: 'signal', pos: P.spectrum, focus: 7,
    summary: b('A graph of how strongly pigments absorb each colour of light. Chlorophylls peak in blue and red, with a gap in green.', 'یہ گراف بتاتا ہے کہ رنگ دار مادے روشنی کے ہر رنگ کو کتنا جذب کرتے ہیں۔ کلوروفل نیلے اور سرخ میں چوٹی بناتے ہیں اور سبز میں خلا رہتا ہے۔'),
    role: b('Explains why leaves are green and which light drives photosynthesis best.', 'بتاتا ہے کہ پتے سبز کیوں ہیں اور کون سی روشنی ضیائی تالیف کو سب سے بہتر چلاتی ہے۔'),
    facts: [
      b('Chlorophyll a peaks near 430 nm (blue-violet) and 662 nm (red).', 'کلوروفل a کی چوٹیاں تقریباً 430 nm (نیلی-بنفشی) اور 662 nm (سرخ) پر ہیں۔'),
      b('Chlorophyll b peaks near 453 nm and 642 nm, filling in gaps left by chlorophyll a.', 'کلوروفل b کی چوٹیاں تقریباً 453 nm اور 642 nm پر ہیں اور کلوروفل a کے چھوڑے ہوئے خلا بھر دیتی ہیں۔'),
      b('Carotenoids absorb about 400–500 nm (blue-green) and pass the energy to chlorophyll.', 'کیروٹینائڈ تقریباً 400–500 nm (نیلا-سبز) جذب کر کے توانائی کلوروفل کو دے دیتے ہیں۔'),
      b('The shaded green gap (about 500–570 nm) is where absorption is weakest — green light is mostly reflected or transmitted.', 'سایہ دار سبز خلا (تقریباً 500–570 nm) میں جذب سب سے کم ہے — سبز روشنی زیادہ تر منعکس یا گزر جاتی ہے۔'),
      b('The bright line shows the wavelength of the photon that is arriving now.', 'روشن لکیر اس فوٹان کی طول موج دکھاتی ہے جو اس وقت آ رہا ہے۔'),
    ],
    adv: {
      summary: b('An absorption spectrum differs from an action spectrum (how well each colour drives photosynthesis), but the two are similar in shape.', 'جذبی طیف، عملی طیف (ہر رنگ ضیائی تالیف کو کتنا چلاتا ہے) سے مختلف ہے، مگر دونوں کی شکل ملتی جلتی ہے۔'),
      facts: [
        b('The curves here are smooth model peaks measured in solvent; inside the protein the peaks shift by several nanometres and broaden.', 'یہاں کے منحنی نمونے کی ہموار چوٹیاں ہیں جو محلول میں ناپی جاتی ہیں؛ پروٹین کے اندر چوٹیاں کئی نینو میٹر کھسک جاتی ہیں اور چوڑی ہو جاتی ہیں۔'),
        b('Green light is not useless: it is absorbed less at the leaf surface but penetrates deeper and drives photosynthesis in lower cell layers.', 'سبز روشنی بیکار نہیں: سطح پر کم جذب ہوتی ہے مگر گہرائی تک جاتی ہے اور نچلی خلوی تہوں میں ضیائی تالیف چلاتی ہے۔'),
      ],
    },
  }),
  node({
    id: 'L09.antenna-transfer', label: b('Antenna Energy Transfer', 'اینٹینا میں توانائی کی منتقلی'), kind: 'process', pos: mid(P.ant[1]!, P.ant[2]!, [0, 0.4, 0.2]), focus: 6,
    summary: b('Many chlorophylls act as an antenna. The excitation energy hops from one to the next until it reaches the reaction centre.', 'بہت سے کلوروفل اینٹینا کا کام کرتے ہیں۔ تحریکی توانائی ایک سے دوسرے کی طرف کودتی ہوئی تعاملی مرکز تک پہنچتی ہے۔'),
    role: b('Collects light over a wide area and funnels it to P680.', 'وسیع رقبے سے روشنی جمع کرتا ہے اور اسے P680 کی طرف لے جاتا ہے۔'),
    facts: [
      b('What hops is energy, not an electron: an excited chlorophyll passes its excitation to a neighbour.', 'کودنے والی چیز توانائی ہے، الیکٹران نہیں: برانگیختہ کلوروفل اپنی تحریک پڑوسی کو دے دیتا ہے۔'),
      b('A reaction centre alone would catch very few photons; hundreds of antenna pigments make it far more efficient.', 'اکیلا تعاملی مرکز بہت کم فوٹان پکڑ سکتا ہے؛ سینکڑوں اینٹینا رنگ دار مادے اسے کہیں زیادہ کارگر بناتے ہیں۔'),
      b('The energy flows "downhill" toward pigments that absorb at longer wavelengths, ending at P680.', 'توانائی "ڈھلان" کی طرف بہتی ہے، یعنی لمبی طول موج جذب کرنے والے مادوں کی طرف، اور آخر میں P680 تک پہنچتی ہے۔'),
      b('Each hop is very fast (femtoseconds to picoseconds), faster than the excited state can decay.', 'ہر چھلانگ بہت تیز (فیمٹو سے پکوسیکنڈ) ہے، یعنی برانگیختہ حالت کے ختم ہونے سے پہلے۔'),
    ],
    adv: {
      summary: b('Transfer is by resonance (Förster-type) coupling between nearby chlorophylls, not by emitting and re-absorbing light.', 'منتقلی قریبی کلوروفلوں کے درمیان گمک (فورسٹر قسم کے جوڑ) سے ہوتی ہے، روشنی خارج کر کے دوبارہ جذب کرنے سے نہیں۔'),
      facts: [
        b('Efficiency depends on distance (≈ 1/r⁶), so pigments are held at fixed distances of a nanometre or so by the protein.', 'کارکردگی فاصلے پر (≈ 1/r⁶) منحصر ہے، اس لیے پروٹین رنگ دار مادوں کو تقریباً ایک نینو میٹر کے مقررہ فاصلے پر تھامے رکھتی ہے۔'),
        b('In this model the spacing between pigments is shortened to fit the screen.', 'اس نمونے میں رنگ دار مادوں کا درمیانی فاصلہ اسکرین میں سمانے کے لیے کم کر دیا گیا ہے۔'),
      ],
    },
  }),
  node({
    id: 'L09.p680', label: b('P680 (Reaction Centre)', 'P680 (تعاملی مرکز)'), kind: 'molecule', pos: mid(P.p680A, P.p680B), focus: 5,
    summary: b('A special pair of chlorophyll a molecules in PSII. When excited, it gives up an electron — "light becomes chemistry" here.', 'PSII میں کلوروفل a کے دو خاص مالیکیولوں کا جوڑا۔ برانگیختہ ہونے پر یہ ایک الیکٹران چھوڑ دیتا ہے — یہیں "روشنی کیمیا میں بدلتی ہے"۔'),
    role: b('The primary electron donor of Photosystem II.', 'فوٹو سسٹم II کا ابتدائی الیکٹران دینے والا۔'),
    facts: [
      b('The "680" means it absorbs best near 680 nm (red light).', '"680" کا مطلب ہے کہ یہ تقریباً 680 nm (سرخ روشنی) پر سب سے اچھا جذب کرتا ہے۔'),
      b('Excited P680* passes an electron to pheophytin within a few picoseconds (charge separation), leaving P680⁺.', 'برانگیختہ P680* چند پکوسیکنڈ میں ایک الیکٹران فیوفائٹن کو دے دیتا ہے (چارج علیحدگی) اور P680⁺ رہ جاتا ہے۔'),
      b('P680⁺ is one of the strongest biological oxidants — strong enough to pull electrons from water.', 'P680⁺ حیاتیات کے سب سے طاقتور تکسیدی اجزا میں سے ہے — اتنا طاقتور کہ پانی سے الیکٹران کھینچ لے۔'),
      b('P680⁺ is refilled by electrons from the Mn cluster via tyrosine Z.', 'P680⁺ کو مینگنیز کلسٹر سے ٹائروسین Z کے ذریعے الیکٹران ملتے ہیں اور وہ دوبارہ بھر جاتا ہے۔'),
    ],
    adv: {
      summary: b('P680* is about −0.7 V and P680⁺/P680 is above +1 V (approximate textbook values).', 'P680* تقریباً −0.7 V اور P680⁺/P680 +1 V سے اوپر ہے (تقریباً نصابی اقدار)۔'),
      facts: [
        b('Modern structures show the charge is shared over several chlorophylls, not only two; "special pair" is a useful simplification.', 'جدید ساختوں سے پتا چلتا ہے کہ چارج صرف دو نہیں بلکہ کئی کلوروفلوں میں بٹا ہوتا ہے؛ "خاص جوڑا" ایک مفید سادہ تصور ہے۔'),
        b('The gap of ≈ 1.7 V between P680* and P680⁺ is the part of the photon energy that is stored as chemical energy.', 'P680* اور P680⁺ کے درمیان ≈ 1.7 V کا فرق وہ حصہ ہے جو فوٹان کی توانائی میں سے کیمیائی توانائی کے طور پر محفوظ ہوتا ہے۔'),
      ],
    },
  }),
  node({
    id: 'L09.pheophytin', label: b('Pheophytin', 'فیوفائٹن'), kind: 'molecule', pos: P.pheo, focus: 5,
    summary: b('Chlorophyll without its magnesium ion. It is the first acceptor of the electron from P680*.', 'وہ کلوروفل جس میں میگنیشیم آیون نہیں ہوتا۔ یہ P680* کے الیکٹران کا پہلا قبول کنندہ ہے۔'),
    role: b('Receives the excited electron and starts the electron-transport chain.', 'برانگیختہ الیکٹران وصول کر کے الیکٹران ٹرانسپورٹ زنجیر شروع کرتا ہے۔'),
    facts: [
      b('Pheophytin has two H atoms in the middle of the ring where chlorophyll has Mg²⁺.', 'فیوفائٹن کے چھلے کے بیچ میں دو H ایٹم ہوتے ہیں، جہاں کلوروفل میں Mg²⁺ ہوتا ہے۔'),
      b('The electron moves from P680* to pheophytin in a few picoseconds — this is "charge separation".', 'الیکٹران چند پکوسیکنڈ میں P680* سے فیوفائٹن کو جاتا ہے — یہی "چارج علیحدگی" ہے۔'),
      b('Pheophytin then hands the electron on to the quinone Q_A and then to Q_B, which becomes plastoquinol.', 'فیوفائٹن پھر الیکٹران کوئنون Q_A کو اور اس کے بعد Q_B کو دیتا ہے، جو پلاسٹوکوئنول بن جاتا ہے۔'),
      b('Moving the electron away quickly stops it falling back to P680⁺ (which would waste the energy).', 'الیکٹران کو جلدی دور لے جانے سے وہ واپس P680⁺ میں نہیں گرتا (ورنہ توانائی ضائع ہو جاتی)۔'),
    ],
    adv: {
      summary: b('Pheo/Pheo⁻ is about −0.6 V, so the electron has plenty of energy to continue.', 'Pheo/Pheo⁻ تقریباً −0.6 V ہے، اس لیے الیکٹران کے پاس آگے بڑھنے کے لیے کافی توانائی ہے۔'),
      facts: [
        b('Forward steps take picoseconds to hundreds of picoseconds, while back-reaction is slower, so most electrons go forward.', 'آگے کے مراحل پکوسیکنڈ سے سینکڑوں پکوسیکنڈ لیتے ہیں جبکہ الٹا تعامل سست ہے، اس لیے زیادہ تر الیکٹران آگے بڑھتے ہیں۔'),
        b('Only the D1 branch of PSII carries the electron; the matching D2 branch is not used for charge separation.', 'PSII کی صرف D1 شاخ الیکٹران لے جاتی ہے؛ اس کی جوڑی D2 شاخ چارج علیحدگی کے لیے استعمال نہیں ہوتی۔'),
      ],
    },
  }),
  node({
    id: 'L09.tyrosine-z', label: b('Tyrosine Z (Yz)', 'ٹائروسین Z (Yz)'), kind: 'molecule', pos: P.yz, focus: 4.5,
    summary: b('An amino-acid side chain that carries electrons from the Mn cluster to P680⁺.', 'ایک امائنو ایسڈ کی شاخ جو مینگنیز کلسٹر سے P680⁺ تک الیکٹران پہنچاتی ہے۔'),
    role: b('A one-electron "stepping stone" between water-splitting and P680.', 'پانی کے ٹوٹنے اور P680 کے درمیان ایک الیکٹران کا "پتھر"۔'),
    facts: [
      b('It is tyrosine number 161 of the D1 protein (called Yz).', 'یہ D1 پروٹین کا 161 نمبر ٹائروسین ہے (جسے Yz کہتے ہیں)۔'),
      b('Each time P680⁺ forms, Yz gives it one electron and becomes Yz•.', 'جب بھی P680⁺ بنتا ہے، Yz اسے ایک الیکٹران دیتا ہے اور خود Yz• بن جاتا ہے۔'),
      b('Yz• then takes an electron back from the Mn cluster.', 'پھر Yz• مینگنیز کلسٹر سے الیکٹران واپس لے لیتا ہے۔'),
      b('It sits between P680 and the cluster, so the two jobs are kept apart.', 'یہ P680 اور کلسٹر کے بیچ میں ہے، اس لیے دونوں کام الگ الگ رہتے ہیں۔'),
    ],
    adv: {
      summary: b('Electron transfer from Yz to P680⁺ takes nanoseconds to microseconds and is coupled to a proton moving to a nearby histidine.', 'Yz سے P680⁺ تک الیکٹران کی منتقلی نینو سے مائیکرو سیکنڈ لیتی ہے اور پاس کے ہسٹیڈین کی طرف پروٹان کے ہٹنے سے جڑی ہوتی ہے۔'),
      facts: [b('This proton-coupled electron transfer is a key feature of how PSII avoids high-energy intermediates.', 'یہ پروٹان سے جڑی الیکٹران منتقلی ہے جس سے PSII زیادہ توانائی والے درمیانی اجزا سے بچتا ہے۔')],
    },
  }),
  node({
    id: 'L09.oec-mn-cluster', label: b('Oxygen-Evolving Complex (Mn₄CaO₅)', 'آکسیجن خارج کرنے والا مرکب (Mn₄CaO₅)'), kind: 'molecule', pos: P.oec, focus: 5, formula: 'Mn₄CaO₅', size: '≈ 1 nm',
    summary: b('A tiny metal cluster of four manganese, one calcium and five oxygen atoms. It splits water using the energy of light.', 'چار مینگنیز، ایک کیلشیم اور پانچ آکسیجن ایٹموں کا چھوٹا سا دھاتی جھرمٹ۔ یہ روشنی کی توانائی سے پانی توڑتا ہے۔'),
    role: b('Collects four electrons, one at a time, from two water molecules.', 'دو پانی کے مالیکیولوں سے چار الیکٹران، ایک ایک کر کے، جمع کرتا ہے۔'),
    facts: [
      b('It sits on the lumen side of PSII, so the H⁺ it releases go into the lumen.', 'یہ PSII کے لیومن والے رخ پر ہے، اس لیے اس کے آزاد کردہ H⁺ لیومن میں جاتے ہیں۔'),
      b('Overall reaction: 2H₂O → O₂ + 4H⁺ + 4e⁻. Four photons are needed for one O₂.', 'مجموعی تعامل: 2H₂O ← O₂ + 4H⁺ + 4e⁻۔ ایک O₂ کے لیے چار فوٹان درکار ہیں۔'),
      b('The cluster stores charge between photons; it can only release O₂ after the 4th photon.', 'کلسٹر فوٹانوں کے درمیان چارج جمع رکھتا ہے؛ O₂ صرف چوتھے فوٹان کے بعد خارج ہوتی ہے۔'),
      b('Manganese is used because it can easily change its oxidation state to hold extra positive charge.', 'مینگنیز اس لیے استعمال ہوتا ہے کہ وہ اپنی تکسیدی حالت آسانی سے بدل کر اضافی مثبت چارج سنبھال سکتا ہے۔'),
      b('The ball-and-stick drawing is simplified; the real cluster also has water ligands and nearby amino acids.', 'گیند اور ڈنڈی والی تصویر سادہ ہے؛ اصل کلسٹر کے ساتھ پانی کے ligand اور پاس کے امائنو ایسڈ بھی ہوتے ہیں۔'),
    ],
    adv: {
      summary: b('The Kok cycle: each photon advances the cluster S₀ → S₁ → S₂ → S₃ → S₄; S₄ is unstable and releases O₂, returning to S₀.', 'کوک سائیکل: ہر فوٹان کلسٹر کو S₀ ← S₁ ← S₂ ← S₃ ← S₄ تک آگے بڑھاتا ہے؛ S₄ غیر مستحکم ہے اور O₂ چھوڑ کر S₀ پر لوٹ آتا ہے۔'),
      facts: [
        b('H⁺ are released in the pattern 1 : 0 : 1 : 2 over the four steps (S₀→S₁, S₁→S₂, S₂→S₃, S₃→S₀) — 4 H⁺ per O₂.', 'چار مراحل (S₀→S₁، S₁→S₂، S₂→S₃، S₃→S₀) میں H⁺ کا اخراج 1 : 0 : 1 : 2 کے انداز میں ہوتا ہے — فی O₂ کل 4 H⁺۔'),
        b('In darkness the cluster relaxes mostly to S₁, the dark-stable state.', 'اندھیرے میں کلسٹر زیادہ تر S₁ میں آ کر ٹھہرتا ہے، جو تاریکی میں مستحکم حالت ہے۔'),
        b('Crystal structures show Mn₃CaO₄ as a distorted cubane with a fourth Mn attached; the exact O–O bond-forming step is still researched.', 'کرسٹل ساختیں Mn₃CaO₄ کو بگڑے ہوئے کیوب کی شکل میں اور چوتھے Mn کو جڑا ہوا دکھاتی ہیں؛ O–O بندھن بننے کا درست مرحلہ ابھی تحقیق میں ہے۔'),
      ],
      formula: 'S₀ → S₁ → S₂ → S₃ → (S₄) → S₀ + O₂',
    },
  }),
  node({
    id: 'L09.kok-cycle', label: b('Kok Cycle (S-states)', 'کوک سائیکل (S حالتیں)'), kind: 'process', pos: P.kokRing, focus: 5,
    summary: b('Five beads show the five charge states of the Mn cluster. Each photon moves it one bead forward.', 'پانچ دانے مینگنیز کلسٹر کی پانچ چارج حالتیں دکھاتے ہیں۔ ہر فوٹان اسے ایک دانہ آگے بڑھاتا ہے۔'),
    role: b('Explains why oxygen comes out only after four photons.', 'بتاتا ہے کہ آکسیجن صرف چار فوٹان کے بعد ہی کیوں نکلتی ہے۔'),
    facts: [
      b('S₀ to S₄ means 0 to 4 stored "oxidising equivalents" (electrons removed).', 'S₀ سے S₄ کا مطلب 0 سے 4 جمع شدہ "تکسیدی مساوی" (نکالے گئے الیکٹران) ہے۔'),
      b('Each photon at P680 removes one electron from the cluster, one step per photon.', 'P680 پر ہر فوٹان کلسٹر سے ایک الیکٹران نکالتا ہے، یعنی ہر فوٹان پر ایک قدم۔'),
      b('When the cluster reaches S₄ it quickly takes two water molecules apart and releases O₂.', 'کلسٹر S₄ تک پہنچتے ہی دو پانی کے مالیکیول توڑ کر O₂ خارج کر دیتا ہے۔'),
      b('Pierre Joliot (1969) saw O₂ flashes every fourth short light flash; Bessel Kok explained the pattern in 1970.', 'پیئر جولیو (1969) نے ہر چوتھی مختصر روشنی جھلک پر O₂ کے جھونکے دیکھے؛ بیسل کوک نے 1970 میں اس کی وضاحت کی۔'),
    ],
    adv: {
      summary: b('Misses and double hits blur the 4-flash pattern in real experiments, so O₂ yield damps out after a few flashes.', 'حقیقی تجربات میں "چوک" اور "دوہری ضربیں" 4 جھلکوں کے انداز کو دھندلا دیتی ہیں، اس لیے O₂ کی مقدار کچھ جھلکوں کے بعد مدھم پڑ جاتی ہے۔'),
      facts: [
        b('Starting from S₁ in the dark, the first O₂ maximum appears on the 3rd flash.', 'اندھیرے میں S₁ سے آغاز ہو تو O₂ کی پہلی چوٹی تیسری جھلک پر آتی ہے۔'),
        b('This model is a good description of the data, but it does not tell the chemistry of each step.', 'یہ نمونہ اعداد و شمار کو اچھی طرح بیان کرتا ہے، مگر ہر قدم کی کیمیا نہیں بتاتا۔'),
      ],
    },
  }),
  node({
    id: 'L09.water-molecule', label: b('Water Molecule', 'پانی کا مالیکیول'), kind: 'molecule', pos: P.bulkWater[0]!, focus: 4, zoomTo: 'L12', formula: 'H₂O', size: '≈ 0.1 nm bonds',
    summary: b('One oxygen atom bonded to two hydrogen atoms in a bent shape. It is the source of the electrons and the oxygen.', 'ایک آکسیجن ایٹم دو ہائیڈروجن ایٹموں سے خم دار شکل میں جڑا ہوتا ہے۔ یہی الیکٹرانوں اور آکسیجن کا منبع ہے۔'),
    role: b('The raw material that PSII splits to replace the electrons P680 loses.', 'خام مال جسے PSII توڑ کر P680 کے کھوئے ہوئے الیکٹران واپس دیتا ہے۔'),
    facts: [
      b('The H–O–H angle is 104.5° and each O–H bond is about 0.096 nm long.', 'H–O–H کا زاویہ 104.5° ہے اور ہر O–H بندھن تقریباً 0.096 nm لمبا ہے۔'),
      b('Oxygen pulls the shared electrons toward itself, so water is polar: O is slightly negative and H slightly positive.', 'آکسیجن مشترکہ الیکٹرانوں کو اپنی طرف کھینچتی ہے، اس لیے پانی قطبی ہے: O ہلکا منفی اور H ہلکا مثبت۔'),
      b('Splitting water needs a lot of energy; the strong oxidant P680⁺ and the Mn cluster make it possible.', 'پانی توڑنے کے لیے بہت توانائی چاہیے؛ طاقتور تکسیدی P680⁺ اور مینگنیز کلسٹر اسے ممکن بناتے ہیں۔'),
      b('Isotope labelling (¹⁸O) showed that the O₂ released comes from water, not from CO₂.', 'آئسوٹوپ نشان زدگی (¹⁸O) نے ثابت کیا کہ خارج ہونے والی O₂ پانی سے آتی ہے، CO₂ سے نہیں۔'),
    ],
    adv: {
      summary: b('Water oxidation: E°′(O₂/H₂O) ≈ +0.82 V at pH 7.', 'پانی کی تکسید: E°′(O₂/H₂O) ≈ +0.82 V (pH 7 پر)۔'),
      facts: [
        b('Four electrons must be removed together-in-sequence without releasing half-oxidised intermediates (such as H₂O₂ or •OH), which would damage the protein.', 'چار الیکٹران ایک ترتیب سے نکلنے چاہئیں اور آدھے تکسید شدہ درمیانی اجزا (جیسے H₂O₂ یا •OH) آزاد نہیں ہونے چاہئیں، ورنہ پروٹین کو نقصان پہنچتا ہے۔'),
      ],
    },
  }),
  node({
    id: 'L09.o2-release', label: b('Oxygen Release', 'آکسیجن کا اخراج'), kind: 'process', pos: add(P.oec, [1.0, 2.9, 1.5]), focus: 4.5, size: 'bond ≈ 0.121 nm',
    summary: b('Two oxygen atoms from water join with a double bond and leave as an O₂ molecule; four H⁺ stay in the lumen.', 'پانی کے دو آکسیجن ایٹم دوہرے بندھن سے جڑ کر O₂ مالیکیول کی شکل میں نکل جاتے ہیں؛ چار H⁺ لیومن میں رہ جاتے ہیں۔'),
    role: b('Produces the oxygen we breathe — a by-product of the light reactions.', 'ہماری سانس والی آکسیجن بناتا ہے — روشنی والے تعاملات کا ضمنی حاصل۔'),
    facts: [
      b('Watch the atoms rearrange: the hydrogen atoms leave as H⁺, and the two oxygen atoms join with an O=O double bond.', 'ایٹموں کی ترتیب بدلتی دیکھیں: ہائیڈروجن ایٹم H⁺ بن کر الگ ہوتے ہیں اور دو آکسیجن ایٹم O=O دوہرے بندھن سے جڑ جاتے ہیں۔'),
      b('The O=O bond is about 0.121 nm long, shorter than a single O–O bond.', 'O=O بندھن تقریباً 0.121 nm لمبا ہے، جو اکہرے O–O بندھن سے چھوٹا ہے۔'),
      b('The released O₂ diffuses out of the thylakoid and the cell; plants also use some for their own respiration.', 'خارج شدہ O₂ تھائلاکوئڈ اور خلیے سے باہر پھیل جاتی ہے؛ پودے کچھ اپنی تنفس میں بھی استعمال کرتے ہیں۔'),
      b('Every 4 photons at PSII release one O₂ and 4 H⁺ into the lumen (see the counters).', 'PSII پر ہر 4 فوٹان ایک O₂ اور 4 H⁺ لیومن میں خارج کرتے ہیں (شمار کنندے دیکھیں)۔'),
    ],
    formula: '2H₂O → O₂ + 4H⁺ + 4e⁻',
    adv: {
      summary: b('Oxygenic photosynthesis changed Earth: cyanobacteria began releasing O₂ more than 2 billion years ago.', 'آکسیجن پیدا کرنے والی ضیائی تالیف نے زمین بدل دی: سائنوبیکٹیریا نے 2 ارب سال سے بھی پہلے O₂ خارج کرنا شروع کی۔'),
      facts: [
        b('The drawing is a simplified path: the exact mechanism of O–O bond formation is still debated.', 'یہ سادہ راستہ دکھایا گیا ہے: O–O بندھن بننے کے درست طریقے پر ابھی بحث جاری ہے۔'),
      ],
    },
  }),
  node({
    id: 'L09.electron-flow', label: b('Electron Relay', 'الیکٹران کا سفر'), kind: 'process', pos: add(P.relay.b6f, [0.2, 3.0, 0.6]), focus: 8,
    summary: b('Electrons pass from PSII to PSI through plastoquinone, cytochrome b₆f and plastocyanin.', 'الیکٹران PSII سے PSI تک پلاسٹوکوئنون، سائٹوکروم b₆f اور پلاسٹوسائنن کے ذریعے پہنچتے ہیں۔'),
    role: b('Links the two photosystems and pumps H⁺ on the way.', 'دونوں فوٹو سسٹموں کو جوڑتا ہے اور راستے میں H⁺ پمپ کرتا ہے۔'),
    facts: [
      b('Plastoquinone (PQ) carries electrons through the membrane, cytochrome b₆f passes them on, and plastocyanin (PC, with a copper atom) carries them through the lumen.', 'پلاسٹوکوئنون (PQ) جھلی میں الیکٹران لے جاتا ہے، سائٹوکروم b₆f آگے بڑھاتا ہے اور پلاسٹوسائنن (PC، جس میں تانبے کا ایٹم ہے) لیومن میں لے جاتا ہے۔'),
      b('PSI then gets its own photon, and the electron is lifted again to a very high energy.', 'پھر PSI کو اپنا فوٹان ملتا ہے اور الیکٹران دوبارہ بہت اونچی توانائی پر پہنچ جاتا ہے۔'),
      b('P700⁺ takes the electron from PC and the excited P700* gives its electron to a chain: A₀ → A₁ → Fe–S → ferredoxin.', 'P700⁺ PC سے الیکٹران لیتا ہے اور برانگیختہ P700* اپنا الیکٹران زنجیر کو دیتا ہے: A₀ ← A₁ ← Fe–S ← فیریڈاکسن۔'),
      b('Dotted cyan line: the relay path. In reality the carriers are far apart; here the distances are shortened.', 'نقطہ دار نیلی لکیر: الیکٹران کا راستہ۔ حقیقت میں کیریئر دور دور ہوتے ہیں؛ یہاں فاصلے کم دکھائے گئے ہیں۔'),
    ],
    adv: {
      summary: b('The two photosystems work in series (Z-scheme), so one electron needs two photons to travel from water to NADPH.', 'دونوں فوٹو سسٹم سلسلہ وار کام کرتے ہیں (Z-اسکیم)، اس لیے پانی سے NADPH تک ایک الیکٹران کے سفر کو دو فوٹان درکار ہیں۔'),
      facts: [
        b('Making one O₂ (4 e⁻) and 2 NADPH therefore uses a minimum of 8 photons.', 'اس لیے ایک O₂ (4 e⁻) اور 2 NADPH بنانے کے لیے کم از کم 8 فوٹان لگتے ہیں۔'),
        b('b₆f is the slowest step in the chain; it couples electron flow to H⁺ pumping (the Q cycle).', 'b₆f زنجیر کا سب سے سست مرحلہ ہے؛ یہ الیکٹران بہاؤ کو H⁺ پمپ کرنے سے جوڑتا ہے (Q سائیکل)۔'),
      ],
    },
  }),
  node({
    id: 'L09.p700', label: b('P700 (Photosystem I centre)', 'P700 (فوٹو سسٹم I کا مرکز)'), kind: 'molecule', pos: mid(P.p700A, P.p700B), focus: 5,
    summary: b('The reaction-centre chlorophyll pair of PSI. Excited by a second photon, it gives its electron a big energy boost.', 'PSI کا تعاملی مرکز کلوروفل جوڑا۔ دوسرے فوٹان سے برانگیختہ ہو کر یہ الیکٹران کو بڑی توانائی دیتا ہے۔'),
    role: b('Lifts the electron to an energy high enough to reduce ferredoxin and NADP⁺.', 'الیکٹران کو اتنی توانائی دیتا ہے کہ وہ فیریڈاکسن اور NADP⁺ کو کم کر سکے۔'),
    facts: [
      b('"700" means it absorbs best near 700 nm (far-red).', '"700" کا مطلب ہے کہ یہ تقریباً 700 nm (دور سرخ) پر سب سے اچھا جذب کرتا ہے۔'),
      b('P700 is a pair of chlorophyll (a and a′) molecules.', 'P700 کلوروفل (a اور a′) کے دو مالیکیولوں کا جوڑا ہے۔'),
      b('P700⁺ is refilled by electrons from plastocyanin, not from water — PSI has no water-splitting complex.', 'P700⁺ کو پلاسٹوسائنن سے الیکٹران ملتے ہیں، پانی سے نہیں — PSI میں پانی توڑنے والا مرکب نہیں ہوتا۔'),
      b('The electron leaves P700* in picoseconds and reaches ferredoxin on the stroma side.', 'الیکٹران پکوسیکنڈ میں P700* سے نکل کر سٹروما کی طرف فیریڈاکسن تک پہنچتا ہے۔'),
    ],
    adv: {
      summary: b('P700* is about −1.3 V — one of the most reducing species in biology.', 'P700* تقریباً −1.3 V ہے — حیاتیات کے سب سے زیادہ تخفیفی اجزا میں سے ایک۔'),
      facts: [
        b('Cyclic electron flow returns the electron from ferredoxin to P700 via b₆f, producing ATP without NADPH (see level L08).', 'دائری الیکٹران بہاؤ میں الیکٹران فیریڈاکسن سے b₆f کے ذریعے واپس P700 کو جاتا ہے اور NADPH کے بغیر ATP بنتا ہے (L08 دیکھیں)۔'),
      ],
    },
  }),
  node({
    id: 'L09.nadph-formation', label: b('NADPH Formation', 'NADPH کی تشکیل'), kind: 'process', pos: mid(P.flavin, P.nadp), focus: 6, formula: 'NADP⁺ + 2e⁻ + H⁺ → NADPH',
    summary: b('Ferredoxin passes electrons to FNR, which gives two electrons and one H⁺ (a hydride, H⁻) to NADP⁺, making NADPH.', 'فیریڈاکسن الیکٹران FNR کو دیتا ہے، جو دو الیکٹران اور ایک H⁺ (ہائیڈرائیڈ، H⁻) NADP⁺ کو دے کر NADPH بناتا ہے۔'),
    role: b('Stores the electrons as chemical energy for the Calvin cycle.', 'الیکٹرانوں کو کیلون سائیکل کے لیے کیمیائی توانائی کی شکل میں محفوظ کرتا ہے۔'),
    facts: [
      b('It happens on the stroma side of PSI, where FNR (a flavin enzyme) sits.', 'یہ PSI کے سٹروما والے رخ پر ہوتا ہے، جہاں FNR (فلیوِن خامرہ) موجود ہے۔'),
      b('NADP⁺ + 2e⁻ + H⁺ → NADPH. The H⁺ comes from the stroma (watch the orange H⁺ arrive).', 'NADP⁺ + 2e⁻ + H⁺ ← NADPH۔ H⁺ سٹروما سے آتا ہے (نارنجی H⁺ کو آتے دیکھیں)۔'),
      b('The two electrons and the proton land together on the nicotinamide ring as a hydride (H⁻).', 'دونوں الیکٹران اور پروٹان نکوٹینامائڈ چھلے پر ہائیڈرائیڈ (H⁻) کی صورت میں اکٹھے پہنچتے ہیں۔'),
      b('Ferredoxin carries only one electron at a time, so two ferredoxins are needed per NADPH.', 'فیریڈاکسن ایک وقت میں صرف ایک الیکٹران لے جاتا ہے، اس لیے ایک NADPH کے لیے دو فیریڈاکسن درکار ہیں۔'),
      b('NADPH then leaves for the Calvin cycle, where it reduces 3-PGA to G3P.', 'پھر NADPH کیلون سائیکل میں جاتا ہے، جہاں 3-PGA کو G3P میں کم کرتا ہے۔'),
    ],
    adv: {
      summary: b('E°′(NADP⁺/NADPH) ≈ −0.32 V; ferredoxin is ≈ −0.43 V, so the electrons flow "downhill" into NADPH.', 'E°′(NADP⁺/NADPH) ≈ −0.32 V؛ فیریڈاکسن ≈ −0.43 V ہے، اس لیے الیکٹران "ڈھلان" پر NADPH میں بہتے ہیں۔'),
      facts: [
        b('FNR uses FAD; the flavin passes through a one-electron (semiquinone) state between the two ferredoxin electrons.', 'FNR میں FAD ہوتا ہے؛ دو فیریڈاکسن الیکٹرانوں کے درمیان فلیوِن ایک الیکٹران والی (سیمی کوئنون) حالت سے گزرتا ہے۔'),
        b('Light-driven NADPH production is what makes the Calvin cycle depend indirectly on light.', 'روشنی سے چلنے والی NADPH کی پیداوار ہی کیلون سائیکل کو بالواسطہ روشنی پر منحصر بناتی ہے۔'),
      ],
    },
  }),
  node({
    id: 'L09.carotenoid', label: b('Carotenoid (β-carotene)', 'کیروٹینائڈ (β-کیروٹین)'), kind: 'molecule', pos: P.caro, focus: 7, formula: 'C₄₀H₅₆', size: '≈ 3 nm long',
    summary: b('A long orange chain of alternating double bonds that protects chlorophyll from too much light.', 'باری باری دوہرے بندھنوں والی لمبی نارنجی زنجیر جو کلوروفل کو زائد روشنی سے بچاتی ہے۔'),
    role: b('Photoprotection: removes dangerous excess energy as heat.', 'ضیائی تحفظ: خطرناک زائد توانائی کو حرارت بنا کر نکال دیتا ہے۔'),
    facts: [
      b('In strong light chlorophyll can get stuck in a long-lived "triplet" state that makes harmful singlet oxygen.', 'تیز روشنی میں کلوروفل ایک طویل عمر "ٹرپلٹ" حالت میں پھنس سکتا ہے جو نقصان دہ سنگلٹ آکسیجن بناتی ہے۔'),
      b('A carotenoid next to the chlorophyll takes that energy over and releases it harmlessly as heat.', 'کلوروفل کے پاس موجود کیروٹینائڈ وہ توانائی لے کر بے ضرر طریقے سے حرارت بنا دیتا ہے۔'),
      b('Carotenoids also absorb blue-green light (≈ 400–500 nm) and pass it to chlorophyll.', 'کیروٹینائڈ نیلی-سبز روشنی (≈ 400–500 nm) بھی جذب کر کے کلوروفل کو دیتے ہیں۔'),
      b('They give carrots and autumn leaves their orange colour; in autumn they remain visible after chlorophyll breaks down.', 'یہ گاجر اور خزاں کے پتوں کو نارنجی رنگ دیتے ہیں؛ خزاں میں کلوروفل ٹوٹنے کے بعد یہ نظر آنے لگتے ہیں۔'),
    ],
    adv: {
      summary: b('Two mechanisms: triplet quenching (³Chl* → heat) and, in the antenna, non-photochemical quenching using the xanthophyll cycle (violaxanthin ⇄ zeaxanthin).', 'دو طریقے: ٹرپلٹ بجھانا (³Chl* ← حرارت) اور اینٹینا میں زینتھوفل سائیکل (وائلاگزینتھن ⇄ زییگزینتھن) والا غیر ضیائی کیمیائی بجھاؤ (NPQ)۔'),
      facts: [
        b('A carotenoid triplet lies lower in energy than the energy needed to make singlet oxygen, so the transfer is allowed and the carotenoid does not make ¹O₂.', 'کیروٹینائڈ کی ٹرپلٹ حالت سنگلٹ آکسیجن بنانے کی درکار توانائی سے نیچی ہوتی ہے، اس لیے منتقلی ممکن ہے اور کیروٹینائڈ ¹O₂ نہیں بناتا۔'),
        b('The scene shows a quenching event at intervals of bright light; it is an illustration, not a timed measurement.', 'منظر میں تیز روشنی پر وقفے وقفے سے ایک بجھاؤ کا واقعہ دکھایا گیا ہے؛ یہ مثال ہے، ناپا ہوا وقت نہیں۔'),
      ],
    },
  }),
];

const q = (
  n: number, depth: 'basic' | 'advanced', nodeId: string, question: Bi, options: [Bi, Bi, Bi, Bi], correct: 0 | 1 | 2 | 3, explanation: Bi, boardStyle = false,
): QuizItem => ({ id: `L09-q${n}`, levelId: 'L09', question, options, correct, explanation, depth, nodeId, boardStyle });

export const quiz: QuizItem[] = [
  q(1, 'basic', 'L09.chlorophyll-a', b('Which metal ion sits at the centre of a chlorophyll molecule?', 'کلوروفل کے مالیکیول کے مرکز میں کون سا دھاتی آیون ہوتا ہے؟'),
    [b('Iron (Fe)', 'لوہا (Fe)'), b('Magnesium (Mg)', 'میگنیشیم (Mg)'), b('Calcium (Ca)', 'کیلشیم (Ca)'), b('Copper (Cu)', 'تانبا (Cu)')], 1,
    b('Chlorophyll has one Mg²⁺ ion held by four nitrogen atoms of the ring.', 'کلوروفل میں ایک Mg²⁺ آیون چھلے کے چار نائٹروجن ایٹموں میں تھما ہوتا ہے۔'), true),
  q(2, 'basic', 'L09.absorption-spectrum', b('Why do leaves look green?', 'پتے سبز کیوں نظر آتے ہیں؟'),
    [b('They absorb green light most', 'وہ سبز روشنی سب سے زیادہ جذب کرتے ہیں'), b('They reflect green light more than red and blue', 'وہ سبز روشنی کو سرخ اور نیلی سے زیادہ منعکس کرتے ہیں'), b('They make green light', 'وہ سبز روشنی بناتے ہیں'), b('Water in the leaf is green', 'پتے کا پانی سبز ہوتا ہے')], 1,
    b('Chlorophylls absorb mostly blue and red; green is absorbed least and is reflected.', 'کلوروفل زیادہ تر نیلی اور سرخ جذب کرتے ہیں؛ سبز سب سے کم جذب ہوتی ہے اور منعکس ہو جاتی ہے۔'), true),
  q(3, 'basic', 'L09.water-molecule', b('What is the shape of a water molecule?', 'پانی کے مالیکیول کی شکل کیسی ہے؟'),
    [b('Straight line', 'سیدھی لکیر'), b('Bent, H–O–H ≈ 104.5°', 'خم دار، H–O–H ≈ 104.5°'), b('Triangle with 60° angles', '60° زاویوں والا تکون'), b('Ring', 'چھلا')], 1,
    b('Two lone pairs on oxygen push the H atoms together to about 104.5°.', 'آکسیجن پر دو آزاد جوڑے H ایٹموں کو دھکیل کر تقریباً 104.5° پر لے آتے ہیں۔'), true),
  q(4, 'basic', 'L09.o2-release', b('Where does the O₂ released in photosynthesis come from?', 'ضیائی تالیف میں خارج ہونے والی O₂ کہاں سے آتی ہے؟'),
    [b('CO₂', 'CO₂'), b('Water', 'پانی'), b('Glucose', 'گلوکوز'), b('Chlorophyll', 'کلوروفل')], 1,
    b('Water is split in PSII: 2H₂O → O₂ + 4H⁺ + 4e⁻.', 'PSII میں پانی ٹوٹتا ہے: 2H₂O ← O₂ + 4H⁺ + 4e⁻۔')),
  q(5, 'basic', 'L09.nadph-formation', b('What does NADP⁺ become after it receives two electrons and an H⁺?', 'دو الیکٹران اور ایک H⁺ ملنے پر NADP⁺ کیا بنتا ہے؟'),
    [b('ATP', 'ATP'), b('NADPH', 'NADPH'), b('ADP', 'ADP'), b('Glucose', 'گلوکوز')], 1,
    b('NADP⁺ + 2e⁻ + H⁺ → NADPH, catalysed by FNR.', 'NADP⁺ + 2e⁻ + H⁺ ← NADPH، جسے FNR تیز کرتا ہے۔')),
  q(6, 'basic', 'L09.carotenoid', b('What is the main job of carotenoids that protects chlorophyll?', 'کلوروفل کو بچانے والا کیروٹینائڈ کا بنیادی کام کیا ہے؟'),
    [b('They make water', 'یہ پانی بناتے ہیں'), b('They remove excess light energy as heat', 'یہ زائد روشنی کی توانائی کو حرارت بنا کر نکال دیتے ہیں'), b('They make ATP', 'یہ ATP بناتے ہیں'), b('They absorb green light only', 'یہ صرف سبز روشنی جذب کرتے ہیں')], 1,
    b('Carotenoids quench dangerous excited chlorophyll states and release the energy as heat.', 'کیروٹینائڈ خطرناک برانگیختہ کلوروفل حالتوں کو بجھا کر توانائی حرارت کی شکل میں خارج کر دیتے ہیں۔')),
  q(7, 'advanced', 'L09.oec-mn-cluster', b('In the Kok cycle, after which photon is O₂ released (starting from S₀)?', 'کوک سائیکل میں (S₀ سے شروع کر کے) کتنے فوٹان کے بعد O₂ خارج ہوتی ہے؟'),
    [b('1st', 'پہلے'), b('2nd', 'دوسرے'), b('3rd', 'تیسرے'), b('4th', 'چوتھے')], 3,
    b('S₀ → S₁ → S₂ → S₃ → S₄ takes four photons; S₄ then releases O₂ and returns to S₀.', 'S₀ ← S₁ ← S₂ ← S₃ ← S₄ میں چار فوٹان لگتے ہیں؛ پھر S₄ O₂ چھوڑ کر S₀ پر آ جاتا ہے۔')),
  q(8, 'advanced', 'L09.oec-mn-cluster', b('Which composition describes the oxygen-evolving complex?', 'آکسیجن خارج کرنے والے مرکب کی ترکیب کون سی ہے؟'),
    [b('Mn₄CaO₅', 'Mn₄CaO₅'), b('Fe₄S₄', 'Fe₄S₄'), b('Mg₄CaO₅', 'Mg₄CaO₅'), b('Cu₂Mn₃O₄', 'Cu₂Mn₃O₄')], 0,
    b('It is a cluster of four Mn, one Ca and five O atoms. Fe₄S₄ is a ferredoxin-type cluster in PSI.', 'یہ چار Mn، ایک Ca اور پانچ O ایٹموں کا جھرمٹ ہے۔ Fe₄S₄ PSI میں فیریڈاکسن قسم کا کلسٹر ہے۔')),
  q(9, 'advanced', 'L09.photon-absorption', b('Approximately how much energy does a 680 nm photon carry (E ≈ 1240/λ eV)?', 'تقریباً 680 nm کے فوٹان میں کتنی توانائی ہوتی ہے (E ≈ 1240/λ eV)؟'),
    [b('≈ 0.5 eV', '≈ 0.5 eV'), b('≈ 1.8 eV', '≈ 1.8 eV'), b('≈ 4.6 eV', '≈ 4.6 eV'), b('≈ 12 eV', '≈ 12 eV')], 1,
    b('1240 / 680 ≈ 1.8 eV. A 430 nm photon has ≈ 2.9 eV.', '1240 / 680 ≈ 1.8 eV۔ 430 nm کے فوٹان میں ≈ 2.9 eV ہوتی ہے۔')),
  q(10, 'advanced', 'L09.p680', b('P680⁺ is refilled by electrons that come ultimately from…', 'P680⁺ کو آخرکار الیکٹران کہاں سے ملتے ہیں؟'),
    [b('Plastocyanin', 'پلاسٹوسائنن'), b('Water, via the Mn cluster and tyrosine Z', 'پانی سے، مینگنیز کلسٹر اور ٹائروسین Z کے ذریعے'), b('NADPH', 'NADPH'), b('Ferredoxin', 'فیریڈاکسن')], 1,
    b('Water → Mn cluster → Yz → P680⁺. Plastocyanin refills P700⁺ instead.', 'پانی ← مینگنیز کلسٹر ← Yz ← P680⁺۔ پلاسٹوسائنن اس کے بجائے P700⁺ کو بھرتا ہے۔')),
  q(11, 'advanced', 'L09.nadph-formation', b('How many photons are needed at minimum for one NADPH (two electrons) from water?', 'پانی سے ایک NADPH (دو الیکٹران) کے لیے کم از کم کتنے فوٹان درکار ہیں؟'),
    [b('2', '2'), b('4', '4'), b('8', '8'), b('1', '1')], 1,
    b('Each electron needs two photons (one at PSII, one at PSI), so 2 electrons → 4 photons.', 'ہر الیکٹران کو دو فوٹان چاہئیں (ایک PSII پر، ایک PSI پر)، اس لیے 2 الیکٹران ← 4 فوٹان۔')),
  q(12, 'advanced', 'L09.carotenoid', b('Why can a carotenoid safely quench triplet chlorophyll?', 'کیروٹینائڈ ٹرپلٹ کلوروفل کو محفوظ طریقے سے کیوں بجھا سکتا ہے؟'),
    [b('Its triplet state is lower in energy than that needed to make singlet oxygen', 'اس کی ٹرپلٹ حالت سنگلٹ آکسیجن بنانے کی درکار توانائی سے نیچی ہوتی ہے'), b('It contains magnesium', 'اس میں میگنیشیم ہوتا ہے'), b('It absorbs only green light', 'یہ صرف سبز روشنی جذب کرتا ہے'), b('It makes oxygen', 'یہ آکسیجن بناتا ہے')], 0,
    b('Energy flows downhill from ³Chl* to the carotenoid triplet, which decays to heat without forming ¹O₂.', 'توانائی ³Chl* سے کیروٹینائڈ ٹرپلٹ کی طرف ڈھلان پر بہتی ہے، جو ¹O₂ بنائے بغیر حرارت بن کر ختم ہو جاتی ہے۔')),
];
