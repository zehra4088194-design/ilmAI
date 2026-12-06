import type { Bi, LevelMeta, NodeDef, NodeKind, QuizItem, Vec3, LevelId } from '../../core/types';

/** PURE DATA — no React / three / DOM imports. Verified under Node by scripts/verify-contract.ts */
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
  id: 'L01', order: 1,
  title: b('Sun to Earth', 'سورج سے زمین تک'),
  tagline: b("Light's 8-minute journey", 'روشنی کا 8 منٹ کا سفر'),
  scaleLog10m: 11.2, scaleLabel: '≈ 150 million km',
  theme: { sky: '#02030a', fog: '#02030a', accent: '#fbbf24' },
  labelTargets: ['L01.sun', 'L01.photon-stream', 'L01.atmosphere', 'L01.earth-surface', 'L01.day-night-line', 'L01.gas-exchange', 'L01.ozone-layer'],
};

export const nodes: NodeDef[] = [
  mk({
    id: 'L01.sun', kind: 'environment', position: [-3.3, -0.1, 2.4], focusDistance: 7,
    label: b('Sun', 'سورج'),
    summary: b('The Sun is a star whose nuclear fusion releases the light energy that powers photosynthesis.', 'سورج ایک ستارہ ہے جس میں نیوکلیائی انضمام سے روشنی کی توانائی خارج ہوتی ہے، اور یہی ضیائی تالیف کو چلاتی ہے۔'),
    role: b('The source of ALL the energy captured in photosynthesis.', 'ضیائی تالیف میں استعمال ہونے والی تمام توانائی کا منبع۔'),
    facts: [
      b('Inside the Sun, hydrogen nuclei fuse into helium (nuclear fusion) and release enormous energy.', 'سورج کے اندر ہائیڈروجن کے مرکزے آپس میں مل کر ہیلیم بناتے ہیں (نیوکلیائی انضمام) اور بے پناہ توانائی خارج ہوتی ہے۔'),
      b('Its visible surface (photosphere) is about 5,500 °C.', 'اس کی نظر آنے والی سطح (فوٹوسفیئر) کا درجۂ حرارت تقریباً 5,500 ڈگری سینٹی گریڈ ہے۔'),
      b('Sunlight is white light: a mixture of all colours from violet to red.', 'سورج کی روشنی سفید ہوتی ہے، جو بنفشی سے سرخ تک تمام رنگوں کا مجموعہ ہے۔'),
      b('The Sun is about 109 times wider than Earth, so it is NOT drawn to scale here.', 'سورج کا قطر زمین سے تقریباً 109 گنا زیادہ ہے، اس لیے یہاں اسے پیمانے کے مطابق نہیں دکھایا گیا۔'),
      b('Only a tiny part of the Sun’s output reaches Earth, yet it is enough to feed almost all life.', 'سورج کی توانائی کا بہت چھوٹا حصہ زمین تک پہنچتا ہے، پھر بھی یہ تقریباً تمام جان داروں کی غذا کے لیے کافی ہے۔'),
    ],
    formula: '4 ¹H → ⁴He + energy', sizeLabel: '≈ 1.39 million km wide', tags: ['Light source', 'Energy'],
    adv: {
      summary: b('Fusion in the core (≈ 15 million K) makes photons that take thousands of years to reach the surface; the surface emits a near black-body spectrum peaking in visible light.', 'مرکز (تقریباً 1.5 کروڑ کیلون) میں انضمام سے فوٹان بنتے ہیں جنہیں سطح تک پہنچنے میں ہزاروں سال لگتے ہیں؛ سطح تقریباً بلیک باڈی طیف خارج کرتی ہے جس کی چوٹی مرئی روشنی میں ہے۔'),
      facts: [
        b('Spectrum peaks near 500 nm (Wien’s law), which overlaps the wavelengths chlorophyll absorbs (≈ 430–450 nm and 640–680 nm).', 'طیف کی چوٹی تقریباً 500 نینومیٹر پر ہے (ونز قانون)، جو کلوروفل کے جذب کردہ طول موج (≈ 430–450 اور 640–680 nm) سے ملتی ہے۔'),
        b('Solar constant above the atmosphere ≈ 1361 W m⁻².', 'ماحول سے اوپر شمسی مستقل تقریباً 1361 واٹ فی مربع میٹر ہے۔'),
      ],
      formula: 'λmax = b / T  (b ≈ 2.9 × 10⁻³ m·K)',
    },
  }),
  mk({
    id: 'L01.photon-stream', kind: 'process', position: [-0.1, -0.1, 0.7], focusDistance: 6,
    label: b('Photon Stream', 'فوٹان کی دھار'),
    summary: b('Light travels from the Sun to Earth as packets of energy called photons, taking about 8 minutes 20 seconds.', 'روشنی توانائی کے پیکٹوں یعنی فوٹان کی صورت میں سورج سے زمین تک سفر کرتی ہے اور اسے تقریباً 8 منٹ 20 سیکنڈ لگتے ہیں۔'),
    role: b('Delivers the light energy that chlorophyll will absorb.', 'وہ روشنی کی توانائی پہنچاتی ہے جسے کلوروفل جذب کرتا ہے۔'),
    facts: [
      b('Distance ≈ 150 million km; speed of light ≈ 300,000 km/s → travel time ≈ 8 min 20 s.', 'فاصلہ ≈ 15 کروڑ کلومیٹر اور روشنی کی رفتار ≈ 3 لاکھ کلومیٹر فی سیکنڈ، لہٰذا سفر کا وقت ≈ 8 منٹ 20 سیکنڈ۔'),
      b('Light behaves as a wave and as particles (photons); each photon carries a fixed amount of energy.', 'روشنی لہر کی طرح بھی برتاؤ کرتی ہے اور ذرات (فوٹان) کی طرح بھی؛ ہر فوٹان میں توانائی کی مخصوص مقدار ہوتی ہے۔'),
      b('Blue photons carry more energy than red photons.', 'نیلے فوٹان میں سرخ فوٹان سے زیادہ توانائی ہوتی ہے۔'),
      b('In this model the distance is compressed and photon dots are drawn far larger and fewer than reality.', 'اس ماڈل میں فاصلہ سکیڑا گیا ہے اور فوٹان کے نقطے حقیقت سے بہت بڑے اور کم دکھائے گئے ہیں۔'),
    ],
    formula: 't = d / c = 1.5 × 10¹¹ m ÷ 3 × 10⁸ m/s ≈ 500 s', sizeLabel: '≈ 150 million km path', tags: ['Light', 'Photon'],
    adv: {
      summary: b('Photon energy is inversely proportional to wavelength; only photons of ≈ 400–700 nm (PAR) drive photosynthesis.', 'فوٹان کی توانائی طول موج کے الٹ متناسب ہوتی ہے؛ صرف تقریباً 400–700 nm کے فوٹان (PAR) ضیائی تالیف چلاتے ہیں۔'),
      facts: [
        b('E = hc/λ: a 680 nm red photon ≈ 1.8 eV, a 450 nm blue photon ≈ 2.8 eV.', 'E = hc/λ: 680 nm کے سرخ فوٹان کی توانائی ≈ 1.8 eV اور 450 nm کے نیلے فوٹان کی ≈ 2.8 eV ہوتی ہے۔'),
        b('Photosynthetically Active Radiation (PAR) is about 45 % of incoming solar energy.', 'ضیائی تالیف کے لیے فعال تابکاری (PAR) آنے والی شمسی توانائی کا تقریباً 45 فیصد ہے۔'),
      ],
      formula: 'E = h c / λ',
    },
  }),
  mk({
    id: 'L01.atmosphere', kind: 'environment', position: [4.7, 1.8, -0.7], focusDistance: 6,
    label: b('Atmosphere', 'فضا (ماحول)'),
    summary: b('A thin gas layer around Earth; it holds the CO₂ plants need and the O₂ that photosynthesis added over billions of years.', 'زمین کے گرد گیسوں کی پتلی تہ؛ اس میں وہ CO₂ ہے جو پودوں کو چاہیے اور وہ O₂ ہے جو اربوں سال میں ضیائی تالیف نے شامل کی۔'),
    role: b('Supplies CO₂ for photosynthesis, receives O₂, and filters the incoming light.', 'ضیائی تالیف کے لیے CO₂ فراہم کرتا ہے، O₂ وصول کرتا ہے اور آنے والی روشنی کو چھانتا ہے۔'),
    facts: [
      b('Air is about 78 % nitrogen, 21 % oxygen and only ≈ 0.04 % carbon dioxide.', 'ہوا میں تقریباً 78 فیصد نائٹروجن، 21 فیصد آکسیجن اور صرف ≈ 0.04 فیصد کاربن ڈائی آکسائیڈ ہوتی ہے۔'),
      b('The oxygen in our air came mainly from photosynthesis by early cyanobacteria, algae and plants.', 'ہماری ہوا کی آکسیجن بنیادی طور پر ابتدائی سائنو بیکٹیریا، الجی اور پودوں کی ضیائی تالیف سے آئی۔'),
      b('Blue light is scattered most, which is why the sky looks blue.', 'نیلی روشنی سب سے زیادہ بکھرتی ہے، اسی لیے آسمان نیلا نظر آتا ہے۔'),
      b('Here the atmosphere is drawn far thicker than reality so you can see it.', 'یہاں فضا کو حقیقت سے کہیں زیادہ موٹا دکھایا گیا ہے تاکہ نظر آ سکے۔'),
    ],
    formula: 'CO₂ ≈ 0.04 %   O₂ ≈ 21 %', sizeLabel: 'most air within ≈ 10 km of the surface', tags: ['CO₂', 'O₂', 'Atmosphere'],
    adv: {
      summary: b('Atmospheric CO₂ is ≈ 420 ppm today and is the main carbon source for land plants; it is also a limiting factor for C₃ photosynthesis.', 'آج فضا میں CO₂ ≈ 420 ppm ہے اور خشکی کے پودوں کے لیے کاربن کا بنیادی ذریعہ ہے؛ C₃ ضیائی تالیف کے لیے یہ محدود کنندہ عامل بھی ہے۔'),
      facts: [
        b('The Great Oxidation Event (~2.4 billion years ago) followed the rise of oxygenic photosynthesis in cyanobacteria.', 'عظیم آکسیڈیشن واقعہ (تقریباً 2.4 ارب سال پہلے) سائنو بیکٹیریا میں آکسیجن بنانے والی ضیائی تالیف کے آغاز کے بعد پیش آیا۔'),
        b('Rayleigh scattering ∝ 1/λ⁴, so short wavelengths scatter much more than long ones.', 'ریلے بکھراؤ ∝ 1/λ⁴ ہوتا ہے، اس لیے چھوٹے طول موج لمبے طول موج سے کہیں زیادہ بکھرتے ہیں۔'),
      ],
    },
  }),
  mk({
    id: 'L01.earth-surface', kind: 'environment', position: [1.52, -0.1, -0.16], zoomTo: 'L02', focusDistance: 5.5,
    label: b('Earth Surface (green land)', 'زمین کی سطح (سبز خشکی)'),
    summary: b('Green land where plants grow. This highlighted patch is the doorway into an ecosystem — double-tap to zoom in.', 'سبز خشکی جہاں پودے اگتے ہیں۔ یہ نمایاں ٹکڑا ماحولیاتی نظام کا دروازہ ہے — اندر جانے کے لیے دو بار ٹیپ کریں۔'),
    role: b('Where producers (plants) capture sunlight and turn it into food.', 'یہاں پیدا کنندہ (پودے) سورج کی روشنی پکڑ کر غذا بناتے ہیں۔'),
    facts: [
      b('Plants on land and algae/phytoplankton in the oceans both perform photosynthesis.', 'خشکی کے پودے اور سمندروں کی الجی/فائٹو پلانکٹن دونوں ضیائی تالیف کرتے ہیں۔'),
      b('Only a small fraction of the sunlight that reaches the ground is captured by photosynthesis (about 1–2 % in typical plants).', 'زمین تک پہنچنے والی دھوپ کا بہت تھوڑا حصہ ضیائی تالیف میں استعمال ہوتا ہے (عام پودوں میں تقریباً 1–2 فیصد)۔'),
      b('Photosynthesis is the starting point of almost every food chain.', 'ضیائی تالیف تقریباً ہر غذائی زنجیر کا نقطۂ آغاز ہے۔'),
      b('The patch is enlarged and marked so you can find it; real forests are not this bright.', 'یہ ٹکڑا بڑا کر کے نشان زد کیا گیا ہے تاکہ آپ اسے ڈھونڈ سکیں؛ حقیقی جنگل اتنے روشن نہیں ہوتے۔'),
    ],
    sizeLabel: 'zoom target ≈ 1 km', tags: ['Producers', 'Ecosystem'],
    adv: {
      summary: b('Global primary production is roughly half terrestrial, half marine; solar-to-biomass efficiency is low because of unusable wavelengths, reflection, heat loss and respiration.', 'عالمی بنیادی پیداوار تقریباً آدھی خشکی اور آدھی سمندر میں ہوتی ہے؛ ناقابلِ استعمال طول موج، انعکاس، حرارت کے ضیاع اور تنفس کی وجہ سے شمسی توانائی سے حیاتی کمیت بننے کی کارکردگی کم رہتی ہے۔'),
      facts: [
        b('Maximum theoretical efficiency of C₃ photosynthesis ≈ 4.6 %, C₄ ≈ 6 %; field crops usually reach about 1–2 %.', 'C₃ ضیائی تالیف کی زیادہ سے زیادہ نظریاتی کارکردگی ≈ 4.6 فیصد اور C₄ کی ≈ 6 فیصد ہے؛ کھیتوں میں فصلیں عموماً 1–2 فیصد تک پہنچتی ہیں۔'),
      ],
    },
  }),
  mk({
    id: 'L01.day-night-line', kind: 'signal', position: [3.9, 0.27, 0.5], focusDistance: 5.5,
    label: b('Day–Night Line (terminator)', 'دن رات کی حدِ فاصل'),
    summary: b('The boundary between the lit day side and the dark night side. Earth’s rotation (24 h) moves every place across it.', 'روشن دن والے حصے اور تاریک رات والے حصے کی درمیانی سرحد۔ زمین کی گردش (24 گھنٹے) ہر مقام کو اس سے گزارتی ہے۔'),
    role: b('Sets when photosynthesis can run: on the day side by light, and when it is dark only respiration continues.', 'یہ طے کرتی ہے کہ ضیائی تالیف کب ہو سکتی ہے: دن کی طرف روشنی سے، اور اندھیرے میں صرف تنفس جاری رہتا ہے۔'),
    facts: [
      b('Earth rotates once in about 24 hours, so each place has day and night.', 'زمین تقریباً 24 گھنٹوں میں ایک چکر مکمل کرتی ہے، اس لیے ہر مقام پر دن اور رات ہوتے ہیں۔'),
      b('Plants photosynthesise in daylight but respire (mitochondria) day and night.', 'پودے دن کی روشنی میں ضیائی تالیف کرتے ہیں لیکن تنفس (مائٹوکانڈریا) دن رات جاری رہتا ہے۔'),
      b('Stomata mostly open in the morning light and close at night in most plants (not in CAM plants).', 'زیادہ تر پودوں میں روزنے صبح کی روشنی میں کھلتے اور رات کو بند ہوتے ہیں (CAM پودوں میں ایسا نہیں)۔'),
      b('Use the “time of day” control to move this line; it follows the simulation.', '“دن کا وقت” کنٹرول سے اس لکیر کو حرکت دیں؛ یہ سمیولیشن کے مطابق چلتی ہے۔'),
    ],
    sizeLabel: 'planet-wide', tags: ['Day/night', 'Respiration'],
    adv: {
      summary: b('Day length and light intensity drive light-regulated Calvin-cycle enzymes and stomatal opening; the CAM pathway reverses the stomatal rhythm.', 'دن کی لمبائی اور روشنی کی شدت روشنی سے منضبط کیلون سائیکل کے خامروں اور روزنوں کے کھلنے کو چلاتی ہے؛ CAM راستہ روزنوں کی تال الٹ دیتا ہے۔'),
      facts: [
        b('Net CO₂ uptake becomes zero at the light compensation point, where photosynthesis equals respiration.', 'روشنی کے تلافی نقطے پر ضیائی تالیف اور تنفس برابر ہو جاتے ہیں، اس لیے خالص CO₂ جذب صفر ہو جاتا ہے۔'),
      ],
    },
  }),
  mk({
    id: 'L01.gas-exchange', kind: 'process', position: [0.85, -0.1, 0.2], focusDistance: 5.5,
    label: b('CO₂ / O₂ Exchange', 'CO₂ / O₂ کا تبادلہ'),
    summary: b('Plants take CO₂ in from the air and give O₂ back. The arrows show the exchange (not to scale).', 'پودے ہوا سے CO₂ لیتے ہیں اور O₂ واپس دیتے ہیں۔ تیر اس تبادلے کو دکھاتے ہیں (پیمانے کے مطابق نہیں)۔'),
    role: b('Links the plants on the ground to the whole atmosphere.', 'زمین کے پودوں کو پوری فضا سے جوڑتا ہے۔'),
    facts: [
      b('6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂', '6CO₂ + 6H₂O + روشنی → C₆H₁₂O₆ + 6O₂'),
      b('The O₂ released comes from splitting water, not from CO₂.', 'خارج ہونے والی O₂ پانی کے ٹوٹنے سے آتی ہے، CO₂ سے نہیں۔'),
      b('Burning fuel and respiration put CO₂ back into the air, so the carbon cycles.', 'ایندھن جلانے اور تنفس سے CO₂ واپس ہوا میں آتی ہے، یوں کاربن کا چکر چلتا ہے۔'),
    ],
    formula: '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂', tags: ['Gas exchange', 'Carbon cycle'],
    adv: {
      summary: b('Land plants exchange gas through stomata; the O₂ is a by-product of PSII water splitting (2H₂O → O₂ + 4H⁺ + 4e⁻).', 'خشکی کے پودے روزنوں سے گیس کا تبادلہ کرتے ہیں؛ O₂ PSII میں پانی کے ٹوٹنے (2H₂O → O₂ + 4H⁺ + 4e⁻) کا ضمنی حاصل ہے۔'),
      facts: [b('¹⁸O-labelled water gives labelled O₂; labelled CO₂ does not — proof of the source of oxygen.', '¹⁸O والے پانی سے نشان زد O₂ ملتی ہے جبکہ نشان زد CO₂ سے نہیں — یہ آکسیجن کے منبع کا ثبوت ہے۔')],
      formula: '2H₂O → O₂ + 4H⁺ + 4e⁻',
    },
  }),
  mk({
    id: 'L01.ozone-layer', kind: 'environment', position: [3.6, 2.4, -0.7], focusDistance: 5.5,
    label: b('Ozone Layer', 'اوزون کی تہ'),
    summary: b('A high layer of ozone (O₃) that absorbs most harmful ultraviolet (UV) rays before they reach plants and animals.', 'اوزون (O₃) کی بلند تہ جو نقصان دہ بالائے بنفشی (UV) شعاعوں کا بڑا حصہ زمین تک پہنچنے سے پہلے جذب کر لیتی ہے۔'),
    role: b('Protects leaf tissue and DNA from UV damage so photosynthesis can continue.', 'پتوں کے بافتوں اور DNA کو UV نقصان سے بچاتی ہے تاکہ ضیائی تالیف جاری رہے۔'),
    facts: [
      b('It sits in the stratosphere, roughly 15–35 km above the ground.', 'یہ اسٹریٹو سفیئر میں زمین سے تقریباً 15 تا 35 کلومیٹر اوپر ہوتی ہے۔'),
      b('The ozone layer was built up by oxygen released by photosynthesis.', 'اوزون کی تہ اس آکسیجن سے بنی جو ضیائی تالیف نے خارج کی۔'),
      b('Visible light passes through; UV-C is blocked and most UV-B is absorbed.', 'مرئی روشنی گزر جاتی ہے؛ UV-C روک لی جاتی ہے اور UV-B کا بڑا حصہ جذب ہو جاتا ہے۔'),
    ],
    formula: '3O₂ ⇌ 2O₃ (with UV)', tags: ['Ozone', 'UV'],
    adv: {
      summary: b('O₂ is split by UV-C into atoms that combine with O₂ to make O₃; O₃ in turn absorbs UV-B (≈ 280–315 nm).', 'UV-C سے O₂ ایٹموں میں ٹوٹتی ہے جو O₂ سے مل کر O₃ بناتے ہیں؛ پھر O₃ خود UV-B (≈ 280–315 nm) جذب کرتی ہے۔'),
      facts: [b('Chlorofluorocarbons (CFCs) deplete ozone; the Montreal Protocol (1987) phased them out.', 'کلوروفلوروکاربنز (CFCs) اوزون کو گھٹاتے ہیں؛ مونٹریال پروٹوکول (1987) نے انہیں مرحلہ وار ختم کیا۔')],
      formula: 'O₂ + UV → 2O;  O + O₂ → O₃',
    },
  }),
];

