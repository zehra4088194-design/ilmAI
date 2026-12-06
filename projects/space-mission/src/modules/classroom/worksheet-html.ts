import { EN_OPTION_LABELS, FONT_URL, UR_OPTION_LABELS, URDU_FONT_STACK } from "./i18n.ts";
import type { QuizItem } from "./quiz.ts";
import type { Lang, Lesson, ShortQ } from "./types.ts";

export type KeyMode = "with-key" | "student" | "key-only";

export type WorksheetInput = {
  title: string;
  lang: Lang;
  lessons: Lesson[];
  items: QuizItem[];
  shorts: ShortQ[];
  keyMode: KeyMode;
  /** include the lesson activity steps (with write-in space) */
  activity: boolean;
  levelLabel?: string;
};

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const S: Record<string, { en: string; ur: string }> = {
  name: { en: "Name", ur: "نام" },
  cls: { en: "Class", ur: "جماعت" },
  date: { en: "Date", ur: "تاریخ" },
  score: { en: "Score", ur: "اسکور" },
  objective: { en: "Objective", ur: "مقصد" },
  activity: { en: "Activity in Apsis", ur: "ایپسس میں سرگرمی" },
  record: { en: "Write what you saw:", ur: "جو دیکھا وہ لکھیں:" },
  mcq: { en: "Section A: Multiple choice", ur: "حصہ الف: کثیر الانتخابی سوالات" },
  short: { en: "Section B: Short questions", ur: "حصہ ب: مختصر سوالات" },
  key: { en: "Answer key (teacher copy)", ur: "جوابی کلید (استاد کی کاپی)" },
  marks: { en: "marks", ur: "نمبر" },
  why: { en: "Why", ur: "وضاحت" },
  model: { en: "Model answer", ur: "نمونہ جواب" },
  footer: { en: "Made with Apsis Classroom. Values in the simulation are scaled for visibility.", ur: "ایپسس کلاس روم سے بنایا گیا۔ سیمولیشن کی قدریں دکھانے کے لیے ہیں۔" },
};
const tx = (k: string, lang: Lang) => (lang === "ur" ? S[k]!.ur : S[k]!.en);
const pick = (v: { en: string; ur: string }, lang: Lang) => (lang === "ur" ? v.ur || v.en : v.en);

export const WORKSHEET_CSS = `
@page { size: A4; margin: 14mm; }
* { box-sizing: border-box; }
body { margin: 0; color: #111; background: #fff; font: 12pt/1.5 system-ui, "Segoe UI", Arial, sans-serif; }
body.ur { font-family: ${URDU_FONT_STACK}; line-height: 2; }
.sheet { max-width: 190mm; margin: 0 auto; padding: 8mm 0; }
h1 { font-size: 20pt; margin: 0 0 4mm; }
h2 { font-size: 14pt; margin: 7mm 0 3mm; border-bottom: 1.5px solid #111; padding-bottom: 1mm; }
.meta { display: flex; gap: 8mm; flex-wrap: wrap; margin: 3mm 0 5mm; }
.meta span { flex: 1 1 40mm; border-bottom: 1px solid #111; min-height: 8mm; }
.box { border: 1px solid #111; border-radius: 3mm; padding: 3mm 4mm; margin: 3mm 0; break-inside: avoid; }
.q { margin: 4mm 0; break-inside: avoid; }
.q p { margin: 0 0 1.5mm; font-weight: 600; }
.opts { list-style: none; margin: 0; padding: 0; }
.opts li { margin: 1mm 0; }
.bub { display: inline-block; width: 6mm; height: 6mm; border: 1.2px solid #111; border-radius: 50%; text-align: center; line-height: 5mm; font-size: 9pt; margin-inline-end: 2mm; }
.lines div { border-bottom: 1px solid #888; height: 8mm; }
.key { break-before: page; }
.key li.ok { font-weight: 700; }
.muted { color: #444; font-size: 10pt; }
.foot { margin-top: 8mm; color: #555; font-size: 9pt; }
@media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } .noprint { display: none; } }
`;

