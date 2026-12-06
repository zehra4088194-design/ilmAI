/** Pure bilingual data for the simulation UI (no React). Urdu follows docs/URDU_GLOSSARY.md. */
import type { Bi, LimitingFactor, PlantType, SimInputs } from '../core/types';
import { PLANT_OPT_RANGE } from './model';

export const b = (en: string, ur: string): Bi => ({ en, ur });

export const UI = {
  title: b('Simulation lab', 'تجربہ گاہ و نقلی ماڈل'),
  controls: b('Controls', 'کنٹرول'),
  graphs: b('Graphs', 'گراف'),
  compare: b('C3 · C4 · CAM', 'C3 · C4 · CAM موازنہ'),
  expand: b('Open simulation panel', 'سمولیشن پینل کھولیں'),
  collapse: b('Collapse panel', 'پینل بند کریں'),
  light: b('Light', 'روشنی'),
  co2: b('CO₂', 'کاربن ڈائی آکسائیڈ'),
  temp: b('Temperature', 'درجۂ حرارت'),
  water: b('Soil water', 'مٹی کا پانی'),
  time: b('Time of day', 'دن کا وقت'),
  effLight: b('Light reaching the leaf', 'پتے تک پہنچنے والی روشنی'),
  plantType: b('Plant type', 'پودے کی قسم'),
  wavelength: b('Light colour (wavelength)', 'روشنی کا رنگ (طولِ موج)'),
  presets: b('Scenarios', 'مناظر'),
  autoPlay: b('Play day & night', 'دن رات چلائیں'),
  autoPause: b('Pause day & night', 'دن رات روکیں'),
  speed: b('Speed', 'رفتار'),
  reset: b('Reset', 'دوبارہ ترتیب'),
  net: b('Net photosynthesis', 'خالص ضیائی تالیف'),
  netUnit: 'µmol CO₂ m⁻² s⁻¹',
  gross: b('Gross (carboxylation)', 'کل (کاربوکسیلیشن)'),
  photoresp: b('Photorespiration', 'ضیائی تنفس'),
  photorespHint: b('% of fixed carbon lost', 'جذب شدہ کاربن کا فیصد جو ضائع ہوا'),
  stomata: b('Stomatal openness', 'روزن کا کھلاؤ'),
  limiting: b("What's limiting?", 'محدود کنندہ عامل کون سا ہے؟'),
  respiring: b('Respiring (net negative)', 'تنفس غالب (خالص منفی)'),
  night: b('Night', 'رات'),
  day: b('Day', 'دن'),
  now: b('now', 'اب'),
  net24: b('Net CO₂ exchange', 'خالص CO₂ تبادلہ'),
  grossLine: b('Gross carboxylation', 'کل کاربوکسیلیشن'),
  camGraphNote: b(
    'CAM plants shut their stomata by day, so net CO₂ from the air is ≈ 0 then. The dashed line shows the Calvin cycle running on stored malate. Move the clock to night to see CO₂ uptake.',
    'CAM پودے دن میں روزن بند رکھتے ہیں، اس لیے اس وقت ہوا سے خالص CO₂ جذب تقریباً صفر ہوتی ہے۔ ٹوٹی لکیر ذخیرہ شدہ مالیٹ پر چلنے والا کیلون سائیکل دکھاتی ہے۔ CO₂ کا جذب دیکھنے کے لیے وقت رات پر لے جائیں۔',
  ),
  graphHelp: b(
    'The dot marks your current settings. Shaded zones show where one factor is limiting and where the curve has levelled off.',
    'نقطہ آپ کی موجودہ ترتیب دکھاتا ہے۔ رنگین حصے بتاتے ہیں کہ کہاں کوئی ایک عامل محدود کر رہا ہے اور کہاں منحنی ہموار ہو گیا ہے۔',
  ),
  labs: b('Labs', 'تجربہ گاہ'),
  labsOpen: b('Open virtual labs', 'ورچوئل لیبز کھولیں'),
};

