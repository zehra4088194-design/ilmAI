// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { normalizeGradeMarks, parseGradeResult, parseGradedPaper } from './grade-response';

describe('provider grading result', () => {
  it('accepts plain JSON, fenced JSON and a single wrapped result', () => {
    const data = JSON.stringify({ score: 3, maxScore: 5, feedback: 'Good work', improvements: ['Explain more'] });
    for (const text of [data, '\x60\x60\x60json\n' + data + '\n\x60\x60\x60', 'Here is the requested result:\n' + data]) {
      expect(parseGradeResult(text, 5)).toEqual({ score: 3, maxScore: 5, feedback: 'Good work', improvements: ['Explain more'] });
    }
  });
  it('accepts finite numeric string score and cleans optional improvements', () => {
    expect(parseGradeResult(JSON.stringify({ score: '3.5', feedback: ' ok ', improvements: [null, 2, ' ', ' improve '] }), 5))
      .toEqual({ score: 3.5, maxScore: 5, feedback: 'ok', improvements: ['improve'] });
  });
  it.each([null, false, true, '', ' ', [], {}, 'NaN', -1, 6])('rejects invalid/out-of-range score %j', score => {
    expect(parseGradeResult(JSON.stringify({ score, feedback: 'feedback' }), 5)).toBeNull();
  });
  it('does not accept a fabricated mark, blank feedback, wrong total or multiple payloads', () => {
    expect(parseGradeResult('{"feedback":"good"}', 5)).toBeNull();
    expect(parseGradeResult('{"score":3,"feedback":"   "}', 5)).toBeNull();
    expect(parseGradeResult('{"score":3,"maxScore":10,"feedback":"good"}', 5)).toBeNull();
    expect(parseGradeResult('{"score":3,"feedback":"good"} {"score":2,"feedback":"ok"}', 5)).toBeNull();
  });
  it('normalizes requested mark values without trusting the model', () => {
    expect(normalizeGradeMarks('3')).toBe(3);
    expect(normalizeGradeMarks(-1)).toBe(5);
    expect(normalizeGradeMarks(999)).toBe(100);
  });
});

describe('whole-paper grading validation', () => {
  const expected = [{ id: 'short', marks: 3 }, { id: 'long', marks: 8, unanswered: true }];
  const written = [{ id: 'short', score: 2, grade: 'good', feedback: 'Partially correct' }, { id: 'long', score: 0, grade: 'missing', feedback: 'Unanswered' }];
  const explanations = [{ index: 0, explanation: 'Correct concept' }, { index: 1, explanation: 'Reason' }];
  const body = (w: unknown, m: unknown) => JSON.stringify({ written: w, mcqExplanations: m });
  it('accepts out-of-order results only by exact IDs/indices and restores the paper order', () => {
    expect(parseGradedPaper(body([...written].reverse(), [...explanations].reverse()), expected, 2)).toEqual({ written, mcqExplanations: explanations });
  });
  it.each([
    [{ ...written[0], id: 'wrong' }, written[1]],
    [written[0], written[0]],
    [written[0]],
    [{ ...written[0], score: null }, written[1]],
    [{ ...written[0], score: false }, written[1]],
    [{ ...written[0], score: 4 }, written[1]],
    [written[0], { ...written[1], score: 1 }],
    [{ ...written[0], feedback: '' }, written[1]],
  ].map(invalid => ({ invalid })))('rejects wrong/missing/duplicate ID, invalid mark or blank feedback %j', ({ invalid }) => {
    expect(parseGradedPaper(body(invalid, explanations), expected, 2)).toBeNull();
  });
  it('rejects missing, repeated or incorrect MCQ indices, rather than dropping results', () => {
    for (const invalid of [[explanations[0]], [explanations[0], explanations[0]], [explanations[0], { index: 2, explanation: 'wrong' }], [explanations[0], { index: 1, explanation: '' }]]) {
      expect(parseGradedPaper(body(written, invalid), expected, 2)).toBeNull();
    }
  });
});
