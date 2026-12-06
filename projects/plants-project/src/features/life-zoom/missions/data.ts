import type { MissionDef, SimInputs } from '../core/types';

/**
 * Session 7 — mission content. PURE DATA (no React / three / DOM): `npm run verify` imports this file under Node.
 * Only node ids from core/ids.ts → REQUIRED_NODES are referenced, so every step works with the real scenes unchanged.
 *
 * Narration length ≈ reading time: durationMs ≈ 2 s + 45 ms per character (so a 140-character line gets ~8 s at 1×).
 * The player adds a short settle pause per step (≈1.3 s when the level changes) which it counts in the displayed duration.
 */
export const missions: MissionDef[] = [
  {
    id: "follow-photon",
    title: { en: "Follow a Photon", ur: "ایک فوٹان کا سفر" },
    summary: { en: "Ride a packet of sunlight from the Sun all the way to the reaction centre where its energy is captured.", ur: "سورج کی روشنی کے ایک پیکٹ کے ساتھ سورج سے تعاملی مرکز تک سفر کریں، جہاں اس کی توانائی محفوظ ہوتی ہے۔" },
    icon: "☀️",
    depth: "basic",
    steps: [
      {
        id: "follow-photon-1", levelId: "L01", to: "L01.sun", durationMs: 7800,
        narration: {
          en: "Our photon is born at the Sun. Fusion in the core makes the energy; from the glowing surface, a packet of light shoots into space.",
          ur: "ہمارا فوٹان سورج سے نکلتا ہے۔ مرکز میں فیوژن توانائی بناتا ہے، اور چمکتی سطح سے روشنی کا ایک پیکٹ خلا میں نکل پڑتا ہے۔",
        },
      },
      {
        id: "follow-photon-2", levelId: "L01", from: "L01.sun", to: "L01.photon-stream", durationMs: 6800,
        narration: {
          en: "It covers about 150 million km at the speed of light and arrives on Earth in roughly 8 minutes 20 seconds.",
          ur: "یہ روشنی کی رفتار سے تقریباً 15 کروڑ کلومیٹر طے کر کے تقریباً 8 منٹ 20 سیکنڈ میں زمین پر پہنچ جاتا ہے۔",
        },
      },
      {
        id: "follow-photon-3", levelId: "L01", from: "L01.photon-stream", to: "L01.atmosphere", durationMs: 8800,
        narration: {
          en: "The atmosphere filters sunlight: ozone absorbs most ultraviolet, but visible light (400–700 nm), the band plants use, passes through.",
          ur: "فضا سورج کی روشنی کو چھانتی ہے: اوزون زیادہ تر بالائے بنفشی شعاعیں جذب کر لیتی ہے، مگر نظر آنے والی روشنی (400 تا 700 نینومیٹر)، جو پودے استعمال کرتے ہیں، گزر جاتی ہے۔",
        },
      },
      {
        id: "follow-photon-4", levelId: "L02", from: "L02.sunlight", to: "L02.forest-canopy", durationMs: 7600,
        narration: {
          en: "Above a forest, the photon meets the canopy, the top layer of leaves that intercepts most of the light. Ours lands on a leaf.",
          ur: "جنگل کے اوپر فوٹان کینوپی سے ٹکراتا ہے، یعنی پتوں کی سب سے اوپر والی تہ جو زیادہ تر روشنی روک لیتی ہے۔ ہمارا فوٹان ایک پتے پر آ گرتا ہے۔",
        },
      },
      {
        id: "follow-photon-5", levelId: "L03", from: "L03.sunlight-in", to: "L03.leaf", durationMs: 6500,
        narration: {
          en: "On the plant, light streams into the leaf, a broad, thin organ built to catch sunlight and make food.",
          ur: "پودے پر روشنی پتے میں داخل ہوتی ہے، جو چوڑا اور پتلا عضو ہے اور روشنی پکڑ کر غذا بنانے کے لیے بنا ہے۔",
        },
      },
      {
        id: "follow-photon-6", levelId: "L04", from: "L04.cuticle", to: "L04.palisade-mesophyll", durationMs: 7800,
        narration: {
          en: "The photon passes the clear waxy cuticle and epidermis, then reaches the palisade layer, whose cells are packed with chloroplasts.",
          ur: "فوٹان شفاف کیوٹیکل اور بشرے سے گزر کر پیلی سیڈ تہ تک پہنچتا ہے جس کے خلیے کلوروپلاسٹ سے بھرے ہوتے ہیں۔",
        },
      },
      {
        id: "follow-photon-7", levelId: "L06", from: "L06.cell-wall", to: "L06.chloroplast", durationMs: 7600,
        narration: {
          en: "Through the cell wall, membrane and cytoplasm, it arrives at a chloroplast, the green organelle where photosynthesis happens.",
          ur: "خلوی دیوار، جھلی اور سائٹوپلازم سے گزر کر یہ کلوروپلاسٹ تک پہنچتا ہے، یعنی وہ سبز خلوی عضیہ جہاں ضیائی تالیف ہوتی ہے۔",
        },
      },
      {
        id: "follow-photon-8", levelId: "L07", from: "L07.outer-membrane", to: "L07.granum", durationMs: 7500,
        narration: {
          en: "Past the chloroplast's double membrane, it heads for a granum, a stack of thylakoids where the light reactions take place.",
          ur: "کلوروپلاسٹ کی دوہری جھلی سے گزر کر یہ گرینم کی طرف بڑھتا ہے، جو تھائلاکوئڈ کا ڈھیر ہے اور جہاں روشنی پر منحصر تعاملات ہوتے ہیں۔",
        },
      },
      {
        id: "follow-photon-9", levelId: "L08", from: "L08.lhcii", to: "L08.psii", durationMs: 7200,
        narration: {
          en: "In the thylakoid membrane, antenna pigments (LHCII) absorb the photon and pass its energy on toward Photosystem II.",
          ur: "تھائلاکوئڈ جھلی میں اینٹینا رنگدانے (LHCII) فوٹان جذب کرتے ہیں اور اس کی توانائی فوٹو سسٹم II کی طرف منتقل کر دیتے ہیں۔",
        },
      },
      {
        id: "follow-photon-10", levelId: "L09", from: "L09.photon-absorption", to: "L09.p680", durationMs: 7900,
        narration: {
          en: "At the reaction centre, P680 chlorophyll is excited and an electron leaps away. The photon is gone, but its energy is now captured.",
          ur: "تعاملی مرکز میں P680 کلوروفل برانگیختہ ہوتا ہے اور ایک الیکٹران اچھل کر نکل جاتا ہے۔ فوٹان ختم ہو گیا، مگر اس کی توانائی اب محفوظ ہو چکی ہے۔",
        },
      },
    ],
  },
  {
    id: "water-journey",
    title: { en: "A Water Molecule's Journey", ur: "پانی کے ایک سالمے کا سفر" },
    summary: { en: "From a drop in the soil, up the plant, and into the chloroplast, where light finally splits it.", ur: "مٹی کے ایک قطرے سے پودے کے اوپر اور کلوروپلاسٹ تک، جہاں روشنی آخرکار اسے توڑ دیتی ہے۔" },
    icon: "💧",
    depth: "basic",
    steps: [
      {
        id: "water-journey-1", levelId: "L02", from: "L02.water-cycle", to: "L02.soil", durationMs: 6900,
        narration: {
          en: "Rain from the water cycle soaks into the soil. Our water molecule clings to a soil particle, close to a root.",
          ur: "آبی چکر کی بارش مٹی میں جذب ہو جاتی ہے۔ ہمارا پانی کا سالمہ مٹی کے ایک ذرّے سے چمٹا ہوا ہے، جڑ کے بالکل قریب۔",
        },
      },
      {
        id: "water-journey-2", levelId: "L03", from: "L03.roots", to: "L03.root-hair", durationMs: 7600,
        narration: {
          en: "Root hairs hugely increase the absorbing surface. Water enters them by osmosis, moving from the wet soil into the root cells.",
          ur: "جڑ کے رُوئیں جذب کرنے والی سطح کو بہت بڑھا دیتے ہیں۔ پانی تناضح (اوسموسس) کے ذریعے گیلی مٹی سے جڑ کے خلیوں میں داخل ہوتا ہے۔",
        },
      },
      {
        id: "water-journey-3", levelId: "L03", from: "L03.root-hair", to: "L03.stem-xylem", durationMs: 7200,
        narration: {
          en: "Crossing the root, the molecule enters xylem: dead, hollow tubes running up the stem that carry water and minerals.",
          ur: "جڑ کو عبور کر کے سالمہ زائلم میں داخل ہوتا ہے: یہ تنے میں اوپر جاتی ہوئی مردہ کھوکھلی نالیاں ہیں جو پانی اور معدنیات پہنچاتی ہیں۔",
        },
      },
      {
        id: "water-journey-4", levelId: "L03", from: "L03.stem-xylem", to: "L03.transpiration-stream", durationMs: 8200,
        narration: {
          en: "Water evaporating from the leaves pulls the whole column upward, because water molecules stick together. This is the transpiration pull.",
          ur: "پتوں سے پانی کے بخارات بننے سے پانی کا پورا ستون اوپر کھنچتا ہے، کیونکہ پانی کے سالمے آپس میں جڑے رہتے ہیں۔ اسے عملِ تبخیر (ٹرانسپائریشن) کی کشش کہتے ہیں۔",
        },
      },
      {
        id: "water-journey-5", levelId: "L04", from: "L04.vein", to: "L04.xylem", durationMs: 6600,
        narration: {
          en: "In the leaf, the vein branches into fine xylem vessels that bring water close to every mesophyll cell.",
          ur: "پتے میں رگ باریک زائلم نالیوں میں بٹ جاتی ہے جو ہر میزوفل خلیے کے قریب تک پانی پہنچاتی ہیں۔",
        },
      },
      {
        id: "water-journey-6", levelId: "L04", from: "L04.spongy-mesophyll", to: "L04.air-space", durationMs: 8400,
        narration: {
          en: "Water seeps through mesophyll cell walls. Over 95% evaporates into the air spaces; only a small share is used in photosynthesis.",
          ur: "پانی میزوفل خلیوں کی دیواروں میں رس کر پہنچتا ہے۔ 95 فیصد سے زیادہ پانی ہوا کے خالی مقامات میں بخارات بن جاتا ہے؛ صرف تھوڑا سا حصہ ضیائی تالیف میں کام آتا ہے۔",
        },
      },
      {
        id: "water-journey-7", levelId: "L05", from: "L05.stomatal-pore", to: "L05.water-vapour", durationMs: 7600,
        narration: {
          en: "Most water molecules escape as vapour through the pore: transpiration. Ours is one of the lucky few that stay.",
          ur: "زیادہ تر پانی کے سالمے روزنی مسام سے بخارات بن کر نکل جاتے ہیں: یہی عملِ تبخیر ہے۔ ہمارا سالمہ ان چند خوش نصیبوں میں سے ہے جو رک جاتے ہیں۔",
        },
      },
      {
        id: "water-journey-8", levelId: "L06", from: "L06.cytoplasm", to: "L06.chloroplast", durationMs: 6500,
        narration: {
          en: "Inside a mesophyll cell, our molecule drifts through the cytoplasm and into a chloroplast.",
          ur: "میزوفل خلیے کے اندر ہمارا سالمہ سائٹوپلازم سے ہوتا ہوا ایک کلوروپلاسٹ میں داخل ہو جاتا ہے۔",
        },
      },
      {
        id: "water-journey-9", levelId: "L08", from: "L08.stroma-side", to: "L08.lumen", durationMs: 6500,
        narration: {
          en: "Inside the thylakoid, water reaches the lumen, the inner space, right beside Photosystem II.",
          ur: "تھائلاکوئڈ کے اندر پانی لیومن، یعنی اندرونی خالی جگہ، میں فوٹو سسٹم II کے بالکل پاس پہنچتا ہے۔",
        },
      },
      {
        id: "water-journey-10", levelId: "L09", from: "L09.water-molecule", to: "L09.oec-mn-cluster", durationMs: 8200,
        narration: {
          en: "At the oxygen-evolving complex, a manganese cluster splits it using light energy: 2H₂O → O₂ + 4H⁺ + 4e⁻. Its electrons refill chlorophyll.",
          ur: "آکسیجن خارج کرنے والے مرکب پر مینگنیز کا گچھا روشنی کی توانائی سے اسے توڑتا ہے: 2H₂O → O₂ + 4H⁺ + 4e⁻۔ اس کے الیکٹران کلوروفل کی کمی پوری کرتے ہیں۔",
        },
      },
    ],
  },
  {
    id: "co2-to-sugar",
    title: { en: "CO₂: From Air to Sugar", ur: "CO₂: ہوا سے شکر تک" },
    summary: { en: "Follow one carbon dioxide molecule through a stoma and into the Calvin cycle, where it becomes sugar.", ur: "کاربن ڈائی آکسائیڈ کے ایک سالمے کے ساتھ روزن سے کیلون سائیکل تک جائیں، جہاں وہ شکر بن جاتا ہے۔" },
    icon: "🌫️",
    depth: "basic",
    steps: [
      {
        id: "co2-to-sugar-1", levelId: "L02", to: "L02.atmosphere-co2", durationMs: 9000,
        narration: {
          en: "Air holds only about 0.04% CO₂ (≈ 420 ppm), yet this trace gas is the carbon source for almost all life. Our molecule drifts toward a leaf.",
          ur: "ہوا میں کاربن ڈائی آکسائیڈ صرف تقریباً 0.04 فیصد (تقریباً 420 ppm) ہے، پھر بھی یہ معمولی گیس تقریباً تمام جانداروں کے کاربن کا ذریعہ ہے۔ ہمارا سالمہ ایک پتے کی طرف بڑھتا ہے۔",
        },
      },
      {
        id: "co2-to-sugar-2", levelId: "L05", from: "L05.co2-entry", to: "L05.stomatal-pore", durationMs: 8400,
        narration: {
          en: "By day, guard cells open the stoma, and CO₂ diffuses in through the pore, down its concentration gradient. Water vapour escapes the other way.",
          ur: "دن میں محافظ خلیے روزن کھولتے ہیں اور CO₂ ارتکاز کے ڈھلوان کے ساتھ نفوذ (ڈفیوژن) کر کے مسام سے اندر آتی ہے۔ پانی کے بخارات الٹی سمت میں باہر نکلتے ہیں۔",
        },
      },
      {
        id: "co2-to-sugar-3", levelId: "L04", from: "L04.stoma", to: "L04.air-space", durationMs: 7300,
        narration: {
          en: "Beneath the stoma, CO₂ enters the air spaces and diffuses through the spongy layer, reaching cells all over the leaf.",
          ur: "روزن کے نیچے CO₂ ہوا کے خالی مقامات میں داخل ہو کر سپنجی تہ میں پھیلتی ہے اور پتے کے تمام خلیوں تک پہنچتی ہے۔",
        },
      },
      {
        id: "co2-to-sugar-4", levelId: "L06", from: "L06.plasma-membrane", to: "L06.chloroplast", durationMs: 6700,
        narration: {
          en: "CO₂ dissolves in the wet cell wall, crosses the plasma membrane and cytoplasm, and enters a chloroplast.",
          ur: "CO₂ گیلی خلوی دیوار میں حل ہوتی ہے، خلوی جھلی اور سائٹوپلازم عبور کرتی ہے اور کلوروپلاسٹ میں داخل ہو جاتی ہے۔",
        },
      },
      {
        id: "co2-to-sugar-5", levelId: "L07", from: "L07.outer-membrane", to: "L07.stroma", durationMs: 6500,
        narration: {
          en: "Through both chloroplast membranes it reaches the stroma, the fluid where the Calvin cycle runs.",
          ur: "کلوروپلاسٹ کی دونوں جھلیوں سے گزر کر یہ سٹروما میں پہنچتی ہے، جہاں کیلون سائیکل چلتا ہے۔",
        },
      },
      {
        id: "co2-to-sugar-6", levelId: "L10", from: "L10.rubp", to: "L10.rubisco", durationMs: 7400,
        narration: {
          en: "Here waits RuBisCO, one of the most abundant proteins on Earth. This enzyme will grab our CO₂ molecule.",
          ur: "یہاں رُوبِسکو (RuBisCO) انتظار کر رہا ہے، جو زمین کے سب سے زیادہ پائے جانے والے پروٹینز میں سے ایک ہے۔ یہ خامرہ ہمارے CO₂ کو پکڑ لے گا۔",
        },
      },
      {
        id: "co2-to-sugar-7", levelId: "L10", from: "L10.rubisco", to: "L10.co2-fixation", durationMs: 8800,
        narration: {
          en: "RuBisCO attaches CO₂ to RuBP, a 5-carbon sugar. The unstable 6-carbon product splits at once into two 3-PGA molecules: carbon fixation.",
          ur: "RuBisCO کاربن ڈائی آکسائیڈ کو RuBP (پانچ کاربن والی شکر) سے جوڑ دیتا ہے۔ چھ کاربن والا غیر مستحکم مرکب فوراً 3-PGA کے دو سالموں میں ٹوٹ جاتا ہے: یہی کاربن کی تثبیت ہے۔",
        },
      },
      {
        id: "co2-to-sugar-8", levelId: "L10", from: "L10.pga-3", to: "L10.g3p", durationMs: 7900,
        narration: {
          en: "Using ATP and NADPH from the light reactions, 3-PGA is reduced to G3P, a 3-carbon sugar. Carbon from the air is now sugar.",
          ur: "روشنی پر منحصر تعاملات سے ملنے والے ATP اور NADPH کی مدد سے 3-PGA، G3P میں تبدیل ہوتا ہے، جو تین کاربن والی شکر ہے۔ ہوا کا کاربن اب شکر بن چکا ہے۔",
        },
      },
    ],
  },
  {
    id: "electron-relay",
    title: { en: "The Electron Relay Race", ur: "الیکٹران کی ریلے دوڑ" },
    summary: { en: "Chase an electron from Photosystem II to NADPH and watch each carrier pass the baton.", ur: "فوٹو سسٹم II سے NADPH تک ایک الیکٹران کا پیچھا کریں اور دیکھیں کہ ہر کیریئر اسے آگے کیسے پہنچاتا ہے۔" },
    icon: "⚡",
    depth: "advanced",
    steps: [
      {
        id: "electron-relay-1", levelId: "L09", from: "L09.p680", to: "L09.pheophytin", durationMs: 8900,
        narration: {
          en: "Start: a photon excites P680 in Photosystem II. The excited electron jumps to pheophytin, the first acceptor, leaving P680⁺, a very strong oxidant.",
          ur: "آغاز: ایک فوٹان فوٹو سسٹم II میں P680 کو برانگیختہ کرتا ہے۔ برانگیختہ الیکٹران پہلے قبول کنندہ فیوفائٹن پر چلا جاتا ہے اور P680⁺ رہ جاتا ہے، جو نہایت طاقتور تکسیدی عامل ہے۔",
        },
      },
      {
        id: "electron-relay-2", levelId: "L08", from: "L08.psii", to: "L08.plastoquinone", durationMs: 8500,
        narration: {
          en: "The electron reaches plastoquinone (PQ). Each PQ collects 2 electrons and 2 H⁺ from the stroma to become PQH₂, a mobile carrier in the membrane.",
          ur: "الیکٹران پلاسٹوکوئنون (PQ) تک پہنچتا ہے۔ ہر PQ دو الیکٹران اور سٹروما سے دو H⁺ لے کر PQH₂ بنتا ہے، جو جھلی میں چلنے والا متحرک کیریئر ہے۔",
        },
      },
      {
        id: "electron-relay-3", levelId: "L08", from: "L08.plastoquinone", to: "L08.cytochrome-b6f", durationMs: 7900,
        narration: {
          en: "PQH₂ diffuses to cytochrome b₆f and hands over its electrons. Protons are released and pumped into the lumen, building the gradient.",
          ur: "PQH₂ سائٹوکروم b₆f تک پہنچ کر اپنے الیکٹران دے دیتا ہے۔ پروٹان لیومن میں خارج اور پمپ ہوتے ہیں، جس سے پروٹان گریڈینٹ بنتا ہے۔",
        },
      },
      {
        id: "electron-relay-4", levelId: "L08", from: "L08.cytochrome-b6f", to: "L08.plastocyanin", durationMs: 7200,
        narration: {
          en: "Plastocyanin, a small copper protein in the lumen, picks up one electron at a time and carries it to Photosystem I.",
          ur: "پلاسٹوسائنن، لیومن میں موجود تانبے والا چھوٹا پروٹین، ایک وقت میں ایک الیکٹران اٹھا کر فوٹو سسٹم I تک لے جاتا ہے۔",
        },
      },
      {
        id: "electron-relay-5", levelId: "L08", from: "L08.plastocyanin", to: "L08.psi", durationMs: 6900,
        narration: {
          en: "Plastocyanin refills P700⁺ in Photosystem I, which light has just excited and emptied of its own electron.",
          ur: "پلاسٹوسائنن فوٹو سسٹم I میں P700⁺ کو الیکٹران واپس دیتا ہے، جس کا اپنا الیکٹران روشنی سے برانگیختہ ہو کر ابھی نکل چکا ہے۔",
        },
      },
      {
        id: "electron-relay-6", levelId: "L08", from: "L08.psi", to: "L08.ferredoxin", durationMs: 8300,
        narration: {
          en: "Excited by a second photon, PSI passes electrons through its internal acceptors to ferredoxin (Fd) on the stroma side, at very high energy.",
          ur: "دوسرے فوٹان سے برانگیختہ ہو کر PSI الیکٹرانوں کو اپنے اندرونی قبول کنندگان کے ذریعے سٹروما کی طرف فیریڈوکسن (Fd) تک پہنچاتا ہے، بہت زیادہ توانائی کے ساتھ۔",
        },
      },
      {
        id: "electron-relay-7", levelId: "L08", from: "L08.ferredoxin", to: "L08.fnr-nadp-reductase", durationMs: 6500,
        narration: {
          en: "Ferredoxin delivers electrons to FNR, ferredoxin-NADP⁺ reductase, the enzyme that ends the chain.",
          ur: "فیریڈوکسن الیکٹران FNR یعنی فیریڈوکسن-NADP⁺ ریڈکٹیز تک پہنچاتا ہے، جو اس زنجیر کو مکمل کرنے والا خامرہ ہے۔",
        },
      },
      {
        id: "electron-relay-8", levelId: "L09", from: "L09.electron-flow", to: "L09.nadph-formation", durationMs: 6900,
        narration: {
          en: "FNR passes two electrons and an H⁺ to NADP⁺, forming NADPH. This reducing power now goes to the Calvin cycle.",
          ur: "FNR دو الیکٹران اور ایک H⁺ NADP⁺ کو دیتا ہے اور NADPH بنتا ہے۔ یہ تخفیفی توانائی اب کیلون سائیکل کو ملتی ہے۔",
        },
      },
      {
        id: "electron-relay-9", levelId: "L08", from: "L08.proton-gradient", to: "L08.atp-synthase", durationMs: 7500,
        narration: {
          en: "The race's by-product: the proton gradient. H⁺ flows back through ATP synthase, making ATP. Light has become ATP and NADPH.",
          ur: "دوڑ کا ضمنی حاصل: پروٹان گریڈینٹ۔ H⁺ واپس ATP سنتھیز سے گزرتے ہوئے ATP بناتے ہیں۔ روشنی اب ATP اور NADPH بن چکی ہے۔",
        },
      },
    ],
  },
  {
    id: "sugar-journey",
    title: { en: "Where Does the Sugar Go?", ur: "شکر کہاں جاتی ہے؟" },
    summary: { en: "Track G3P as it becomes starch and sucrose, travels in the phloem, and is stored in a fruit.", ur: "G3P کا پیچھا کریں جو نشاستہ اور سکروز بنتا ہے، فلوئم میں سفر کرتا ہے اور پھل میں جمع ہو جاتا ہے۔" },
    icon: "🍬",
    depth: "basic",
    steps: [
      {
        id: "sugar-journey-1", levelId: "L10", from: "L10.pga-3", to: "L10.g3p", durationMs: 8600,
        narration: {
          en: "The Calvin cycle's product is G3P, a 3-carbon sugar, not glucose itself. Five of every six G3P are recycled to rebuild RuBP; the sixth is net gain.",
          ur: "کیلون سائیکل کا حاصل G3P ہے، جو تین کاربن والی شکر ہے، براہِ راست گلوکوز نہیں۔ ہر چھ میں سے پانچ G3P دوبارہ RuBP بنانے میں لگ جاتے ہیں؛ چھٹا خالص حاصل ہے۔",
        },
      },
      {
        id: "sugar-journey-2", levelId: "L10", from: "L10.g3p", to: "L10.glucose-synthesis", durationMs: 6900,
        narration: {
          en: "Two G3P molecules can be joined to build a 6-carbon sugar like glucose, the C₆H₁₂O₆ of the textbook equation.",
          ur: "دو G3P سالمے جڑ کر چھ کاربن والی شکر، جیسے گلوکوز، بنا سکتے ہیں، یعنی درسی مساوات کا C₆H₁₂O₆۔",
        },
      },
      {
        id: "sugar-journey-3", levelId: "L10", from: "L10.glucose-synthesis", to: "L10.starch-sucrose", durationMs: 7900,
        narration: {
          en: "Sugars are then built into two main forms: starch, stored inside the chloroplast, and sucrose, made in the cytosol for transport.",
          ur: "پھر شکریں دو اہم صورتوں میں بدل جاتی ہیں: نشاستہ، جو کلوروپلاسٹ کے اندر جمع ہوتا ہے، اور سکروز، جو سائٹوپلازم (سائٹوسول) میں ترسیل کے لیے بنتا ہے۔",
        },
      },
      {
        id: "sugar-journey-4", levelId: "L07", from: "L07.stroma", to: "L07.starch-granule", durationMs: 7200,
        narration: {
          en: "By day, extra sugar is packed as starch grains in the stroma, a temporary store that is broken down again at night.",
          ur: "دن میں اضافی شکر نشاستے کے دانوں کی صورت میں سٹروما میں جمع ہوتی ہے۔ یہ عارضی ذخیرہ ہے جو رات کو دوبارہ توڑ لیا جاتا ہے۔",
        },
      },
      {
        id: "sugar-journey-5", levelId: "L06", from: "L06.cytoplasm", to: "L06.plasmodesmata", durationMs: 7000,
        narration: {
          en: "Sucrose travels from cell to cell through tiny channels called plasmodesmata, heading toward the nearest vein.",
          ur: "سکروز خلیے سے خلیے تک پلازموڈیسمیٹا نامی باریک راستوں سے گزرتا ہوا قریب ترین رگ کی طرف بڑھتا ہے۔",
        },
      },
      {
        id: "sugar-journey-6", levelId: "L04", from: "L04.palisade-mesophyll", to: "L04.phloem", durationMs: 7500,
        narration: {
          en: "At the vein, sucrose is loaded into the phloem: living sieve tubes with companion cells that carry sugar around the plant.",
          ur: "رگ کے پاس سکروز فلوئم میں چڑھ جاتا ہے: یہ زندہ چھلنی نما نالیاں ہیں جن کے ساتھ ہمراہی خلیے ہوتے ہیں اور جو پورے پودے میں شکر پہنچاتی ہیں۔",
        },
      },
      {
        id: "sugar-journey-7", levelId: "L03", from: "L03.leaf", to: "L03.phloem", durationMs: 7100,
        narration: {
          en: "Phloem sap flows from the leaf, a source, to places that need sugar, called sinks: roots, growing tips and fruits.",
          ur: "فلوئم کا رس پتے (منبع) سے ان حصوں کی طرف بہتا ہے جنہیں شکر درکار ہے (مصرف): جڑیں، بڑھتی ہوئی نوکیں اور پھل۔",
        },
      },
      {
        id: "sugar-journey-8", levelId: "L03", from: "L03.phloem", to: "L03.fruit-storage", durationMs: 7500,
        narration: {
          en: "In a fruit, sucrose is stored as sugars or starch. That is why a ripe mango tastes sweet: it holds the energy of sunlight.",
          ur: "پھل میں سکروز شکر یا نشاستے کی صورت میں جمع ہوتا ہے۔ اسی لیے پکا ہوا آم میٹھا ہوتا ہے: اس میں سورج کی روشنی کی توانائی محفوظ ہوتی ہے۔",
        },
      },
    ],
  },
  {
    id: "oxygen-breath",
    title: { en: "The Oxygen You Breathe", ur: "وہ آکسیجن جس میں آپ سانس لیتے ہیں" },
    summary: { en: "See how water splitting makes O₂ and how it escapes the leaf to reach every breath you take.", ur: "دیکھیں کہ پانی کے ٹوٹنے سے O₂ کیسے بنتی ہے اور پتے سے نکل کر آپ کی ہر سانس تک کیسے پہنچتی ہے۔" },
    icon: "💨",
    depth: "basic",
    steps: [
      {
        id: "oxygen-breath-1", levelId: "L09", from: "L09.water-molecule", to: "L09.oec-mn-cluster", durationMs: 8600,
        narration: {
          en: "It starts with water. At Photosystem II, a manganese cluster splits water using light: 2H₂O → O₂ + 4H⁺ + 4e⁻. The oxygen comes from water, not CO₂.",
          ur: "آغاز پانی سے ہوتا ہے۔ فوٹو سسٹم II پر مینگنیز کا گچھا روشنی کی مدد سے پانی کو توڑتا ہے: 2H₂O → O₂ + 4H⁺ + 4e⁻۔ آکسیجن پانی سے آتی ہے، CO₂ سے نہیں۔",
        },
      },
      {
        id: "oxygen-breath-2", levelId: "L09", from: "L09.oec-mn-cluster", to: "L09.o2-release", durationMs: 7400,
        narration: {
          en: "Oxygen atoms from two water molecules pair up as O₂ gas. It is a by-product of the light reactions, and it is released.",
          ur: "دو پانی کے سالموں کے آکسیجن ایٹم جوڑا بنا کر O₂ گیس بن جاتے ہیں۔ یہ روشنی پر منحصر تعاملات کی ضمنی پیداوار ہے اور خارج ہو جاتی ہے۔",
        },
      },
      {
        id: "oxygen-breath-3", levelId: "L07", from: "L07.thylakoid-lumen", to: "L07.outer-membrane", durationMs: 6600,
        narration: {
          en: "Small and uncharged, O₂ diffuses out of the thylakoid and then through the chloroplast’s two membranes.",
          ur: "O₂ چھوٹی اور بے بار ہے، اس لیے تھائلاکوئڈ سے نکل کر کلوروپلاسٹ کی دونوں جھلیوں سے نفوذ کر جاتی ہے۔",
        },
      },
      {
        id: "oxygen-breath-4", levelId: "L06", from: "L06.chloroplast", to: "L06.plasma-membrane", highlight: ["L06.mitochondrion"], durationMs: 7000,
        narration: {
          en: "Some O₂ is used by the cell's own mitochondria, since plants respire too. The rest crosses the plasma membrane.",
          ur: "کچھ O₂ خلیے کے اپنے مائٹوکانڈریا استعمال کر لیتے ہیں، کیونکہ پودے بھی تنفس کرتے ہیں۔ باقی خلوی جھلی سے باہر نکل جاتی ہے۔",
        },
      },
      {
        id: "oxygen-breath-5", levelId: "L04", from: "L04.palisade-mesophyll", to: "L04.air-space", durationMs: 6500,
        narration: {
          en: "Oxygen enters the leaf's air spaces and diffuses toward the nearest stoma.",
          ur: "آکسیجن پتے کے ہوائی خالی مقامات میں آ کر قریب ترین روزن کی طرف نفوذ کرتی ہے۔",
        },
      },
      {
        id: "oxygen-breath-6", levelId: "L05", from: "L05.stomatal-pore", to: "L05.o2-exit", durationMs: 6500,
        narration: {
          en: "O₂ leaves through the open stomatal pore into the air, moving from higher to lower concentration.",
          ur: "O₂ کھلے روزنی مسام سے ہوا میں نکل جاتی ہے، یعنی زیادہ ارتکاز سے کم ارتکاز کی طرف۔",
        },
      },
      {
        id: "oxygen-breath-7", levelId: "L02", from: "L02.plant", to: "L02.oxygen-release", durationMs: 6900,
        narration: {
          en: "Across a whole forest, millions of leaves release oxygen into the atmosphere for as long as the light lasts.",
          ur: "پورے جنگل میں لاکھوں پتے جب تک روشنی رہتی ہے آکسیجن فضا میں چھوڑتے رہتے ہیں۔",
        },
      },
      {
        id: "oxygen-breath-8", levelId: "L02", from: "L02.oxygen-release", to: "L02.herbivore", durationMs: 7400,
        narration: {
          en: "Animals, including you, breathe it in for respiration. Plants, algae and cyanobacteria make the oxygen in our air.",
          ur: "جانور، بشمول آپ، اسے سانس میں لے کر تنفس کے لیے استعمال کرتے ہیں۔ ہماری ہوا کی آکسیجن پودے، طحالب (الجی) اور سائینوبیکٹیریا بناتے ہیں۔",
        },
      },
    ],
  },
  {
    id: "day-in-leaf",
    title: { en: "A Day in the Life of a Leaf", ur: "پتے کا ایک دن" },
    summary: { en: "From dawn to midnight: stomata open, noon heat shuts them, photorespiration rises, and night respiration takes over. The simulation changes as you go.", ur: "صبح سے آدھی رات تک: روزن کھلتے ہیں، دوپہر کی گرمی انہیں بند کرتی ہے، ضیائی تنفس بڑھتا ہے اور رات کو تنفس غالب آ جاتا ہے۔ ساتھ ساتھ سمیولیشن بدلتی جاتی ہے۔" },
    icon: "🕒",
    depth: "advanced",
    steps: [
      {
        id: "day-in-leaf-1", levelId: "L05", to: "L05.guard-cell", durationMs: 7000,
        narration: {
          en: "7 a.m. Dawn light, especially blue, activates proton pumps in the guard-cell membrane. K⁺ ions begin to flow in.",
          ur: "صبح 7 بجے۔ سحر کی روشنی، خاص طور پر نیلی، محافظ خلیوں کی جھلی میں H⁺ پمپ کو فعال کرتی ہے۔ K⁺ آئن اندر آنے لگتے ہیں۔",
        },
      },
      {
        id: "day-in-leaf-2", levelId: "L05", from: "L05.potassium-ions", to: "L05.stomatal-pore", highlight: ["L05.turgor"], durationMs: 7800,
        narration: {
          en: "9 a.m. Water follows K⁺ by osmosis, turgor rises, the guard cells bow apart and the pore opens wide. CO₂ pours in.",
          ur: "صبح 9 بجے۔ پانی K⁺ کے پیچھے تناضح سے داخل ہوتا ہے، تناؤِ خلیہ بڑھتا ہے، محافظ خلیے خم کھا کر الگ ہوتے ہیں اور مسام کھل جاتا ہے۔ CO₂ اندر آتی ہے۔",
        },
      },
      {
        id: "day-in-leaf-3", levelId: "L10", from: "L10.rubisco", to: "L10.co2-fixation", durationMs: 7800,
        narration: {
          en: "10 a.m. Light is strong, stomata are open, CO₂ is plentiful. ATP and NADPH are abundant and the Calvin cycle runs near its peak.",
          ur: "صبح 10 بجے۔ روشنی تیز ہے، روزن کھلے ہیں اور CO₂ وافر ہے۔ ATP اور NADPH کی فراوانی ہے اور کیلون سائیکل اپنے عروج کے قریب چل رہا ہے۔",
        },
      },
      {
        id: "day-in-leaf-4", levelId: "L05", from: "L05.aba-signal", to: "L05.stomatal-pore", highlight: ["L05.guard-cell", "L05.turgor"], durationMs: 8900,
        narration: {
          en: "1 p.m. Hot and dry: the leaf loses water faster than roots supply it. The hormone ABA triggers K⁺ loss, turgor falls and the pore narrows.",
          ur: "دوپہر 1 بجے۔ گرمی اور خشکی: پتا پانی اتنی تیزی سے کھو رہا ہے کہ جڑیں پورا نہیں کر پاتیں۔ ہارمون ABA K⁺ کے اخراج کا سبب بنتا ہے، تناؤِ خلیہ گھٹتا ہے اور مسام تنگ ہو جاتا ہے۔",
        },
      },
      {
        id: "day-in-leaf-5", levelId: "L10", from: "L10.rubisco", to: "L10.photorespiration", durationMs: 8900,
        narration: {
          en: "2 p.m. With stomata nearly shut, inner CO₂ falls and O₂ builds up. In heat RuBisCO binds O₂ more often: photorespiration, which wastes carbon and energy.",
          ur: "دوپہر 2 بجے۔ روزن تقریباً بند ہیں، اندر CO₂ گھٹتی اور O₂ بڑھتی ہے۔ گرمی میں RuBisCO زیادہ بار O₂ سے جڑتا ہے: یہ ضیائی تنفس ہے، جو کاربن اور توانائی ضائع کرتا ہے۔",
        },
      },
      {
        id: "day-in-leaf-6", levelId: "L04", from: "L04.palisade-mesophyll", to: "L04.phloem", durationMs: 8000,
        narration: {
          en: "5 p.m. It is cooler and the light is fading. Water balance recovers, stomata may partly reopen, and sucrose is loaded into the phloem.",
          ur: "شام 5 بجے۔ موسم ٹھنڈا ہو رہا ہے اور روشنی مدھم پڑ رہی ہے۔ پانی کا توازن بحال ہوتا ہے، روزن کچھ کھل سکتے ہیں اور سکروز فلوئم میں لدتا ہے۔",
        },
      },
      {
        id: "day-in-leaf-7", levelId: "L05", from: "L05.turgor", to: "L05.guard-cell", durationMs: 7200,
        narration: {
          en: "7 p.m. Darkness removes the light signal. Guard cells lose K⁺ and turgor, and the pore of a typical C₃ plant closes.",
          ur: "شام 7 بجے۔ اندھیرا روشنی کا اشارہ ختم کر دیتا ہے۔ محافظ خلیے K⁺ اور تناؤ کھو دیتے ہیں اور عام C₃ پودے کا مسام بند ہو جاتا ہے۔",
        },
      },
      {
        id: "day-in-leaf-8", levelId: "L07", from: "L07.stroma", to: "L07.starch-granule", durationMs: 7700,
        narration: {
          en: "10 p.m. No light means no new ATP or NADPH. The leaf lives on the day’s stored sugar: starch in the chloroplast is broken down.",
          ur: "رات 10 بجے۔ روشنی نہیں تو نیا ATP اور NADPH بھی نہیں بنتا۔ پتا دن کی جمع کی ہوئی شکر پر چلتا ہے: کلوروپلاسٹ کا نشاستہ ٹوٹ جاتا ہے۔",
        },
      },
      {
        id: "day-in-leaf-9", levelId: "L06", from: "L06.cytoplasm", to: "L06.mitochondrion", durationMs: 9300,
        narration: {
          en: "Midnight. Mitochondria burn sugar with O₂ to make ATP, releasing CO₂. Plants respire day and night; with no photosynthesis at night, the net result is CO₂ release.",
          ur: "آدھی رات۔ مائٹوکانڈریا O₂ کے ساتھ شکر جلا کر ATP بناتے ہیں اور CO₂ خارج کرتے ہیں۔ پودے دن رات تنفس کرتے ہیں؛ رات کو ضیائی تالیف نہ ہونے سے خالص نتیجہ CO₂ کا اخراج ہوتا ہے۔",
        },
      },
    ],
  },
];