export const SLIDER_HELP = {
  light: b('Light intensity as % of full noon sunlight (clouds, shade, lamp distance)', 'دوپہر کی پوری دھوپ کا فیصد (بادل، سایہ، لیمپ کا فاصلہ)'),
  co2: b('Carbon dioxide in the air (today ≈ 420 ppm)', 'ہوا میں کاربن ڈائی آکسائیڈ (آج ≈ 420 ppm)'),
  temp: b('Leaf temperature', 'پتے کا درجۂ حرارت'),
  water: b('Water available in the soil', 'مٹی میں دستیاب پانی'),
  time: b('Sunrise ≈ 6:00, sunset ≈ 18:00', 'طلوعِ آفتاب ≈ 6:00، غروبِ آفتاب ≈ 18:00'),
};

export const PLANT_LABEL: Record<PlantType, { short: string; long: Bi }> = {
  c3: { short: 'C3', long: b('C3 · wheat, rice', 'C3 · گندم، چاول') },
  c4: { short: 'C4', long: b('C4 · maize, sugarcane', 'C4 · مکئی، گنا') },
  cam: { short: 'CAM', long: b('CAM · cactus, pineapple', 'CAM · ناگ پھنی، انناس') },
};

export const WAVELENGTHS: { nm: number | null; label: Bi; swatch: string }[] = [
  { nm: null, label: b('White', 'سفید'), swatch: '#f8fafc' },
  { nm: 410, label: b('Violet', 'بنفشی'), swatch: '#7c3aed' },
  { nm: 450, label: b('Blue', 'نیلا'), swatch: '#2563eb' },
  { nm: 530, label: b('Green', 'سبز'), swatch: '#22c55e' },
  { nm: 580, label: b('Yellow', 'زرد'), swatch: '#facc15' },
  { nm: 660, label: b('Red', 'سرخ'), swatch: '#ef4444' },
];

export interface Preset { id: string; icon: string; name: Bi; blurb: Bi; set: Partial<SimInputs> }
export const PRESETS: Preset[] = [
  { id: 'lahore-noon', icon: '☀︎', name: b('Lahore summer noon', 'لاہور کی گرمیوں کی دوپہر'), blurb: b('Blazing sun, 41 °C, canal water running low', 'تیز دھوپ، 41 °C، نہری پانی کم'), set: { lightPct: 100, co2Ppm: 420, tempC: 41, waterPct: 55, hourOfDay: 13, wavelengthNm: null, autoDayNight: false } },
  { id: 'foggy-winter', icon: '🌫️', name: b('Foggy winter morning', 'سردیوں کی دھند آلود صبح'), blurb: b('Dim light, 8 °C, soil moist', 'مدھم روشنی، 8 °C، مٹی نم'), set: { lightPct: 30, co2Ppm: 430, tempC: 8, waterPct: 90, hourOfDay: 8, wavelengthNm: null, autoDayNight: false } },
  { id: 'drought', icon: '🏜️', name: b('Drought', 'خشک سالی'), blurb: b('Bright and warm but the soil is dry', 'روشن اور گرم مگر مٹی خشک'), set: { lightPct: 90, co2Ppm: 420, tempC: 35, waterPct: 12, hourOfDay: 12, wavelengthNm: null, autoDayNight: false } },
  { id: 'greenhouse', icon: '🏡', name: b('Greenhouse, high CO₂', 'گرین ہاؤس، زیادہ CO₂'), blurb: b('1000 ppm CO₂, 27 °C, well watered', '1000 ppm CO₂، 27 °C، خوب سیرابی'), set: { lightPct: 70, co2Ppm: 1000, tempC: 27, waterPct: 95, hourOfDay: 12, wavelengthNm: null, autoDayNight: false } },
  { id: 'night', icon: '🌙', name: b('Night', 'رات'), blurb: b('Midnight, 18 °C — compare C3 and CAM', 'آدھی رات، 18 °C — C3 اور CAM کا موازنہ کریں'), set: { lightPct: 70, co2Ppm: 420, tempC: 18, waterPct: 80, hourOfDay: 0, wavelengthNm: null, autoDayNight: false } },
  { id: 'monsoon', icon: '⛈︎', name: b('Cloudy monsoon', 'ابر آلود مون سون'), blurb: b('Thick cloud, 30 °C, plenty of rain', 'گھنے بادل، 30 °C، خوب بارش'), set: { lightPct: 25, co2Ppm: 420, tempC: 30, waterPct: 100, hourOfDay: 12, wavelengthNm: null, autoDayNight: false } },
];

