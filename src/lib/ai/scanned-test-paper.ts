// AI-generated scanned tests must satisfy the same structural contract as grade-test.
// Do not fabricate a marking guide, marks, or the correct option for malformed output.
import type { FullTestPaper } from '@/app/api/ai/full-test/route';
import { parseAiJson } from '@/lib/utils/json-extract';

const nonBlank = (value: unknown): value is string => typeof value === 'string' && Boolean(value.trim());
const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const optionalString = (value: unknown): boolean => value == null || typeof value === 'string';

function validMcq(item: unknown): item is FullTestPaper['mcqs'][number] {
  return isRecord(item) && nonBlank(item.q) && Array.isArray(item.opts) && item.opts.length === 4 &&
    item.opts.every(nonBlank) && new Set(item.opts.map((op: string) => op.trim().toLowerCase())).size === 4 &&
    typeof item.correct === 'number' && Number.isInteger(item.correct) && item.correct >= 0 &&
    item.correct < item.opts.length && nonBlank(item.exp);
}

function validWritten(item: unknown): item is FullTestPaper['longQs'][number] {
  return isRecord(item) && nonBlank(item.q) &&
    typeof item.marks === 'number' && Number.isFinite(item.marks) && item.marks > 0 && item.marks <= 100 &&
    Array.isArray(item.keyPoints) && item.keyPoints.every(key => typeof key === 'string') &&
    optionalString(item.modelAnswer) && optionalString(item.guide) &&
    (item.chapterQuestionType === undefined || typeof item.chapterQuestionType === 'string') &&
    (item.keyPoints.some(nonBlank) || nonBlank(item.modelAnswer) || nonBlank(item.guide));
}

export function parseScannedTestPaper(raw: string): FullTestPaper | null {
  const parsed = parseAiJson<unknown>(raw, null);
  if (!isRecord(parsed) || !Array.isArray(parsed.mcqs) || !Array.isArray(parsed.shortQs) ||
      !Array.isArray(parsed.longQs) || !parsed.mcqs.every(validMcq) ||
      !parsed.shortQs.every(validWritten) || !parsed.longQs.every(validWritten) ||
      !(parsed.mcqs.length + parsed.shortQs.length + parsed.longQs.length)) return null;
  // The caller calculates title, marks and time from the selected questions.
  return {
    title: '',
    totalMarks: null,
    timeAllowed: 0,
    mcqs: parsed.mcqs.map(({q, opts, correct, exp}) => ({q, opts, correct, exp})),
    shortQs: parsed.shortQs.map(({q, marks, keyPoints, modelAnswer, guide, chapterQuestionType}) =>
      ({q, marks, keyPoints, modelAnswer, guide, chapterQuestionType})),
    longQs: parsed.longQs.map(({q, marks, keyPoints, modelAnswer, guide, chapterQuestionType}) =>
      ({q, marks, keyPoints, modelAnswer, guide, chapterQuestionType})),
  };
}