/** Full, self-contained printable worksheet. Used for both print (hidden iframe) and "Download HTML". */
export function buildWorksheetHtml(w: WorksheetInput): string {
  const { lang } = w;
  const labels = lang === "ur" ? UR_OPTION_LABELS : EN_OPTION_LABELS;
  const dir = lang === "ur" ? "rtl" : "ltr";
  const parts: string[] = [];
  const showStudent = w.keyMode !== "key-only";
  const showKey = w.keyMode !== "student";

  if (showStudent) {
    parts.push(`<h1>${esc(w.title)}</h1>`);
    if (w.levelLabel) parts.push(`<p class="muted">${esc(w.levelLabel)}</p>`);
    parts.push(`<div class="meta"><span>${tx("name", lang)}:</span><span>${tx("cls", lang)}:</span><span>${tx("date", lang)}:</span><span>${tx("score", lang)}: &nbsp; / ${w.items.length + w.shorts.reduce((a, s) => a + s.marks, 0)}</span></div>`);
    for (const l of w.lessons) parts.push(`<div class="box"><strong>${tx("objective", lang)}:</strong> ${esc(pick(l.title, lang))}. ${esc(pick(l.objective, lang))}</div>`);
    if (w.activity && w.lessons.length > 0) {
      parts.push(`<h2>${tx("activity", lang)}</h2>`);
      let n = 1;
      for (const l of w.lessons) {
        for (const s of l.steps) {
          parts.push(`<div class="q"><p>${digits(n++, lang)}. ${esc(pick(s.title, lang))}: ${esc(pick(s.task, lang))}</p><div class="muted">${tx("record", lang)}</div><div class="lines"><div></div><div></div></div></div>`);
        }
      }
    }
    if (w.items.length) {
      parts.push(`<h2>${tx("mcq", lang)}</h2>`);
      w.items.forEach((it, i) => {
        parts.push(`<div class="q"><p>${digits(i + 1, lang)}. ${esc(it.q)}</p><ul class="opts">${it.options.map((o, j) => `<li><span class="bub">${labels[j]}</span>${esc(o)}</li>`).join("")}</ul></div>`);
      });
    }
    if (w.shorts.length) {
      parts.push(`<h2>${tx("short", lang)}</h2>`);
      w.shorts.forEach((s, i) => {
        parts.push(`<div class="q"><p>${digits(i + 1, lang)}. ${esc(pick(s.q, lang))} <span class="muted">[${digits(s.marks, lang)} ${tx("marks", lang)}]</span></p><div class="lines">${"<div></div>".repeat(Math.max(2, s.marks))}</div></div>`);
      });
    }
  }
  if (showKey) {
    parts.push(`<section class="${showStudent ? "key" : ""}"><h1>${esc(w.title)}</h1><h2>${tx("key", lang)}</h2>`);
    w.items.forEach((it, i) => {
      parts.push(`<div class="q"><p>${digits(i + 1, lang)}. ${labels[it.answer]}. ${esc(it.options[it.answer] ?? "")}</p>${it.why ? `<div class="muted">${tx("why", lang)}: ${esc(it.why)}</div>` : ""}</div>`);
    });
    w.shorts.forEach((s, i) => {
      parts.push(`<div class="q"><p>${digits(i + 1, lang)}. ${tx("model", lang)}</p><div>${esc(pick(s.model, lang))}</div></div>`);
    });
    parts.push(`</section>`);
  }
  parts.push(`<p class="foot">${tx("footer", lang)}</p>`);

  return `<!doctype html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(w.title)}</title><link rel="stylesheet" href="${FONT_URL}"><style>${WORKSHEET_CSS}</style></head><body class="${lang}"><div class="sheet">${parts.join("\n")}</div></body></html>`;
}

function digits(n: number, lang: Lang): string {
  return lang === "ur" ? String(n).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]!) : String(n);
}
