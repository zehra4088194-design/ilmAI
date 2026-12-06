/** All engine/HUD user-facing strings, bilingual (Pakistani textbook Urdu). */
import type { Bi, NodeKind } from '../core/types';

export const S = {
  back: { en: 'Back', ur: 'واپس' },
  whatsHere: { en: "What's here?", ur: 'یہاں کیا ہے؟' },
  partsInLevel: { en: 'Parts in this level', ur: 'اس سطح کے اجزا' },
  language: { en: 'Switch language', ur: 'زبان تبدیل کریں' },
  depth: { en: 'Switch class level', ur: 'جماعت کی سطح تبدیل کریں' },
  depthBasic: { en: 'Class 9–10', ur: 'جماعت 9–10' },
  depthAdvanced: { en: 'Class 11–12', ur: 'جماعت 11–12' },
  quality: { en: 'Graphics quality', ur: 'گرافکس کوالٹی' },
  qAuto: { en: 'Auto', ur: 'خودکار' },
  qLow: { en: 'Low', ur: 'کم' },
  qMedium: { en: 'Medium', ur: 'درمیانہ' },
  qHigh: { en: 'High', ur: 'اعلیٰ' },
  fullscreen: { en: 'Fullscreen', ur: 'فل سکرین' },
  exitFullscreen: { en: 'Exit fullscreen', ur: 'فل سکرین ختم کریں' },
  zoomIn: { en: 'Zoom in', ur: 'اندر زوم کریں' },
  zoomInTo: { en: 'Zoom in to', ur: 'اندر زوم کریں:' },
  keepZoomIn: { en: 'Keep zooming to enter', ur: 'اندر جانے کے لیے زوم کرتے رہیں' },
  keepZoomOut: { en: 'Keep zooming out to go back', ur: 'واپس جانے کے لیے زوم آؤٹ کرتے رہیں' },
  overview: { en: 'Overview', ur: 'خلاصہ' },
  facts: { en: 'Facts', ur: 'حقائق' },
  formula: { en: 'Formula', ur: 'فارمولا' },
  role: { en: 'Role in photosynthesis', ur: 'ضیائی تالیف میں کردار' },
  size: { en: 'Size', ur: 'جسامت' },
  scale: { en: 'Scale', ur: 'پیمانہ' },
  scaleRuler: { en: 'Scale ruler (log scale)', ur: 'پیمانے کی پٹی (لاگ پیمانہ)' },
  close: { en: 'Close', ur: 'بند کریں' },
  tools: { en: 'Tools', ur: 'اوزار' },
  askTutor: { en: 'Ask the tutor', ur: 'ٹیوٹر سے پوچھیں' },
  send: { en: 'Send', ur: 'بھیجیں' },
  thinking: { en: 'Thinking…', ur: 'سوچ رہا ہوں…' },
  tutorErr: { en: 'The tutor is unavailable right now. Please try again.', ur: 'ٹیوٹر ابھی دستیاب نہیں۔ براہِ کرم دوبارہ کوشش کریں۔' },
  notes: { en: 'Notes', ur: 'نوٹس' },
  level: { en: 'Level', ur: 'سطح' },
  zoomPath: { en: 'Zoom path', ur: 'زوم کا راستہ' },
  canZoom: { en: 'Can zoom in', ur: 'اندر جا سکتے ہیں' },
  collapse: { en: 'Collapse panel', ur: 'پینل سمیٹیں' },
  expand: { en: 'Expand panel', ur: 'پینل کھولیں' },
  sceneLabel: {
    en: 'Interactive 3D scene. Tab cycles parts, Enter selects, Z zooms in, Escape goes back, plus and minus zoom, arrow keys rotate.',
    ur: 'انٹرایکٹو تھری ڈی منظر۔ ٹیب سے حصے بدلیں، اینٹر سے منتخب کریں، زیڈ سے اندر زوم کریں، ایسکیپ سے واپس جائیں، پلس اور مائنس سے زوم کریں، تیر والی کلیدوں سے گھمائیں۔',
  },
  levelErrTitle: { en: "This level couldn't load", ur: 'یہ سطح لوڈ نہیں ہو سکی' },
  levelErrBody: {
    en: 'Something went wrong while drawing this scene. You can retry, or go back to the previous level.',
    ur: 'اس منظر کو بناتے ہوئے کوئی خرابی پیش آئی۔ آپ دوبارہ کوشش کر سکتے ہیں یا پچھلی سطح پر واپس جا سکتے ہیں۔',
  },
  retry: { en: 'Retry', ur: 'دوبارہ کوشش کریں' },
  glUnsupportedTitle: { en: "3D graphics aren't available", ur: 'تھری ڈی گرافکس دستیاب نہیں' },
  glUnsupportedBody: {
    en: "Your browser or device doesn't support WebGL, which Life Zoom needs. Try an updated Chrome, Edge, Firefox or Safari, or another device.",
    ur: 'آپ کے براؤزر یا ڈیوائس میں WebGL کی سہولت نہیں، جو لائف زوم کو درکار ہے۔ براؤزر اپڈیٹ کریں (کروم، ایج، فائر فاکس یا سفاری) یا کسی اور ڈیوائس پر کوشش کریں۔',
  },
  glLost: { en: 'Restoring graphics…', ur: 'گرافکس بحال ہو رہے ہیں…' },
  reloadView: { en: 'Reload view', ur: 'منظر دوبارہ لوڈ کریں' },
  loadingLevel: { en: 'Loading…', ur: 'لوڈ ہو رہا ہے…' },
  hint: {
    en: 'Drag to orbit · scroll or pinch to zoom · tap a part',
    ur: 'گھمانے کے لیے ڈریگ کریں · زوم کے لیے سکرول یا پنچ کریں · کسی حصے پر ٹیپ کریں',
  },
  panelError: { en: 'This panel failed to load.', ur: 'یہ پینل لوڈ نہیں ہو سکا۔' },
} satisfies Record<string, Bi>;

export const KIND_LABEL: Record<NodeKind, Bi> = {
  organism: { en: 'Organism', ur: 'جاندار' },
  environment: { en: 'Environment', ur: 'ماحول' },
  structure: { en: 'Structure', ur: 'ساخت' },
  molecule: { en: 'Molecule', ur: 'سالمہ' },
  process: { en: 'Process', ur: 'عمل' },
  signal: { en: 'Signal', ur: 'اشارہ' },
};

export const KIND_ICON: Record<NodeKind, string> = {
  organism: '🌿', environment: '🌍', structure: '🧱', molecule: '⚛︎', process: '🔄', signal: '📡',
};
