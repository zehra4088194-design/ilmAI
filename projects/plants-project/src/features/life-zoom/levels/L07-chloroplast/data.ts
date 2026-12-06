import type { Bi, LevelMeta, NodeDef, NodeKind, QuizItem, Vec3, LevelId } from '../../core/types';
/** PURE DATA — no React/three imports. Level 7: the chloroplast (≈ 5 µm). */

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
  id: 'L07', order: 7,
  title: { en: 'Chloroplast', ur: 'کلوروپلاسٹ' },
  tagline: { en: 'A solar power station with two rooms', ur: 'دو حصوں والا شمسی بجلی گھر' },
  scaleLog10m: -5.3, scaleLabel: '≈ 5 µm',
  theme: { sky: '#04140f', accent: '#4ade80' },
  labelTargets: ['L07.outer-membrane', 'L07.inner-membrane', 'L07.intermembrane-space', 'L07.stroma', 'L07.thylakoid-lumen', 'L07.granum', 'L07.stroma-lamella', 'L07.starch-granule'],
};

export const nodes: NodeDef[] = [
  make({
    id: 'L07.outer-membrane', kind: 'structure', label: ['Outer Membrane', 'بیرونی جھلی'], position: [-1.67, 0.89, 0.985], focusDistance: 3.5,
    summary: ['The smooth outer membrane of the chloroplast’s double envelope.', 'کلوروپلاسٹ کے دوہرے غلاف کی ہموار بیرونی جھلی۔'],
    role: ['Acts as the outer skin; lets small molecules pass through porin channels and receives imported proteins.', 'بیرونی کھال کا کام کرتی ہے؛ پورِن نالیوں سے چھوٹے مالیکیول گزرنے دیتی ہے اور درآمد شدہ پروٹینز وصول کرتی ہے۔'],
    facts: [
      ['A chloroplast is surrounded by two membranes: this is the outer one.', 'کلوروپلاسٹ دو جھلیوں میں گھرا ہوتا ہے: یہ ان میں سے بیرونی ہے۔'],
      ['It is quite permeable: porin-like channels let small molecules and ions through.', 'یہ کافی قابلِ نفوذ ہے: پورِن نما نالیاں چھوٹے مالیکیول اور آئن گزرنے دیتی ہیں۔'],
      ['Each membrane is only about 6–8 nm thick; the whole envelope is far thinner than the drawing shows.', 'ہر جھلی صرف تقریباً 6 تا 8 nm موٹی ہوتی ہے؛ پورا غلاف تصویر سے کہیں زیادہ باریک ہے۔'],
      ['Proteins made in the cytosol enter through the TOC protein gate in this membrane.', 'سائٹوسول میں بنے پروٹینز اس جھلی میں موجود TOC پروٹین دروازے سے اندر آتے ہیں۔'],
    ],
    size: '≈ 6–8 nm thick', tags: ['Class 9 Biology', 'Chloroplast structure'],
    adv: {
      summary: ['The TOC complex (Translocon at the Outer envelope membrane of Chloroplasts) recognises the transit peptide of imported proteins.', 'TOC کمپلیکس (کلوروپلاسٹ کی بیرونی جھلی کا ٹرانسلوکون) درآمد ہونے والے پروٹینز کے ٹرانزٹ پیپٹائیڈ کو پہچانتا ہے۔'],
      facts: [
        ['The envelope is rich in galactolipids (MGDG, DGDG), not phospholipids, like cyanobacterial membranes.', 'غلاف میں فاسفولپڈ کی بجائے گیلیکٹولپڈ (MGDG، DGDG) بھرپور ہوتے ہیں، جیسے سائینو بیکٹیریا کی جھلیاں۔'],
        ['The outer membrane is thought to derive from the cyanobacterium’s outer membrane in endosymbiosis.', 'خیال کیا جاتا ہے کہ بیرونی جھلی ہم زیستی کے دوران سائینو بیکٹیریم کی بیرونی جھلی سے آئی۔'],
      ],
    },
  }),
  make({
    id: 'L07.inner-membrane', kind: 'structure', label: ['Inner Membrane', 'اندرونی جھلی'], position: [-1.6, -0.83, 0.924], focusDistance: 3.5,
    summary: ['The inner membrane of the envelope: the true selective barrier between cytosol and stroma.', 'غلاف کی اندرونی جھلی: سائٹوسول اور سٹروما کے درمیان اصل انتخابی رکاوٹ۔'],
    role: ['Controls exactly which molecules (e.g. phosphate, triose phosphate, ATP/ADP) enter or leave the stroma.', 'طے کرتی ہے کہ کون سے مالیکیول (مثلاً فاسفیٹ، ٹرائیوز فاسفیٹ، ATP/ADP) سٹروما میں آئیں یا نکلیں۔'],
    facts: [
      ['It is selectively permeable and holds many transport proteins.', 'یہ انتخابی نفوذ پذیر ہے اور اس میں بہت سے ٹرانسپورٹ پروٹینز ہیں۔'],
      ['It contains no chlorophyll; chlorophyll is only in the thylakoid membranes.', 'اس میں کلوروفل نہیں ہوتا؛ کلوروفل صرف تھائلاکوئڈ جھلیوں میں ہوتا ہے۔'],
      ['The triose phosphate translocator swaps G3P (out) for phosphate (in).', 'ٹرائیوز فاسفیٹ ٹرانسلوکیٹر G3P (باہر) کو فاسفیٹ (اندر) سے بدلتا ہے۔'],
      ['The inner membrane surrounds the stroma; the thylakoids are separate sacs inside it.', 'اندرونی جھلی سٹروما کو گھیرتی ہے؛ تھائلاکوئڈ اس کے اندر الگ تھیلیاں ہیں۔'],
    ],
    size: '≈ 6–8 nm thick', tags: ['Class 9 Biology', 'Chloroplast structure'],
    adv: {
      summary: ['The TIC complex lets pre-proteins through the inner membrane; chaperones then pull them into the stroma.', 'TIC کمپلیکس پیش پروٹینز کو اندرونی جھلی سے گزارتا ہے؛ پھر چیپرون انہیں سٹروما میں کھینچ لیتے ہیں۔'],
      facts: [
        ['Transporters include the triose-phosphate/phosphate translocator (TPT), the ATP/ADP carrier and dicarboxylate carriers.', 'ٹرانسپورٹرز میں ٹرائیوز فاسفیٹ/فاسفیٹ ٹرانسلوکیٹر (TPT)، ATP/ADP کیریئر اور ڈائی کاربوکسیلیٹ کیریئر شامل ہیں۔'],
        ['CO₂ itself crosses the envelope by simple diffusion (and partly via aquaporins).', 'CO₂ خود غلاف سے سادہ پھیلاؤ سے (اور جزوی طور پر ایکوا پورنز سے) گزرتی ہے۔'],
      ],
    },
  }),
  make({
    id: 'L07.intermembrane-space', kind: 'structure', label: ['Intermembrane Space', 'بین الجھلی خلا'], position: [-2.31, 0, 0.955], focusDistance: 3.2,
    summary: ['The very thin gap between the outer and inner membranes (exaggerated in the drawing).', 'بیرونی اور اندرونی جھلیوں کے درمیان انتہائی باریک خلا (تصویر میں بڑھا کر دکھایا گیا)۔'],
    role: ['A narrow compartment through which small molecules pass on their way in or out.', 'ایک تنگ حصہ جہاں سے چھوٹے مالیکیول اندر یا باہر جاتے ہوئے گزرتے ہیں۔'],
    facts: [
      ['It lies between the two envelope membranes and is only ~10–20 nm wide.', 'یہ غلاف کی دو جھلیوں کے درمیان ہوتا ہے اور صرف تقریباً 10 تا 20 nm چوڑا ہے۔'],
      ['Small molecules and ions move through it freely because the outer membrane is porous.', 'چھوٹے مالیکیول اور آئن اس میں آزادی سے چلتے ہیں کیونکہ بیرونی جھلی مسام دار ہے۔'],
      ['Do not confuse it with the thylakoid lumen: that lies inside the thylakoid sacs.', 'اسے تھائلاکوئڈ لیومن سے خلط ملط نہ کریں: وہ تھائلاکوئڈ تھیلیوں کے اندر ہوتا ہے۔'],
      ['Chloroplasts and mitochondria both have an intermembrane space because both have a double membrane.', 'کلوروپلاسٹ اور مائٹوکانڈریا دونوں میں دوہری جھلی کی وجہ سے بین الجھلی خلا ہوتا ہے۔'],
    ],
    size: '≈ 10–20 nm', tags: ['Class 11 Biology'],
    adv: {
      summary: ['Unlike mitochondria, the chloroplast intermembrane space plays no role in energy conversion; the proton gradient is across the thylakoid, not the envelope.', 'مائٹوکانڈریا کے برعکس کلوروپلاسٹ کا بین الجھلی خلا توانائی کی تبدیلی میں کردار ادا نہیں کرتا؛ پروٹان گریڈینٹ تھائلاکوئڈ پر ہوتا ہے، غلاف پر نہیں۔'],
      facts: [
        ['It contains a few soluble proteins and the peptidoglycan-like remnants in some lineages (e.g. glaucophytes).', 'اس میں چند حل پذیر پروٹینز ہوتے ہیں اور بعض نسبوں (مثلاً گلاؤکوفائٹس) میں پیپٹائیڈو گلائکن نما باقیات ملتی ہیں۔'],
        ['Proteins destined for the thylakoid lumen can cross it on the way in.', 'تھائلاکوئڈ لیومن کے لیے مخصوص پروٹینز اندر آتے ہوئے اس سے گزر سکتے ہیں۔'],
      ],
    },
  }),
  make({
    id: 'L07.stroma', kind: 'structure', label: ['Stroma', 'سٹروما'], position: [1.4, -0.3, 0.2], focusDistance: 4, zoomTo: 'L10',
    summary: ['The thick fluid filling the chloroplast around the thylakoids. Double-tap to zoom into the Calvin cycle.', 'تھائلاکوئڈ کے گرد کلوروپلاسٹ کو بھرنے والا گاڑھا مائع۔ کیلون سائیکل میں جانے کے لیے ڈبل ٹیپ کریں۔'],
    role: ['Site of the Calvin cycle: uses ATP and NADPH from the thylakoids to turn CO₂ into sugar.', 'کیلون سائیکل کی جگہ: تھائلاکوئڈ سے آنے والے ATP اور NADPH سے CO₂ کو شکر میں بدلتا ہے۔'],
    facts: [
      ['The stroma contains enzymes (above all RuBisCO), circular DNA, 70S ribosomes and starch grains.', 'سٹروما میں خامرے (خصوصاً RuBisCO)، دائرہ نما DNA، 70S رائبوسومز اور نشاستے کے دانے ہوتے ہیں۔'],
      ['The Calvin cycle (light-independent reactions) takes place here.', 'کیلون سائیکل (روشنی سے آزاد تعاملات) یہیں ہوتا ہے۔'],
      ['RuBisCO may make up about half of all soluble leaf protein.', 'RuBisCO پتے کے کل حل پذیر پروٹین کا تقریباً آدھا ہو سکتا ہے۔'],
      ['In light the stroma becomes more alkaline (pH ≈ 8), which switches Calvin-cycle enzymes on.', 'روشنی میں سٹروما زیادہ قلوی (pH ≈ 8) ہو جاتا ہے جو کیلون سائیکل کے خامروں کو فعال کرتا ہے۔'],
    ],
    formula: '3CO₂ + 9ATP + 6NADPH → G3P + 9ADP + 8Pᵢ + 6NADP⁺', size: 'fills the chloroplast', tags: ['Class 9 Biology', 'Calvin cycle'],
    adv: {
      summary: ['Light switches the stroma towards pH ≈ 8, higher Mg²⁺ and a reduced ferredoxin–thioredoxin pool, activating RuBisCO activase, FBPase, SBPase and others.', 'روشنی سٹروما کو pH ≈ 8، زیادہ Mg²⁺ اور ریڈیوسڈ فیرڈاکسن–تھائیوریڈاکسن کی طرف لے جاتی ہے جو RuBisCO ایکٹیویز، FBPase اور SBPase وغیرہ کو فعال کرتا ہے۔'],
      facts: [
        ['This light regulation is why “dark reaction” is misleading — the Calvin cycle stops soon after the light is off.', 'اسی روشنی کی ریگولیشن کی وجہ سے “ڈارک ری ایکشن” گمراہ کن نام ہے — روشنی بند ہوتے ہی کیلون سائیکل جلد رک جاتا ہے۔'],
        ['Stroma also holds plastoglobuli (lipid droplets) and the nucleoids of the chloroplast genome.', 'سٹروما میں پلاسٹوگلوبیولز (چکنائی کے قطرے) اور کلوروپلاسٹ جینوم کے نیوکلیوئیڈ بھی ہوتے ہیں۔'],
      ],
      formula: '3CO₂ + 9ATP + 6NADPH → G3P + 9ADP + 8Pᵢ + 6NADP⁺',
    },
  }),
  make({
    id: 'L07.thylakoid-lumen', kind: 'structure', label: ['Thylakoid Lumen', 'تھائلاکوئڈ لیومن'], position: [-0.9, 0.2, 0.62], focusDistance: 2.6,
    summary: ['The fluid-filled inside of a thylakoid disc (shown in cutaway on the front granum).', 'تھائلاکوئڈ ڈسک کا مائع سے بھرا اندرونی حصہ (سامنے والے گرینم میں کٹ کر دکھایا گیا)۔'],
    role: ['Water is split on its side and protons pile up in it; their flow back out through ATP synthase makes ATP.', 'پانی اسی طرف ٹوٹتا ہے اور پروٹان اس میں جمع ہوتے ہیں؛ ATP سنتھیز سے ان کی واپسی ATP بناتی ہے۔'],
    facts: [
      ['All thylakoids of a chloroplast are joined, so they share one connected lumen.', 'ایک کلوروپلاسٹ کے تمام تھائلاکوئڈ جڑے ہوتے ہیں، یوں ان کا ایک ہی جڑا ہوا لیومن ہے۔'],
      ['Water splitting releases O₂ and H⁺ into the lumen.', 'پانی ٹوٹنے سے O₂ اور H⁺ لیومن میں آتے ہیں۔'],
      ['Protons make the lumen acidic (pH ≈ 4–5) compared with the stroma (pH ≈ 8).', 'پروٹان لیومن کو سٹروما (pH ≈ 8) کے مقابلے میں تیزابی (pH ≈ 4–5) بناتے ہیں۔'],
      ['The mobile copper protein plastocyanin carries electrons through the lumen.', 'حرکت پذیر تانبے والا پروٹین پلاسٹوسائینن لیومن میں الیکٹران لے جاتا ہے۔'],
    ],
    formula: '2H₂O → O₂ + 4H⁺ + 4e⁻', size: 'a few nm wide', tags: ['Class 11 Biology', 'Light reactions'],
    adv: {
      summary: ['The proton-motive force is mainly the ΔpH (and a smaller Δψ) across the thylakoid membrane; ~14 H⁺ are needed per 3 ATP at ATP synthase’s c₁₄ ring.', 'پروٹان موٹو فورس بنیادی طور پر تھائلاکوئڈ جھلی کے آر پار ΔpH (اور کم Δψ) ہے؛ ATP سنتھیز کے c₁₄ حلقے کے ساتھ 3 ATP کے لیے تقریباً 14 H⁺ چاہییں۔'],
      facts: [
        ['Lumen volume is tiny (~5 nm gap), so a few protons change its pH quickly; buffering is low.', 'لیومن کا حجم بہت کم (تقریباً 5 nm خلا) ہے، اس لیے چند پروٹان بھی pH تیزی سے بدل دیتے ہیں۔'],
        ['Low lumen pH also triggers photoprotection (NPQ) via PsbS and violaxanthin de-epoxidase.', 'کم لیومن pH PsbS اور وائلاگزینتھن ڈی ایپاکسیڈیز کے ذریعے فوٹو پروٹیکشن (NPQ) بھی چالو کرتا ہے۔'],
      ],
      formula: '2H₂O → O₂ + 4H⁺ + 4e⁻',
    },
  }),
  make({
    id: 'L07.granum', kind: 'structure', label: ['Granum', 'گرینم'], position: [-0.9, 0.2, 0.45], focusDistance: 2.6, zoomTo: 'L08',
    summary: ['A stack of flat thylakoid discs like a pile of coins (plural: grana). Double-tap to zoom into the thylakoid membrane.', 'چپٹی تھائلاکوئڈ ڈسکوں کا ڈھیر، جیسے سکوں کی گڈی (جمع: گرینا)۔ تھائلاکوئڈ جھلی میں جانے کے لیے ڈبل ٹیپ کریں۔'],
    role: ['Packs lots of chlorophyll-bearing membrane into a small space to capture light and run the light reactions.', 'تھوڑی جگہ میں کلوروفل والی بہت سی جھلی سمو کر روشنی پکڑتا اور ضیائی تعاملات چلاتا ہے۔'],
    facts: [
      ['Each granum is a stack of about 10–20 thylakoids and is roughly 300–600 nm across.', 'ہر گرینم تقریباً 10 تا 20 تھائلاکوئڈ کا ڈھیر ہے اور تقریباً 300 تا 600 nm چوڑا ہوتا ہے۔'],
      ['A chloroplast typically contains tens of grana.', 'ایک کلوروپلاسٹ میں عموماً درجنوں گرینا ہوتے ہیں۔'],
      ['The membranes contain chlorophyll, carotenoids and the photosystems.', 'جھلیوں میں کلوروفل، کیروٹینائڈ اور فوٹو سسٹم ہوتے ہیں۔'],
      ['The light reactions here make ATP, NADPH and O₂.', 'یہاں ضیائی تعاملات ATP، NADPH اور O₂ بناتے ہیں۔'],
    ],
    formula: '2H₂O + 2NADP⁺ + light → O₂ + 2NADPH + 2H⁺', size: '≈ 300–600 nm across', tags: ['Class 9 Biology', 'Light reactions'],
    adv: {
      summary: ['Photosystem II and LHCII are concentrated in the stacked (appressed) grana membranes; PSI and ATP synthase sit in unstacked regions (lateral heterogeneity).', 'فوٹو سسٹم II اور LHCII تہ بہ تہ (دبی ہوئی) گرینا جھلیوں میں مرتکز ہوتے ہیں؛ PSI اور ATP سنتھیز بغیر تہوں والے علاقوں میں ہوتے ہیں (پہلو کی عدم یکسانیت)۔'],
      facts: [
        ['Stacking is held together by LHCII–LHCII interactions and screened surface charges.', 'ڈھیر بننے کا عمل LHCII–LHCII تعامل اور سطحی چارجز کی اسکریننگ سے قائم رہتا ہے۔'],
        ['Stacking allows spill-over control between PSII and PSI and increases light capture per volume.', 'ڈھیر بننے سے PSII اور PSI کے درمیان توانائی کے اخراج پر قابو ملتا ہے اور فی حجم روشنی کی گرفت بڑھتی ہے۔'],
      ],
      formula: '2H₂O + 2NADP⁺ + light → O₂ + 2NADPH + 2H⁺',
    },
  }),
  make({
    id: 'L07.stroma-lamella', kind: 'structure', label: ['Stroma Lamella', 'سٹروما لیمیلا'], position: [-1.0, 0.1, 0.1], focusDistance: 3.4,
    summary: ['Unstacked thylakoid membranes that run through the stroma and join one granum to the next.', 'بغیر ڈھیر کی تھائلاکوئڈ جھلیاں جو سٹروما سے گزر کر ایک گرینم کو دوسرے سے جوڑتی ہیں۔'],
    role: ['Link all grana into one connected thylakoid network, so the lumen is continuous.', 'تمام گرینا کو ایک جڑے ہوئے تھائلاکوئڈ جال میں ملاتی ہیں تاکہ لیومن مسلسل رہے۔'],
    facts: [
      ['They are single flat thylakoids that connect grana and are also called intergranal lamellae.', 'یہ اکیلی چپٹی تھائلاکوئڈ ہیں جو گرینا کو جوڑتی ہیں اور انٹر گرینل لیمیلا بھی کہلاتی ہیں۔'],
      ['They are exposed to the stroma on both faces.', 'ان کی دونوں سطحیں سٹروما کے سامنے ہوتی ہیں۔'],
      ['They keep the thylakoid lumen as one continuous space.', 'یہ تھائلاکوئڈ لیومن کو ایک مسلسل خلا بنائے رکھتی ہیں۔'],
      ['They are rich in photosystem I and ATP synthase.', 'ان میں فوٹو سسٹم I اور ATP سنتھیز بہت ہوتے ہیں۔'],
    ],
    size: '≈ 20–50 nm thick', tags: ['Class 11 Biology'],
    adv: {
      summary: ['Models (e.g. the helical model) show lamellae winding around the grana stacks as slit-like connections to several discs.', 'ماڈلز (مثلاً ہیلیکل ماڈل) دکھاتے ہیں کہ لیمیلا گرینا کے ڈھیروں کے گرد لپٹ کر کئی ڈسکوں سے شگاف نما رابطے بناتی ہیں۔'],
      facts: [
        ['PSI and ATP synthase in lamellae are exposed to the stroma, so their products (NADPH, ATP) go straight to the Calvin enzymes.', 'لیمیلا میں PSI اور ATP سنتھیز سٹروما کے سامنے ہیں، اس لیے ان کی پیداوار (NADPH، ATP) سیدھی کیلون خامروں تک جاتی ہے۔'],
        ['Plastoquinone and plastocyanin diffuse between the grana and lamellae, coupling PSII and PSI.', 'پلاسٹوکوئنون اور پلاسٹوسائینن گرینا اور لیمیلا کے درمیان پھیل کر PSII اور PSI کو جوڑتے ہیں۔'],
      ],
    },
  }),
  make({
    id: 'L07.chloroplast-dna', kind: 'molecule', label: ['Chloroplast DNA', 'کلوروپلاسٹ DNA'], position: [2.05, 0.55, 0.4], focusDistance: 2.6,
    summary: ['A small circular DNA molecule lying in the stroma.', 'سٹروما میں موجود ایک چھوٹا دائرہ نما DNA مالیکیول۔'],
    role: ['Codes for some chloroplast proteins (e.g. RuBisCO’s large subunit and parts of the photosystems).', 'کچھ کلوروپلاسٹ پروٹینز کو کوڈ کرتا ہے (مثلاً RuBisCO کا بڑا ذیلی یونٹ اور فوٹو سسٹم کے کچھ حصے)۔'],
    facts: [
      ['It is circular, like bacterial DNA, and about 120–160 kilobase pairs long in most plants.', 'یہ بیکٹیریا کے DNA کی طرح دائرہ نما ہے اور زیادہ تر پودوں میں تقریباً 120 تا 160 کلو بیس جوڑے لمبا ہے۔'],
      ['It carries roughly 100 genes only; most chloroplast proteins come from nuclear genes.', 'اس میں تقریباً 100 جین ہوتے ہیں؛ کلوروپلاسٹ کے بیشتر پروٹینز نیوکلیائی جینز سے آتے ہیں۔'],
      ['Many copies sit in clusters called nucleoids.', 'کئی نقول نیوکلیوئیڈ نامی گچھوں میں ہوتی ہیں۔'],
      ['It supports the endosymbiont theory: chloroplasts descend from cyanobacteria.', 'یہ ہم زیستی نظریے کی تائید کرتا ہے: کلوروپلاسٹ سائینو بیکٹیریا کی اولاد ہیں۔'],
    ],
    size: '≈ 120–160 kb', tags: ['Class 11 Biology', 'Endosymbiosis'],
    adv: {
      summary: ['rbcL (RuBisCO large subunit) is plastid-encoded; rbcS (small subunit) is nuclear, so the enzyme needs two genomes.', 'rbcL (RuBisCO کا بڑا ذیلی یونٹ) پلاسٹڈ سے کوڈ ہے؛ rbcS (چھوٹا ذیلی یونٹ) نیوکلیائی ہے، اس لیے خامرے کو دو جینوم چاہییں۔'],
      facts: [
        ['In most flowering plants the chloroplast genome is inherited maternally (non-Mendelian).', 'اکثر پھول دار پودوں میں کلوروپلاسٹ جینوم ماں سے وراثت میں ملتا ہے (غیر مینڈیلی)۔'],
        ['Plastid genes include psbA (D1 of PSII), atpA/B, ndh and rRNA/tRNA genes with bacterial-type promoters.', 'پلاسٹڈ جینز میں psbA (PSII کا D1)، atpA/B، ndh اور بیکٹیریائی طرز کے پروموٹرز والے rRNA/tRNA جینز شامل ہیں۔'],
      ],
    },
  }),
  make({
    id: 'L07.starch-granule', kind: 'molecule', label: ['Starch Granule', 'نشاستے کا دانہ'], position: [0.95, -0.85, 0.55], focusDistance: 2.6,
    summary: ['A grain of starch, the chloroplast’s short-term sugar store.', 'نشاستے کا دانہ، کلوروپلاسٹ کا قلیل مدتی شکر کا ذخیرہ۔'],
    role: ['Stores sugar made by the Calvin cycle as starch during the day and releases it at night.', 'دن میں کیلون سائیکل سے بنی شکر کو نشاستے کی صورت میں جمع کرتا اور رات کو آزاد کرتا ہے۔'],
    facts: [
      ['Starch is a polymer of glucose (amylose + amylopectin).', 'نشاستہ گلوکوز کا پولیمر ہے (ایمائلوز + ایمائلوپیکٹن)۔'],
      ['Granules grow in the light (watch them swell when calvin turnover is high).', 'روشنی میں دانے بڑھتے ہیں (کیلون ٹرن اوور زیادہ ہو تو انہیں پھولتے دیکھیں)۔'],
      ['At night starch is broken down to sugar to feed the plant while there is no photosynthesis.', 'رات کو جب ضیائی تالیف نہیں ہوتی، نشاستہ ٹوٹ کر شکر بنتا ہے تاکہ پودے کو غذا ملتی رہے۔'],
      ['Sachs’ iodine test: starch turns blue-black, proving photosynthesis in lit parts of a leaf.', 'ساکس کا آیوڈین ٹیسٹ: نشاستہ نیلا سیاہ ہو جاتا ہے جو پتے کے روشن حصوں میں ضیائی تالیف ثابت کرتا ہے۔'],
    ],
    size: '≈ 1–2 µm', tags: ['Class 9 Biology', 'Sachs’ test'],
    adv: {
      summary: ['G3P is converted via fructose‑6‑P and glucose‑1‑P to ADP‑glucose, which starch synthase adds to the granule.', 'G3P، فرکٹوز‑6‑فاسفیٹ اور گلوکوز‑1‑فاسفیٹ سے ہوتا ہوا ADP‑گلوکوز بنتا ہے جسے سٹارچ سنتھیز دانے میں جوڑتا ہے۔'],
      facts: [
        ['At night, starch is degraded to maltose and glucose, exported by plastidic transporters to the cytosol for sucrose synthesis.', 'رات کو نشاستہ مالٹوز اور گلوکوز میں ٹوٹتا ہے جو پلاسٹڈ ٹرانسپورٹرز سے سائٹوسول جا کر سکروز بناتے ہیں۔'],
        ['It is “transitory starch”; storage starch of seeds/tubers is made in amyloplasts instead.', 'یہ “عارضی نشاستہ” ہے؛ بیجوں/ڈنڈیوں کا ذخیرہ نشاستہ امائلوپلاسٹ میں بنتا ہے۔'],
      ],
    },
  }),
  make({
    id: 'L07.ribosomes', kind: 'molecule', label: ['Chloroplast Ribosomes', 'کلوروپلاسٹ رائبوسومز'], position: [0.4, -1.0, 0.5], focusDistance: 2.6,
    summary: ['Tiny protein factories floating in the stroma; they are 70S, smaller than cytoplasmic 80S ribosomes.', 'سٹروما میں تیرتے ننھے پروٹین کارخانے؛ یہ 70S ہیں اور سائٹوپلازمک 80S رائبوسومز سے چھوٹے ہیں۔'],
    role: ['Translate the plastid’s own mRNAs into proteins for the photosystems and RuBisCO.', 'پلاسٹڈ کی اپنی mRNA کو فوٹو سسٹم اور RuBisCO کے لیے پروٹینز میں ترجمہ کرتے ہیں۔'],
    facts: [
      ['70S ribosomes consist of 30S and 50S subunits, like bacterial ribosomes.', '70S رائبوسومز 30S اور 50S ذیلی اکائیوں پر مشتمل ہیں، بیکٹیریا کے رائبوسومز کی طرح۔'],
      ['Mitochondria also have 70S ribosomes.', 'مائٹوکانڈریا میں بھی 70S رائبوسومز ہوتے ہیں۔'],
      ['They are about 20–25 nm across.', 'یہ تقریباً 20 تا 25 nm چوڑے ہوتے ہیں۔'],
      ['Their presence supports the idea that chloroplasts began as bacteria.', 'ان کی موجودگی اس خیال کی تائید کرتی ہے کہ کلوروپلاسٹ بیکٹیریا سے شروع ہوئے۔'],
    ],
    size: '≈ 20–25 nm', tags: ['Class 11 Biology', 'Endosymbiosis'],
    adv: {
      summary: ['Plastid translation is inhibited by chloramphenicol and erythromycin (like bacteria) but not by cycloheximide, which blocks cytosolic 80S ribosomes.', 'پلاسٹڈ ترجمہ کلورمفینیکول اور ایریتھرومائسن سے رکتا ہے (بیکٹیریا کی طرح) مگر سائیکلو ہیکسی مائیڈ سے نہیں جو سائٹوسولک 80S کو روکتا ہے۔'],
      facts: [
        ['They synthesise D1 of photosystem II (psbA) in light-dependent, rapid turnover.', 'یہ روشنی پر منحصر تیز دور میں فوٹو سسٹم II کا D1 (psbA) بناتے ہیں۔'],
        ['Many ribosomes attach to thylakoid membranes to insert membrane proteins co-translationally.', 'کئی رائبوسومز تھائلاکوئڈ جھلیوں سے جڑ کر جھلیاتی پروٹینز کو ترجمے کے ساتھ ہی داخل کرتے ہیں۔'],
      ],
    },
  }),
  /* ---------- extra nodes ---------- */
  make({
    id: 'L07.light-reactions', kind: 'process', label: ['Light Reactions', 'روشنی پر منحصر تعاملات'], position: [-1.2, 1.05, 0.8], focusDistance: 4,
    summary: ['Stage 1: light energy is captured in the thylakoid membranes.', 'مرحلہ 1: تھائلاکوئڈ جھلیوں میں روشنی کی توانائی پکڑی جاتی ہے۔'],
    role: ['Splits water, releases O₂, and makes ATP and NADPH for the Calvin cycle.', 'پانی توڑتا، O₂ چھوڑتا اور کیلون سائیکل کے لیے ATP اور NADPH بناتا ہے۔'],
    facts: [
      ['Location: thylakoid membranes (grana and stroma lamellae).', 'مقام: تھائلاکوئڈ جھلیاں (گرینا اور سٹروما لیمیلا)۔'],
      ['Inputs: light, H₂O, ADP + Pᵢ, NADP⁺. Outputs: O₂, ATP, NADPH.', 'داخلی اشیا: روشنی، H₂O، ADP + Pᵢ، NADP⁺۔ حاصل: O₂، ATP، NADPH۔'],
      ['The O₂ comes from water, not from CO₂.', 'O₂ پانی سے آتی ہے، CO₂ سے نہیں۔'],
      ['The brighter the light, the faster this stage runs (watch the glow).', 'روشنی جتنی تیز، یہ مرحلہ اتنا تیز (چمک پر نظر رکھیں)۔'],
    ],
    formula: '2H₂O + 2NADP⁺ + light → O₂ + 2NADPH + 2H⁺', tags: ['Class 9 Biology', 'Photosynthesis'],
    adv: {
      summary: ['Linear electron flow: PSII → PQ → cyt b₆f → PC → PSI → Fd → FNR → NADPH, with proton pumping driving ATP synthase.', 'خطی الیکٹران بہاؤ: PSII → PQ → cyt b₆f → PC → PSI → Fd → FNR → NADPH، اور پروٹان پمپنگ ATP سنتھیز کو چلاتی ہے۔'],
      facts: [
        ['Cyclic flow around PSI makes extra ATP but no NADPH or O₂.', 'PSI کے گرد چکری بہاؤ اضافی ATP بناتا ہے مگر NADPH یا O₂ نہیں۔'],
        ['Four photons are needed at PSII per O₂, and eight in total per O₂ for linear flow.', 'ہر O₂ کے لیے PSII پر چار فوٹان چاہییں، اور خطی بہاؤ میں کل آٹھ۔'],
      ],
      formula: '2H₂O + 2NADP⁺ + light → O₂ + 2NADPH + 2H⁺',
    },
  }),
  make({
    id: 'L07.calvin-cycle', kind: 'process', label: ['Calvin Cycle (site)', 'کیلون سائیکل (مقام)'], position: [1.6, 0.7, 0.9], focusDistance: 4,
    summary: ['Stage 2: CO₂ is built into sugar in the stroma.', 'مرحلہ 2: سٹروما میں CO₂ سے شکر بنتی ہے۔'],
    role: ['Fixation by RuBisCO, reduction using ATP + NADPH, and regeneration of RuBP.', 'RuBisCO سے تثبیت، ATP + NADPH سے تخفیف اور RuBP کی بحالی۔'],
    facts: [
      ['Location: the stroma, next to the thylakoids that supply ATP and NADPH.', 'مقام: سٹروما، ان تھائلاکوئڈ کے قریب جو ATP اور NADPH دیتے ہیں۔'],
      ['The first product is 3-PGA; the key product is G3P, not glucose.', 'پہلی پیداوار 3-PGA ہے؛ اہم پیداوار G3P ہے، گلوکوز نہیں۔'],
      ['3 CO₂ need 9 ATP and 6 NADPH to give 1 net G3P.', '3 CO₂ کو 1 خالص G3P کے لیے 9 ATP اور 6 NADPH چاہییں۔'],
      ['It is called light-independent, but it depends on products of the light reactions and stops soon in darkness.', 'اسے روشنی سے آزاد کہا جاتا ہے، لیکن یہ ضیائی تعاملات کی پیداوار پر منحصر ہے اور اندھیرے میں جلد رک جاتا ہے۔'],
    ],
    formula: '3CO₂ + 9ATP + 6NADPH → G3P + 9ADP + 8Pᵢ + 6NADP⁺', tags: ['Class 9 Biology', 'Calvin cycle'],
    adv: {
      summary: ['Six turns fix six CO₂ to make one glucose-equivalent (two G3P), using 18 ATP and 12 NADPH.', 'چھ چکروں میں چھ CO₂ سے ایک گلوکوز کے مساوی (دو G3P) بنتا ہے، جس پر 18 ATP اور 12 NADPH خرچ ہوتے ہیں۔'],
      facts: [
        ['Five out of every six G3P are rearranged to regenerate RuBP.', 'ہر چھ میں سے پانچ G3P RuBP دوبارہ بنانے کے لیے ترتیب بدلتے ہیں۔'],
        ['RuBisCO’s oxygenase side-reaction starts photorespiration, especially when hot and CO₂ is low.', 'RuBisCO کا آکسیجنیز ضمنی عمل ضیائی تنفس شروع کرتا ہے، خصوصاً گرمی اور کم CO₂ میں۔'],
      ],
      formula: '6CO₂ + 18ATP + 12NADPH → C₆H₁₂O₆ + 18ADP + 18Pᵢ + 12NADP⁺',
    },
  }),
  make({
    id: 'L07.atp-nadph-shuttle', kind: 'process', label: ['ATP & NADPH Shuttle', 'ATP اور NADPH کی ترسیل'], position: [0.1, 0.85, 0.8], focusDistance: 3.5,
    summary: ['ATP and NADPH made at the thylakoids drift to the stroma; ADP, Pᵢ and NADP⁺ return.', 'تھائلاکوئڈ پر بنے ATP اور NADPH سٹروما میں بہہ جاتے ہیں؛ ADP، Pᵢ اور NADP⁺ واپس آتے ہیں۔'],
    role: ['Links the light reactions to the Calvin cycle by moving energy and reducing power across the stroma.', 'سٹروما میں توانائی اور ریڈیوسنگ پاور منتقل کر کے ضیائی تعاملات کو کیلون سائیکل سے جوڑتا ہے۔'],
    facts: [
      ['ATP synthase and the NADPH-making enzyme face the stroma, so products appear right where the Calvin enzymes are.', 'ATP سنتھیز اور NADPH بنانے والا خامرہ سٹروما کی طرف ہیں، اس لیے پیداوار عین وہیں آتی ہے جہاں کیلون خامرے ہیں۔'],
      ['They are used up in the Calvin cycle and recycled as ADP + Pᵢ and NADP⁺.', 'کیلون سائیکل میں خرچ ہو کر ADP + Pᵢ اور NADP⁺ کی صورت میں دوبارہ استعمال ہوتے ہیں۔'],
      ['Amber = ATP, magenta = NADPH; paler, smaller dots going back are ADP and NADP⁺.', 'عنبری = ATP، قرمزی = NADPH؛ واپس جانے والے ہلکے اور چھوٹے نقطے ADP اور NADP⁺ ہیں۔'],
      ['ATP and NADPH do not leave the chloroplast; carbon leaves as triose phosphate instead.', 'ATP اور NADPH کلوروپلاسٹ سے باہر نہیں جاتے؛ اس کی بجائے کاربن ٹرائیوز فاسفیٹ کی صورت میں نکلتا ہے۔'],
    ],
    tags: ['Class 11 Biology'],
    adv: {
      summary: ['Per CO₂ fixed the cycle needs 3 ATP and 2 NADPH (ratio 1.5), more than linear flow supplies, so cyclic flow and other shuttles top up ATP.', 'ہر CO₂ کے لیے 3 ATP اور 2 NADPH (تناسب 1.5) چاہییں جو خطی بہاؤ سے زیادہ ہے، اس لیے چکری بہاؤ اور دوسری شٹلز ATP پورا کرتی ہیں۔'],
      facts: [
        ['Stromal ADP and NADP⁺ availability feeds back to control electron flow (photosynthetic control).', 'سٹروما میں ADP اور NADP⁺ کی دستیابی الیکٹران بہاؤ کو واپس کنٹرول کرتی ہے (فوٹو سنتھیٹک کنٹرول)۔'],
        ['Excess reducing power is exported via the malate valve (malate–oxaloacetate shuttle).', 'زائد ریڈیوسنگ پاور میلیٹ والو (میلیٹ–آکسالواسیٹیٹ شٹل) سے برآمد ہوتی ہے۔'],
      ],
    },
  }),
  make({
    id: 'L07.g3p-export', kind: 'process', label: ['G3P Export', 'G3P کی برآمد'], position: [2.9, -0.85, 0.8], focusDistance: 3.5,
    summary: ['Triose phosphate (G3P) leaves the chloroplast to become sucrose or stays inside as starch.', 'ٹرائیوز فاسفیٹ (G3P) کلوروپلاسٹ سے نکل کر سکروز بنتا ہے یا اندر نشاستے کی صورت میں رہتا ہے۔'],
    role: ['Carries newly fixed carbon out to the cytosol, to be turned into sucrose for the whole plant.', 'نئی تثبیت شدہ کاربن کو سائٹوسول تک لے جاتا ہے جہاں سے پورے پودے کے لیے سکروز بنتا ہے۔'],
    facts: [
      ['G3P, not glucose, is the Calvin cycle’s direct product.', 'کیلون سائیکل کی براہِ راست پیداوار G3P ہے، گلوکوز نہیں۔'],
      ['In the cytosol G3P is built into sucrose, which phloem carries to roots, fruits and growing tips.', 'سائٹوسول میں G3P سے سکروز بنتا ہے جسے فلوئم جڑوں، پھلوں اور بڑھتی نوکوں تک لے جاتا ہے۔'],
      ['Some G3P stays in the stroma and is made into starch.', 'کچھ G3P سٹروما میں رہ کر نشاستہ بنتا ہے۔'],
      ['Meanwhile O₂ made in the light reactions diffuses out through the envelope.', 'اسی دوران ضیائی تعاملات میں بنی O₂ غلاف سے باہر پھیل جاتی ہے۔'],
    ],
    tags: ['Class 9 Biology', 'Transport'],
    adv: {
      summary: ['The triose-phosphate/phosphate translocator exports G3P in strict exchange for inorganic phosphate, keeping the stroma’s phosphate pool balanced.', 'ٹرائیوز فاسفیٹ/فاسفیٹ ٹرانسلوکیٹر G3P کو غیر نامیاتی فاسفیٹ کے سخت تبادلے میں برآمد کرتا ہے اور سٹروما کے فاسفیٹ ذخیرے کو متوازن رکھتا ہے۔'],
      facts: [
        ['If sucrose synthesis slows, Pᵢ falls, ATP synthesis is limited and more G3P goes into starch.', 'اگر سکروز سازی سست ہو تو Pᵢ گھٹتا ہے، ATP سازی محدود ہوتی ہے اور زیادہ G3P نشاستے میں جاتا ہے۔'],
        ['Sucrose synthesis uses the cytosolic enzymes FBPase and sucrose-phosphate synthase.', 'سکروز سازی سائٹوسولک خامروں FBPase اور سکروز فاسفیٹ سنتھیز سے ہوتی ہے۔'],
      ],
    },
  }),
];

