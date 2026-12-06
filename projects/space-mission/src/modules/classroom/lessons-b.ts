import type { Lesson } from "./types.ts";
import { l, mcq, short } from "./lesson-kit.ts";

const solar = "classroom:solar";
const stars = "classroom:stars";
const gal = "classroom:galaxies";
const light = "classroom:light";
const rel = "classroom:relativity";

export const LESSONS_B: Lesson[] = [
  {
    id: solar,
    topic: "solar",
    title: l("The Solar System", "نظامِ شمسی"),
    summary: l("One star, eight planets and countless smaller worlds, all orbiting in the same direction.", "ایک ستارہ، آٹھ سیارے اور بے شمار چھوٹی دنیائیں، سب ایک ہی سمت میں گردش کرتے ہیں۔"),
    levels: ["6-8", "9-10"],
    tags: ["pk:9:gravitation"],
    minutes: 8,
    objective: l("Name the planet types, compare inner and outer planets, and describe belts, dwarf planets and the Sun's dominance.", "سیاروں کی اقسام بتانا، اندرونی اور بیرونی سیاروں کا موازنہ کرنا، اور پٹیوں، بونے سیاروں اور سورج کی برتری بیان کرنا۔"),
    prereq: l("Gravity and orbits.", "ثقل اور مدار۔"),
    steps: [
      {
        title: l("Inner vs outer", "اندرونی بمقابلہ بیرونی"),
        task: l("Let the toy system run and rank the planets by how fast they orbit.", "کھلونا نظام چلنے دیں اور سیاروں کو مداری رفتار کے حساب سے ترتیب دیں۔"),
        scenario: "classroom:sc-solar",
        look: l("Planets nearer the Sun go round faster. Rocky planets sit inside, giants outside.", "سورج کے قریب سیارے تیز گھومتے ہیں۔ پتھریلے اندر اور دیو باہر ہیں۔"),
      },
      {
        title: l("The belt", "سیارچوں کی پٹی"),
        task: l("Find the ring of rubble between the rocky planets and the gas giant.", "پتھریلے سیاروں اور گیسی دیو کے درمیان ملبے کا حلقہ تلاش کریں۔"),
        scenario: "classroom:sc-solar",
        look: l("The real asteroid belt lies between Mars and Jupiter and holds far less mass than the Moon.", "اصل سیارچوں کی پٹی مریخ اور مشتری کے درمیان ہے اور اس کی کل کمیت چاند سے بہت کم ہے۔"),
      },
    ],
    discussion: [
      l("Why did astronomers reclassify Pluto in 2006?", "فلکیات دانوں نے 2006 میں پلوٹو کی درجہ بندی کیوں بدلی؟"),
      l("Why are the inner planets rocky and the outer planets gas or ice?", "اندرونی سیارے پتھریلے اور بیرونی گیسی یا برفیلے کیوں ہیں؟"),
      l("Light takes about 8 minutes from the Sun to Earth. What does that tell us about distance?", "سورج سے زمین تک روشنی کو تقریباً 8 منٹ لگتے ہیں۔ یہ فاصلے کے بارے میں کیا بتاتا ہے؟"),
    ],
    misconceptions: [
      { wrong: l("Planets are close together, as in diagrams.", "سیارے ایک دوسرے کے قریب ہوتے ہیں جیسا نقشوں میں دکھایا جاتا ہے۔"), right: l("Diagrams squeeze space. If the Sun were a ball 10 cm wide, Earth would be a grain about 1 mm wide, roughly 11 m away.", "نقشے فاصلے سکیڑ دیتے ہیں۔ سورج 10 سینٹی میٹر کی گیند ہو تو زمین تقریباً 11 میٹر دور تقریباً 1 ملی میٹر کا ذرہ ہوگی۔") },
      { wrong: l("Summer is when Earth is nearest the Sun.", "گرمیاں تب ہوتی ہیں جب زمین سورج کے قریب ہو۔"), right: l("Seasons come from the tilt of Earth's axis (about 23.4°).", "موسم زمین کے محور کے جھکاؤ (تقریباً 23.4°) سے بنتے ہیں۔") },
    ],
    quiz: [
      mcq("q1", solar, ["How many planets orbit the Sun?", "سورج کے گرد کتنے سیارے گھومتے ہیں؟"], [["7", "7"], ["8", "8"], ["9", "9"], ["10", "10"]], 1, ["Eight: Mercury to Neptune. Pluto is a dwarf planet (IAU, 2006).", "آٹھ: عطارد سے نیپچون تک۔ پلوٹو بونا سیارہ ہے (IAU، 2006)۔"]),
      mcq("q2", solar, ["About how much of the Solar System's mass is in the Sun?", "نظامِ شمسی کی کتنی کمیت سورج میں ہے؟"], [["50%", "50%"], ["75%", "75%"], ["90%", "90%"], ["99.8%", "99.8%"]], 3, ["The Sun holds about 99.86% of the mass.", "سورج میں تقریباً 99.86% کمیت ہے۔"]),
      mcq("q3", solar, ["The asteroid belt lies between the orbits of...", "سیارچوں کی پٹی کن کے مداروں کے درمیان ہے؟"], [["Earth and Mars", "زمین اور مریخ"], ["Mars and Jupiter", "مریخ اور مشتری"], ["Jupiter and Saturn", "مشتری اور زحل"], ["Neptune and Pluto", "نیپچون اور پلوٹو"]], 1, ["Between Mars and Jupiter.", "مریخ اور مشتری کے درمیان۔"]),
    ],
    short: [short("s1", solar, ["Give two differences between the inner (terrestrial) and outer (giant) planets.", "اندرونی (ارضی) اور بیرونی (دیو) سیاروں میں دو فرق لکھیں۔"], ["Inner planets are small, rocky and close to the Sun with few or no moons; outer planets are huge, made mainly of gas or ice, have rings and many moons, and orbit far away more slowly.", "اندرونی سیارے چھوٹے، پتھریلے، سورج کے قریب اور کم یا بغیر چاند کے ہیں؛ بیرونی سیارے بہت بڑے، زیادہ تر گیس یا برف سے بنے، حلقوں اور کئی چاندوں والے اور دور و آہستہ گردش کرنے والے ہیں۔"])],
    vocab: [{ term: l("Dwarf planet", "بونا سیارہ"), def: l("Round, orbits the Sun, but has not cleared its orbit.", "گول، سورج کے گرد گھومتا ہے مگر اپنا مدار صاف نہیں کر سکا۔") }],
  },
  {
    id: stars,
    topic: "stars",
    title: l("Stars and their life cycle", "ستارے اور ان کا حیاتی چکر"),
    summary: l("A star's mass decides how it shines, how long it lives and how it dies.", "ستارے کی کمیت طے کرتی ہے کہ وہ کیسے چمکے گا، کتنا جیے گا اور کیسے مرے گا۔"),
    levels: ["6-8", "9-10", "11-12"],
    tags: ["pk:10:atomic-nuclear"],
    minutes: 10,
    objective: l("Describe the life cycle of low- and high-mass stars and link mass to lifetime and colour.", "کم اور زیادہ کمیت کے ستاروں کا حیاتی چکر بیان کرنا اور کمیت کو عمر اور رنگ سے جوڑنا۔"),
    prereq: l("Gravity; the idea that stars shine by nuclear fusion.", "ثقل؛ یہ تصور کہ ستارے نیوکلیائی فیوژن سے چمکتے ہیں۔"),
    steps: [
      {
        title: l("A Sun-like star ages", "سورج جیسا ستارہ بوڑھا ہوتا ہے"),
        task: l("Press play. Describe what happens to the star and to the inner planet.", "چلائیں۔ بتائیں کہ ستارے اور اندرونی سیارے کے ساتھ کیا ہوتا ہے۔"),
        scenario: "classroom:sc-sunlife",
        look: l("Red giant, shell of gas, white dwarf. Real timescale: about 10 billion years on the main sequence.", "سرخ دیو، گیس کا خول، سفید بونا۔ اصل وقت: مرکزی ترتیب پر تقریباً 10 ارب سال۔"),
      },
      {
        title: l("A massive star dies young", "بھاری ستارہ جوانی میں مرتا ہے"),
        task: l("Compare how long this star lived with the Sun. What is left behind?", "اس ستارے کی عمر کا سورج سے موازنہ کریں۔ پیچھے کیا بچا؟"),
        scenario: "classroom:sc-massive",
        look: l("A supernova, then a black hole. Heavier stars burn fuel much faster, so they live shorter lives.", "سپرنووا اور پھر بلیک ہول۔ بھاری ستارے ایندھن بہت تیزی سے جلاتے ہیں، اس لیے کم جیتے ہیں۔"),
      },
      {
        title: l("Colour and temperature", "رنگ اور درجۂ حرارت"),
        task: l("Order the seven stars from hottest to coolest.", "سات ستاروں کو گرم ترین سے ٹھنڈے ترین ترتیب دیں۔"),
        scenario: "classroom:sc-spectral",
        look: l("Blue is hottest (O), red is coolest (M).", "نیلا سب سے گرم (O) اور سرخ سب سے ٹھنڈا (M) ہے۔"),
      },
    ],
    discussion: [
      l("Why do massive stars live shorter lives even though they have more fuel?", "زیادہ ایندھن ہونے کے باوجود بھاری ستارے کم کیوں جیتے ہیں؟"),
      l("Where did the iron in your blood come from?", "آپ کے خون کا لوہا کہاں سے آیا؟"),
      l("What will happen to the Sun in about 5 billion years?", "تقریباً 5 ارب سال بعد سورج کا کیا ہوگا؟"),
    ],
    misconceptions: [
      { wrong: l("Stars burn like a fire.", "ستارے آگ کی طرح جلتے ہیں۔"), right: l("They shine by nuclear fusion: hydrogen nuclei join to form helium and release energy.", "وہ نیوکلیائی فیوژن سے چمکتے ہیں: ہائیڈروجن مرکزے مل کر ہیلیم بناتے ہیں اور توانائی خارج کرتے ہیں۔") },
      { wrong: l("The Sun will explode as a supernova.", "سورج سپرنووا بن کر پھٹے گا۔"), right: l("The Sun is too light. It will swell into a red giant, then become a white dwarf.", "سورج بہت ہلکا ہے۔ یہ سرخ دیو بنے گا اور پھر سفید بونا۔") },
    ],
    quiz: [
      mcq("q1", stars, ["What powers a main-sequence star?", "مرکزی ترتیب کے ستارے کو کیا توانائی دیتا ہے؟"], [["Burning coal", "کوئلے کا جلنا"], ["Nuclear fusion of hydrogen into helium", "ہائیڈروجن کا ہیلیم میں نیوکلیائی فیوژن"], ["Chemical reactions", "کیمیائی تعاملات"], ["Radioactive decay only", "صرف تابکار انحطاط"]], 1, ["Fusion in the core.", "مرکز میں فیوژن۔"]),
      mcq("q2", stars, ["Which end state is expected for the Sun?", "سورج کا متوقع انجام کیا ہے؟"], [["Black hole", "بلیک ہول"], ["Neutron star", "نیوٹران ستارہ"], ["White dwarf", "سفید بونا"], ["Supernova", "سپرنووا"]], 2, ["Low-mass stars end as white dwarfs.", "کم کمیت کے ستارے سفید بونے بنتے ہیں۔"]),
      mcq("q3", stars, ["Compared with the Sun, a star of 25 solar masses lives...", "سورج کے مقابلے میں 25 شمسی کمیت کا ستارہ..."], [["Far longer", "بہت زیادہ جیتا ہے"], ["The same time", "اتنا ہی جیتا ہے"], ["Far shorter", "بہت کم جیتا ہے"], ["Forever", "ہمیشہ جیتا ہے"]], 2, ["Lifetime ∝ M^-2.5 roughly; a few million years.", "عمر تقریباً M^-2.5 کے متناسب؛ چند ملین سال۔"]),
    ],
    short: [short("s1", stars, ["Describe the life cycle of a star like the Sun in order.", "سورج جیسے ستارے کا حیاتی چکر ترتیب سے بیان کریں۔"], ["Gas cloud collapses into a protostar, then a main-sequence star burning hydrogen (about 10 billion years), swells into a red giant, ejects a planetary nebula, and leaves a white dwarf.", "گیس کا بادل سکڑ کر پروٹو اسٹار بنتا ہے، پھر ہائیڈروجن جلانے والا مرکزی ترتیب کا ستارہ (تقریباً 10 ارب سال)، پھر سرخ دیو، سیاروی نیبولا اور آخر میں سفید بونا۔"], 4)],
    vocab: [{ term: l("Supernova", "سپرنووا"), def: l("The explosion that ends a massive star.", "بھاری ستارے کے انجام کا دھماکا۔") }],
  },
  {
    id: gal,
    topic: "galaxies",
    title: l("Galaxies and the universe", "کہکشائیں اور کائنات"),
    summary: l("Gravity gathers stars into galaxies, and the whole universe is expanding.", "ثقل ستاروں کو کہکشاؤں میں جمع کرتی ہے اور پوری کائنات پھیل رہی ہے۔"),
    levels: ["6-8", "9-10", "11-12"],
    tags: ["pk:11:modern-physics"],
    minutes: 10,
    objective: l("Describe galaxies, light-years and the expanding universe with its evidence.", "کہکشاؤں، نوری سال اور پھیلتی کائنات کو شواہد کے ساتھ بیان کرنا۔"),
    prereq: l("Stars; speed of light.", "ستارے؛ روشنی کی رفتار۔"),
    steps: [
      {
        title: l("Gravity binds a crowd", "ثقل ہجوم کو باندھتی ہے"),
        task: l("Watch the cluster. Do the stars sit still or move together?", "جھرمٹ دیکھیں۔ کیا ستارے ساکن ہیں یا مل کر حرکت کرتے ہیں؟"),
        scenario: "classroom:sc-cluster",
        look: l("They swarm around a shared centre of mass. Galaxies are this idea on a vast scale.", "وہ مشترکہ مرکزِ کمیت کے گرد منڈلاتے ہیں۔ کہکشائیں اسی خیال کا بہت بڑا پیمانہ ہیں۔"),
      },
      {
        title: l("Pairs of stars", "ستاروں کے جوڑے"),
        task: l("Watch a binary. About half of Sun-like stars have a companion.", "جوڑا ستارہ دیکھیں۔ سورج جیسے آدھے ستاروں کا ساتھی ہوتا ہے۔"),
        scenario: "classroom:sc-binary",
        look: l("Both stars circle the point between them.", "دونوں ستارے درمیانی نقطے کے گرد گھومتے ہیں۔"),
      },
    ],
    discussion: [
      l("A galaxy 2.5 million light-years away: how old is the light we see?", "2.5 ملین نوری سال دور کہکشاں: ہمیں نظر آنے والی روشنی کتنی پرانی ہے؟"),
      l("If every distant galaxy moves away from us, are we at the centre?", "اگر ہر دور کی کہکشاں ہم سے دور جا رہی ہے تو کیا ہم مرکز میں ہیں؟"),
      l("Why do astronomers think dark matter exists?", "فلکیات دان تاریک مادے کے وجود کے قائل کیوں ہیں؟"),
    ],
    misconceptions: [
      { wrong: l("The Big Bang was an explosion into empty space.", "بگ بینگ خالی خلا میں دھماکا تھا۔"), right: l("Space itself expands. There is no centre and no outside to explode into.", "خلا خود پھیلتا ہے۔ نہ کوئی مرکز ہے نہ باہر کی جگہ جس میں دھماکا ہو۔") },
      { wrong: l("A light-year is a unit of time.", "نوری سال وقت کی اکائی ہے۔"), right: l("It is a distance: about 9.46 trillion km, how far light travels in a year.", "یہ فاصلہ ہے: تقریباً 9.46 کھرب کلومیٹر، جتنا روشنی ایک سال میں طے کرتی ہے۔") },
    ],
    quiz: [
      mcq("q1", gal, ["Our galaxy is called...", "ہماری کہکشاں کا نام..."], [["Andromeda", "اینڈرومیڈا"], ["The Milky Way", "ملکی وے (کہکشاں)"], ["Triangulum", "ٹرائی اینگولم"], ["Orion", "اوریئن"]], 1, ["The Milky Way, a barred spiral.", "ملکی وے، ایک سلاخ دار مرغولہ۔"]),
      mcq("q2", gal, ["A light-year measures...", "نوری سال ناپتا ہے..."], [["Time", "وقت"], ["Distance", "فاصلہ"], ["Brightness", "چمک"], ["Speed", "رفتار"]], 1, ["It is the distance light travels in a year.", "یہ روشنی کے ایک سال میں طے کردہ فاصلے کا نام ہے۔"]),
      mcq("q3", gal, ["Distant galaxies show redshift. This is evidence that...", "دور کی کہکشاؤں میں سرخ منتقلی ملتی ہے۔ یہ شہادت ہے کہ..."], [["The universe is expanding", "کائنات پھیل رہی ہے"], ["Galaxies are red", "کہکشائیں سرخ ہیں"], ["Space is cold", "خلا ٹھنڈا ہے"], ["Light slows down", "روشنی سست ہوتی ہے"]], 0, ["Spectral lines move to longer wavelengths because space stretches.", "خلا کے کھنچنے سے طیفی لکیریں لمبی طول موج کی طرف جاتی ہیں۔"]),
    ],
    short: [short("s1", gal, ["State two pieces of evidence for the expanding universe.", "پھیلتی کائنات کے دو ثبوت لکھیں۔"], ["Galaxies show redshift that grows with distance (Hubble's law), and the cosmic microwave background is the cooled radiation left from a hot early universe.", "کہکشاؤں کی سرخ منتقلی فاصلے کے ساتھ بڑھتی ہے (ہبل کا قانون)، اور کائناتی خرد موجی پس منظر گرم ابتدائی کائنات کی ٹھنڈی ہوئی تابکاری ہے۔"])],
    vocab: [{ term: l("Light-year", "نوری سال"), def: l("Distance light travels in one year.", "روشنی کا ایک سال میں طے کردہ فاصلہ۔") }],
  },
  {
    id: light,
    topic: "light",
    title: l("Light and spectra", "روشنی اور طیف"),
    summary: l("Starlight carries a star's temperature, composition and motion.", "ستاروں کی روشنی اس کا درجۂ حرارت، اجزا اور حرکت لے کر آتی ہے۔"),
    levels: ["9-10", "11-12"],
    tags: ["pk:12:atomic-spectra", "pk:10:geometrical-optics"],
    minutes: 8,
    objective: l("Explain continuous, emission and absorption spectra and use colour to estimate temperature.", "مسلسل، اخراجی اور انجذابی طیف بیان کرنا اور رنگ سے درجۂ حرارت کا اندازہ لگانا۔"),
    prereq: l("Waves, wavelength and colour.", "لہریں، طول موج اور رنگ۔"),
    steps: [
      {
        title: l("Colour is temperature", "رنگ درجۂ حرارت ہے"),
        task: l("Match each colour to a temperature range using the labels.", "لیبلز کی مدد سے ہر رنگ کو درجۂ حرارت کے دائرے سے ملائیں۔"),
        scenario: "classroom:sc-spectral",
        look: l("Hotter surface, bluer light. Wien's law: peak wavelength × temperature ≈ 2.9 × 10⁻³ m·K.", "گرم سطح، نیلی روشنی۔ ون کا قانون: عظیم ترین طول موج × درجۂ حرارت ≈ 2.9 × 10⁻³ m·K۔"),
      },
      {
        title: l("Compare two stars", "دو ستاروں کا موازنہ"),
        task: l("Pick the hottest and coolest. Which peaks at the shorter wavelength?", "سب سے گرم اور سب سے ٹھنڈا چنیں۔ کس کا عظیم ترین شدت کا مقام چھوٹی طول موج پر ہے؟"),
        scenario: "classroom:sc-spectral",
        look: l("The hot blue star peaks at short wavelength (ultraviolet or blue).", "گرم نیلا ستارہ چھوٹی طول موج پر عروج پاتا ہے (بالائے بنفشی یا نیلا)۔"),
      },
    ],
    discussion: [
      l("How did astronomers find helium in the Sun before finding it on Earth?", "فلکیات دانوں نے زمین پر پانے سے پہلے سورج میں ہیلیم کیسے پایا؟"),
      l("What would the spectrum of a galaxy moving away from us look like?", "ہم سے دور جاتی کہکشاں کا طیف کیسا ہوگا؟"),
      l("Why do stars of different colours have different temperatures?", "مختلف رنگ کے ستاروں کا درجۂ حرارت مختلف کیوں ہے؟"),
    ],
    misconceptions: [
      { wrong: l("Red means hot.", "سرخ کا مطلب گرم ہے۔"), right: l("For stars the opposite is true: red stars are cooler, blue stars are hotter.", "ستاروں کے لیے الٹ ہے: سرخ ستارے ٹھنڈے اور نیلے ستارے گرم ہوتے ہیں۔") },
      { wrong: l("Stars are white, as drawn.", "ستارے سفید ہوتے ہیں جیسا بنایا جاتا ہے۔"), right: l("Stars have colours from blue to red, though our eyes see faint ones as white.", "ستاروں کے رنگ نیلے سے سرخ تک ہوتے ہیں، اگرچہ ہماری آنکھ مدھم کو سفید دیکھتی ہے۔") },
    ],
    quiz: [
      mcq("q1", light, ["A star with a blue colour is...", "نیلے رنگ کا ستارہ..."], [["Cooler than a red one", "سرخ سے ٹھنڈا"], ["Hotter than a red one", "سرخ سے گرم"], ["The same temperature", "اسی درجۂ حرارت کا"], ["Closer to us", "ہم سے قریب"]], 1, ["Blue means a higher surface temperature.", "نیلے کا مطلب زیادہ سطحی درجۂ حرارت ہے۔"]),
      mcq("q2", light, ["Dark lines in a star's spectrum are formed when...", "ستارے کے طیف میں سیاہ لکیریں بنتی ہیں جب..."], [["Cool gas absorbs certain wavelengths", "ٹھنڈی گیس کچھ طول موجیں جذب کرتی ہے"], ["The star is dark", "ستارہ تاریک ہو"], ["Light is reflected", "روشنی منعکس ہو"], ["Atoms are destroyed", "ایٹم تباہ ہوں"]], 0, ["Absorption lines.", "انجذابی لکیریں۔"]),
      mcq("q3", light, ["The speed of light in vacuum is about...", "خلا میں روشنی کی رفتار تقریباً..."], [["3 × 10⁵ m/s", "3 × 10⁵ m/s"], ["3 × 10⁸ m/s", "3 × 10⁸ m/s"], ["340 m/s", "340 m/s"], ["3 × 10¹² m/s", "3 × 10¹² m/s"]], 1, ["299,792,458 m/s.", "299,792,458 m/s۔"]),
    ],
    short: [short("s1", light, ["How can an astronomer find which elements are in a star?", "فلکیات دان کیسے معلوم کرتا ہے کہ ستارے میں کون سے عناصر ہیں؟"], ["Split starlight into a spectrum. Each element absorbs or emits at specific wavelengths, so the pattern of dark lines matches known elements.", "ستارے کی روشنی کا طیف بنایا جاتا ہے۔ ہر عنصر مخصوص طول موجوں پر جذب یا خارج کرتا ہے، اس لیے سیاہ لکیروں کا نمونہ معلوم عناصر سے مل جاتا ہے۔"])],
    vocab: [{ term: l("Spectrum", "طیف"), def: l("Light spread out by wavelength.", "طول موج کے مطابق پھیلی ہوئی روشنی۔") }],
  },
  {
    id: rel,
    topic: "relativity",
    title: l("Relativity basics", "اضافیت کی بنیادی باتیں"),
    summary: l("Light's speed is the same for everyone; time and gravity are linked.", "روشنی کی رفتار سب کے لیے ایک ہے؛ وقت اور ثقل جڑے ہوئے ہیں۔"),
    levels: ["11-12"],
    tags: ["pk:12:modern-physics"],
    minutes: 10,
    objective: l("State the postulates of special relativity, use γ for time dilation, and describe mass-energy and gravity's effect on light.", "خصوصی اضافیت کے مفروضے بیان کرنا، وقت کے پھیلاؤ کے لیے γ استعمال کرنا، اور کمیت و توانائی اور ثقل کا روشنی پر اثر بیان کرنا۔"),
    prereq: l("Speed of light; Newtonian gravity and orbits.", "روشنی کی رفتار؛ نیوٹنی ثقل اور مدار۔"),
    steps: [
      {
        title: l("Newton's limits", "نیوٹن کی حدیں"),
        task: l("Orbit the black hole. This sim is Newtonian. Where would real relativity differ?", "بلیک ہول کے گرد گردش دیکھیں۔ یہ سم نیوٹنی ہے۔ حقیقی اضافیت کہاں مختلف ہوتی؟"),
        scenario: "classroom:sc-hole",
        look: l("Far away it matches. Near the horizon real orbits are not closed ellipses.", "دور یہ مطابقت رکھتا ہے۔ افق کے قریب اصل مدار بند بیضے نہیں ہوتے۔"),
      },
      {
        title: l("Mercury's clue", "عطارد کا اشارہ"),
        task: l("Run an ellipse and discuss: Newton predicts a closed orbit.", "بیضہ چلائیں اور بات کریں: نیوٹن بند مدار کی پیش گوئی کرتا ہے۔"),
        scenario: "classroom:sc-ellipse",
        look: l("Real Mercury's orbit turns slowly; relativity explains the extra 43 arcseconds per century.", "اصل عطارد کا مدار آہستہ گھومتا ہے؛ اضافیت فی صدی اضافی 43 قوسی سیکنڈ کی وضاحت کرتی ہے۔"),
      },
    ],
    discussion: [
      l("At 0.8c, γ = 1.67. A clock on a fast ship runs how much slower?", "0.8c پر γ = 1.67۔ تیز جہاز کی گھڑی کتنی سست چلتی ہے؟"),
      l("Why do GPS satellites need relativity corrections?", "GPS سیٹلائٹس کو اضافیت کی تصحیح کیوں چاہیے؟"),
      l("The Sun loses about 4 million tonnes of mass each second. Where does it go?", "سورج ہر سیکنڈ تقریباً 40 لاکھ ٹن کمیت کھوتا ہے۔ یہ کہاں جاتی ہے؟"),
    ],
    misconceptions: [
      { wrong: l("Relativity says everything is relative.", "اضافیت کہتی ہے کہ سب کچھ اضافی ہے۔"), right: l("The speed of light and the laws of physics are the same for all inertial observers.", "روشنی کی رفتار اور قوانینِ طبیعیات تمام غیر اسراعی مشاہدین کے لیے ایک ہیں۔") },
      { wrong: l("Moving clocks only appear slow.", "حرکت کرتی گھڑیاں صرف سست نظر آتی ہیں۔"), right: l("The effect is real and measured, for example in GPS and muon decay.", "اثر حقیقی اور ناپا جا چکا ہے، مثلاً GPS اور میون کے انحطاط میں۔") },
    ],
    quiz: [
      mcq("q1", rel, ["The speed of light in vacuum is...", "خلا میں روشنی کی رفتار..."], [["Greater for a moving source", "متحرک ماخذ کے لیے زیادہ"], ["The same for all inertial observers", "تمام غیر اسراعی مشاہدین کے لیے ایک"], ["Zero in a gravity field", "ثقلی میدان میں صفر"], ["Depends on colour", "رنگ پر منحصر"]], 1, ["The second postulate.", "دوسرا مفروضہ۔"]),
      mcq("q2", rel, ["At 0.8c, the Lorentz factor γ is...", "0.8c پر لورنٹز جزو γ..."], [["0.6", "0.6"], ["1.25", "1.25"], ["1.67", "1.67"], ["2.5", "2.5"]], 2, ["γ = 1/√(1 − 0.64) = 1/0.6 ≈ 1.67.", "γ = 1/√(1 − 0.64) = 1/0.6 ≈ 1.67۔"]),
      mcq("q3", rel, ["E = mc² means...", "E = mc² کا مطلب..."], [["Mass is a form of energy", "کمیت توانائی کی ایک شکل ہے"], ["Light is slow", "روشنی سست ہے"], ["Energy has no mass", "توانائی کی کمیت نہیں"], ["Only light has energy", "صرف روشنی میں توانائی ہے"]], 0, ["Mass and energy are interconvertible.", "کمیت اور توانائی ایک دوسرے میں بدل سکتی ہیں۔"]),
    ],
    short: [short("s1", rel, ["A spaceship passes at 0.8c. One year passes on Earth. How much passes on the ship?", "ایک خلائی جہاز 0.8c پر گزرتا ہے۔ زمین پر ایک سال گزرتا ہے۔ جہاز پر کتنا؟"], ["Δt_ship = Δt_Earth / γ = 1 / 1.67 = 0.6 years (about 7.2 months).", "Δt جہاز = Δt زمین / γ = 1 / 1.67 = 0.6 سال (تقریباً 7.2 مہینے)۔"], 3)],
    vocab: [{ term: l("Time dilation", "وقت کا پھیلاؤ"), def: l("Moving clocks tick more slowly as seen by an observer at rest.", "ساکن مشاہد کو متحرک گھڑیاں سست چلتی نظر آتی ہیں۔") }],
  },
];