/**
 * Optional per-step simulation script: applied with useLZ.getState().setSim(patch) when a step starts, so the scenes
 * visibly change (day/night, temperature, soil water). Each authored clock time holds through its narration; lightPct
 * is the peak sunlight. The player restores the learner's own sliders when the mission ends or is exited.
 * Shape: missionId → stepId → partial SimInputs.
 */
const leafDay = { autoDayNight: false, plantType: 'c3', co2Ppm: 420, wavelengthNm: null } satisfies Partial<SimInputs>;
export const missionSimScripts: Record<string, Record<string, Partial<SimInputs>>> = {
  "day-in-leaf": {
    "day-in-leaf-1": { ...leafDay, lightPct: 100, hourOfDay: 7, tempC: 17, waterPct: 85 },
    "day-in-leaf-2": { ...leafDay, lightPct: 100, hourOfDay: 9, tempC: 24, waterPct: 85 },
    "day-in-leaf-3": { ...leafDay, lightPct: 100, hourOfDay: 10, tempC: 27, waterPct: 80 },
    "day-in-leaf-4": { ...leafDay, lightPct: 100, hourOfDay: 13, tempC: 38, waterPct: 20 },
    "day-in-leaf-5": { ...leafDay, lightPct: 100, hourOfDay: 14, tempC: 40, waterPct: 15 },
    "day-in-leaf-6": { ...leafDay, lightPct: 100, hourOfDay: 17, tempC: 31, waterPct: 45 },
    "day-in-leaf-7": { ...leafDay, lightPct: 100, hourOfDay: 19, tempC: 24, waterPct: 60 },
    "day-in-leaf-8": { ...leafDay, lightPct: 100, hourOfDay: 22, tempC: 20, waterPct: 70 },
    "day-in-leaf-9": { ...leafDay, lightPct: 100, hourOfDay: 0, tempC: 17, waterPct: 75 },
  },
};
