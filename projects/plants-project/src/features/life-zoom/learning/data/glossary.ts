/**
 * Extra glossary terms authored by the learning layer (the runtime list also merges every node label from the
 * level data). Urdu follows docs/URDU_GLOSSARY.md; terms not in the glossary use the usual Pakistani textbook
 * transliteration. PURE DATA.
 */
import type { LevelId, NodeId } from '../../core/types';
import type { GlossaryEntry } from './types';

type Cat = GlossaryEntry['category'];
function g(id: string, en: string, ur: string, defEn: string, defUr: string, category: Cat, nodeId?: NodeId): GlossaryEntry {
  return {
    id: `g-${id}`, term: { en, ur }, def: { en: defEn, ur: defUr }, category, nodeId,
    levelId: nodeId ? (nodeId.split('.')[0] as LevelId) : undefined,
  };
}

export const extraGlossary: GlossaryEntry[] = [
  /* light & energy */
  g('photosynthesis', 'Photosynthesis', 'ضیائی تالیف', 'Process by which green plants make glucose from CO₂ and water using light energy: 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂.', 'وہ عمل جس میں سبز پودے روشنی کی توانائی سے CO₂ اور پانی سے گلوکوز بناتے ہیں: 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂۔', 'light', 'L01.sun'),
  g('photon', 'Photon', 'فوٹان', 'A packet (quantum) of light energy; E = hc/λ.', 'روشنی کی توانائی کا ایک بنڈل (کوانٹم)؛ E = hc/λ۔', 'light', 'L01.photon-stream'),
  g('wavelength', 'Wavelength', 'طولِ موج', 'Distance between two successive wave crests; visible light is about 400–700 nm.', 'دو متواتر چوٹیوں کے درمیان فاصلہ؛ مرئی روشنی تقریباً 400 تا 700 nm ہے۔', 'light', 'L01.photon-stream'),
  g('par', 'PAR (photosynthetically active radiation)', 'ضیائی تالیف کے لیے مؤثر شعاعیں (PAR)', 'Light of 400–700 nm that pigments can use for photosynthesis.', 'وہ روشنی (400 تا 700 nm) جسے رنگدانے ضیائی تالیف کے لیے استعمال کر سکتے ہیں۔', 'light', 'L01.photon-stream'),
  g('absorption-spectrum', 'Absorption spectrum', 'جذبی طیف', 'Graph of how much light of each wavelength a pigment absorbs.', 'گراف جو بتاتا ہے کہ رنگدانہ ہر طولِ موج کی کتنی روشنی جذب کرتا ہے۔', 'light'),
  g('action-spectrum', 'Action spectrum', 'عملی طیف', 'Graph of the rate of photosynthesis against wavelength; peaks in blue and red.', 'ضیائی تالیف کی شرح بمقابلہ طولِ موج کا گراف؛ نیلی اور سرخ روشنی پر چوٹیاں۔', 'light'),
  g('pigment', 'Pigment', 'رنگدانہ', 'A molecule that absorbs certain wavelengths of light, e.g. chlorophyll, carotenoids.', 'ایسا سالمہ جو مخصوص طولِ موج کی روشنی جذب کرتا ہے، مثلاً کلوروفل، کیروٹینائیڈ۔', 'light', 'L09.chlorophyll-a'),
  g('xanthophyll', 'Xanthophyll', 'زینتھوفل', 'Yellow accessory pigment (a carotenoid) that helps capture light and protect chlorophyll.', 'زرد معاون رنگدانہ (کیروٹینائیڈ) جو روشنی جمع کرنے اور کلوروفل کی حفاظت میں مدد دیتا ہے۔', 'light', 'L09.carotenoid'),
  g('chromatography', 'Paper chromatography', 'کاغذی کرومیٹوگرافی', 'Technique that separates leaf pigments; Rf order: carotene highest, then xanthophylls, chlorophyll a, chlorophyll b.', 'پتے کے رنگدانے الگ کرنے کی تکنیک؛ Rf کی ترتیب: کیروٹین سب سے اوپر، پھر زینتھوفل، کلوروفل a، کلوروفل b۔', 'method'),
  g('rf-value', 'Rf value', 'Rf قدر', 'Distance moved by a pigment divided by distance moved by the solvent front.', 'رنگدانے کے طے کردہ فاصلے کو محلل کے اگلے سرے کے طے کردہ فاصلے سے تقسیم کرنے پر حاصل ہونے والی قدر۔', 'method'),
  g('limiting-factor', 'Limiting factor', 'محدود کنندہ عامل', 'The factor in shortest supply (light, CO₂, temperature, water) that limits the rate of photosynthesis (Blackman).', 'وہ عامل جو سب سے کم مقدار میں ہو (روشنی، CO₂، درجۂ حرارت، پانی) اور ضیائی تالیف کی شرح کو محدود کرے (بلیک مین)۔', 'method'),
  g('compensation-point', 'Light compensation point', 'نقطۂ توازنِ روشنی', 'Light intensity at which photosynthesis equals respiration (no net CO₂ exchange).', 'روشنی کی وہ شدت جس پر ضیائی تالیف تنفس کے برابر ہو (خالص CO₂ تبادلہ صفر)۔', 'method'),
  g('light-saturation', 'Light saturation', 'روشنی کی سیرابی', 'Light intensity above which the rate of photosynthesis no longer increases.', 'روشنی کی وہ شدت جس کے بعد ضیائی تالیف کی شرح مزید نہیں بڑھتی۔', 'method'),
  g('ingenhousz', 'Ingenhousz experiment', 'انگن ہاؤز کا تجربہ', 'Showed that green plant parts release O₂ bubbles in light (1779).', 'اس نے دکھایا کہ پودے کے سبز حصے روشنی میں O₂ کے بلبلے خارج کرتے ہیں (1779)۔', 'method'),
  g('sachs', 'Sachs experiment', 'ساکس کا تجربہ', 'Showed that starch forms only in illuminated parts of a leaf (iodine test).', 'اس نے دکھایا کہ نشاستہ پتے کے صرف روشن حصوں میں بنتا ہے (آیوڈین ٹیسٹ)۔', 'method', 'L07.starch-granule'),
  g('engelmann', 'Engelmann experiment', 'اینگل مین کا تجربہ', 'Aerobic bacteria gather at red and blue regions of a Spirogyra filament, giving an action spectrum.', 'ہوا پسند جراثیم سپائروگائرا کے دھاگے کے سرخ اور نیلے حصوں پر جمع ہوتے ہیں، جو عملی طیف دکھاتا ہے۔', 'method'),
  g('hill-reaction', 'Hill reaction', 'ہل کا تعامل', 'Isolated chloroplasts release O₂ in light with an artificial electron acceptor, even without CO₂ (1937).', 'الگ کیے گئے کلوروپلاسٹ مصنوعی الیکٹران قبول کنندہ کے ساتھ روشنی میں CO₂ کے بغیر بھی O₂ خارج کرتے ہیں (1937)۔', 'method', 'L09.o2-release'),
  g('isotope-tracer', 'Radioactive tracer (¹⁴C)', 'ریڈیائی نشان گر (¹⁴C)', 'Labelled CO₂ (¹⁴CO₂) used by Calvin and Benson to trace the path of carbon in photosynthesis.', 'نشان زد CO₂ (¹⁴CO₂) جسے کیلون اور بینسن نے ضیائی تالیف میں کاربن کا راستہ معلوم کرنے کے لیے استعمال کیا۔', 'method', 'L10.co2-fixation'),
  /* ecology */
  g('autotroph', 'Autotroph / Producer', 'خود غذا ساز / پیدا کنندہ', 'Organism that makes its own organic food from inorganic substances.', 'وہ جاندار جو غیر نامیاتی اشیا سے اپنی نامیاتی غذا خود بناتا ہے۔', 'ecology', 'L02.plant'),
  g('heterotroph', 'Heterotroph / Consumer', 'غیر خود غذا ساز / صارف', 'Organism that depends on ready-made organic food from other organisms.', 'وہ جاندار جو دوسرے جانداروں کی تیار نامیاتی غذا پر انحصار کرتا ہے۔', 'ecology', 'L02.herbivore'),
  g('food-chain', 'Food chain', 'غذائی زنجیر', 'Sequence showing the transfer of food energy from producers to consumers.', 'وہ سلسلہ جو پیدا کنندگان سے صارفین تک غذائی توانائی کی منتقلی دکھاتا ہے۔', 'ecology', 'L02.herbivore'),
  g('carbon-cycle', 'Carbon cycle', 'کاربن سائیکل', 'Circulation of carbon between atmosphere, organisms and the Earth through photosynthesis, respiration and decay.', 'ضیائی تالیف، تنفس اور گلنے سڑنے کے ذریعے فضا، جانداروں اور زمین کے درمیان کاربن کی گردش۔', 'ecology', 'L02.atmosphere-co2'),
  g('gpp', 'Gross primary productivity (GPP)', 'مجموعی ابتدائی پیداواریت (GPP)', 'Total energy/carbon fixed by producers in photosynthesis.', 'ضیائی تالیف میں پیدا کنندگان کی مقید کل توانائی/کاربن۔', 'ecology'),
  g('npp', 'Net primary productivity (NPP)', 'خالص ابتدائی پیداواریت (NPP)', 'GPP minus the energy used by producers in respiration; available to consumers.', 'GPP منفی پیدا کنندگان کے تنفس میں خرچ توانائی؛ صارفین کے لیے دستیاب۔', 'ecology'),
  g('respiration', 'Respiration', 'تنفس', 'Release of energy (ATP) from glucose in all living cells, day and night: C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O.', 'تمام زندہ خلیوں میں دن رات گلوکوز سے توانائی (ATP) کا اخراج: C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O۔', 'ecology', 'L06.mitochondrion'),
  g('transpiration', 'Transpiration', 'عملِ تبخیر (ٹرانسپائریشن)', 'Loss of water vapour from the aerial parts of a plant, mainly through stomata.', 'پودے کے فضائی حصوں، خصوصاً روزنوں سے آبی بخارات کا اخراج۔', 'transport', 'L03.transpiration-stream'),
  /* transport */
  g('osmosis', 'Osmosis', 'تناضح (اوسموسس)', 'Movement of water through a semi-permeable membrane from higher to lower water potential.', 'نیم نفوذ پذیر جھلی کے ذریعے پانی کا زیادہ آبی پوٹینشل سے کم آبی پوٹینشل کی طرف جانا۔', 'transport', 'L05.turgor'),
  g('diffusion', 'Diffusion', 'پھیلاؤ (ڈفیوژن)', 'Net movement of molecules from higher to lower concentration, e.g. CO₂ into the leaf.', 'سالمات کی زیادہ ارتکاز والے حصے سے کم ارتکاز والے حصے کی طرف خالص حرکت، مثلاً پتے میں CO₂ کا داخل ہونا۔', 'transport', 'L04.air-space'),
  g('active-transport', 'Active transport', 'فعال نقل', 'Movement of ions against a concentration gradient using ATP, e.g. mineral uptake by root hairs.', 'ATP کے استعمال سے آئنوں کی ارتکازی ڈھلان کے خلاف حرکت، مثلاً جڑ کے رُوؤں سے معدنیات کا حصول۔', 'transport', 'L03.root-hair'),
  g('cohesion-tension', 'Cohesion–tension theory', 'ہم چسپی–تناؤ نظریہ', 'Explains the rise of water in xylem: transpiration pull plus cohesion of water molecules.', 'زائلم میں پانی کے چڑھنے کی وضاحت: تبخیری کھنچاؤ اور پانی کے سالمات کی ہم چسپی۔', 'transport', 'L03.transpiration-stream'),
  g('translocation', 'Translocation', 'نقلِ غذا (ٹرانسلوکیشن)', 'Transport of sucrose and other organic solutes in the phloem from source to sink.', 'فلوئم میں سکروز اور دیگر نامیاتی اشیا کی منبع سے مصرف تک نقل۔', 'transport', 'L03.phloem'),
  g('source-sink', 'Source and sink', 'منبع اور مصرف', 'Source: organ that makes or releases sugar (mature leaf); sink: organ that uses or stores it (root, fruit).', 'منبع: شکر بنانے یا چھوڑنے والا عضو (بالغ پتا)؛ مصرف: اسے استعمال یا ذخیرہ کرنے والا عضو (جڑ، پھل)۔', 'transport', 'L03.fruit-storage'),
  g('sieve-tube', 'Sieve tube and companion cell', 'چھلنی نلی اور ہمراہی خلیہ', 'Living phloem cells: sieve tubes carry sap; companion cells load sucrose and support them.', 'فلوئم کے زندہ خلیے: چھلنی نلیاں رس لے جاتی ہیں؛ ہمراہی خلیے سکروز بھرتے اور ان کی مدد کرتے ہیں۔', 'transport', 'L03.phloem'),
  g('turgor-pressure', 'Turgor pressure', 'تناؤِ خلیہ (ٹرگر)', 'Pressure of cell contents pushing against the cell wall; keeps cells firm and opens stomata.', 'خلیے کے مواد کا خلوی دیوار پر دباؤ؛ خلیوں کو سخت رکھتا اور روزن کھولتا ہے۔', 'transport', 'L05.turgor'),
  g('aba', 'Abscisic acid (ABA)', 'ایبسیسک ایسڈ (ABA)', 'Stress hormone that closes stomata in drought.', 'دباؤ کا ہارمون جو خشک سالی میں روزنوں کو بند کرتا ہے۔', 'transport', 'L05.aba-signal'),
  g('subsidiary', 'Subsidiary cell', 'ذیلی خلیہ', 'Epidermal cell next to a guard cell that supports its movement.', 'محافظ خلیے کے ساتھ والا بشرے کا خلیہ جو اس کی حرکت میں مدد دیتا ہے۔', 'transport', 'L05.subsidiary-cell'),
  /* structure */
  g('bundle-sheath', 'Bundle sheath', 'بنڈل شیتھ (نالی دار غلاف)', 'Ring of cells around a leaf vein; in C4 plants it carries out the Calvin cycle.', 'پتے کی رگ کے گرد خلیوں کا حلقہ؛ C4 پودوں میں اس میں کیلون سائیکل ہوتا ہے۔', 'structure', 'L10.c4-bundle-sheath'),
  g('kranz', 'Kranz anatomy', 'کرانز ساخت', 'Wreath-like arrangement of bundle-sheath cells around veins in C4 leaves.', 'C4 پتوں میں رگوں کے گرد بنڈل شیتھ خلیوں کی ہار نما ترتیب۔', 'structure', 'L10.c4-bundle-sheath'),
  g('organelle', 'Organelle', 'عضویچہ (آرگنیل)', 'A membrane-bound structure in a cell with a specific function.', 'خلیے میں مخصوص کام والی جھلی دار ساخت۔', 'structure', 'L06.cytoplasm'),
  g('plastid', 'Plastid', 'پلاسٹڈ', 'Plant organelle with its own DNA: chloroplast, chromoplast, leucoplast.', 'پودے کا اپنا DNA رکھنے والا عضویچہ: کلوروپلاسٹ، کرومو پلاسٹ، لیوکو پلاسٹ۔', 'structure', 'L06.chloroplast'),
  g('endosymbiosis', 'Endosymbiotic theory', 'اندرونی ہم زیستی نظریہ', 'Chloroplasts and mitochondria arose from engulfed bacteria that became permanent partners.', 'کلوروپلاسٹ اور مائٹوکانڈریا نگلے گئے جراثیم سے بنے جو مستقل ساتھی بن گئے۔', 'structure', 'L07.chloroplast-dna'),
  g('tonoplast', 'Tonoplast', 'ٹونوپلاسٹ', 'Membrane surrounding the central vacuole.', 'مرکزی ویکیول کو گھیرنے والی جھلی۔', 'structure', 'L06.central-vacuole'),
  g('catalase', 'Catalase', 'کیٹالیز', 'Peroxisome enzyme that breaks down hydrogen peroxide (H₂O₂) into water and oxygen.', 'پیراکسی سوم کا خامرہ جو ہائیڈروجن پیرآکسائیڈ کو پانی اور آکسیجن میں توڑتا ہے۔', 'structure', 'L06.peroxisome'),
  g('symplast', 'Symplast', 'سمپلاسٹ', 'Continuous cytoplasm of plant cells linked by plasmodesmata.', 'پلازموڈیزمیٹا سے جڑے پودے کے خلیوں کا مسلسل سائٹوپلازم۔', 'structure', 'L06.plasmodesmata'),
  g('lumen', 'Thylakoid lumen', 'تھائلاکوئڈ لیومن', 'Inner space of a thylakoid; becomes acidic (pH ≈ 4–5) when protons accumulate.', 'تھائلاکوئڈ کی اندرونی جگہ؛ پروٹان جمع ہونے پر تیزابی (pH تقریباً 4 تا 5) ہو جاتی ہے۔', 'structure', 'L08.lumen'),
  g('stroma-lamella', 'Stroma lamella', 'سٹروما لیملی', 'Unstacked thylakoid membrane that connects grana; rich in PSI and ATP synthase.', 'گرینا کو جوڑنے والی غیر تہ شدہ تھائلاکوئڈ جھلی؛ PSI اور ATP سنتھیز سے بھرپور۔', 'structure', 'L07.stroma-lamella'),
  /* light reactions */
  g('light-reactions', 'Light-dependent reactions', 'روشنی پر منحصر تعاملات', 'Thylakoid reactions that use light to make ATP, NADPH and O₂.', 'تھائلاکوئڈ کے وہ تعاملات جو روشنی سے ATP، NADPH اور O₂ بناتے ہیں۔', 'light-reactions', 'L08.thylakoid-membrane'),
  g('photophosphorylation', 'Photophosphorylation', 'ضیائی فاسفوریلیشن', 'Light-driven formation of ATP from ADP and Pᵢ.', 'روشنی کی مدد سے ADP اور Pᵢ سے ATP کا بننا۔', 'light-reactions', 'L08.atp-synthase'),
  g('photolysis', 'Photolysis of water', 'پانی کی ضیائی تحلیل', 'Light-driven splitting of water: 2H₂O → O₂ + 4H⁺ + 4e⁻.', 'روشنی کی مدد سے پانی کا ٹوٹنا: 2H₂O → O₂ + 4H⁺ + 4e⁻۔', 'light-reactions', 'L09.water-molecule'),
  g('oec', 'Oxygen-evolving complex (OEC)', 'آکسیجن خارج کرنے والا مرکب (OEC)', 'Mn₄CaO₅ cluster of PSII that splits water.', 'PSII کا Mn₄CaO₅ مجموعہ جو پانی کو توڑتا ہے۔', 'light-reactions', 'L09.oec-mn-cluster'),
  g('antenna', 'Antenna complex (LHC)', 'انٹینا مرکب (LHC)', 'Light-harvesting pigment–protein complex that passes energy to the reaction centre.', 'روشنی جمع کرنے والا رنگدانہ–پروٹین مرکب جو توانائی تعاملی مرکز تک پہنچاتا ہے۔', 'light-reactions', 'L08.lhcii'),
  g('z-scheme', 'Z-scheme', 'زیڈ اسکیم', 'Zig-zag energy diagram of non-cyclic electron flow from water to NADP⁺ via PSII and PSI.', 'پانی سے NADP⁺ تک PSII اور PSI کے ذریعے غیر دوری الیکٹران بہاؤ کا ٹیڑھا میڑھا توانائی خاکہ۔', 'light-reactions', 'L09.electron-flow'),
  g('cyclic-flow', 'Cyclic electron flow', 'دوری الیکٹران بہاؤ', 'PSI electrons return via ferredoxin and b₆f to P700; makes only ATP.', 'PSI کے الیکٹران فیریڈوکسن اور b₆f سے ہو کر P700 تک لوٹتے ہیں؛ صرف ATP بنتا ہے۔', 'light-reactions', 'L08.psi'),
  g('chemiosmosis', 'Chemiosmosis', 'کیموآسموسس', 'Use of a proton gradient across a membrane to make ATP (Mitchell).', 'جھلی کے آر پار پروٹان گریڈینٹ سے ATP بنانا (مچل)۔', 'light-reactions', 'L08.proton-gradient'),
  g('pmf', 'Proton-motive force', 'پروٹان محرکہ قوت', 'Energy stored in the H⁺ concentration and charge difference across the thylakoid membrane.', 'تھائلاکوئڈ جھلی کے آر پار H⁺ کے ارتکاز اور چارج کے فرق میں محفوظ توانائی۔', 'light-reactions', 'L08.proton-gradient'),
  g('redox', 'Redox reaction', 'ریڈاکس تعامل', 'Reaction in which one substance is oxidised (loses electrons) and another reduced (gains electrons).', 'ایسا تعامل جس میں ایک مادہ الیکٹران کھو کر آکسیڈائز ہوتا ہے اور دوسرا الیکٹران حاصل کر کے تخفیف پاتا ہے۔', 'light-reactions', 'L09.electron-flow'),
  g('nadp', 'NADP⁺ / NADPH', 'NADP⁺ / NADPH', 'Electron carrier: NADP⁺ is reduced to NADPH in the light reactions and used in the Calvin cycle.', 'الیکٹران بردار: روشنی کے تعاملات میں NADP⁺ سے NADPH بنتا ہے جو کیلون سائیکل میں کام آتا ہے۔', 'light-reactions', 'L09.nadph-formation'),
  g('atp', 'ATP / ADP', 'ATP / ADP', 'Energy currency of the cell: ATP is made from ADP + Pᵢ and gives energy when it loses a phosphate.', 'خلیے کی توانائی کی کرنسی: ADP + Pᵢ سے ATP بنتا ہے اور فاسفیٹ چھوڑنے پر توانائی دیتا ہے۔', 'light-reactions', 'L10.atp-use'),
  g('pheophytin', 'Pheophytin', 'فیوفیٹن', 'Chlorophyll without Mg²⁺; first electron acceptor in PSII.', 'مگنیشیم کے بغیر کلوروفل؛ PSII کا پہلا الیکٹران قبول کنندہ۔', 'light-reactions', 'L09.pheophytin'),
  g('plastoquinone', 'Plastoquinone (PQ)', 'پلاسٹوکوئنون (PQ)', 'Mobile lipid-soluble electron and proton carrier between PSII and cytochrome b₆f.', 'PSII اور سائٹوکروم b₆f کے درمیان حرکت کرنے والا چکنائی میں حل ہونے والا الیکٹران اور پروٹان بردار۔', 'light-reactions', 'L08.plastoquinone'),
  g('plastocyanin', 'Plastocyanin (PC)', 'پلاسٹو سائنن (PC)', 'Copper protein in the lumen that carries electrons from b₆f to PSI.', 'لیومن کا تانبے والا پروٹین جو b₆f سے PSI تک الیکٹران لے جاتا ہے۔', 'light-reactions', 'L08.plastocyanin'),
  g('ferredoxin', 'Ferredoxin (Fd)', 'فیریڈوکسن (Fd)', 'Iron–sulphur protein that carries electrons from PSI to FNR.', 'آئرن–سلفر پروٹین جو PSI سے FNR تک الیکٹران لے جاتا ہے۔', 'light-reactions', 'L08.ferredoxin'),
  /* Calvin */
  g('calvin-cycle', 'Calvin cycle', 'کیلون سائیکل', 'Light-independent stage in the stroma that uses ATP and NADPH to fix CO₂ into sugar.', 'سٹروما میں روشنی سے آزاد مرحلہ جو ATP اور NADPH سے CO₂ کو شکر میں تثبیت کرتا ہے۔', 'calvin', 'L10.co2-fixation'),
  g('rubisco', 'RuBisCO', 'روبسکو (RuBisCO)', 'Enzyme that attaches CO₂ to RuBP; also reacts with O₂.', 'خامرہ جو CO₂ کو RuBP سے جوڑتا ہے؛ O₂ سے بھی تعامل کرتا ہے۔', 'calvin', 'L10.rubisco'),
  g('rubp', 'RuBP', 'RuBP (رائبولوز بسفاسفیٹ)', 'Five-carbon sugar that accepts CO₂ in the Calvin cycle.', 'پانچ کاربن والی شکر جو کیلون سائیکل میں CO₂ قبول کرتی ہے۔', 'calvin', 'L10.rubp'),
  g('pga', '3-PGA', '3-PGA (3-فاسفوگلیسریٹ)', 'First stable 3-carbon product of CO₂ fixation.', 'CO₂ کی تثبیت کی پہلی مستحکم تین کاربنی پیداوار۔', 'calvin', 'L10.pga-3'),
  g('g3p', 'G3P (triose phosphate)', 'G3P (ٹرائیوز فاسفیٹ)', 'Three-carbon sugar made by reduction of 3-PGA; raw material for glucose, sucrose and starch.', 'تین کاربن والی شکر جو 3-PGA کی تخفیف سے بنتی ہے؛ گلوکوز، سکروز اور نشاستے کا خام مال۔', 'calvin', 'L10.g3p'),
  g('carboxylation', 'Carboxylation', 'کاربوکسیلیشن', 'Addition of CO₂ to an organic molecule, e.g. RuBP by RuBisCO.', 'کسی نامیاتی سالمے میں CO₂ شامل کرنا، مثلاً RuBisCO کے ذریعے RuBP میں CO₂ کا شامل ہونا۔', 'calvin', 'L10.co2-fixation'),
  g('regeneration', 'Regeneration of RuBP', 'RuBP کی تجدید', 'Rearrangement of 5 of 6 G3P into 3 RuBP using ATP.', '6 میں سے 5 G3P کی ATP کی مدد سے ترتیب بدل کر 3 RuBP میں تبدیلی۔', 'calvin', 'L10.rubp-regeneration'),
  g('c3', 'C3 plant', 'C3 پودا', 'Plant that fixes CO₂ directly by RuBisCO into 3-PGA, e.g. wheat, rice.', 'وہ پودا جو CO₂ کو براہِ راست RuBisCO سے 3-PGA میں تثبیت کرتا ہے، مثلاً گندم، چاول۔', 'calvin', 'L10.rubisco'),
  g('c4', 'C4 plant', 'C4 پودا', 'Plant with PEP carboxylase and Kranz anatomy, e.g. maize, sugarcane.', 'PEP کاربوکسیلیز اور کرانز ساخت والا پودا، مثلاً مکئی، گنا۔', 'calvin', 'L10.c4-bundle-sheath'),
  g('cam', 'CAM plant', 'CAM پودا', 'Plant that opens stomata at night and stores CO₂ as malic acid, e.g. cactus, pineapple.', 'وہ پودا جو روزنے رات کو کھولتا اور CO₂ کو مالک ایسڈ کی صورت میں جمع کرتا ہے، مثلاً ناگ پھنی، انناس۔', 'calvin', 'L10.cam-vacuole'),
  g('pep-carboxylase', 'PEP carboxylase', 'PEP کاربوکسیلیز', 'Enzyme of C4/CAM plants that fixes CO₂ (as HCO₃⁻) into oxaloacetate; does not react with O₂.', 'C4/CAM پودوں کا خامرہ جو CO₂ (HCO₃⁻ کی صورت میں) کو آکسیلو ایسیٹیٹ میں تثبیت کرتا ہے؛ O₂ سے تعامل نہیں کرتا۔', 'calvin', 'L10.c4-bundle-sheath'),
  g('malic-acid', 'Malic acid / malate', 'مالک ایسڈ / مالیٹ', 'Four-carbon acid that stores CO₂ in C4 and CAM plants.', 'چار کاربن والا تیزاب جو C4 اور CAM پودوں میں CO₂ ذخیرہ کرتا ہے۔', 'calvin', 'L10.cam-vacuole'),
  g('sucrose', 'Sucrose', 'سکروز', 'Disaccharide made from G3P in the cytosol; the main sugar transported in phloem.', 'ڈائی سیکرائیڈ جو سائٹوسول میں G3P سے بنتی ہے؛ فلوئم میں منتقل ہونے والی بنیادی شکر۔', 'calvin', 'L10.starch-sucrose'),
  g('starch', 'Starch', 'نشاستہ', 'Storage polysaccharide of glucose made in chloroplasts and storage organs.', 'گلوکوز کا ذخیرہ کرنے والا پولی سیکرائیڈ جو کلوروپلاسٹ اور ذخیرہ گاہوں میں بنتا ہے۔', 'calvin', 'L07.starch-granule'),
  g('chlorosis', 'Chlorosis', 'کلوروسس (زردی)', 'Yellowing of leaves due to lack of chlorophyll, e.g. from Mg or Fe deficiency.', 'کلوروفل کی کمی سے پتوں کا زرد ہونا، مثلاً Mg یا Fe کی کمی سے۔', 'method'),
];