const q = (n: number, depth: 'basic' | 'advanced', question: Bi, options: [Bi, Bi, Bi, Bi], correct: 0 | 1 | 2 | 3, explanation: Bi, nodeId?: string, boardStyle = false): QuizItem => ({
  id: `L01-q${n}`, levelId: 'L01', depth, question, options, correct, explanation, nodeId, boardStyle,
});

export const quiz: QuizItem[] = [
  q(1, 'basic', b('What is the ultimate source of energy for photosynthesis?', 'ضیائی تالیف کے لیے توانائی کا بنیادی منبع کیا ہے؟'),
    [b('The Sun', 'سورج'), b('The Moon', 'چاند'), b('Soil minerals', 'مٹی کے معدنیات'), b('Wind', 'ہوا')], 0,
    b('Plants capture light energy from the Sun and store it in chemical bonds.', 'پودے سورج کی روشنی کی توانائی پکڑ کر کیمیائی بندھنوں میں ذخیرہ کرتے ہیں۔'), 'L01.sun', true),
  q(2, 'basic', b('Sunlight takes about how long to reach Earth?', 'سورج کی روشنی زمین تک تقریباً کتنے وقت میں پہنچتی ہے؟'),
    [b('8 seconds', '8 سیکنڈ'), b('8 minutes 20 seconds', '8 منٹ 20 سیکنڈ'), b('8 hours', '8 گھنٹے'), b('8 days', '8 دن')], 1,
    b('150 million km ÷ 300,000 km/s ≈ 500 s ≈ 8 min 20 s.', '15 کروڑ کلومیٹر ÷ 3 لاکھ کلومیٹر فی سیکنڈ ≈ 500 سیکنڈ ≈ 8 منٹ 20 سیکنڈ۔'), 'L01.photon-stream', true),
  q(3, 'basic', b('Which gas do plants take in from the air for photosynthesis?', 'پودے ضیائی تالیف کے لیے ہوا سے کون سی گیس لیتے ہیں؟'),
    [b('Oxygen', 'آکسیجن'), b('Nitrogen', 'نائٹروجن'), b('Carbon dioxide', 'کاربن ڈائی آکسائیڈ'), b('Hydrogen', 'ہائیڈروجن')], 2,
    b('CO₂ is the carbon source used to build glucose.', 'CO₂ وہ کاربن کا ذریعہ ہے جس سے گلوکوز بنتا ہے۔'), 'L01.gas-exchange', true),
  q(4, 'basic', b('Approximately what percentage of air is carbon dioxide?', 'ہوا میں کاربن ڈائی آکسائیڈ کا تقریباً کتنا فیصد حصہ ہے؟'),
    [b('0.04 %', '0.04 فیصد'), b('4 %', '4 فیصد'), b('21 %', '21 فیصد'), b('78 %', '78 فیصد')], 0,
    b('CO₂ is only about 0.04 % (≈ 420 ppm) of air; 21 % is oxygen and 78 % nitrogen.', 'CO₂ ہوا کا صرف تقریباً 0.04 فیصد (≈ 420 ppm) ہے؛ 21 فیصد آکسیجن اور 78 فیصد نائٹروجن ہے۔'), 'L01.atmosphere', true),
  q(5, 'basic', b('Most of the oxygen in the atmosphere was produced by…', 'فضا کی زیادہ تر آکسیجن کس نے پیدا کی؟'),
    [b('Volcanoes', 'آتش فشاں'), b('Photosynthesis', 'ضیائی تالیف'), b('Burning of fuels', 'ایندھن کے جلنے'), b('Rain', 'بارش')], 1,
    b('Cyanobacteria, algae and plants released O₂ as a by-product over billions of years.', 'سائنو بیکٹیریا، الجی اور پودوں نے اربوں سال میں O₂ ضمنی حاصل کے طور پر خارج کی۔'), 'L01.atmosphere', true),
  q(6, 'basic', b('Why do we have day and night?', 'دن اور رات کیوں ہوتے ہیں؟'),
    [b('The Sun switches on and off', 'سورج کبھی جلتا اور کبھی بجھتا ہے'), b('Earth rotates on its axis', 'زمین اپنے محور پر گھومتی ہے'), b('The Moon blocks the Sun', 'چاند سورج کو ڈھانپ لیتا ہے'), b('Earth moves closer and farther from the Sun daily', 'زمین روزانہ سورج سے قریب اور دور ہوتی ہے')], 1,
    b('Rotation (≈ 24 h) turns each place into the lit or dark half.', 'گردش (≈ 24 گھنٹے) ہر مقام کو روشن یا تاریک نصف میں لے جاتی ہے۔'), 'L01.day-night-line'),
  q(7, 'basic', b('Photosynthesis is the starting point of almost every…', 'ضیائی تالیف تقریباً ہر ______ کا نقطۂ آغاز ہے۔'),
    [b('Food chain', 'غذائی زنجیر'), b('Mountain', 'پہاڑ'), b('Rock', 'چٹان'), b('Earthquake', 'زلزلہ')], 0,
    b('Producers make the food energy that consumers then eat.', 'پیدا کنندہ غذائی توانائی بناتے ہیں جسے صارفین کھاتے ہیں۔'), 'L01.earth-surface'),
  q(8, 'basic', b('Which layer absorbs most harmful ultraviolet rays?', 'کون سی تہ زیادہ تر نقصان دہ بالائے بنفشی شعاعیں جذب کرتی ہے؟'),
    [b('Ozone layer', 'اوزون کی تہ'), b('Troposphere clouds', 'ٹروپوسفیئر کے بادل'), b('Ocean', 'سمندر'), b('Soil', 'مٹی')], 0,
    b('Ozone (O₃) in the stratosphere absorbs most UV-B and all UV-C.', 'اسٹریٹو سفیئر کی اوزون (O₃) زیادہ تر UV-B اور تمام UV-C جذب کرتی ہے۔'), 'L01.ozone-layer', true),
  q(9, 'advanced', b('Why is the sky blue?', 'آسمان نیلا کیوں نظر آتا ہے؟'),
    [b('Short wavelengths scatter more (Rayleigh scattering)', 'چھوٹے طول موج زیادہ بکھرتے ہیں (ریلے بکھراؤ)'), b('The ocean reflects blue', 'سمندر نیلا رنگ منعکس کرتا ہے'), b('Ozone is blue', 'اوزون نیلی ہوتی ہے'), b('Red light is absorbed by CO₂', 'سرخ روشنی CO₂ جذب کر لیتی ہے')], 0,
    b('Scattering ∝ 1/λ⁴, so blue light is scattered toward our eyes from all directions.', 'بکھراؤ ∝ 1/λ⁴ ہوتا ہے، اس لیے نیلی روشنی ہر طرف سے ہماری آنکھوں تک بکھر کر آتی ہے۔'), 'L01.atmosphere'),
  q(10, 'advanced', b('Which pair of wavelengths is absorbed most by chlorophyll?', 'کلوروفل کس جوڑی کے طول موج کو سب سے زیادہ جذب کرتا ہے؟'),
    [b('Green and yellow', 'سبز اور زرد'), b('Blue (≈ 430–450 nm) and red (≈ 640–680 nm)', 'نیلا (≈ 430–450 nm) اور سرخ (≈ 640–680 nm)'), b('Infrared and UV', 'زیر سرخ اور UV'), b('Orange and green', 'نارنجی اور سبز')], 1,
    b('Green is reflected, which is why leaves look green.', 'سبز رنگ منعکس ہوتا ہے، اسی لیے پتے سبز دکھائی دیتے ہیں۔'), 'L01.sun'),
  q(11, 'advanced', b('A photon of 450 nm vs 680 nm: which statement is correct?', '450 nm اور 680 nm کے فوٹان میں سے کون سا بیان درست ہے؟'),
    [b('Both carry equal energy', 'دونوں میں برابر توانائی ہوتی ہے'), b('The 680 nm photon has more energy', '680 nm کے فوٹان میں زیادہ توانائی ہے'), b('The 450 nm photon has more energy (E = hc/λ)', '450 nm کے فوٹان میں زیادہ توانائی ہے (E = hc/λ)'), b('Energy does not depend on wavelength', 'توانائی کا انحصار طول موج پر نہیں')], 2,
    b('Energy is inversely proportional to wavelength.', 'توانائی طول موج کے الٹ متناسب ہوتی ہے۔'), 'L01.photon-stream'),
  q(12, 'advanced', b('The “Great Oxidation Event” followed the evolution of…', '“عظیم آکسیڈیشن واقعہ” کس کے ارتقا کے بعد ہوا؟'),
    [b('Oxygenic photosynthesis in cyanobacteria', 'سائنو بیکٹیریا میں آکسیجن بنانے والی ضیائی تالیف'), b('Land animals', 'خشکی کے جانور'), b('Flowering plants', 'پھول دار پودے'), b('Fossil-fuel burning', 'رکازی ایندھن کا جلنا')], 0,
    b('About 2.4 billion years ago, O₂ began to accumulate in the air.', 'تقریباً 2.4 ارب سال پہلے ہوا میں O₂ جمع ہونا شروع ہوئی۔'), 'L01.atmosphere'),
  q(13, 'advanced', b('Typical efficiency of crop photosynthesis (solar energy → biomass) is about…', 'فصلوں کی ضیائی تالیف کی عام کارکردگی (شمسی توانائی → حیاتی کمیت) تقریباً کتنی ہوتی ہے؟'),
    [b('1–2 %', '1–2 فیصد'), b('20–30 %', '20–30 فیصد'), b('50–60 %', '50–60 فیصد'), b('90 %', '90 فیصد')], 0,
    b('Much sunlight is unusable, reflected, lost as heat or used in respiration.', 'بہت سی دھوپ ناقابلِ استعمال ہوتی ہے، منعکس ہو جاتی ہے، حرارت بن جاتی ہے یا تنفس میں خرچ ہو جاتی ہے۔'), 'L01.earth-surface'),
];
