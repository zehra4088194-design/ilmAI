import type { Bi } from '../core/types';

const b = (en: string, ur: string): Bi => ({ en, ur });

export const S = {
  appTitle: b('Life Zoom — A world within', 'لائف زوم — اندر کی دنیا'),
  appSub: b('Choose your own path through living worlds, molecules and atoms', 'زندہ دنیاؤں، مالیکیولوں اور ایٹموں میں اپنا راستہ خود چنیں'),
  start: b('Start exploring', 'سفر شروع کریں'),
  skip: b('Skip', 'چھوڑیں'),
  next: b('Next', 'اگلا'),
  back: b('Back', 'پیچھے'),
  done: b('Got it', 'سمجھ گیا'),
  close: b('Close', 'بند کریں'),
  soundOn: b('Sound on', 'آواز چالو'),
  soundOff: b('Sound off', 'آواز بند'),
  introTour: b('Take the Grand Tour', 'عظیم سیر دیکھیں'),
  scaleHint: b('Explore from the Sun–Earth system to the scale of an atomic nucleus.', 'سورج اور زمین کے نظام سے ایٹمی مرکزے کے پیمانے تک دریافت کریں۔'),

  /* toolbar / menu */
  menu: b('More', 'مزید'),
  tour: b('Grand Tour', 'عظیم سیر'),
  tourSub: b('A guided journey through the original photosynthesis story', 'ضیائی تالیف کی اصل کہانی کا رہنمائی والا سفر'),
  photo: b('Photo mode', 'فوٹو موڈ'),
  photoSub: b('Capture and share this view', 'یہ منظر محفوظ کریں اور شیئر کریں'),
  help: b('Help & legend', 'مدد اور رنگوں کی کنجی'),
  helpSub: b('Controls and colour code', 'کنٹرولز اور رنگوں کا نظام'),
  settings: b('Settings', 'ترتیبات'),
  settingsSub: b('Quality, sound, captions, language', 'کوالٹی، آواز، کیپشن، زبان'),
  fullscreen: b('Fullscreen', 'مکمل اسکرین'),
  exitFullscreen: b('Exit fullscreen', 'مکمل اسکرین سے نکلیں'),
  replayIntro: b('Replay intro', 'تعارف دوبارہ دیکھیں'),
  replayGuide: b('Replay quick guide', 'مختصر رہنما دوبارہ دیکھیں'),

  /* coach marks */
  coach: [
    {
      title: b('Tap to inspect', 'چُھو کر دیکھیں'),
      touch: b('Tap any glowing object to open its info card.', 'کسی بھی چمکتی چیز کو ٹیپ کریں، اس کا معلوماتی کارڈ کھل جائے گا۔'),
      mouse: b('Click any glowing object to open its info card.', 'کسی بھی چمکتی چیز پر کلک کریں، اس کا معلوماتی کارڈ کھل جائے گا۔'),
    },
    {
      title: b('Zoom in', 'قریب جائیں'),
      touch: b('Pinch over a detail to move closer. Keep going to enter its next layer, or double-tap a part.', 'کسی حصے پر پنچ کر کے قریب جائیں۔ اس کی اگلی تہہ میں جانے کے لیے زوم جاری رکھیں یا دو بار ٹیپ کریں۔'),
      mouse: b('Aim at a detail and scroll toward it. Keep going to enter its next layer, or double-click a part.', 'کسی حصے پر اشارہ کریں اور اس کی طرف اسکرول کریں۔ اگلی تہہ کے لیے زوم جاری رکھیں یا ڈبل کلک کریں۔'),
    },
    {
      title: b('Drag to orbit', 'گھما کر دیکھیں'),
      touch: b('Drag with one finger to orbit. Drag with two fingers to move sideways; pinch to zoom.', 'ایک انگلی سے گھسیٹ کر گھمائیں۔ دو انگلیوں سے منظر سرکائیں؛ پنچ سے زوم کریں۔'),
      mouse: b('Left-drag to orbit. Right-drag or Shift-drag to pan. Reset view brings the camera home.', 'بائیں بٹن سے گھمائیں۔ دائیں بٹن یا شفٹ کے ساتھ گھسیٹ کر منظر سرکائیں۔ ری سیٹ سے کیمرا واپس لائیں۔'),
    },
    {
      title: b('Make it yours', 'اپنی مرضی کے مطابق'),
      touch: b('Explore map lets you choose any scene, material, molecule or element. Use Tools for missions, labs, quizzes and the guided tour. Switch English / Urdu at the top.', 'دریافت کے نقشے سے منظر، مادہ، مالیکیول یا عنصر چنیں۔ مشنز، لیبز، کوئز اور رہنمائی کے لیے اوزار کھولیں۔ زبان اوپر سے بدلیں۔'),
      mouse: b('Explore map lets you choose any scene, material, molecule or element. Use Tools for missions, labs, quizzes and the guided tour. Switch English / Urdu at the top.', 'دریافت کے نقشے سے منظر، مادہ، مالیکیول یا عنصر چنیں۔ مشنز، لیبز، کوئز اور رہنمائی کے لیے اوزار کھولیں۔ زبان اوپر سے بدلیں۔'),
    },
  ],
  coachNice: b('Nice!', 'شاباش!'),
  coachStep: (i: number, n: number): Bi => b(`Step ${i} of ${n}`, `مرحلہ ${i} از ${n}`),

  /* tour */
  tourOf: (i: number, n: number): Bi => b(`${i} / ${n}`, `${i} / ${n}`),
  pause: b('Pause', 'روکیں'),
  play: b('Play', 'چلائیں'),
  prev: b('Previous', 'پچھلا'),
  skipBeat: b('Skip to next', 'اگلے پر جائیں'),
  exit: b('Exit tour', 'سیر ختم کریں'),
  tourDone: b('Tour complete!', 'سیر مکمل!'),
  tourDoneSub: b('You travelled from a star 150 million km away down to a single molecule.', 'آپ نے 15 کروڑ کلومیٹر دور ستارے سے ایک مالیکیول تک سفر کر لیا۔'),
  replay: b('Replay', 'دوبارہ دیکھیں'),
  keepExploring: b('Keep exploring', 'خود دریافت کریں'),
  tourPaused: b('Paused', 'رکی ہوئی'),

  /* photo */
  photoTitle: b('Photo mode', 'فوٹو موڈ'),
  capturing: b('Capturing…', 'تصویر لی جا رہی ہے…'),
  captureFail: b('Could not capture the 3D view. Try again.', 'تھری ڈی منظر محفوظ نہیں ہو سکا۔ دوبارہ کوشش کریں۔'),
  retake: b('Retake', 'دوبارہ لیں'),
  download: b('Download', 'ڈاؤن لوڈ'),
  share: b('Share', 'شیئر'),
  shared: b('Shared!', 'شیئر ہو گیا!'),
  layout: b('Layout', 'ترتیب'),
  square: b('Square', 'چوکور'),
  story: b('Story', 'اسٹوری'),
  wide: b('Wide', 'چوڑا'),
  withCard: b('Caption card', 'کیپشن کارڈ'),
  plain: b('Image only', 'صرف تصویر'),
  level: b('Level', 'سطح'),

  /* help */
  helpTitle: b('Help & legend', 'مدد اور رنگوں کی کنجی'),
  controls: b('Controls', 'کنٹرولز'),
  touch: b('Touch', 'ٹچ'),
  mouse: b('Mouse', 'ماؤس'),
  keyboard: b('Keyboard', 'کی بورڈ'),
  legend: b('Colour code', 'رنگوں کا نظام'),
  legendNote: b('The same colours and symbols are used on every level.', 'ہر سطح پر یہی رنگ اور علامتیں استعمال ہوتی ہیں۔'),

  /* settings */
  settingsTitle: b('Settings', 'ترتیبات'),
  quality: b('Graphics quality', 'گرافکس کوالٹی'),
  low: b('Low', 'کم'),
  medium: b('Medium', 'درمیانی'),
  high: b('High', 'اعلیٰ'),
  motion: b('Reduced motion', 'کم حرکت'),
  auto: b('Auto', 'خودکار'),
  on: b('On', 'چالو'),
  off: b('Off', 'بند'),
  audio: b('Sound', 'آواز'),
  volume: b('Volume', 'آواز کی بلندی'),
  captions: b('Caption size', 'کیپشن کا سائز'),
  small: b('Small', 'چھوٹا'),
  mediumSize: b('Medium', 'درمیانہ'),
  large: b('Large', 'بڑا'),
  language: b('Language', 'زبان'),
  depth: b('Class level', 'جماعت کی سطح'),
  basic: b('Class 9–10', 'جماعت \u20669–10\u2069'),
  advanced: b('Class 11–12', 'جماعت \u206611–12\u2069'),
  soundNote: b('Sound is generated live on your device — no downloads. It starts only after you turn it on.', 'آواز آپ کے آلے پر ہی بنتی ہے، کوئی ڈاؤن لوڈ نہیں۔ یہ آپ کے چالو کرنے کے بعد ہی شروع ہوتی ہے۔'),
} as const;
