export type GradeResult = { score: number; maxScore: number; feedback: string; improvements: string[] };

function finiteNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || !value.trim() || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim())) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function normalizeGradeMarks(value: unknown): number {
  const marks = finiteNumber(value);
  return marks !== null && marks > 0 ? Math.min(100, marks) : 5;
}

function parseObject(text: string): Record<string, any> | null {
  if (typeof text !== 'string') return null;
  const cleaned = text.trim().replace(/^\x60\x60\x60(?:json)?\s*/i, '').replace(/\s*\x60\x60\x60$/, '').trim();
  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  if (first < 0 || last <= first) return null;
  try {
    const value = JSON.parse(cleaned.slice(first, last + 1));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch { return null; }
}

/** Accept a real, internally consistent grade. Wrapping prose/fences may be
 * removed, but missing/malformed marks or feedback must trigger provider
 * fallback, not an invented zero, full score, or successful billed result. */
export function parseGradeResult(text: string, marks: number): GradeResult | null {
  const value = parseObject(text);
  if (!value) return null;
  try {
    const score = finiteNumber(value.score);
    const maxScore = normalizeGradeMarks(marks);
    if (score === null || score < 0 || score > maxScore) return null;
    if (value.maxScore !== undefined && finiteNumber(value.maxScore) !== maxScore) return null;
    if (typeof value.feedback !== 'string' || !value.feedback.trim()) return null;
    return {
      score, maxScore, feedback: value.feedback.trim(),
      improvements: Array.isArray(value.improvements)
        ? value.improvements.filter((item: unknown): item is string => typeof item === 'string' && Boolean(item.trim())).map((item: string) => item.trim()).slice(0, 8)
        : [],
    };
  } catch { return null; }
}

export type WrittenGradeExpectation = { id: string; marks: number; unanswered?: boolean };
export type WrittenGrade = { id: string; score: number; grade: string; feedback: string };
export type McqExplanation = { index: number; explanation: string };
export type GradedPaper = { written: WrittenGrade[]; mcqExplanations: McqExplanation[] };

/** Verify exactly one result for every submitted question ID and every MCQ
 * index. Never substitute an evaluation by array position, drop a missing
 * explanation, or convert malformed score values into zero. */
export function parseGradedPaper(text: string, expected: WrittenGradeExpectation[], mcqCount: number): GradedPaper | null {
  const raw = parseObject(text);
  if (!raw || !Array.isArray(raw.written) || !Array.isArray(raw.mcqExplanations) ||
      raw.written.length !== expected.length || raw.mcqExplanations.length !== mcqCount) return null;
  const byExpected = new Map(expected.map(item => [item.id, item]));
  if (byExpected.size !== expected.length) return null;
  const written = new Map<string, WrittenGrade>();
  for (const item of raw.written) {
    if (!item || typeof item.id !== 'string' || written.has(item.id)) return null;
    const question = byExpected.get(item.id);
    if (!question) return null;
    const score = finiteNumber(item.score);
    if (score === null || score < 0 || score > question.marks || (question.unanswered && score !== 0)) return null;
    if (typeof item.grade !== 'string' || !item.grade.trim() || typeof item.feedback !== 'string' || !item.feedback.trim()) return null;
    written.set(item.id, { id: item.id, score, grade: item.grade.trim(), feedback: item.feedback.trim() });
  }
  const mcqs = new Map<number, McqExplanation>();
  for (const item of raw.mcqExplanations) {
    if (!item || !Number.isInteger(item.index) || item.index < 0 || item.index >= mcqCount || mcqs.has(item.index) ||
        typeof item.explanation !== 'string' || !item.explanation.trim()) return null;
    mcqs.set(item.index, { index: item.index, explanation: item.explanation.trim() });
  }
  return {
    written: expected.map(item => written.get(item.id)!),
    mcqExplanations: Array.from({ length: mcqCount }, (_, index) => mcqs.get(index)!),
  };
}