export interface LimitingText { title: Bi; body: Bi; tip: Bi; icon: string }
const TXT = {
  light: {
    title: b('Limiting factor: LIGHT', 'محدود کنندہ عامل: روشنی'),
    body: b('The light reactions cannot make enough ATP and NADPH for the Calvin cycle, so the rate rises almost in proportion to light.', 'روشنی پر منحصر تعاملات کیلون سائیکل کے لیے کافی ATP اور NADPH نہیں بنا پاتے، اس لیے شرح تقریباً روشنی کے تناسب سے بڑھتی ہے۔'),
    tip: b('Try: raise the Light slider.', 'کوشش کریں: روشنی کا سلائیڈر بڑھائیں۔'),
    icon: '💡',
  },
  night: {
    title: b('Night: no light for the light reactions', 'رات: روشنی پر منحصر تعاملات کے لیے روشنی نہیں'),
    body: b('Without light there is no ATP, no NADPH and no O₂ release. The plant only respires, so net CO₂ exchange is negative.', 'روشنی کے بغیر نہ ATP بنتا ہے، نہ NADPH اور نہ آکسیجن خارج ہوتی ہے۔ پودا صرف تنفس کرتا ہے، اس لیے خالص CO₂ تبادلہ منفی ہوتا ہے۔'),
    tip: b('Try: move the clock to daytime (6–18 h).', 'کوشش کریں: وقت کو دن (6 تا 18 بجے) پر لے جائیں۔'),
    icon: '🌙',
  },
  camNight: {
    title: b('CAM night shift: CO₂ is being stored', 'CAM کی رات کی شفٹ: CO₂ ذخیرہ ہو رہی ہے'),
    body: b('CAM stomata are open now. PEP carboxylase fixes CO₂ into malic acid kept in the vacuole. The Calvin cycle waits for daylight.', 'CAM کے روزن اب کھلے ہیں۔ PEP کاربوکسیلیز CO₂ کو مالک ایسڈ کی صورت میں ویکیول میں جمع کرتا ہے۔ کیلون سائیکل دن کی روشنی کا انتظار کرتا ہے۔'),
    tip: b('Try: move the clock to noon and watch the stomata close.', 'کوشش کریں: وقت دوپہر پر لے جائیں اور روزن بند ہوتے دیکھیں۔'),
    icon: '🌵',
  },
  co2: {
    title: b('Limiting factor: CO₂', 'محدود کنندہ عامل: کاربن ڈائی آکسائیڈ'),
    body: b('RuBisCO is short of CO₂ and also reacts with O₂ (photorespiration), so the Calvin cycle is held back. More CO₂ raises the rate; C4 plants avoid this by concentrating CO₂.', 'RuBisCO کو CO₂ کم مل رہی ہے اور وہ O₂ سے بھی تعامل کرتا ہے (ضیائی تنفس)، اس لیے کیلون سائیکل رکا رہتا ہے۔ CO₂ بڑھانے سے شرح بڑھتی ہے؛ C4 پودے CO₂ کو مرتکز کر کے اس مسئلے سے بچتے ہیں۔'),
    tip: b('Try: raise CO₂ (greenhouse) or switch to C4.', 'کوشش کریں: CO₂ بڑھائیں (گرین ہاؤس) یا C4 منتخب کریں۔'),
    icon: '💨',
  },
  cold: {
    title: b('Limiting factor: low temperature', 'محدود کنندہ عامل: کم درجۂ حرارت'),
    body: b('Calvin-cycle enzymes such as RuBisCO work slowly in the cold because molecules move and collide less often.', 'ٹھنڈک میں RuBisCO جیسے خامرے سست کام کرتے ہیں کیونکہ سالمات کم حرکت کرتے اور کم ٹکراتے ہیں۔'),
    tip: b('Try: warm up towards the optimum.', 'کوشش کریں: درجۂ حرارت موزوں حد کی طرف بڑھائیں۔'),
    icon: '🥶',
  },
  hot: {
    title: b('Limiting factor: high temperature', 'محدود کنندہ عامل: زیادہ درجۂ حرارت'),
    body: b('Above ≈ 40–45 °C enzymes begin to denature, photorespiration rises (C3) and stomata close, so the rate collapses.', 'تقریباً 40–45 °C سے اوپر خامرے ناکارہ (ڈی نیچر) ہونے لگتے ہیں، C3 میں ضیائی تنفس بڑھتا ہے اور روزن بند ہوتے ہیں؛ یوں شرح تیزی سے گر جاتی ہے۔'),
    tip: b('Try: cool the leaf, or switch to C4.', 'کوشش کریں: درجۂ حرارت کم کریں یا C4 منتخب کریں۔'),
    icon: '🥵',
  },
  water: {
    title: b('Limiting factor: water', 'محدود کنندہ عامل: پانی'),
    body: b('Dry soil makes the hormone ABA close the stomata (guard cells lose K⁺ and turgor). CO₂ cannot enter, so photosynthesis falls.', 'خشک مٹی میں ہارمون ABA محافظ خلیوں سے K⁺ خارج کراتا ہے اور ٹرگر گھٹ جاتا ہے، یوں روزن بند ہو جاتے ہیں۔ CO₂ اندر نہیں جا پاتی، اس لیے ضیائی تالیف گھٹ جاتی ہے۔'),
    tip: b('Try: irrigate (raise the Soil water slider).', 'کوشش کریں: آبپاشی کریں (مٹی کے پانی کا سلائیڈر بڑھائیں)۔'),
    icon: '💧',
  },
  none: {
    title: b('No single factor limits strongly', 'کوئی ایک عامل شدت سے محدود نہیں کر رہا'),
    body: b("The rate is close to the maximum for this plant. By Blackman's law the factor in shortest supply sets the rate — change a slider to see which one takes over.", 'اس پودے کے لیے شرح تقریباً زیادہ سے زیادہ ہے۔ بلیک مین کے قانون کے مطابق جو عامل سب سے کم ہو وہی شرح طے کرتا ہے؛ کوئی سلائیڈر بدل کر دیکھیں کہ کون سا عامل محدود کرنے لگتا ہے۔'),
    tip: b('Try: push one factor to an extreme.', 'کوشش کریں: کسی ایک عامل کو انتہا پر لے جائیں۔'),
    icon: '✅',
  },
} satisfies Record<string, LimitingText>;

