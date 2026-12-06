import type { Bi, LevelMeta, NodeDef, NodeKind, QuizItem, Vec3 } from '../../core/types';
/** PURE DATA — L05 Stomata (≈ 100 µm). No React / three imports. */

const b = (en: string, ur: string): Bi => ({ en, ur });

/** The patch lies in the XZ plane of its group (x = pore length, y = outwards, z = pore width) and the group is tilted about X by TILT.
 *  P() converts patch-local coordinates into scene coordinates so node positions match the scene. */
export const TILT = 0.9;
const P = (x: number, y: number, z: number): Vec3 => {
  const c = Math.cos(TILT), s = Math.sin(TILT);
  const r = (v: number) => Math.round(v * 100) / 100;
  return [r(x), r(y * c - z * s), r(y * s + z * c)];
};

export const meta: LevelMeta = {
  id: 'L05', order: 5,
  title: b('Stomata', 'روزن'),
  tagline: b('Tiny doors for gas exchange', 'گیسوں کے تبادلے کے چھوٹے دروازے'),
  scaleLog10m: -4, scaleLabel: '≈ 100 µm',
  theme: { sky: '#0c2b2b', accent: '#5eead4' },
  labelTargets: ['L05.guard-cell', 'L05.stomatal-pore', 'L05.potassium-ions', 'L05.co2-entry', 'L05.o2-exit', 'L05.water-vapour', 'L05.subsidiary-cell', 'L05.aba-signal', 'L05.turgor'],
};

interface N {
  id: string; label: Bi; kind: NodeKind; position: Vec3; focusDistance?: number;
  summary: Bi; role: Bi; facts: Bi[]; formula?: string; sizeLabel?: string; boardTags?: string[];
  adv: { summary: Bi; facts: Bi[]; formula?: string };
}
const mk = (n: N): NodeDef => ({
  id: n.id, label: n.label, kind: n.kind, position: n.position, focusDistance: n.focusDistance,
  card: { summary: n.summary, role: n.role, facts: n.facts, formula: n.formula, sizeLabel: n.sizeLabel, boardTags: n.boardTags, advanced: n.adv },
});

