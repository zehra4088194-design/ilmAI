import assert from 'node:assert/strict';
import { directionalParts } from '../src/features/life-zoom/core/bidi';
import { boardQA } from '../src/features/life-zoom/learning/data/board-qa';
import { extraMcqs } from '../src/features/life-zoom/learning/data/extra-mcq';
import { extraGlossary } from '../src/features/life-zoom/learning/data/glossary';

const samples = [
  ['پانی کا ٹوٹنا: 2H₂O → O₂ + 4H⁺ + 4e⁻۔', '2H₂O → O₂ + 4H⁺ + 4e⁻'],
  ['توانائی E = hc/λ ہے۔', 'E = hc/λ'],
  ['فوٹان کی توانائی 4.4 × 10⁻¹⁹ J ہوتی ہے۔', '4.4 × 10⁻¹⁹ J'],
  ['خامرہ (CF₀CF₁) استعمال ہوتا ہے۔', 'CF₀CF₁'],
  ['آکسیجن کا آئسوٹوپ ¹⁸O ہے۔', '¹⁸O'],
  ['اس کا معیار pH ≈ 4–5 ہے۔', 'pH ≈ 4–5'],
  ['نشان PSII (P680) یہاں ہے۔', 'PSII (P680)'],
  ['CO₂ (تقریباً 0.04 فیصد) یہاں ہے۔', 'CO₂'],
  ['DNA [مرکزے میں] موجود ہے۔', 'DNA'],
  ['کلوروفل a (PSII میں P680) ہوتا ہے۔', 'PSII'],
];
for (const [text, formula] of samples) {
  const parts = directionalParts(text);
  assert.equal(parts.map((p) => p.text).join(''), text, 'bidi formatting must preserve exact text');
  assert.ok(parts.some((p) => p.ltr && p.text === formula), `one isolated run preserves ${formula}`);
  assert.ok(parts.every((p) => !p.ltr || !/\p{Script=Arabic}/u.test(p.text)), 'Urdu prose must keep its own direction');
  for (const part of parts.filter((p) => p.ltr)) for (const [open, close] of [['(', ')'], ['[', ']']]) {
    assert.equal([...part.text].filter((c) => c === open).length, [...part.text].filter((c) => c === close).length, 'commentary brackets stay outside Latin spans');
  }
}
assert.deepEqual(directionalParts('صرف اردو عبارت۔'), [{ text: 'صرف اردو عبارت۔', ltr: false }]);
assert.deepEqual(directionalParts(''), []);

const values = [
  ...boardQA.flatMap((q) => [q.question, q.answer, ...q.keyPoints]),
  ...extraMcqs.flatMap((q) => [q.question, q.explanation, ...q.options]),
  ...extraGlossary.flatMap((g) => [g.term, g.def]),
];
for (const value of values) {
  assert.equal(directionalParts(value.ur).map((p) => p.text).join(''), value.ur, 'complete authored bank keeps text and punctuation');
  assert.ok(value.en.trim() && value.ur.trim(), 'both languages remain populated');
  assert.ok(!value.ur.includes('←'), 'the reviewed bank uses clear Urdu process wording or the authored left-to-right equation');
}

const equations = [
  ['g-photosynthesis', '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂'],
  ['g-respiration', 'C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O'],
  ['g-photolysis', '2H₂O → O₂ + 4H⁺ + 4e⁻'],
];
for (const [id, equation] of equations) {
  const item = extraGlossary.find((g) => g.id === id)!;
  assert.ok(item.def.en.includes(equation) && item.def.ur.includes(equation), `${id} has the same reactant/product direction in both languages`);
  assert.ok(directionalParts(item.def.ur).some((p) => p.ltr && p.text === equation));
}
assert.ok(extraMcqs.find((q) => q.id === 'L09-x2')!.explanation.ur.includes('2H₂O → O₂ + 4H⁺ + 4e⁻'));
console.log(`BILINGUAL PASS: ${samples.length} direction cases, ${values.length} bilingual strings, 3 full equations and MCQ reaction parity`);
