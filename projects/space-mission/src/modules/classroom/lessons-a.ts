import type { Lesson } from "./types.ts";
import { l, mcq, short } from "./lesson-kit.ts";

const grav = "classroom:grav";
const kepler = "classroom:kepler";
const newton = "classroom:newton";
const circ = "classroom:circular";
const esc = "classroom:escape";

export const LESSONS_A: Lesson[] = [
  {
    id: grav,
    topic: "gravity",
    title: l("Gravity and orbits", "ثقل اور مدار"),
    summary: l("An orbit is falling around something and missing it.", "مدار کا مطلب ہے کسی چیز کے گرد گرتے رہنا اور اس سے ٹکرانا نہیں۔"),
    levels: ["6-8", "9-10"],
    tags: ["pk:9:gravitation", "pk:9:dynamics", "pk:11:circular-motion"],
    minutes: 10,
    objective: l(
      "Explain that gravity pulls every mass towards every other mass, and that a planet orbits because it keeps falling towards the star while moving sideways fast enough to keep missing it.",
      "یہ بیان کرنا کہ ثقل ہر کمیت کو دوسری کمیت کی طرف کھینچتی ہے، اور سیارہ اس لیے مدار میں رہتا ہے کہ وہ ستارے کی طرف گرتا رہتا ہے مگر پہلو کی طرف اتنی تیز رفتار رکھتا ہے کہ ہر بار بچ نکلتا ہے۔",
    ),
    prereq: l("Mass, force and speed; the idea that a force changes motion.", "کمیت، قوت اور رفتار؛ یہ تصور کہ قوت حرکت بدلتی ہے۔"),
    steps: [
      {
        title: l("Circle: the balanced launch", "دائرہ: متوازن لانچ"),
        task: l("Set the launch speed to 1.00 and press play. Watch the planet circle the star.", "لانچ کی رفتار 1.00 پر رکھیں اور چلائیں۔ سیارے کو ستارے کے گرد گھومتے دیکھیں۔"),
        scenario: "classroom:sc-orbit",
        look: l("The distance stays about the same. Gravity is always pointing at the star.", "فاصلہ تقریباً ایک جیسا رہتا ہے۔ ثقل ہمیشہ ستارے کی طرف ہوتی ہے۔"),
      },
      {
        title: l("Too slow: falling in", "بہت آہستہ: اندر گرنا"),
        task: l("Lower the speed to 0.40. Predict first: will it still orbit?", "رفتار 0.40 کریں۔ پہلے اندازہ لگائیں: کیا یہ پھر بھی مدار میں رہے گا؟"),
        scenario: "classroom:sc-orbit",
        look: l("It drops toward the star on a thin oval or crashes. Less sideways speed means less 'missing'.", "یہ ستارے کی طرف پتلے بیضوی راستے پر گرتا ہے یا ٹکرا جاتا ہے۔ پہلو کی رفتار کم ہو تو بچنا کم ہوتا ہے۔"),
      },
      {
        title: l("Add a heavier world", "بھاری سیارہ شامل کریں"),
        task: l("Now look at the star and giant together. Which one moves more?", "اب ستارے اور دیو قامت سیارے کو ساتھ دیکھیں۔ کون زیادہ حرکت کرتا ہے؟"),
        scenario: "classroom:sc-newton",
        look: l("Both move, because gravity pulls on both. The lighter one moves more.", "دونوں حرکت کرتے ہیں کیونکہ ثقل دونوں پر عمل کرتی ہے۔ ہلکا زیادہ حرکت کرتا ہے۔"),
      },
    ],
    discussion: [
      l("Why does the Moon not fall onto the Earth?", "چاند زمین پر کیوں نہیں گرتا؟"),
      l("If the Sun vanished, how would Earth move at that instant afterwards?", "اگر سورج غائب ہو جائے تو اس کے بعد زمین کیسے حرکت کرے گی؟"),
      l("Why do astronauts float on the space station if gravity there is still strong?", "اگر خلائی اسٹیشن پر ثقل اب بھی زیادہ ہے تو خلاباز کیوں تیرتے ہیں؟"),
    ],
    misconceptions: [
      { wrong: l("There is no gravity in space.", "خلا میں ثقل نہیں ہوتی۔"), right: l("At the space station's height gravity is still about 90% of its value at the surface. Astronauts float because they are in free fall.", "خلائی اسٹیشن کی بلندی پر ثقل سطح کی قدر کا تقریباً 90% ہوتی ہے۔ خلاباز آزاد گراوٹ (free fall) میں ہونے کی وجہ سے تیرتے ہیں۔") },
      { wrong: l("Orbiting objects are not being pulled.", "مدار میں گھومنے والی چیزوں پر کھنچاؤ نہیں ہوتا۔"), right: l("They are pulled all the time. That pull bends their path into a curve.", "ان پر ہر وقت کھنچاؤ ہوتا ہے۔ یہی کھنچاؤ ان کا راستہ خم دار بناتا ہے۔") },
    ],
    quiz: [
      mcq("q1", grav, ["What keeps a planet in orbit around a star?", "سیارے کو ستارے کے گرد مدار میں کیا رکھتا ہے؟"], [["Gravity pulling it towards the star while it moves sideways", "ثقل جو اسے ستارے کی طرف کھینچتی ہے جبکہ وہ پہلو کی طرف حرکت کرتا ہے"], ["A force pushing it forward", "آگے دھکیلنے والی قوت"], ["Air pressure", "ہوا کا دباؤ"], ["Magnetism of the star", "ستارے کی مقناطیسیت"]], 0, ["Gravity supplies the inward pull; sideways motion stops it falling in.", "ثقل اندر کی طرف کھنچاؤ دیتی ہے؛ پہلو کی حرکت اسے اندر گرنے سے روکتی ہے۔"]),
      mcq("q2", grav, ["If the gravitational pull on a planet is suddenly switched off, it will...", "اگر سیارے پر ثقلی کھنچاؤ اچانک بند ہو جائے تو وہ..."], [["Spiral outward", "باہر کی طرف گھومتا ہوا جائے گا"], ["Stop", "رک جائے گا"], ["Move off in a straight line", "سیدھی لکیر میں چلا جائے گا"], ["Fall into the star", "ستارے میں گر جائے گا"]], 2, ["With no net force it keeps its velocity (Newton's first law).", "کوئی خالص قوت نہ ہو تو یہ اپنی رفتار برقرار رکھتا ہے (نیوٹن کا پہلا قانون)۔"]),
      mcq("q3", grav, ["Two stars of different mass attract each other. The force on the lighter star is...", "مختلف کمیت کے دو ستارے ایک دوسرے کو کھینچتے ہیں۔ ہلکے ستارے پر قوت..."], [["Smaller than on the heavier one", "بھاری ستارے سے کم ہے"], ["Equal to the force on the heavier one", "بھاری ستارے پر قوت کے برابر ہے"], ["Larger than on the heavier one", "بھاری ستارے سے زیادہ ہے"], ["Zero", "صفر ہے"]], 1, ["Forces come in equal and opposite pairs; the lighter star simply accelerates more.", "قوتیں برابر اور مخالف جوڑوں میں ہوتی ہیں؛ ہلکے ستارے کا اسراع زیادہ ہوتا ہے۔"]),
    ],
    short: [short("s1", grav, ["Explain in two or three sentences why the Moon does not fall onto the Earth.", "دو یا تین جملوں میں بتائیں کہ چاند زمین پر کیوں نہیں گرتا۔"], ["The Moon is pulled towards Earth by gravity, but it also moves sideways at about 1 km/s. It keeps falling towards Earth and missing it, so it follows a curved path around it.", "زمین کی ثقل چاند کو کھینچتی ہے مگر وہ تقریباً 1 کلومیٹر فی سیکنڈ کی رفتار سے پہلو کی طرف بھی حرکت کرتا ہے۔ وہ زمین کی طرف گرتا رہتا ہے اور ہر بار بچ جاتا ہے، اس لیے اس کے گرد خم دار راستے پر چلتا ہے۔"])],
    vocab: [
      { term: l("Orbit", "مدار"), def: l("The curved path of one body around another under gravity.", "ثقل کے تحت ایک جسم کا دوسرے کے گرد خم دار راستہ۔") },
      { term: l("Free fall", "آزاد گراوٹ"), def: l("Motion under gravity alone; it feels like weightlessness.", "صرف ثقل کے تحت حرکت؛ اس میں بے وزنی محسوس ہوتی ہے۔") },
    ],
  },
  {
    id: kepler,
    topic: "kepler",
    title: l("Kepler's laws of planetary motion", "کیپلر کے قوانینِ سیارگی حرکت"),
    summary: l("Planets move on ellipses, sweep equal areas in equal times, and obey T² ∝ r³.", "سیارے بیضوی راستوں پر چلتے ہیں، برابر وقت میں برابر رقبہ طے کرتے ہیں، اور T² ∝ r³ پر چلتے ہیں۔"),
    levels: ["9-10", "11-12"],
    tags: ["pk:9:gravitation", "pk:11:circular-motion"],
    minutes: 10,
    objective: l("State Kepler's three laws and use the third law to compare orbital periods.", "کیپلر کے تینوں قوانین بیان کرنا اور تیسرے قانون سے مداری ادوار کا موازنہ کرنا۔"),
    prereq: l("Gravity and orbits; ratios and squares.", "ثقل اور مدار؛ نسبتیں اور مربع۔"),
    steps: [
      {
        title: l("Law 1: the ellipse", "قانون 1: بیضہ"),
        task: l("Run the oval orbit. Mark where the star is relative to the middle of the path.", "بیضوی مدار چلائیں۔ دیکھیں کہ ستارہ راستے کے درمیان کے مقابلے میں کہاں ہے۔"),
        scenario: "classroom:sc-ellipse",
        look: l("The star is off-centre, at one focus of the ellipse.", "ستارہ مرکز سے ہٹ کر بیضے کے ایک ماسکہ (focus) پر ہے۔"),
      },
      {
        title: l("Law 2: equal areas", "قانون 2: برابر رقبے"),
        task: l("Watch the speed readout as the planet falls inward and swings back out.", "جب سیارہ اندر گرتا اور واپس باہر جاتا ہے تو رفتار کا ریڈ آؤٹ دیکھیں۔"),
        scenario: "classroom:sc-ellipse",
        look: l("It moves fastest nearest the star. The line to the star sweeps equal areas in equal times.", "ستارے کے سب سے قریب رفتار سب سے زیادہ ہوتی ہے۔ ستارے تک کی لکیر برابر وقت میں برابر رقبہ طے کرتی ہے۔"),
      },
      {
        title: l("Law 3: periods", "قانون 3: ادوار"),
        task: l("Wait for each planet to finish one orbit and read T²/r³.", "ہر سیارے کا ایک چکر مکمل ہونے کا انتظار کریں اور T²/r³ پڑھیں۔"),
        scenario: "classroom:sc-kepler",
        look: l("The three values are nearly equal even though the periods differ a lot.", "ادوار بہت مختلف ہیں مگر تینوں قدریں تقریباً برابر آتی ہیں۔"),
      },
    ],
    discussion: [
      l("Why would a planet speed up when it gets closer to the Sun?", "سیارہ سورج کے قریب آ کر تیز کیوں ہو جاتا ہے؟"),
      l("Jupiter is 5.2 AU from the Sun. Estimate its period in years.", "مشتری سورج سے 5.2 فلکیاتی اکائی (AU) دور ہے۔ اس کا دورانیہ برسوں میں اندازاً نکالیں۔"),
      l("Does the third law depend on the planet's mass?", "کیا تیسرا قانون سیارے کی کمیت پر منحصر ہے؟"),
    ],
    misconceptions: [
      { wrong: l("Planet orbits are very elongated ovals.", "سیاروں کے مدار بہت لمبے بیضے ہوتے ہیں۔"), right: l("Most planetary orbits are almost circles. Earth's eccentricity is about 0.017. The sim's ellipse is exaggerated to show the effect.", "زیادہ تر سیاروں کے مدار تقریباً دائرے ہیں۔ زمین کی خارج مرکزیت تقریباً 0.017 ہے۔ ایپسس کا بیضہ اثر دکھانے کے لیے بڑھایا گیا ہے۔") },
      { wrong: l("Earth is closest to the Sun in summer.", "گرمیوں میں زمین سورج کے سب سے قریب ہوتی ہے۔"), right: l("Earth is closest in early January. Seasons come from the tilt of its axis.", "زمین جنوری کے شروع میں قریب ترین ہوتی ہے۔ موسم محور کے جھکاؤ سے بنتے ہیں۔") },
    ],
    quiz: [
      mcq("q1", kepler, ["Kepler's first law says planets move on...", "کیپلر کا پہلا قانون کہتا ہے کہ سیارے...پر چلتے ہیں"], [["Perfect circles", "مکمل دائروں"], ["Ellipses with the Sun at one focus", "بیضوں پر جن کے ایک ماسکہ پر سورج ہے"], ["Straight lines", "سیدھی لکیروں"], ["Spirals", "مرغولوں"]], 1, ["Orbits are ellipses with the Sun at one focus.", "مدار بیضوی ہوتے ہیں اور سورج ایک ماسکہ پر ہوتا ہے۔"]),
      mcq("q2", kepler, ["A planet moves fastest when it is...", "سیارہ سب سے تیز تب ہوتا ہے جب وہ..."], [["Farthest from the Sun", "سورج سے سب سے دور ہو"], ["Nearest to the Sun", "سورج کے سب سے قریب ہو"], ["At the middle of its path", "راستے کے درمیان ہو"], ["Always the same speed", "ہمیشہ ایک ہی رفتار"]], 1, ["Equal areas in equal times means a shorter radius needs a faster sweep.", "برابر وقت میں برابر رقبہ کا مطلب ہے کہ چھوٹے رداس پر تیز حرکت ہونی چاہیے۔"]),
      mcq("q3", kepler, ["A planet orbits at 4 times the distance of another around the same star. Its period is...", "ایک سیارہ دوسرے سے 4 گنا فاصلے پر اسی ستارے کے گرد گھومتا ہے۔ اس کا دورانیہ..."], [["4 times longer", "4 گنا زیادہ"], ["8 times longer", "8 گنا زیادہ"], ["16 times longer", "16 گنا زیادہ"], ["The same", "برابر"]], 1, ["T² ∝ r³, so T ∝ r^1.5 = 4^1.5 = 8.", "T² ∝ r³ لہٰذا T ∝ r^1.5 = 4^1.5 = 8۔"]),
    ],
    short: [short("s1", kepler, ["State Kepler's third law and use it to find the period of a planet at 4 AU from the Sun.", "کیپلر کا تیسرا قانون بیان کریں اور اس سے سورج سے 4 AU پر سیارے کا دورانیہ نکالیں۔"], ["The square of the period is proportional to the cube of the mean distance (T² ∝ r³). In years and AU, T² = r³ = 64, so T = 8 years.", "دورانیے کا مربع اوسط فاصلے کے مکعب کے راست متناسب ہے (T² ∝ r³)۔ سال اور AU میں T² = r³ = 64، لہٰذا T = 8 سال۔"], 4)],
    vocab: [
      { term: l("Ellipse", "بیضہ"), def: l("A stretched circle with two focus points.", "کھنچا ہوا دائرہ جس کے دو ماسکے ہوتے ہیں۔") },
      { term: l("Period", "دورانیہ"), def: l("Time for one full orbit.", "ایک مکمل چکر کا وقت۔") },
    ],
  },
  {
    id: newton,
    topic: "newton",
    title: l("Newton's laws and rockets", "نیوٹن کے قوانین اور راکٹ"),
    summary: l("Forces change motion; every push has an equal push back; rockets work by throwing mass away.", "قوتیں حرکت بدلتی ہیں؛ ہر دھکے کا برابر جوابی دھکا ہوتا ہے؛ راکٹ کمیت پھینک کر چلتے ہیں۔"),
    levels: ["6-8", "9-10", "11-12"],
    tags: ["pk:9:dynamics", "pk:11:motion-and-force"],
    minutes: 10,
    objective: l("Apply Newton's three laws, and explain how a rocket changes its orbit with a burn.", "نیوٹن کے تینوں قوانین استعمال کرنا اور بتانا کہ راکٹ برن سے مدار کیسے بدلتا ہے۔"),
    prereq: l("Force, mass, velocity; momentum for Class 11-12.", "قوت، کمیت، رفتار؛ جماعت 11-12 کے لیے مومینٹم۔"),
    steps: [
      {
        title: l("Law 3: equal and opposite", "قانون 3: برابر اور مخالف"),
        task: l("Watch a star and a giant planet. Which one wobbles, and why only a little?", "ستارہ اور دیو قامت سیارہ دیکھیں۔ کون ڈولتا ہے اور صرف تھوڑا کیوں؟"),
        scenario: "classroom:sc-newton",
        look: l("Equal forces, different accelerations (a = F/m): the star is heavier so it moves less.", "قوتیں برابر، اسراع مختلف (a = F/m): ستارہ بھاری ہے اس لیے کم حرکت کرتا ہے۔"),
      },
      {
        title: l("Law 1: no force, no change", "قانون 1: قوت نہیں تو تبدیلی نہیں"),
        task: l("Send the probe off with the escape launch and notice the path far from the star.", "گریز والی لانچ سے پروب بھیجیں اور ستارے سے دور اس کا راستہ دیکھیں۔"),
        scenario: "classroom:sc-escape",
        look: l("Far away the pull is tiny and the path is almost a straight line.", "دور جا کر کھنچاؤ بہت کم ہو جاتا ہے اور راستہ تقریباً سیدھا ہو جاتا ہے۔"),
      },
      {
        title: l("A rocket burn", "راکٹ برن"),
        task: l("Raise the speed after the burn until the probe reaches the blue planet's orbit.", "برن کے بعد رفتار اتنی بڑھائیں کہ پروب نیلے سیارے کے مدار تک پہنچ جائے۔"),
        scenario: "classroom:sc-burn",
        look: l("A burn along the path raises the opposite side of the orbit. Burning too hard overshoots.", "راستے کے ساتھ برن مدار کا مخالف سرا اونچا کرتا ہے۔ زیادہ برن سے آگے نکل جاتے ہیں۔"),
      },
    ],
    discussion: [
      l("A rocket works in empty space. What does it push against?", "راکٹ خالی خلا میں بھی چلتا ہے۔ وہ کس کو دھکیلتا ہے؟"),
      l("Why do rockets have many stages?", "راکٹ کے کئی مراحل (stages) کیوں ہوتے ہیں؟"),
      l("Earth pulls the Moon. Does the Moon pull Earth? How do you know?", "زمین چاند کو کھینچتی ہے۔ کیا چاند زمین کو کھینچتا ہے؟ آپ کو کیسے معلوم؟"),
    ],
    misconceptions: [
      { wrong: l("Rockets need air to push against.", "راکٹ کو دھکیلنے کے لیے ہوا چاہیے۔"), right: l("Rockets push exhaust one way and are pushed the other way. They work best in a vacuum.", "راکٹ دھواں ایک طرف دھکیلتا ہے اور خود دوسری طرف دھکیلا جاتا ہے۔ خلا میں یہ بہترین کام کرتا ہے۔") },
      { wrong: l("A moving object needs a continuing force.", "حرکت کرتی چیز کو مسلسل قوت چاہیے۔"), right: l("Without a net force, motion continues unchanged. Friction is a force that we often forget.", "خالص قوت نہ ہو تو حرکت جوں کی توں رہتی ہے۔ رگڑ ایک قوت ہے جسے ہم اکثر بھول جاتے ہیں۔") },
      { wrong: l("Action and reaction cancel, so nothing can ever move.", "عمل اور ردعمل ایک دوسرے کو ختم کر دیتے ہیں، اس لیے کچھ حرکت نہیں کر سکتا۔"), right: l("They act on different objects, so they cannot cancel each other.", "یہ مختلف اجسام پر عمل کرتے ہیں، اس لیے ایک دوسرے کو ختم نہیں کر سکتے۔") },
    ],
    quiz: [
      mcq("q1", newton, ["A 2 kg object has a net force of 6 N. Its acceleration is...", "2 کلوگرام کے جسم پر خالص قوت 6 N ہے۔ اس کا اسراع..."], [["12 m/s²", "12 m/s²"], ["3 m/s²", "3 m/s²"], ["0.33 m/s²", "0.33 m/s²"], ["8 m/s²", "8 m/s²"]], 1, ["a = F/m = 6/2 = 3 m/s².", "a = F/m = 6/2 = 3 m/s²۔"]),
      mcq("q2", newton, ["A rocket accelerates because...", "راکٹ تیز ہوتا ہے کیونکہ..."], [["Exhaust gas pushes against the air", "دھواں ہوا کو دھکیلتا ہے"], ["It throws exhaust backward and the exhaust pushes it forward", "یہ دھواں پیچھے پھینکتا ہے اور دھواں اسے آگے دھکیلتا ہے"], ["Gravity pulls it up", "ثقل اسے اوپر کھینچتی ہے"], ["The engine pulls on space", "انجن خلا کو کھینچتا ہے"]], 1, ["Newton's third law (conservation of momentum).", "نیوٹن کا تیسرا قانون (بقائے مومینٹم)۔"]),
      mcq("q3", newton, ["A probe in a circular orbit speeds up along its path with a burn. Its orbit becomes...", "دائری مدار میں پروب راستے کی سمت میں برن سے تیز ہوتی ہے۔ اس کا مدار..."], [["Smaller circle", "چھوٹا دائرہ"], ["An ellipse reaching higher on the far side", "بیضہ جو دوسری طرف زیادہ بلند جاتا ہے"], ["A straight line", "سیدھی لکیر"], ["Unchanged", "جوں کا توں"]], 1, ["More speed at one point raises the opposite point of the orbit.", "ایک نقطے پر زیادہ رفتار مدار کے مخالف نقطے کو بلند کرتی ہے۔"]),
    ],
    short: [short("s1", newton, ["Explain, using Newton's third law, how a rocket moves in empty space.", "نیوٹن کے تیسرے قانون کی مدد سے بتائیں کہ راکٹ خالی خلا میں کیسے حرکت کرتا ہے۔"], ["The rocket pushes burnt gas backward with a force; the gas pushes the rocket forward with an equal and opposite force. Momentum is conserved, so no air is needed.", "راکٹ جلی ہوئی گیس کو پیچھے دھکیلتا ہے؛ گیس راکٹ کو برابر اور مخالف قوت سے آگے دھکیلتی ہے۔ مومینٹم محفوظ رہتا ہے، اس لیے ہوا کی ضرورت نہیں۔"])],
    vocab: [
      { term: l("Thrust", "تھرسٹ (دھکا)"), def: l("The force a rocket engine produces.", "راکٹ انجن کی پیدا کردہ قوت۔") },
      { term: l("Delta-v", "ڈیلٹا وی"), def: l("The change of speed a manoeuvre provides.", "کسی مینوور سے رفتار میں تبدیلی۔") },
    ],
  },
  {
    id: circ,
    topic: "circular",
    title: l("Circular motion", "دائری حرکت"),
    summary: l("Going round a circle needs a force pointing to the centre.", "دائرے میں گھومنے کے لیے مرکز کی طرف قوت درکار ہے۔"),
    levels: ["9-10", "11-12"],
    tags: ["pk:11:circular-motion", "pk:9:gravitation", "pk:9:dynamics"],
    minutes: 8,
    objective: l("Use a = v²/r and F = mv²/r and recognise gravity as the centripetal force of an orbit.", "a = v²/r اور F = mv²/r استعمال کرنا اور ثقل کو مدار کی مرکز مائل قوت کے طور پر پہچاننا۔"),
    prereq: l("Speed and acceleration as change of velocity; Newton's second law.", "رفتار اور اسراع بطور تبدیلیٔ رفتار؛ نیوٹن کا دوسرا قانون۔"),
    steps: [
      {
        title: l("Closer is faster", "قریب تیز ہے"),
        task: l("Drag the radius slider from large to small. What happens to v and the period?", "رداس سلائیڈر کو بڑے سے چھوٹے کی طرف لائیں۔ v اور دورانیے کا کیا ہوتا ہے؟"),
        scenario: "classroom:sc-circular",
        look: l("Speed rises and the period falls as the orbit shrinks.", "مدار چھوٹا ہونے پر رفتار بڑھتی اور دورانیہ گھٹتا ہے۔"),
      },
      {
        title: l("Centripetal acceleration", "مرکز مائل اسراع"),
        task: l("Compare v²/r at two radii. Does it fall as 1/r²?", "دو رداس پر v²/r کا موازنہ کریں۔ کیا یہ 1/r² کی طرح گھٹتا ہے؟"),
        scenario: "classroom:sc-circular",
        look: l("For gravity-driven orbits v²/r is the pull of gravity, so it falls as 1/r².", "ثقلی مداروں میں v²/r ثقل کا کھنچاؤ ہے، اس لیے یہ 1/r² کی طرح گھٹتا ہے۔"),
      },
    ],
    discussion: [
      l("A stone on a string is released. Which way does it go?", "ڈوری پر بندھا پتھر چھوڑ دیا جائے تو کس سمت جائے گا؟"),
      l("What provides the centripetal force for a car on a bend? For the Moon?", "موڑ پر کار کے لیے مرکز مائل قوت کون دیتا ہے؟ چاند کے لیے؟"),
      l("Why must a satellite at a higher orbit move more slowly?", "اونچے مدار کا سیٹلائٹ آہستہ کیوں چلتا ہے؟"),
    ],
    misconceptions: [
      { wrong: l("A centrifugal force throws things outward.", "مرکز گریز قوت چیزوں کو باہر پھینکتی ہے۔"), right: l("In an inertial frame there is only the inward force. Things fly outward along the tangent because they keep moving straight when the inward force stops.", "غیر اسراعی چوکھٹے میں صرف اندر کی طرف قوت ہوتی ہے۔ اندرونی قوت ختم ہو تو چیزیں مماس کے ساتھ سیدھی اڑتی ہیں۔") },
      { wrong: l("Constant speed means no acceleration.", "مستقل رفتار کا مطلب ہے اسراع نہیں۔"), right: l("The direction keeps changing, so velocity changes: acceleration v²/r points to the centre.", "سمت بدلتی رہتی ہے، لہٰذا ویلاسٹی بدلتی ہے: اسراع v²/r مرکز کی طرف ہوتا ہے۔") },
    ],
    quiz: [
      mcq("q1", circ, ["In uniform circular motion the acceleration points...", "یکساں دائری حرکت میں اسراع کی سمت..."], [["Along the velocity", "رفتار کی سمت میں"], ["Away from the centre", "مرکز سے باہر"], ["Towards the centre", "مرکز کی طرف"], ["There is none", "کوئی اسراع نہیں"]], 2, ["Velocity direction changes towards the centre of the circle.", "ویلاسٹی کی سمت دائرے کے مرکز کی طرف بدلتی ہے۔"]),
      mcq("q2", circ, ["A 2 kg mass moves at 3 m/s on a circle of radius 3 m. The centripetal force is...", "2 کلوگرام کمیت 3 میٹر رداس کے دائرے پر 3 m/s سے چلتی ہے۔ مرکز مائل قوت..."], [["2 N", "2 N"], ["6 N", "6 N"], ["18 N", "18 N"], ["3 N", "3 N"]], 1, ["F = mv²/r = 2 × 9 / 3 = 6 N.", "F = mv²/r = 2 × 9 / 3 = 6 N۔"]),
      mcq("q3", circ, ["What provides the centripetal force on the Moon?", "چاند کے لیے مرکز مائل قوت کون دیتا ہے؟"], [["Earth's gravity", "زمین کی ثقل"], ["Friction", "رگڑ"], ["The Sun's light", "سورج کی روشنی"], ["Tension in a string", "ڈوری کا تناؤ"]], 0, ["Gravity is the inward force.", "ثقل اندر کی طرف قوت ہے۔"]),
    ],
    short: [short("s1", circ, ["Why does a satellite in a higher circular orbit move more slowly? (Use v² = GM/r.)", "اونچے دائری مدار کا سیٹلائٹ آہستہ کیوں چلتا ہے؟ (v² = GM/r استعمال کریں)"], ["Gravity is the centripetal force: GMm/r² = mv²/r, so v = √(GM/r). A larger r gives a smaller v.", "ثقل مرکز مائل قوت ہے: GMm/r² = mv²/r، لہٰذا v = √(GM/r)۔ بڑا r چھوٹی v دیتا ہے۔"], 3)],
  },
  {
    id: esc,
    topic: "escape",
    title: l("Escape velocity", "گریز رفتار"),
    summary: l("How fast must you go so gravity can never pull you back?", "کتنی تیز جانا ہو کہ ثقل کبھی واپس نہ کھینچ سکے؟"),
    levels: ["9-10", "11-12"],
    tags: ["pk:9:gravitation", "pk:11:circular-motion", "pk:11:work-and-energy"],
    minutes: 8,
    objective: l("Explain escape velocity and use v_esc = √(2GM/r) = √2 × v_circ.", "گریز رفتار بیان کرنا اور v_esc = √(2GM/r) = √2 × v_circ استعمال کرنا۔"),
    prereq: l("Circular motion; energy (kinetic and potential).", "دائری حرکت؛ توانائی (حرکی اور مخفی)۔"),
    steps: [
      {
        title: l("Find the threshold", "حد تلاش کریں"),
        task: l("Increase the launch speed step by step until the path stops closing.", "لانچ کی رفتار قدم بہ قدم بڑھائیں یہاں تک کہ راستہ بند ہونا بند ہو جائے۔"),
        scenario: "classroom:sc-escape",
        look: l("Just above ×1.4 the orbit opens into an escape path. Read kind and v/v_esc on the readout.", "×1.4 کے ذرا اوپر مدار کھل کر گریز کا راستہ بن جاتا ہے۔ ریڈ آؤٹ پر kind اور v/v_esc پڑھیں۔"),
      },
      {
        title: l("Even a strong star lets go", "طاقتور ستارہ بھی چھوڑ دیتا ہے"),
        task: l("Notice how slowly the escaped probe moves away at large distance.", "دیکھیں کہ گریز کے بعد پروب دور جا کر کتنی آہستہ ہو جاتی ہے۔"),
        scenario: "classroom:sc-escape",
        look: l("It still slows down forever, but never stops: that is exactly the idea.", "یہ ہمیشہ سست ہوتی رہتی ہے مگر کبھی رکتی نہیں: یہی خیال ہے۔"),
      },
    ],
    discussion: [
      l("Earth's escape speed is 11.2 km/s. Does a rocket need to reach it on launch?", "زمین کی گریز رفتار 11.2 km/s ہے۔ کیا راکٹ کو لانچ پر اتنی رفتار چاہیے؟"),
      l("Why can light not escape a black hole?", "روشنی بلیک ہول سے کیوں نہیں نکل سکتی؟"),
      l("Why does the Moon have almost no atmosphere?", "چاند پر فضا تقریباً کیوں نہیں؟"),
    ],
    misconceptions: [
      { wrong: l("A rocket must reach escape speed at lift-off.", "راکٹ کو لفٹ آف پر ہی گریز رفتار چاہیے۔"), right: l("Escape speed applies to a ballistic launch. A rocket with continuous thrust can climb slowly, but the total energy gained is what matters.", "گریز رفتار بیلسٹک لانچ کے لیے ہے۔ مسلسل تھرسٹ والا راکٹ آہستہ بھی چڑھ سکتا ہے، اہم مجموعی توانائی ہے۔") },
      { wrong: l("Escape speed depends on the mass of the escaping object.", "گریز رفتار جانے والی چیز کی کمیت پر منحصر ہے۔"), right: l("It depends only on the planet's mass and the distance from its centre.", "یہ صرف سیارے کی کمیت اور مرکز سے فاصلے پر منحصر ہے۔") },
    ],
    quiz: [
      mcq("q1", esc, ["Escape speed compared with circular orbital speed at the same distance is...", "اسی فاصلے پر گریز رفتار کا دائری مداری رفتار سے موازنہ..."], [["Equal", "برابر"], ["Twice as large", "دگنی"], ["√2 times as large", "√2 گنا"], ["Half", "آدھی"]], 2, ["v_esc = √2 × v_circ ≈ 1.41 v_circ.", "v_esc = √2 × v_circ ≈ 1.41 v_circ۔"]),
      mcq("q2", esc, ["Which quantity does escape speed NOT depend on?", "گریز رفتار کس مقدار پر منحصر نہیں؟"], [["Mass of the planet", "سیارے کی کمیت"], ["Distance from the centre", "مرکز سے فاصلہ"], ["Mass of the escaping object", "گریز کرنے والی چیز کی کمیت"], ["The constant G", "مستقل G"]], 2, ["v_esc = √(2GM/r) has no m of the projectile.", "v_esc = √(2GM/r) میں پروجیکٹائل کی m نہیں۔"]),
      mcq("q3", esc, ["Earth's escape speed at the surface is about...", "زمین کی سطح پر گریز رفتار تقریباً..."], [["1.1 km/s", "1.1 km/s"], ["7.9 km/s", "7.9 km/s"], ["11.2 km/s", "11.2 km/s"], ["300 km/s", "300 km/s"]], 2, ["About 11.2 km/s (≈ √2 × 7.9).", "تقریباً 11.2 km/s (≈ √2 × 7.9)۔"]),
    ],
    short: [short("s1", esc, ["Define escape velocity. Why does the escape speed from the Moon's surface need to be only 2.4 km/s?", "گریز رفتار کی تعریف کریں۔ چاند کی سطح سے گریز رفتار صرف 2.4 km/s کیوں ہے؟"], ["The minimum speed at which an object can leave a body's gravity and never return. The Moon is much less massive than Earth and smaller in size, so v = √(2GM/R) is smaller.", "وہ کم از کم رفتار جس سے چیز کسی جسم کی ثقل چھوڑ کر کبھی واپس نہ آئے۔ چاند کی کمیت زمین سے بہت کم اور سائز چھوٹا ہے، اس لیے v = √(2GM/R) کم ہے۔"], 3)],
  },
];