export const nodes: NodeDef[] = [
  mk({
    id: 'L05.guard-cell', label: b('Guard Cell', 'محافظ خلیہ'), kind: 'structure', position: P(0, 0.3, 0.75), focusDistance: 5,
    summary: b('One of a pair of specialised epidermal cells that surround a stoma and change shape to open or close it.', 'مخصوص بشرہ خلیات کے جوڑے میں سے ایک جو روزن کو گھیرتا ہے اور شکل بدل کر اسے کھولتا یا بند کرتا ہے۔'),
    role: b('Controls the size of the pore, balancing CO₂ uptake against water loss.', 'سوراخ کا سائز قابو کرتا ہے اور CO₂ کے حصول اور پانی کے ضیاع میں توازن رکھتا ہے۔'),
    facts: [
      b('Guard cells are kidney (bean) shaped in dicots and dumb-bell shaped in grasses.', 'دو لپکی پودوں میں محافظ خلیات گردے (لوبیے) جیسے اور گھاسوں میں ڈمبل نما ہوتے ہیں۔'),
      b('Unlike other epidermal cells, they contain chloroplasts.', 'بشرے کے دوسرے خلیات کے برعکس ان میں کلوروپلاسٹ ہوتے ہیں۔'),
      b('The wall next to the pore is thick; the wall away from the pore is thin and stretchy.', 'سوراخ کی طرف کی دیوار موٹی اور دوسری طرف کی دیوار پتلی اور لچکدار ہوتی ہے۔'),
      b('When the cells fill with water they bend apart and the pore opens; when they lose water they straighten and it closes.', 'پانی بھرنے پر خلیے مڑ کر الگ ہوتے اور سوراخ کھل جاتا ہے؛ پانی نکلنے پر سیدھے ہو کر بند کر دیتے ہیں۔'),
      b('A pair is only about 20–50 µm long.', 'ایک جوڑا صرف تقریباً 20 تا 50 مائیکرومیٹر لمبا ہوتا ہے۔'),
    ],
    sizeLabel: '≈ 20–50 µm pair', boardTags: ['stomata', 'guard cell'],
    adv: {
      summary: b('Mature guard cells are largely symplastically isolated, so they depend on their own plasma-membrane ion transporters and on their wall mechanics to change aperture.', 'پختہ محافظ خلیات زیادہ تر سمپلاسٹک طور پر الگ تھلگ ہوتے ہیں، اس لیے روزن کا سائز بدلنے کے لیے اپنے جھلی کے آئن ٹرانسپورٹرز اور دیوار کی میکانیات پر انحصار کرتے ہیں۔'),
      facts: [
        b('Guard-cell volume can change by tens of per cent between closed and open states.', 'بند اور کھلی حالت کے درمیان محافظ خلیے کا حجم دسیوں فیصد بدل سکتا ہے۔'),
        b('Their chloroplasts are smaller and fewer than in mesophyll; guard-cell photosynthesis is not the main carbon source for the leaf.', 'ان کے کلوروپلاسٹ میزوفل کی نسبت چھوٹے اور کم ہوتے ہیں؛ پتے کے لیے کاربن کا بنیادی ماخذ محافظ خلیے کی ضیائی تالیف نہیں۔'),
        b('Stomatal aperture integrates light, CO₂, humidity, temperature and hormone signals within minutes.', 'روزن کا سائز روشنی، CO₂، نمی، درجہ حرارت اور ہارمونی اشاروں کو چند منٹوں میں یکجا کرتا ہے۔'),
      ],
    },
  }),
  mk({
    id: 'L05.stomatal-pore', label: b('Stomatal Pore', 'روزنی سوراخ'), kind: 'structure', position: P(0, 0.1, 0), focusDistance: 4,
    summary: b('The gap between the two guard cells through which gases pass.', 'دونوں محافظ خلیات کے درمیان خلا جس سے گیسیں گزرتی ہیں۔'),
    role: b('The only easy route for CO₂ into the leaf and for water vapour and O₂ out.', 'CO₂ کے پتے میں داخل ہونے اور آبی بخارات و O₂ کے نکلنے کا واحد آسان راستہ۔'),
    facts: [
      b('A typical pore is about 10–30 µm long and only a few µm wide when open.', 'ایک عام سوراخ تقریباً 10 تا 30 مائیکرومیٹر لمبا اور کھلنے پر صرف چند مائیکرومیٹر چوڑا ہوتا ہے۔'),
      b('It opens in daylight when water is plentiful.', 'پانی وافر ہو تو دن کی روشنی میں یہ کھلتا ہے۔'),
      b('It closes at night and in drought to save water.', 'پانی بچانے کے لیے یہ رات اور خشک سالی میں بند ہو جاتا ہے۔'),
      b('Below it is the sub-stomatal air cavity of the leaf.', 'اس کے نیچے پتے کا زیر روزنی ہوائی خانہ ہوتا ہے۔'),
      b('In this scene its width follows the stomatal openness of the simulation.', 'اس منظر میں اس کی چوڑائی سمولیشن کی روزنی کشادگی کے مطابق بدلتی ہے۔'),
    ],
    sizeLabel: '≈ 10–30 µm long', boardTags: ['stomata', 'gas exchange'],
    adv: {
      summary: b('Gas flux through the pore is proportional to stomatal conductance (gs); small pores are very efficient because diffusion through many small holes is faster than through one big hole of the same total area.', 'سوراخ سے گیس کا بہاؤ روزنی موصلیت (gs) کے متناسب ہوتا ہے؛ چھوٹے سوراخ بہت کارآمد ہیں کیونکہ کل رقبہ برابر ہو تو بہت سے چھوٹے سوراخوں سے پھیلاؤ ایک بڑے سوراخ سے تیز ہوتا ہے۔'),
      facts: [
        b('Diffusion shells form at pore edges, so many tiny pores lose little efficiency compared with a fully open leaf surface.', 'سوراخ کے کناروں پر پھیلاؤ کے خول بنتے ہیں، اس لیے بہت سے چھوٹے سوراخ کھلی سطح کے مقابلے میں کم کارکردگی کھوتے ہیں۔'),
        b('Pores cover only about 1–3 % of the leaf surface even when fully open, yet allow a large fraction of the maximum gas exchange.', 'مکمل کھلے ہونے پر بھی سوراخ پتے کی سطح کا صرف تقریباً 1 تا 3 فیصد گھیرتے ہیں، پھر بھی گیسوں کے زیادہ سے زیادہ تبادلے کا بڑا حصہ ممکن بناتے ہیں۔'),
        b('Water vapour leaves faster than CO₂ enters, so every CO₂ gained costs many water molecules.', 'آبی بخارات CO₂ کے داخل ہونے سے تیز نکلتے ہیں، اس لیے ہر CO₂ کے بدلے بہت سے پانی کے سالمے خرچ ہوتے ہیں۔'),
      ],
    },
  }),
  mk({
    id: 'L05.potassium-ions', label: b('Potassium Ions (K⁺)', 'پوٹاشیم آئن (K⁺)'), kind: 'molecule', position: P(-0.6, 0.5, 0.7), focusDistance: 3.5,
    summary: b('Positively charged ions that guard cells take in to make water enter and open the pore.', 'مثبت بار والے آئن جنہیں محافظ خلیات جذب کر کے پانی اندر لاتے اور سوراخ کھولتے ہیں۔'),
    role: b('Their uptake (or loss) is the osmotic engine that opens (or closes) the stoma.', 'ان کا جذب (یا اخراج) وہ تناضحی انجن ہے جو روزن کو کھولتا (یا بند کرتا) ہے۔'),
    facts: [
      b('In light, K⁺ flows into the guard cells through channels.', 'روشنی میں K⁺ نالیوں کے ذریعے محافظ خلیات میں داخل ہوتے ہیں۔'),
      b('Negative ions such as Cl⁻ and malate come in too, so the charge stays balanced.', 'Cl⁻ اور میلیٹ جیسے منفی آئن بھی داخل ہوتے ہیں تاکہ بار متوازن رہے۔'),
      b('More dissolved ions inside means water enters by osmosis.', 'اندر حل شدہ آئن زیادہ ہوں تو تناضح سے پانی داخل ہوتا ہے۔'),
      b('In drought K⁺ leaves the cell and the pore closes.', 'خشک سالی میں K⁺ خلیے سے نکل جاتے ہیں اور سوراخ بند ہو جاتا ہے۔'),
      b('In this scene lime-green dots are K⁺.', 'اس منظر میں لائم گرین نقطے K⁺ ہیں۔'),
    ],
    sizeLabel: '≈ 0.3 nm (ion)', formula: 'K⁺ in → water in → turgor ↑ → pore opens', boardTags: ['stomata', 'osmosis'],
    adv: {
      summary: b('H⁺-ATPase hyperpolarises the plasma membrane; inward-rectifying K⁺ channels (such as KAT1) then take up K⁺ down the electrical gradient.', 'H⁺-ATPase پلازما جھلی کو ہائپر پولرائز کرتا ہے؛ پھر اندر کی طرف کھلنے والی K⁺ نالیاں (جیسے KAT1) برقی گریڈینٹ کے ساتھ K⁺ اندر لاتی ہیں۔'),
      facts: [
        b('Open guard cells can accumulate K⁺ to several hundred mM.', 'کھلے محافظ خلیات میں K⁺ کا ارتکاز کئی سو ملی مولر تک پہنچ سکتا ہے۔'),
        b('K⁺ and anions are stored mostly in the large guard-cell vacuoles, via tonoplast transporters.', 'K⁺ اور منفی آئن زیادہ تر محافظ خلیے کے بڑے ویکیولز میں ٹونوپلاسٹ ٹرانسپورٹرز کے ذریعے جمع ہوتے ہیں۔'),
        b('K⁺ efflux in closing is through outward-rectifying channels such as GORK.', 'بند ہوتے وقت K⁺ کا اخراج باہر کھلنے والی نالیوں جیسے GORK سے ہوتا ہے۔'),
      ],
    },
  }),
  mk({
    id: 'L05.co2-entry', label: b('CO₂ Entry', 'CO₂ کا داخلہ'), kind: 'process', position: P(-2.2, 2.6, 0.5), focusDistance: 5,
    summary: b('Carbon dioxide diffuses from the air through the open pore into the leaf.', 'کاربن ڈائی آکسائیڈ ہوا سے کھلے سوراخ کے ذریعے پتے میں پھیلتی ہے۔'),
    role: b('Supplies the carbon that RuBisCO fixes in the Calvin cycle.', 'وہ کاربن فراہم کرتی ہے جسے RuBisCO کیلون سائیکل میں جوڑتا ہے۔'),
    facts: [
      b('Air contains about 0.04 % CO₂ (about 420 ppm).', 'ہوا میں تقریباً 0.04 فیصد CO₂ (تقریباً 420 ppm) ہوتی ہے۔'),
      b('CO₂ moves by diffusion, from high concentration outside to low concentration inside.', 'CO₂ پھیلاؤ سے باہر کے زیادہ ارتکاز سے اندر کے کم ارتکاز کی طرف جاتی ہے۔'),
      b('Closed stomata greatly reduce CO₂ entry, slowing photosynthesis.', 'بند روزنے CO₂ کا داخلہ بہت کم کر کے ضیائی تالیف سست کر دیتے ہیں۔'),
      b('It goes on to dissolve in the water film on mesophyll cells.', 'آگے یہ میزوفل خلیات کی پانی کی تہ میں حل ہوتی ہے۔'),
    ],
    formula: '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂', sizeLabel: '≈ 0.33 nm molecule', boardTags: ['gas exchange', 'limiting factors'],
    adv: {
      summary: b('Photosynthesis lowers CO₂ inside the leaf (Ci), which steepens the gradient; low Ci is itself a signal that opens stomata.', 'ضیائی تالیف پتے کے اندر CO₂ (Ci) کم کرتی ہے جس سے گریڈینٹ تیز ہوتا ہے؛ کم Ci خود روزن کھولنے کا اشارہ ہے۔'),
      facts: [
        b('Raised CO₂ (high Ci) causes stomata to partly close, activating S-type anion channels.', 'CO₂ بڑھنے (زیادہ Ci) سے روزنے جزوی طور پر بند ہوتے ہیں اور S-قسم کی آئن نالیاں فعال ہوتی ہیں۔'),
        b('C4 plants keep stomata more closed at the same CO₂ uptake, giving higher water-use efficiency.', 'C4 پودے اسی CO₂ جذب پر روزنے زیادہ بند رکھتے ہیں جس سے پانی کے استعمال کی کارکردگی بڑھتی ہے۔'),
        b('The CO₂ concentration in the sub-stomatal cavity is typically about 60–80 % of ambient in C3 plants.', 'C3 پودوں میں زیر روزنی گہا میں CO₂ کا ارتکاز عموماً فضائی ارتکاز کا تقریباً 60 تا 80 فیصد ہوتا ہے۔'),
      ],
    },
  }),
  mk({
    id: 'L05.o2-exit', label: b('O₂ Exit', 'O₂ کا اخراج'), kind: 'process', position: P(2.2, 2.8, 0.2), focusDistance: 5,
    summary: b('Oxygen made in photosynthesis diffuses out of the leaf through the open pore.', 'ضیائی تالیف میں بنی آکسیجن کھلے سوراخ سے پتے سے باہر نکلتی ہے۔'),
    role: b('Removes the by-product O₂ and supplies the air with oxygen.', 'ضمنی پیداوار O₂ کو نکالتا اور ہوا کو آکسیجن فراہم کرتا ہے۔'),
    facts: [
      b('The oxygen comes from the splitting of water in the light reactions.', 'آکسیجن روشنی والے تعاملات میں پانی کے ٹوٹنے سے آتی ہے۔'),
      b('It leaves by diffusion, from high concentration inside to low outside.', 'یہ پھیلاؤ سے اندر کے زیادہ ارتکاز سے باہر کے کم ارتکاز کی طرف نکلتی ہے۔'),
      b('A leaf also uses some O₂ for respiration, so net release is less than production.', 'پتہ تنفس کے لیے کچھ O₂ استعمال بھی کرتا ہے، اس لیے خالص اخراج پیداوار سے کم ہوتا ہے۔'),
      b('When stomata are closed, O₂ builds up inside the leaf.', 'روزنے بند ہوں تو پتے کے اندر O₂ جمع ہوتی رہتی ہے۔'),
    ],
    formula: '2H₂O → O₂ + 4H⁺ + 4e⁻', sizeLabel: '≈ 0.3 nm molecule', boardTags: ['gas exchange', 'light reactions'],
    adv: {
      summary: b('O₂ is evolved at the oxygen-evolving complex of PSII and diffuses through the chloroplast, cell wall and air spaces to the stomata.', 'O₂ فوٹو سسٹم II کے آکسیجن خارج کرنے والے مجموعے پر بنتی ہے اور کلوروپلاسٹ، خلوی دیوار اور ہوائی خلا سے ہوتی ہوئی روزنوں تک پہنچتی ہے۔'),
      facts: [
        b('High internal O₂ with low CO₂ favours RuBisCO oxygenase activity (photorespiration).', 'زیادہ اندرونی O₂ اور کم CO₂ RuBisCO کی آکسیجنیز سرگرمی (ضیائی تنفس) کو بڑھاتی ہے۔'),
        b('Labelled-oxygen (¹⁸O) experiments show the released O₂ originates from H₂O, not CO₂.', 'لیبل شدہ آکسیجن (¹⁸O) کے تجربات دکھاتے ہیں کہ خارج ہونے والی O₂ H₂O سے آتی ہے، CO₂ سے نہیں۔'),
        b('Four photons at PSII are needed per O₂ molecule.', 'ہر O₂ سالمے کے لیے فوٹو سسٹم II پر چار فوٹان درکار ہوتے ہیں۔'),
      ],
    },
  }),
  mk({
    id: 'L05.water-vapour', label: b('Water Vapour (Transpiration)', 'آبی بخارات (عملِ تبخیر)'), kind: 'process', position: P(0.8, 3.2, -1.6), focusDistance: 5,
    summary: b('Water evaporates from wet mesophyll cell walls and escapes through the open pore.', 'پانی گیلی میزوفل دیواروں سے بخارات بن کر کھلے سوراخ سے نکلتا ہے۔'),
    role: b('Drives the transpiration stream and cools the leaf, but costs the plant water.', 'عملِ تبخیر کی رو کو چلاتا اور پتے کو ٹھنڈا کرتا ہے مگر پودے کا پانی خرچ کرتا ہے۔'),
    facts: [
      b('Most water lost by a leaf (often over 90 %) leaves through open stomata.', 'پتے سے ضائع ہونے والا زیادہ تر پانی (اکثر 90 فیصد سے زیادہ) کھلے روزنوں سے نکلتا ہے۔'),
      b('Hot, dry, windy conditions speed up transpiration.', 'گرم، خشک اور ہوا دار حالات میں عملِ تبخیر تیز ہو جاتا ہے۔'),
      b('Evaporation pulls more water up the xylem from the roots.', 'تبخیر جڑوں سے زائلم میں مزید پانی کھینچتی ہے۔'),
      b('Evaporating water also cools the leaf.', 'بخارات بنتا پانی پتے کو ٹھنڈا بھی کرتا ہے۔'),
      b('Closing stomata is the plant’s main way to save water.', 'روزنے بند کرنا پودے کا پانی بچانے کا بنیادی طریقہ ہے۔'),
    ],
    sizeLabel: '≈ 0.3 nm molecule', formula: 'H₂O(l) → H₂O(g)', boardTags: ['transpiration', 'water'],
    adv: {
      summary: b('Transpiration is driven by the water-vapour gradient between the nearly saturated sub-stomatal cavity and drier air (vapour-pressure deficit, VPD).', 'عملِ تبخیر کو تقریباً سیر شدہ زیر روزنی گہا اور خشک ہوا کے درمیان بخارات کے دباؤ کے فرق (VPD) سے تحریک ملتی ہے۔'),
      facts: [
        b('Higher temperature raises saturation vapour pressure inside the leaf, increasing VPD and water loss.', 'زیادہ درجہ حرارت پتے کے اندر سیر شدہ بخارات کا دباؤ بڑھاتا ہے جس سے VPD اور پانی کا ضیاع بڑھتا ہے۔'),
        b('Stomata respond to humidity: high VPD tends to close them (partly via ABA).', 'روزنے نمی پر ردِعمل دیتے ہیں: زیادہ VPD انہیں بند کرنے کی طرف لے جاتا ہے (جزوی طور پر ABA کے ذریعے)۔'),
        b('Latent heat of vaporisation lets transpiration cool leaves several degrees below air temperature in strong sun.', 'تیز دھوپ میں بخارات بننے کی مخفی حرارت پتوں کو ہوا کے درجہ حرارت سے کئی ڈگری ٹھنڈا رکھ سکتی ہے۔'),
      ],
    },
  }),
  mk({
    id: 'L05.subsidiary-cell', label: b('Subsidiary Cell', 'ذیلی خلیہ'), kind: 'structure', position: P(0, 0.1, 1.85), focusDistance: 5,
    summary: b('An epidermal cell next to a guard cell that helps it work, common in grasses.', 'محافظ خلیے کے ساتھ بشرے کا خلیہ جو اس کے کام میں مدد دیتا ہے، گھاسوں میں عام ہے۔'),
    role: b('Acts as a water and ion reservoir so guard cells can swell and shrink quickly.', 'پانی اور آئنوں کے ذخیرے کا کام کرتا ہے تاکہ محافظ خلیات تیزی سے پھول اور سکڑ سکیں۔'),
    facts: [
      b('When guard cells take up K⁺ and water, neighbouring subsidiary cells shrink slightly.', 'محافظ خلیات K⁺ اور پانی لیتے ہیں تو ملحقہ ذیلی خلیات ذرا سکڑ جاتے ہیں۔'),
      b('When the pore closes, they take water and ions back.', 'سوراخ بند ہوتے وقت یہ پانی اور آئن واپس لے لیتے ہیں۔'),
      b('Grasses have two subsidiary cells beside dumb-bell guard cells.', 'گھاسوں میں ڈمبل نما محافظ خلیات کے پہلو میں دو ذیلی خلیات ہوتے ہیں۔'),
      b('Many dicots have no distinct subsidiary cells; their ordinary neighbours do a similar job.', 'کئی دو لپکی پودوں میں الگ ذیلی خلیات نہیں ہوتے؛ ان کے عام ہمسائے ملتا جلتا کام کرتے ہیں۔'),
    ],
    sizeLabel: '≈ 10–40 µm', boardTags: ['stomata', 'grass'],
    adv: {
      summary: b('Subsidiary cells supply a mechanical and ionic partner: guard-cell turgor change is partly mirrored by an opposite change in subsidiary cells (mechanical advantage).', 'ذیلی خلیات میکانی اور آئنی ساتھی فراہم کرتے ہیں: محافظ خلیے کے ٹرگر کی تبدیلی جزوی طور پر ذیلی خلیات کی الٹی تبدیلی سے متوازن ہوتی ہے۔'),
      facts: [
        b('Grass stomata (dumb-bell guard cells plus subsidiary cells) can open and close faster than kidney-type stomata.', 'گھاس کے روزنے (ڈمبل نما محافظ خلیات اور ذیلی خلیات) گردہ نما روزنوں سے تیز کھلتے اور بند ہوتے ہیں۔'),
        b('Subsidiary cells have plasmodesmatal links with the epidermis, unlike mature guard cells.', 'ذیلی خلیات کے بشرے سے پلازموڈیسمیٹا کے رابطے ہوتے ہیں، جبکہ پختہ محافظ خلیات کے نہیں ہوتے۔'),
        b('Fast, efficient opening helps grass crops such as maize and wheat track changing light.', 'تیز اور موثر کھلاؤ مکئی اور گندم جیسی فصلوں کو بدلتی روشنی کے ساتھ چلنے میں مدد دیتا ہے۔'),
      ],
    },
  }),
  mk({
    id: 'L05.aba-signal', label: b('ABA Signal (Abscisic Acid)', 'ABA اشارہ (ایبسیسک ایسڈ)'), kind: 'signal', position: P(3.0, 2.2, 2.2), focusDistance: 5,
    summary: b('A drought hormone that tells guard cells to close the stomata.', 'خشک سالی کا ہارمون جو محافظ خلیات کو روزنے بند کرنے کا پیغام دیتا ہے۔'),
    role: b('Triggers K⁺ loss from guard cells so turgor falls and the pore closes.', 'محافظ خلیات سے K⁺ کے اخراج کا سبب بنتا ہے جس سے ٹرگر کم ہو کر سوراخ بند ہو جاتا ہے۔'),
    facts: [
      b('ABA rises in leaves when the plant is short of water.', 'پودے میں پانی کی کمی ہو تو پتوں میں ABA بڑھ جاتا ہے۔'),
      b('It binds to receptor proteins in guard cells.', 'یہ محافظ خلیات میں ریسیپٹر پروٹینز سے جڑتا ہے۔'),
      b('This makes K⁺ and anions leave, so water follows out by osmosis.', 'اس سے K⁺ اور منفی آئن نکلتے ہیں اور تناضح سے پانی ان کے ساتھ باہر چلا جاتا ہے۔'),
      b('The guard cells lose turgor, straighten and close the pore.', 'محافظ خلیات کا ٹرگر کم ہوتا، وہ سیدھے ہوتے اور سوراخ بند کر دیتے ہیں۔'),
    ],
    formula: 'ABA ↑ → K⁺ out → water out → turgor ↓ → pore closes', sizeLabel: '≈ 1 nm (C₁₅H₂₀O₄)', boardTags: ['hormone', 'drought'],
    adv: {
      summary: b('ABA binds PYR/PYL/RCAR receptors, which inhibit PP2C phosphatases; this releases SnRK2 kinases (OST1) that activate SLAC1 anion channels and inhibit the H⁺-ATPase.', 'ABA، PYR/PYL/RCAR ریسیپٹرز سے جڑ کر PP2C فاسفیٹیز کو روکتا ہے؛ اس سے SnRK2 کائنیز (OST1) آزاد ہو کر SLAC1 آئن نالیوں کو فعال اور H⁺-ATPase کو بند کرتی ہیں۔'),
      facts: [
        b('Anion efflux depolarises the membrane, which opens outward K⁺ channels (GORK).', 'منفی آئن کے اخراج سے جھلی ڈی پولرائز ہوتی ہے جس سے باہر کی طرف کھلنے والی K⁺ نالیاں (GORK) کھلتی ہیں۔'),
        b('Cytosolic Ca²⁺ and reactive oxygen species also act as secondary messengers.', 'سائٹوسول میں Ca²⁺ اور ری ایکٹو آکسیجن اقسام بھی ثانوی پیغام رساں ہیں۔'),
        b('Closure can occur within minutes, long before ABA changes gene expression.', 'جینی اظہار بدلنے سے بہت پہلے، چند منٹوں میں بندش ہو سکتی ہے۔'),
      ],
    },
  }),
  mk({
    id: 'L05.turgor', label: b('Turgor Pressure', 'ٹرگر دباؤ (تناؤِ خلیہ)'), kind: 'process', position: P(-0.8, 0.8, -0.75), focusDistance: 4,
    summary: b('The outward pressure of water inside a cell pushing on its wall.', 'خلیے کے اندر پانی کا وہ باہر کی طرف دباؤ جو اس کی دیوار پر پڑتا ہے۔'),
    role: b('Bends the guard cells apart (high turgor) or lets them relax together (low turgor).', 'زیادہ ٹرگر محافظ خلیات کو مڑ کر الگ کرتا ہے اور کم ٹرگر انہیں ڈھیلا کر کے جوڑ دیتا ہے۔'),
    facts: [
      b('A cell is turgid when it is full of water and its wall is stretched.', 'خلیہ پانی سے بھرا اور دیوار تنی ہو تو ٹرگڈ کہلاتا ہے۔'),
      b('Water entering by osmosis raises turgor.', 'تناضح سے پانی داخل ہونے پر ٹرگر بڑھتا ہے۔'),
      b('A thick inner wall and radial microfibrils make swollen guard cells bow outward and open the pore.', 'موٹی اندرونی دیوار اور رداس کے رخ ریشے پھولے ہوئے محافظ خلیات کو باہر کی طرف موڑ کر سوراخ کھولتے ہیں۔'),
      b('A flaccid (limp) cell has low turgor, so the pore closes.', 'ڈھیلے (فلیسڈ) خلیے میں ٹرگر کم ہوتا ہے اور سوراخ بند ہو جاتا ہے۔'),
      b('Watch the turgor gauge in the panel while the stoma moves.', 'روزن کی حرکت کے ساتھ پینل میں ٹرگر گیج دیکھیں۔'),
    ],
    sizeLabel: 'measured in MPa', formula: 'Ψw = Ψs + Ψp', boardTags: ['osmosis', 'turgor'],
    adv: {
      summary: b('Water enters when the guard cell has a lower water potential than its surroundings: Ψw = Ψs + Ψp, so accumulating solutes (more negative Ψs) raises Ψp until equilibrium.', 'پانی تب داخل ہوتا ہے جب محافظ خلیے کا آبی پوٹینشل اردگرد سے کم ہو: Ψw = Ψs + Ψp، یعنی محلول جمع ہونے سے Ψs زیادہ منفی ہوتا ہے اور توازن تک Ψp بڑھتا ہے۔'),
      facts: [
        b('Cell-wall elasticity sets how much volume change a given pressure change produces.', 'خلوی دیوار کی لچک طے کرتی ہے کہ دباؤ میں تبدیلی سے حجم میں کتنی تبدیلی آئے گی۔'),
        b('Radial cellulose microfibrils resist widening, so turgor mainly lengthens and curves the cell.', 'رداس کے رخ سیلولوز ریشے چوڑائی کو روکتے ہیں، اس لیے ٹرگر بنیادی طور پر خلیے کو لمبا اور خمیدہ کرتا ہے۔'),
        b('Aquaporins in the plasma membrane and tonoplast speed up water movement.', 'پلازما جھلی اور ٹونوپلاسٹ میں ایکوا پورنز پانی کی حرکت تیز کرتے ہیں۔'),
      ],
      formula: 'Ψw = Ψs + Ψp',
    },
  }),

  /* ---------------- extra nodes ---------------- */
  mk({
    id: 'L05.h-atpase', label: b('H⁺-ATPase (Proton Pump)', 'H⁺-ATPase (پروٹان پمپ)'), kind: 'molecule', position: P(-0.9, 0.35, -1.35), focusDistance: 3.5,
    summary: b('A membrane enzyme that uses ATP to pump H⁺ out of the guard cell.', 'جھلی کا خامرہ جو ATP استعمال کر کے H⁺ کو محافظ خلیے سے باہر پمپ کرتا ہے۔'),
    role: b('Makes the inside of the cell electrically negative, pulling K⁺ in.', 'خلیے کے اندر کو برقی طور پر منفی بناتا ہے جس سے K⁺ اندر کھنچتے ہیں۔'),
    facts: [
      b('It sits in the plasma membrane of the guard cell.', 'یہ محافظ خلیے کی پلازما جھلی میں ہوتا ہے۔'),
      b('Blue light switches it on.', 'نیلی روشنی اسے فعال کرتی ہے۔'),
      b('Pumping H⁺ out builds an electrical and a pH gradient across the membrane.', 'H⁺ باہر پمپ کرنے سے جھلی کے آر پار برقی اور pH گریڈینٹ بنتا ہے۔'),
      b('Orange dots in this scene are H⁺.', 'اس منظر میں نارنجی نقطے H⁺ ہیں۔'),
    ],
    formula: 'ATP → ADP + Pᵢ  (H⁺ out)', sizeLabel: '≈ 10 nm', boardTags: ['stomata', 'active transport'],
    adv: {
      summary: b('The P-type H⁺-ATPase (AHA1 and relatives) is activated when phototropin signalling leads to phosphorylation of its C-terminus and binding of 14-3-3 proteins.', 'P قسم کا H⁺-ATPase (AHA1 اور اس کے ساتھی) تب فعال ہوتا ہے جب فوٹوٹروپن اشارے اس کے C سرے کی فاسفوریلیشن اور 14-3-3 پروٹینز کے جڑنے کا سبب بنیں۔'),
      facts: [
        b('Membrane potential can become strongly negative (about −100 to −200 mV).', 'جھلی کا پوٹینشل بہت منفی (تقریباً −100 تا −200 mV) ہو سکتا ہے۔'),
        b('The fungal toxin fusicoccin locks the pump in an active state and forces stomata open.', 'پھپھوندی کا زہر فیوسیکوکسن پمپ کو فعال حالت میں جکڑ کر روزنے کھلے رکھتا ہے۔'),
        b('The pump is inhibited by ABA signalling during drought.', 'خشک سالی میں ABA اشارے پمپ کو روکتے ہیں۔'),
      ],
    },
  }),
  mk({
    id: 'L05.blue-light', label: b('Blue Light Signal', 'نیلی روشنی کا اشارہ'), kind: 'signal', position: P(1.2, 2.2, -0.3), focusDistance: 5,
    summary: b('Blue light is detected by guard cells and is the main light signal that opens stomata.', 'محافظ خلیات نیلی روشنی کو محسوس کرتے ہیں اور یہی روزنے کھولنے کا بنیادی روشنی اشارہ ہے۔'),
    role: b('Starts the chain: blue photon → proton pump → K⁺ uptake → pore opens.', 'زنجیر شروع کرتی ہے: نیلا فوٹان ← پروٹان پمپ ← K⁺ کا جذب ← سوراخ کھلتا ہے۔'),
    facts: [
      b('Guard cells have blue-light photoreceptors called phototropins.', 'محافظ خلیات میں فوٹوٹروپن نامی نیلی روشنی کے ریسیپٹر ہوتے ہیں۔'),
      b('Blue light opens stomata even at light levels too low for much photosynthesis.', 'نیلی روشنی ان مدھم سطحوں پر بھی روزنے کھول دیتی ہے جن پر ضیائی تالیف بہت کم ہو۔'),
      b('Chlorophyll in guard cells also absorbs red light, which helps opening.', 'محافظ خلیات کا کلوروفل سرخ روشنی بھی جذب کرتا ہے جو کھلنے میں مدد دیتی ہے۔'),
      b('Set the simulation to a red wavelength and compare with blue.', 'سمولیشن میں سرخ طول موج لگا کر نیلی سے موازنہ کریں۔'),
    ],
    sizeLabel: '≈ 400–500 nm', boardTags: ['light', 'stomata'],
    adv: {
      summary: b('Phototropins phot1 and phot2 autophosphorylate in blue light and signal (via BLUS1 kinase and PP1) to the plasma-membrane H⁺-ATPase.', 'نیلی روشنی میں فوٹوٹروپن phot1 اور phot2 خود فاسفوریلیٹ ہو کر (BLUS1 کائنیز اور PP1 کے ذریعے) پلازما جھلی کے H⁺-ATPase کو اشارہ دیتے ہیں۔'),
      facts: [
        b('Blue-light opening is fast (minutes) and is independent of photosynthesis in the guard cell.', 'نیلی روشنی سے کھلاؤ تیز (منٹوں میں) ہے اور محافظ خلیے کی ضیائی تالیف سے آزاد ہے۔'),
        b('Red-light opening needs guard-cell photosynthesis and signals from the mesophyll.', 'سرخ روشنی سے کھلاؤ کے لیے محافظ خلیے کی ضیائی تالیف اور میزوفل کے اشارے درکار ہیں۔'),
        b('Zeaxanthin in guard cells has been proposed as a blue-light sensor in sunlight.', 'دھوپ میں محافظ خلیات کا زیگزینتھن نیلی روشنی کا حساس جزو تجویز کیا گیا ہے۔'),
      ],
    },
  }),
  mk({
    id: 'L05.microfibrils', label: b('Radial Cellulose Microfibrils', 'رداس رخ سیلولوز ریشے'), kind: 'structure', position: P(0.9, 0.5, 0.95), focusDistance: 3.5,
    summary: b('Cellulose fibres wrapped around the guard cell like barrel hoops, fanning out from the pore.', 'سیلولوز کے ریشے جو محافظ خلیے کے گرد پیپے کے حلقوں کی طرح لپٹے اور سوراخ سے پنکھے کی طرح پھیلتے ہیں۔'),
    role: b('Stop the cell from getting fatter, so it lengthens and bows outward when turgid.', 'خلیے کو موٹا ہونے سے روکتے ہیں، اس لیے ٹرگر بڑھنے پر وہ لمبا ہو کر باہر کی طرف مڑتا ہے۔'),
    facts: [
      b('Cellulose is a strong, hardly stretchy polymer of glucose.', 'سیلولوز گلوکوز کا مضبوط، تقریباً نہ کھنچنے والا پولیمر ہے۔'),
      b('The fibres run around the cell (radially), not along it.', 'ریشے خلیے کے گرد (رداس کے رخ) چلتے ہیں، اس کی لمبائی کے رخ نہیں۔'),
      b('The cell can therefore grow longer but not wider.', 'اس لیے خلیہ لمبا تو ہو سکتا ہے مگر چوڑا نہیں۔'),
      b('Switch them on or off in the panel to see the hoops.', 'حلقے دیکھنے کے لیے پینل سے انہیں آن یا آف کریں۔'),
    ],
    sizeLabel: '≈ 3–5 nm wide fibres', boardTags: ['cell wall', 'stomata'],
    adv: {
      summary: b('Radially oriented cellulose microfibrils, anchored at the thick ventral wall, convert isotropic turgor into anisotropic lengthening, so cells curve and the pore widens.', 'رداس رخ سیلولوز ریشے موٹی اندرونی دیوار پر جمے ہوتے ہیں اور ہمہ جہتی ٹرگر کو ایک رخ کی لمبائی میں بدل دیتے ہیں، جس سے خلیے خمیدہ اور سوراخ چوڑا ہوتا ہے۔'),
      facts: [
        b('Cellulose synthase complexes in the plasma membrane lay down fibres guided by cortical microtubules.', 'پلازما جھلی میں سیلولوز سنتھیز مجموعے کورٹیکل مائیکروٹیوبیولز کی رہنمائی میں ریشے بچھاتے ہیں۔'),
        b('Pectin and hemicellulose in the wall allow the controlled elasticity needed for repeated cycles.', 'دیوار کے پیکٹن اور ہیمی سیلولوز بار بار کے چکروں کے لیے مطلوب قابو شدہ لچک دیتے ہیں۔'),
        b('Differences in wall thickness across the cell wall produce the bending.', 'دیوار کی موٹائی میں فرق جھکاؤ پیدا کرتا ہے۔'),
      ],
    },
  }),
  mk({
    id: 'L05.guard-chloroplast', label: b('Guard-Cell Chloroplasts', 'محافظ خلیے کے کلوروپلاسٹ'), kind: 'structure', position: P(-1.0, 0.5, 0.95), focusDistance: 3.5,
    summary: b('Small green organelles inside guard cells, unusual among epidermal cells.', 'محافظ خلیات کے اندر چھوٹے سبز عضیے جو بشرے کے خلیات میں غیر معمولی ہیں۔'),
    role: b('Help guard cells respond to red light and supply energy and sugars for opening.', 'محافظ خلیات کو سرخ روشنی پر ردِعمل دینے میں مدد دیتے اور کھلنے کے لیے توانائی اور شکر فراہم کرتے ہیں۔'),
    facts: [
      b('Other epidermal cells usually have no chloroplasts.', 'بشرے کے دوسرے خلیات میں عموماً کلوروپلاسٹ نہیں ہوتے۔'),
      b('Guard-cell chloroplasts make some ATP and sugars in light.', 'محافظ خلیے کے کلوروپلاسٹ روشنی میں کچھ ATP اور شکر بناتے ہیں۔'),
      b('They glow brighter in this scene in stronger light.', 'اس منظر میں تیز روشنی میں یہ زیادہ روشن ہوتے ہیں۔'),
      b('They are smaller and fewer than those in mesophyll cells.', 'یہ میزوفل خلیات کے کلوروپلاسٹ سے چھوٹے اور کم ہوتے ہیں۔'),
    ],
    sizeLabel: '≈ 2–5 µm', boardTags: ['organelle', 'stomata'],
    adv: {
      summary: b('Guard-cell chloroplasts carry out photosynthetic electron transport and store starch that is broken down in the morning, supplying malate and energy for opening.', 'محافظ خلیے کے کلوروپلاسٹ ضیائی الیکٹران ٹرانسپورٹ کرتے اور نشاستہ جمع کرتے ہیں جو صبح ٹوٹ کر کھلنے کے لیے میلیٹ اور توانائی دیتا ہے۔'),
      facts: [
        b('Their Calvin-cycle activity is low, so most carbon for the leaf is fixed in the mesophyll.', 'ان میں کیلون سائیکل کی سرگرمی کم ہوتی ہے، اس لیے پتے کا زیادہ تر کاربن میزوفل میں جڑتا ہے۔'),
        b('Starch breakdown in blue light provides malate and sugars as osmolytes.', 'نیلی روشنی میں نشاستے کا ٹوٹنا میلیٹ اور شکر بطور تناضحی مادہ دیتا ہے۔'),
        b('Chloroplast signals contribute to the stomatal response to CO₂ and red light.', 'کلوروپلاسٹ کے اشارے CO₂ اور سرخ روشنی پر روزنوں کے ردِعمل میں حصہ ڈالتے ہیں۔'),
      ],
    },
  }),
  mk({
    id: 'L05.photorespiration', label: b('Photorespiration Risk', 'ضیائی تنفس کا خطرہ'), kind: 'process', position: P(0, -1.4, 0), focusDistance: 5,
    summary: b('When stomata close in hot, bright weather, CO₂ runs low and O₂ builds up inside the leaf, so RuBisCO wastes energy.', 'گرم اور روشن موسم میں روزنے بند ہوں تو پتے کے اندر CO₂ کم اور O₂ جمع ہو جاتی ہے اور RuBisCO توانائی ضائع کرتا ہے۔'),
    role: b('Shows the trade-off: closing saves water but can lower the net rate of photosynthesis.', 'سودا دکھاتا ہے: بند ہونے سے پانی بچتا ہے مگر ضیائی تالیف کی خالص شرح گھٹ سکتی ہے۔'),
    facts: [
      b('RuBisCO can react with O₂ instead of CO₂.', 'RuBisCO، CO₂ کی بجائے O₂ سے بھی تعامل کر سکتا ہے۔'),
      b('That reaction (photorespiration) wastes energy and releases CO₂ again.', 'یہ تعامل (ضیائی تنفس) توانائی ضائع کرتا اور CO₂ دوبارہ خارج کرتا ہے۔'),
      b('It is worse at high temperature and when CO₂ is low.', 'زیادہ درجہ حرارت اور کم CO₂ میں یہ بڑھ جاتا ہے۔'),
      b('C4 plants such as maize and sugarcane largely avoid it.', 'مکئی اور گنے جیسے C4 پودے اس سے بڑی حد تک بچتے ہیں۔'),
      b('A warning appears in the panel when stomata are closed in the heat.', 'گرمی میں روزنے بند ہوں تو پینل میں انتباہ ظاہر ہوتا ہے۔'),
    ],
    formula: 'RuBP + O₂ → 3-PGA + 2-phosphoglycolate', boardTags: ['photorespiration', 'C3 vs C4'],
    adv: {
      summary: b('RuBisCO oxygenase activity rises with temperature because CO₂ solubility falls faster than O₂ solubility and the enzyme’s CO₂/O₂ specificity declines; closed stomata lower Ci further.', 'درجہ حرارت بڑھنے سے RuBisCO کی آکسیجنیز سرگرمی بڑھتی ہے کیونکہ CO₂ کی حلالیت O₂ سے تیز گھٹتی ہے اور خامرے کی CO₂/O₂ خصوصیت کم ہوتی ہے؛ بند روزنے Ci کو مزید گھٹاتے ہیں۔'),
      facts: [
        b('2-phosphoglycolate is salvaged through chloroplast, peroxisome and mitochondrion in the C2 cycle.', '2-فاسفوگلائیکولیٹ کو کلوروپلاسٹ، پیروکسی سوم اور مائٹوکانڈریا کے C2 چکر میں بچایا جاتا ہے۔'),
        b('In many C3 plants photorespiration can offset a large share of gross carbon gain in hot conditions.', 'کئی C3 پودوں میں گرم حالات میں ضیائی تنفس مجموعی کاربن حاصل کا بڑا حصہ کم کر سکتا ہے۔'),
        b('CAM plants avoid the problem by opening stomata at night and concentrating CO₂ by day.', 'CAM پودے رات کو روزنے کھول کر اور دن میں CO₂ مرتکز کر کے اس مسئلے سے بچتے ہیں۔'),
      ],
    },
  }),
];

