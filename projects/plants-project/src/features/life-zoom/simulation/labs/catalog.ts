import type { Bi } from '../../core/types';

export type LabId = 'ingenhousz' | 'sachs' | 'engelmann' | 'chromatography' | 'limiting-factors';
const b = (en: string, ur: string): Bi => ({ en, ur });

/** Shared names keep the lab chooser and menu search pointed at the same practicals. */
export const LABS: { id: LabId; icon: string; title: Bi; blurb: Bi; tag: string; keywords: string }[] = [
  { id: 'ingenhousz', icon: '💨', title: b('Ingenhousz — oxygen from Hydrilla', 'انگن ہاؤس — ہائیڈریلا سے آکسیجن'), blurb: b('Count bubbles vs lamp distance (inverse-square law), with and without NaHCO₃.', 'لیمپ کے فاصلے کے ساتھ بلبلے گنیں (الٹے مربع کا قانون)، NaHCO₃ کے ساتھ اور اس کے بغیر۔'), tag: 'Class 9–11', keywords: 'oxygen bubbles pondweed light experiment tajurba bulbule hydrilla' },
  { id: 'sachs', icon: '🍃', title: b('Sachs — starch test of a leaf', 'ساکس — پتے میں نشاستے کا ٹیسٹ'), blurb: b('De-starch, foil / variegated leaf, boil → hot ethanol (water bath) → iodine.', 'ڈی اسٹارچ، ورق / رنگ برنگا پتا، ابالنا ← گرم ایتھنول (واٹر باتھ) ← آیوڈین۔'), tag: 'Class 9–11', keywords: 'starch iodine leaf experiment nishasta patta' },
  { id: 'engelmann', icon: '🌈', title: b('Engelmann — action spectrum', 'اینگل مین — ایکشن اسپیکٹرم'), blurb: b('Spirogyra under a spectrum: aerobic bacteria gather at red and blue.', 'اسپیکٹرم میں اسپائروگائرا: ہوائی بیکٹیریا سرخ اور نیلے حصے میں جمع ہوتے ہیں۔'), tag: 'Class 10–12', keywords: 'spectrum wavelength colour color bacteria experiment roshni rang' },
  { id: 'chromatography', icon: '🧫', title: b('Paper chromatography of pigments', 'رنگ دار مادوں کی کاغذی کرومیٹوگرافی'), blurb: b('Spot, develop, mark the front and calculate Rf of four pigments.', 'دھبہ لگائیں، چلائیں، محاذ نشان زد کریں اور چار رنگ دار مادوں کی Rf نکالیں۔'), tag: 'Class 11–12', keywords: 'pigment separation paper rf solvent experiment rang' },
  { id: 'limiting-factors', icon: '⚖︎', title: b('Limiting factors (Blackman)', 'محدود کنندہ عوامل (بلیک مین)'), blurb: b('Vary a factor, plot the curve, find the limiting region, then relax a second factor.', 'ایک عامل بدلیں، منحنی بنائیں، محدود کنندہ حصہ ڈھونڈیں، پھر دوسرا عامل بڑھائیں۔'), tag: 'Class 10–12', keywords: 'blackman rate graph light carbon dioxide temperature water experiment' },
];