export function limitingText(limiting: LimitingFactor, i: SimInputs, isNight: boolean): LimitingText {
  if (i.plantType === 'cam' && isNight && limiting !== 'water') return TXT.camNight;
  if (isNight && limiting === 'light') return TXT.night;
  if (limiting === 'temperature') return i.tempC > PLANT_OPT_RANGE[i.plantType][1] ? TXT.hot : TXT.cold;
  return TXT[limiting];
}

export const CAM_DAY_NOTE = b(
  'CAM by day (phase III): stomata are shut; the Calvin cycle uses CO₂ released from malic acid. Net CO₂ from the air is ≈ 0 — the plant’s carbon gain happened at night.',
  'CAM کا دن (مرحلہ III): روزن بند ہیں؛ کیلون سائیکل مالک ایسڈ سے آزاد ہونے والی CO₂ استعمال کرتا ہے۔ ہوا سے خالص CO₂ ≈ 0 ہے — پودے نے کاربن رات کو جمع کی تھی۔',
);

export const ZONES = {
  limited: b('Limiting', 'محدود کنندہ'),
  plateau: b('Levelled off', 'ہموار حصہ'),
  cold: b('Too cold', 'بہت ٹھنڈا'),
  optimum: b('Optimum', 'موزوں'),
  hot: b('Too hot', 'بہت گرم'),
  dry: b('Water-limited', 'پانی سے محدود'),
};

export const AXES = {
  light: { x: b('Light on leaf (% of full sun)', 'پتے پر روشنی (پوری دھوپ کا %)'), title: b('Rate vs light', 'شرح بمقابلہ روشنی') },
  co2: { x: b('CO₂ in air (ppm)', 'ہوا میں CO₂ (ppm)'), title: b('Rate vs CO₂', 'شرح بمقابلہ CO₂') },
  temp: { x: b('Temperature (°C)', 'درجۂ حرارت (°C)'), title: b('Rate vs temperature', 'شرح بمقابلہ درجۂ حرارت') },
  water: { x: b('Soil water (%)', 'مٹی کا پانی (%)'), title: b('Rate vs soil water', 'شرح بمقابلہ مٹی کا پانی') },
  hour: { x: b('Hour of day (h)', 'دن کا وقت (گھنٹے)'), title: b('24-hour curve', '24 گھنٹے کا منحنی') },
  y: b('µmol CO₂ m⁻² s⁻¹', 'µmol CO₂ m⁻² s⁻¹'),
};
