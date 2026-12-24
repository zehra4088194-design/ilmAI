import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/syllabus/legacy-access', () => ({ legacyQuestionAccessAllowed: vi.fn() }));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: vi.fn() }));
vi.mock('@/lib/syllabus/server', () => ({
  syllabusDb: vi.fn(), readAll: vi.fn(), syllabusPool: vi.fn(), syllabusChapterPool: vi.fn(),
}));
vi.mock('@/lib/resources/server', () => ({
  fetchResourceContext: vi.fn(), getResourceForProcessing: vi.fn(),
}));

import { normalizeMcq, normalizeSubjective } from './chapter-question-bank';

describe('stored question answers', () => {
  it('loads a subjective answer stored as a database string', () => {
    expect(normalizeSubjective({ text: 'Define force.', correct_answer: 'A push or pull.' }, 3)?.modelAnswer)
      .toBe('A push or pull.');
  });

  it('loads the older question and answer cache fields', () => {
    const result = normalizeSubjective({ question: 'Define force.', answer: 'A push or pull.' }, 3);
    expect(result?.q).toBe('Define force.');
    expect(result?.modelAnswer).toBe('A push or pull.');
  });

  it('resolves labelled MCQ objects without changing their order', () => {
    const result = normalizeMcq({
      text: 'Which value is an even number?',
      options: [{ label: 'A', text: '3' }, { label: 'B', text: '4' }, { label: 'C', text: '5' }, { label: 'D', text: '7' }],
      correct_answer: { label: 'B' },
    });
    expect(result?.opts).toEqual(['3', '4', '5', '7']);
    expect(result?.correct).toBe(1);
  });

  it('rejects an absent answer instead of selecting option zero', () => {
    expect(normalizeMcq({ q: 'Which value is even?', opts: ['3', '4', '5', '7'], correct: null })).toBeNull();
  });
});