const q = (n: number, depth: 'basic' | 'advanced', question: P, opts: [P, P, P, P], correct: 0 | 1 | 2 | 3, explanation: P, nodeId: string, boardStyle = false): QuizItem => ({
  id: `L07-q${n}`, levelId: 'L07', question: B(question), options: opts.map(B) as QuizItem['options'], correct, explanation: B(explanation), depth, nodeId, boardStyle,
});

export const quiz: QuizItem[] = [
  q(1, 'basic', ['In which part of the chloroplast do the light reactions take place?', 'کلوروپلاسٹ کے کس حصے میں ضیائی تعاملات ہوتے ہیں؟'],
    [['Stroma', 'سٹروما'], ['Outer membrane', 'بیرونی جھلی'], ['Thylakoid membranes (grana)', 'تھائلاکوئڈ جھلیاں (گرینا)'], ['Intermembrane space', 'بین الجھلی خلا']], 2,
    ['Chlorophyll and the photosystems sit in the thylakoid membranes.', 'کلوروفل اور فوٹو سسٹم تھائلاکوئڈ جھلیوں میں ہوتے ہیں۔'], 'L07.granum', true),
  q(2, 'basic', ['Where does the Calvin cycle occur?', 'کیلون سائیکل کہاں ہوتا ہے؟'],
    [['Stroma', 'سٹروما'], ['Thylakoid lumen', 'تھائلاکوئڈ لیومن'], ['Nucleus', 'مرکزہ'], ['Cell wall', 'خلوی دیوار']], 0,
    ['The Calvin cycle enzymes, including RuBisCO, are dissolved in the stroma.', 'RuBisCO سمیت کیلون سائیکل کے خامرے سٹروما میں حل ہوتے ہیں۔'], 'L07.stroma', true),
  q(3, 'basic', ['A stack of thylakoids is called a…', 'تھائلاکوئڈ کے ڈھیر کو کہتے ہیں…'],
    [['Granum', 'گرینم'], ['Nucleolus', 'نیوکلیولس'], ['Cristae', 'کرسٹی'], ['Stoma', 'روزن']], 0,
    ['Grana (singular: granum) look like piles of coins.', 'گرینا (واحد: گرینم) سکوں کی گڈیوں جیسے لگتے ہیں۔'], 'L07.granum', true),
  q(4, 'basic', ['How many membranes surround a chloroplast?', 'کلوروپلاسٹ کے گرد کتنی جھلیاں ہوتی ہیں؟'],
    [['One', 'ایک'], ['Two', 'دو'], ['Three', 'تین'], ['None', 'کوئی نہیں']], 1,
    ['A chloroplast has an outer and an inner membrane (double envelope).', 'کلوروپلاسٹ کی بیرونی اور اندرونی جھلی ہوتی ہے (دوہرا غلاف)۔'], 'L07.outer-membrane', true),
  q(5, 'basic', ['Which gas is released when water is split in the light reactions?', 'ضیائی تعاملات میں پانی ٹوٹنے سے کون سی گیس نکلتی ہے؟'],
    [['CO₂', 'CO₂'], ['N₂', 'N₂'], ['O₂', 'O₂'], ['H₂', 'H₂']], 2,
    ['The oxygen released in photosynthesis comes from water.', 'ضیائی تالیف میں خارج ہونے والی آکسیجن پانی سے آتی ہے۔'], 'L07.light-reactions'),
  q(6, 'basic', ['Extra sugar made in the light is stored in the chloroplast as…', 'روشنی میں بنی اضافی شکر کلوروپلاسٹ میں کس صورت میں جمع ہوتی ہے؟'],
    [['Cellulose', 'سیلولوز'], ['Starch', 'نشاستہ'], ['Protein', 'پروٹین'], ['Wax', 'موم']], 1,
    ['Starch grains grow in the stroma during the day.', 'دن میں سٹروما میں نشاستے کے دانے بڑھتے ہیں۔'], 'L07.starch-granule'),
  q(7, 'basic', ['Chloroplast DNA and ribosomes resemble those of…', 'کلوروپلاسٹ کا DNA اور رائبوسومز کس سے مشابہ ہیں؟'],
    [['Viruses', 'وائرس'], ['Bacteria', 'بیکٹیریا'], ['Fungi', 'پھپھوندی'], ['Animal nuclei', 'حیوانی مرکزے']], 1,
    ['Circular DNA and 70S ribosomes support the origin from cyanobacteria.', 'دائرہ نما DNA اور 70S رائبوسومز سائینو بیکٹیریا سے ابتدا کی تائید کرتے ہیں۔'], 'L07.chloroplast-dna'),
  q(8, 'advanced', ['What are the approximate pH values of the thylakoid lumen and the stroma in the light?', 'روشنی میں تھائلاکوئڈ لیومن اور سٹروما کے تقریباً pH کیا ہوتے ہیں؟'],
    [['Lumen ≈ 8, stroma ≈ 4–5', 'لیومن ≈ 8، سٹروما ≈ 4–5'], ['Lumen ≈ 4–5, stroma ≈ 8', 'لیومن ≈ 4–5، سٹروما ≈ 8'], ['Both ≈ 7', 'دونوں ≈ 7'], ['Both ≈ 3', 'دونوں ≈ 3']], 1,
    ['Protons pumped into the lumen acidify it and drive ATP synthase.', 'لیومن میں پمپ ہونے والے پروٹان اسے تیزابی بناتے اور ATP سنتھیز چلاتے ہیں۔'], 'L07.thylakoid-lumen', true),
  q(9, 'advanced', ['Which side of the thylakoid membrane does the CF₁ head of ATP synthase face?', 'ATP سنتھیز کا CF₁ سر تھائلاکوئڈ جھلی کے کس طرف ہوتا ہے؟'],
    [['The lumen', 'لیومن'], ['The stroma', 'سٹروما'], ['The cytosol', 'سائٹوسول'], ['The intermembrane space', 'بین الجھلی خلا']], 1,
    ['ATP is therefore released directly into the stroma where the Calvin cycle runs.', 'اس لیے ATP براہِ راست سٹروما میں آتا ہے جہاں کیلون سائیکل چلتا ہے۔'], 'L07.atp-nadph-shuttle'),
  q(10, 'advanced', ['To make one net G3P, the Calvin cycle uses…', 'ایک خالص G3P بنانے کے لیے کیلون سائیکل خرچ کرتا ہے…'],
    [['3 ATP and 3 NADPH', '3 ATP اور 3 NADPH'], ['6 ATP and 9 NADPH', '6 ATP اور 9 NADPH'], ['9 ATP and 6 NADPH', '9 ATP اور 6 NADPH'], ['18 ATP and 12 NADPH', '18 ATP اور 12 NADPH']], 2,
    ['Three CO₂ are fixed per net G3P; each turn needs 3 ATP and 2 NADPH.', 'ہر خالص G3P کے لیے تین CO₂ تثبیت ہوتی ہیں؛ ہر چکر کو 3 ATP اور 2 NADPH چاہییں۔'], 'L07.calvin-cycle', true),
  q(11, 'advanced', ['Chloroplast ribosomes are…', 'کلوروپلاسٹ کے رائبوسومز…'],
    [['80S, like the cytosol', '80S ہیں، سائٹوسول کی طرح'], ['70S, like bacteria', '70S ہیں، بیکٹیریا کی طرح'], ['40S only', 'صرف 40S ہیں'], ['Absent', 'موجود ہی نہیں']], 1,
    ['70S = 30S + 50S subunits; sensitive to chloramphenicol.', '70S = 30S + 50S؛ کلورمفینیکول سے متاثر ہوتے ہیں۔'], 'L07.ribosomes'),
  q(12, 'advanced', ['How does fixed carbon leave the chloroplast for sucrose synthesis?', 'تثبیت شدہ کاربن سکروز سازی کے لیے کلوروپلاسٹ سے کیسے نکلتا ہے؟'],
    [['As glucose through porins', 'گلوکوز کی صورت میں پورِن سے'], ['As G3P via the triose-phosphate/phosphate translocator', 'G3P کی صورت میں ٹرائیوز فاسفیٹ/فاسفیٹ ٹرانسلوکیٹر سے'], ['As CO₂ only', 'صرف CO₂ کی صورت'], ['As ATP', 'ATP کی صورت']], 1,
    ['G3P leaves in exchange for inorganic phosphate entering.', 'G3P باہر جاتا ہے جبکہ غیر نامیاتی فاسفیٹ اندر آتا ہے۔'], 'L07.g3p-export', true),
  q(13, 'advanced', ['RuBisCO’s two subunits are encoded by…', 'RuBisCO کے دونوں ذیلی یونٹ کہاں سے کوڈ ہوتے ہیں؟'],
    [['Both by nuclear genes', 'دونوں نیوکلیائی جینز سے'], ['Both by chloroplast DNA', 'دونوں کلوروپلاسٹ DNA سے'], ['Large subunit: chloroplast (rbcL); small: nucleus (rbcS)', 'بڑا ذیلی یونٹ: کلوروپلاسٹ (rbcL)؛ چھوٹا: مرکزہ (rbcS)'], ['Mitochondrial DNA', 'مائٹوکانڈریل DNA']], 2,
    ['The enzyme needs both the plastid and nuclear genomes.', 'خامرے کو پلاسٹڈ اور نیوکلیائی دونوں جینوم چاہییں۔'], 'L07.chloroplast-dna'),
  q(14, 'advanced', ['Why is “dark reaction” a misleading name for the Calvin cycle?', 'کیلون سائیکل کے لیے “ڈارک ری ایکشن” گمراہ کن نام کیوں ہے؟'],
    [['It uses no enzymes', 'اس میں خامرے نہیں ہوتے'], ['It only happens at night', 'یہ صرف رات کو ہوتا ہے'], ['It depends on light-made ATP/NADPH and light-activated enzymes', 'یہ روشنی سے بنے ATP/NADPH اور روشنی سے فعال خامروں پر منحصر ہے'], ['It happens in mitochondria', 'یہ مائٹوکانڈریا میں ہوتا ہے']], 2,
    ['Without light products and activation, the cycle soon stops.', 'روشنی کی پیداوار اور فعالیت کے بغیر یہ چکر جلد رک جاتا ہے۔'], 'L07.stroma'),
];