/* ---------------- quiz ---------------- */
type Q = [question: Bi, options: [Bi, Bi, Bi, Bi], correct: 0 | 1 | 2 | 3, explanation: Bi, depth: 'basic' | 'advanced', node?: string];
const mq = (n: number, q: Q): QuizItem => ({
  id: `L05-q${n}`, levelId: 'L05', question: q[0], options: q[1], correct: q[2], explanation: q[3], depth: q[4], nodeId: q[5], boardStyle: q[4] === 'basic',
});

export const quiz: QuizItem[] = [
  mq(1, [b('Which cells open and close a stoma?', 'روزن کو کون سے خلیات کھولتے اور بند کرتے ہیں؟'),
    [b('Palisade cells', 'پیلی سیڈ خلیات'), b('Guard cells', 'محافظ خلیات'), b('Xylem vessels', 'زائلم ویسلز'), b('Sieve tubes', 'چھلنی نلیاں')], 1,
    b('A pair of guard cells surrounds each stoma and changes shape to control the pore.', 'ہر روزن کو محافظ خلیات کا جوڑا گھیرتا ہے اور شکل بدل کر سوراخ قابو کرتا ہے۔'), 'basic', 'L05.guard-cell']),
  mq(2, [b('What happens to the stoma when guard cells become turgid?', 'محافظ خلیات کے ٹرگڈ ہونے پر روزن کا کیا ہوتا ہے؟'),
    [b('It closes', 'بند ہو جاتا ہے'), b('It opens', 'کھل جاتا ہے'), b('It disappears', 'غائب ہو جاتا ہے'), b('Nothing', 'کچھ نہیں ہوتا')], 1,
    b('Turgid guard cells bow apart and the pore opens.', 'ٹرگڈ محافظ خلیات مڑ کر الگ ہوتے ہیں اور سوراخ کھل جاتا ہے۔'), 'basic', 'L05.turgor']),
  mq(3, [b('Which gas enters the leaf through open stomata for photosynthesis?', 'ضیائی تالیف کے لیے کھلے روزنوں سے کون سی گیس پتے میں داخل ہوتی ہے؟'),
    [b('Oxygen', 'آکسیجن'), b('Nitrogen', 'نائٹروجن'), b('Carbon dioxide', 'کاربن ڈائی آکسائیڈ'), b('Hydrogen', 'ہائیڈروجن')], 2,
    b('CO₂ diffuses in and is fixed in the Calvin cycle.', 'CO₂ اندر پھیلتی اور کیلون سائیکل میں جڑتی ہے۔'), 'basic', 'L05.co2-entry']),
  mq(4, [b('Why do stomata usually close at night?', 'روزنے عموماً رات کو کیوں بند ہوتے ہیں؟'),
    [b('No light signal, so guard cells lose turgor and water loss is saved', 'روشنی کا اشارہ نہیں ہوتا، اس لیے محافظ خلیات کا ٹرگر گھٹتا اور پانی بچتا ہے'), b('Because CO₂ is poisonous at night', 'کیونکہ رات کو CO₂ زہریلی ہوتی ہے'), b('Because the sun heats them', 'کیونکہ سورج انہیں گرم کرتا ہے'), b('Because xylem stops', 'کیونکہ زائلم رک جاتا ہے')], 0,
    b('Without light the K⁺ uptake stops, turgor falls and the pore closes, saving water.', 'روشنی کے بغیر K⁺ کا جذب رک جاتا، ٹرگر گھٹتا اور سوراخ بند ہو کر پانی بچتا ہے۔'), 'basic', 'L05.guard-cell']),
  mq(5, [b('Which ion movement into guard cells makes water enter by osmosis?', 'محافظ خلیات میں کون سے آئن کا داخلہ تناضح سے پانی کھینچتا ہے؟'),
    [b('Na⁺ out', 'Na⁺ کا اخراج'), b('K⁺ in', 'K⁺ کا داخلہ'), b('Ca²⁺ out', 'Ca²⁺ کا اخراج'), b('Fe²⁺ in', 'Fe²⁺ کا داخلہ')], 1,
    b('K⁺ (with anions) lowers the water potential inside, so water enters.', 'K⁺ (منفی آئنوں کے ساتھ) اندر آبی پوٹینشل کم کرتے ہیں، اس لیے پانی داخل ہوتا ہے۔'), 'basic', 'L05.potassium-ions']),
  mq(6, [b('Guard cells differ from other epidermal cells because they have:', 'محافظ خلیات بشرے کے دوسرے خلیات سے اس طرح مختلف ہیں کہ ان میں:'),
    [b('chloroplasts', 'کلوروپلاسٹ ہوتے ہیں'), b('no cell wall', 'خلوی دیوار نہیں ہوتی'), b('no nucleus', 'مرکزہ نہیں ہوتا'), b('lignified walls', 'لگنن والی دیواریں ہوتی ہیں')], 0,
    b('Guard cells contain chloroplasts; ordinary epidermal cells usually do not.', 'محافظ خلیات میں کلوروپلاسٹ ہوتے ہیں؛ عام بشرہ خلیات میں عموماً نہیں ہوتے۔'), 'basic', 'L05.guard-cell']),
  mq(7, [b('Which hormone signals stomata to close during drought?', 'خشک سالی میں کون سا ہارمون روزنوں کو بند ہونے کا اشارہ دیتا ہے؟'),
    [b('Auxin', 'آکسن'), b('Abscisic acid (ABA)', 'ایبسیسک ایسڈ (ABA)'), b('Gibberellin', 'جبرلین'), b('Ethylene', 'ایتھیلین')], 1,
    b('ABA rises in water stress and triggers K⁺ loss from guard cells.', 'پانی کی کمی میں ABA بڑھتا اور محافظ خلیات سے K⁺ نکلواتا ہے۔'), 'basic', 'L05.aba-signal']),
  mq(8, [b('Which is a function of the stomata other than letting CO₂ in?', 'CO₂ اندر آنے دینے کے علاوہ روزنوں کا کون سا کام ہے؟'),
    [b('Letting water vapour (transpiration) and O₂ out', 'آبی بخارات (عملِ تبخیر) اور O₂ کو باہر نکالنا'), b('Carrying sugar', 'شکر لے جانا'), b('Making wax', 'موم بنانا'), b('Absorbing minerals', 'معدنیات جذب کرنا')], 0,
    b('Water vapour and O₂ diffuse out through the open pore.', 'آبی بخارات اور O₂ کھلے سوراخ سے باہر نکلتے ہیں۔'), 'basic', 'L05.water-vapour']),
  mq(9, [b('Grasses such as wheat and maize have guard cells that are:', 'گندم اور مکئی جیسی گھاسوں کے محافظ خلیات کیسے ہوتے ہیں؟'),
    [b('kidney shaped', 'گردہ نما'), b('dumb-bell shaped', 'ڈمبل نما'), b('square', 'چوکور'), b('absent', 'موجود نہیں ہوتے')], 1,
    b('Grass guard cells are dumb-bell shaped with subsidiary cells beside them.', 'گھاس کے محافظ خلیات ڈمبل نما ہوتے ہیں اور ان کے پہلو میں ذیلی خلیات ہوتے ہیں۔'), 'basic', 'L05.subsidiary-cell']),
  mq(10, [b('Which statement about the guard-cell wall is correct?', 'محافظ خلیے کی دیوار کے بارے میں کون سا بیان درست ہے؟'),
    [b('The wall next to the pore is thicker than the outer wall', 'سوراخ کی طرف کی دیوار بیرونی دیوار سے موٹی ہوتی ہے'), b('It is equally thick everywhere', 'ہر جگہ برابر موٹی ہوتی ہے'), b('It has no cellulose', 'اس میں سیلولوز نہیں ہوتا'), b('It is made of wax', 'یہ موم سے بنی ہوتی ہے')], 0,
    b('The thick inner wall stretches less, so the cell bows outward and the pore opens.', 'موٹی اندرونی دیوار کم کھنچتی ہے، اس لیے خلیہ باہر کی طرف مڑتا اور سوراخ کھلتا ہے۔'), 'basic', 'L05.turgor']),
  mq(11, [b('Which sequence correctly describes light-induced stomatal opening?', 'روشنی سے روزن کھلنے کی درست ترتیب کون سی ہے؟'),
    [b('Blue light → H⁺-ATPase pumps H⁺ out → K⁺ enters → water enters → turgor rises', 'نیلی روشنی ← H⁺-ATPase H⁺ باہر نکالتا ہے ← K⁺ داخل ← پانی داخل ← ٹرگر بڑھتا ہے'), b('Blue light → K⁺ leaves → water leaves → turgor falls', 'نیلی روشنی ← K⁺ خارج ← پانی خارج ← ٹرگر گھٹتا ہے'), b('ABA binds → H⁺-ATPase on → K⁺ enters', 'ABA جڑتا ہے ← H⁺-ATPase آن ← K⁺ داخل'), b('CO₂ rises → proton pump on → pore opens', 'CO₂ بڑھتی ہے ← پروٹان پمپ آن ← سوراخ کھلتا ہے')], 0,
    b('Phototropin signalling activates the proton pump; hyperpolarisation drives K⁺ uptake and osmotic water entry.', 'فوٹوٹروپن اشارہ پروٹان پمپ فعال کرتا ہے؛ ہائپر پولرائزیشن K⁺ کا جذب اور تناضحی پانی کا داخلہ چلاتی ہے۔'), 'advanced', 'L05.h-atpase']),
  mq(12, [b('Why do radial cellulose microfibrils make guard cells bow outward rather than just get fatter?', 'رداس رخ سیلولوز ریشے محافظ خلیات کو موٹا کرنے کی بجائے باہر کی طرف کیوں موڑتے ہیں؟'),
    [b('They resist widening, so turgor lengthens the cell and the thick ventral wall makes it curve', 'یہ چوڑائی کو روکتے ہیں، اس لیے ٹرگر خلیے کو لمبا کرتا اور موٹی اندرونی دیوار اسے خمیدہ کرتی ہے'), b('They pump water', 'یہ پانی پمپ کرتے ہیں'), b('They are made of lignin', 'یہ لگنن کے بنے ہوتے ہیں'), b('They stretch freely in all directions', 'یہ ہر رخ آزادانہ کھنچتے ہیں')], 0,
    b('Anisotropic wall reinforcement turns isotropic pressure into lengthening and bending.', 'دیوار کی یک رخی مضبوطی ہمہ جہتی دباؤ کو لمبائی اور خم میں بدلتی ہے۔'), 'advanced', 'L05.microfibrils']),
  mq(13, [b('In water-potential terms, accumulation of K⁺ and anions in the guard cell causes:', 'آبی پوٹینشل کے لحاظ سے محافظ خلیے میں K⁺ اور منفی آئنوں کے جمع ہونے سے کیا ہوتا ہے؟'),
    [b('Ψs becomes more negative, so Ψw falls and water enters until Ψp rises', 'Ψs زیادہ منفی ہوتا ہے، اس لیے Ψw گھٹتا اور پانی داخل ہوتا ہے یہاں تک کہ Ψp بڑھ جائے'), b('Ψp becomes negative immediately', 'Ψp فوراً منفی ہو جاتا ہے'), b('Ψs becomes positive', 'Ψs مثبت ہو جاتا ہے'), b('Water leaves the cell', 'پانی خلیے سے نکل جاتا ہے')], 0,
    b('Ψw = Ψs + Ψp; more solute lowers Ψs and draws water in until turgor balances.', 'Ψw = Ψs + Ψp؛ زیادہ محلول Ψs کم کرتا اور ٹرگر کے توازن تک پانی اندر کھینچتا ہے۔'), 'advanced', 'L05.turgor']),
  mq(14, [b('Which ABA-signalling step directly lets K⁺ leave the guard cell?', 'ABA کے اشارے کا کون سا مرحلہ براہ راست K⁺ کو محافظ خلیے سے نکلنے دیتا ہے؟'),
    [b('Anion efflux depolarises the membrane and opens outward K⁺ channels', 'منفی آئن کا اخراج جھلی ڈی پولرائز کر کے باہر والی K⁺ نالیاں کھولتا ہے'), b('Activation of the H⁺-ATPase', 'H⁺-ATPase کا فعال ہونا'), b('Opening of inward K⁺ channels', 'اندر والی K⁺ نالیوں کا کھلنا'), b('Synthesis of chlorophyll', 'کلوروفل کا بننا')], 0,
    b('SLAC1 anion release depolarises the cell; GORK then conducts K⁺ out.', 'SLAC1 سے منفی آئن نکل کر خلیے کو ڈی پولرائز کرتے ہیں؛ پھر GORK K⁺ باہر نکالتی ہے۔'), 'advanced', 'L05.aba-signal']),
  mq(15, [b('Why does a hot day with closed stomata raise photorespiration in a C3 plant?', 'گرم دن میں روزنے بند ہونے سے C3 پودے میں ضیائی تنفس کیوں بڑھتا ہے؟'),
    [b('Low internal CO₂ and rising O₂ favour RuBisCO’s oxygenase reaction, and heat strengthens it', 'کم اندرونی CO₂ اور بڑھتی O₂ RuBisCO کی آکسیجنیز تعامل کو بڑھاتی ہیں اور گرمی اسے مزید تقویت دیتی ہے'), b('Because RuBisCO stops working', 'کیونکہ RuBisCO کام کرنا چھوڑ دیتا ہے'), b('Because water splits faster', 'کیونکہ پانی تیزی سے ٹوٹتا ہے'), b('Because ATP is used up by guard cells', 'کیونکہ ATP محافظ خلیات استعمال کر لیتے ہیں')], 0,
    b('A higher O₂:CO₂ ratio at the active site, worsened by temperature, increases oxygenation of RuBP.', 'فعال مقام پر O₂:CO₂ کا بڑھا تناسب، جو درجہ حرارت سے مزید بگڑتا ہے، RuBP کی آکسیجنیشن بڑھاتا ہے۔'), 'advanced', 'L05.photorespiration']),
  mq(16, [b('How do CAM plants such as cactus reduce water loss?', 'کیکٹس جیسے CAM پودے پانی کا ضیاع کیسے کم کرتے ہیں؟'),
    [b('Open stomata at night, store CO₂ as malic acid, and use it by day with stomata closed', 'رات کو روزنے کھولتے، CO₂ کو میلک ایسڈ کی شکل میں جمع کرتے اور دن میں بند روزنوں کے ساتھ استعمال کرتے ہیں'), b('Never open stomata', 'روزنے کبھی نہیں کھولتے'), b('Open stomata only at noon', 'روزنے صرف دوپہر کو کھولتے ہیں'), b('Have no guard cells', 'ان میں محافظ خلیات نہیں ہوتے')], 0,
    b('Night-time opening in cool, humid air saves water; malate is decarboxylated by day behind closed stomata.', 'ٹھنڈی نم ہوا میں رات کا کھلاؤ پانی بچاتا ہے؛ دن میں بند روزنوں کے پیچھے میلیٹ سے CO₂ آزاد ہوتی ہے۔'), 'advanced', 'L05.guard-cell']),
];
