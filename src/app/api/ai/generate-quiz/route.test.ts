// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  user: 'chapter-test-user',
  profile: vi.fn(),
  generate: vi.fn(),
  validateScope: vi.fn(),
  configured: false,
  redis: vi.fn(),
  walletRead: vi.fn().mockResolvedValue({ available: 500 }),
  walletCharge: vi.fn(),
}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: mocks.user } } }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.profile }) }) }),
  }),
}));
vi.mock('@/lib/platform-settings/server', async () => {
  const { DEFAULT_PLATFORM_SETTINGS } = await import('@/lib/platform-settings/shared');
  return { getPlatformSettings: async () => DEFAULT_PLATFORM_SETTINGS };
});
vi.mock('@/lib/redis/client', () => ({ getRedisClient: mocks.redis, isRedisConfigured: () => mocks.configured }));
vi.mock('@/lib/wallet', () => ({ ensureWallet: mocks.walletRead, walletChargeStudyCredits: mocks.walletCharge }));
vi.mock('@/lib/tests/student-chapter-scope', () => ({
  validateStudentChapterScope: mocks.validateScope,
  StudentChapterScopeError: class extends Error { constructor(message: string, readonly status: number) { super(message); } },
}));
vi.mock('@/lib/tests/chapter-question-bank', () => ({
  generateChapterQuestionPaper: mocks.generate,
  chapterMcqsToQuizSession: (paper: any, user: string) => ({ user, questions: paper.mcqs, generated: Math.random() }),
}));
import { GET, POST } from './route';
import { StudentChapterScopeError } from '@/lib/tests/student-chapter-scope';
import { SyllabusShortageError } from '@/lib/syllabus/policy';

let nextUser = 0;
const written = (q: string, marks = 3) => ({ q, marks, keyPoints: [], modelAnswer: 'Verified answer' });
const base = {
  subject: { id: 'sub', name: 'Biology' },
  chapter: { id: 'chap', name: 'The Cell' },
  mcqs: [{ q: 'MCQ 1', opts: ['a', 'b', 'c', 'd'], correct: 0, exp: 'Verified answer' }],
  shortQuestions: [written('Short 1')],
  longQuestions: [written('Long 1', 8)],
  letterQuestions: [written('Letter 1', 5)],
  vocabQuestions: [written('Vocabulary 1')],
  grammarQuestions: [written('Grammar 1')],
  numericalQuestions: [written('Numerical 1', 4)],
};
const body = { subjectId: 'sub', chapterId: 'chap', count: 1 };
const request = (extra: Record<string, unknown> = {}) =>
  new NextRequest('http://localhost/api/ai/generate-quiz', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, ...extra }),
  });
async function quota() { return (await (await GET()).json()).data; }

beforeEach(() => {
  mocks.user = `chapter-test-user-${++nextUser}`;
  mocks.profile.mockReset().mockResolvedValue({ data: { subscription_tier: 'FREE', board: 'BISE_LHR', grade_level: 'GRADE_12' }, error: null });
  mocks.validateScope.mockReset().mockResolvedValue({ gradeLevel: 'GRADE_12', board: 'BISE_LHR' });
  mocks.generate.mockReset().mockImplementation(async counts => ({
    ...base,
    mcqs: base.mcqs.slice(0, counts.mcqCount),
    shortQuestions: base.shortQuestions.slice(0, counts.shortCount),
    longQuestions: base.longQuestions.slice(0, counts.longCount),
    letterQuestions: base.letterQuestions.slice(0, counts.letterCount),
    vocabQuestions: base.vocabQuestions.slice(0, counts.vocabCount),
    grammarQuestions: base.grammarQuestions.slice(0, counts.grammarCount),
    numericalQuestions: base.numericalQuestions.slice(0, counts.numericalCount),
  }));
  mocks.configured = false;
  mocks.redis.mockReset().mockResolvedValue(null);
  mocks.walletRead.mockClear();
  mocks.walletCharge.mockClear();
});

describe('chapter testing is separate from the shared AI wallet', () => {
  it('returns a valid bank test and consumes exactly one daily attempt, without AI credit calls', async () => {
    expect(await quota()).toMatchObject({ limit: 3, remaining: 3 });
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect((await res.json()).data.kind).toBe('mcq');
    expect(await quota()).toMatchObject({ remaining: 2 });
    expect(mocks.walletRead).not.toHaveBeenCalled();
    expect(mocks.walletCharge).not.toHaveBeenCalled();
  });

  it('passes the real profile scope to the source bank and rejects old-edition selections without using quota', async () => {
    mocks.validateScope.mockRejectedValueOnce(new StudentChapterScopeError('Select a current chapter.', 409));
    const bad = await POST(request());
    expect(bad.status).toBe(409);
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(await quota()).toMatchObject({ remaining: 3 });
    expect((await POST(request())).status).toBe(200);
    expect(mocks.validateScope).toHaveBeenCalledWith('sub', 'chap', expect.objectContaining({ grade_level: 'GRADE_12', board: 'BISE_LHR' }));
    expect(mocks.generate).toHaveBeenCalledWith(expect.objectContaining({ gradeLevel: 'GRADE_12', board: 'BISE_LHR' }));
  });

  it('rejects exhausted daily allowance even with 500 available AI credits, with the true reason and reset', async () => {
    for (let i = 0; i < 3; i++) expect((await POST(request())).status).toBe(200);
    const res = await POST(request());
    expect(res.status).toBe(429);
    const json = await res.json();
    expect(json).toMatchObject({ code: 'CHAPTER_QUIZ_DAILY_LIMIT', quota: { limit: 3, remaining: 0, reset: expect.any(Number) } });
    expect(json.error).toContain('daily chapter test limit');
    expect(json.error).not.toContain('balance is insufficient');
    expect(Number(res.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect(mocks.generate).toHaveBeenCalledTimes(3);
    expect(mocks.walletRead).not.toHaveBeenCalled();
    expect(mocks.walletCharge).not.toHaveBeenCalled();
  });

  it('preserves configured Pro allowance, rather than silently applying Free on successful profile lookup', async () => {
    mocks.profile.mockResolvedValue({ data: { subscription_tier: 'PRO' }, error: null });
    expect(await quota()).toMatchObject({ limit: 10, remaining: 10 });
    expect((await POST(request())).status).toBe(200);
    expect(await quota()).toMatchObject({ remaining: 9 });
  });

  it('never consumes quota on invalid counts, unavailable source questions or generation errors', async () => {
    expect((await POST(request({ mcqCount: 99 }))).status).toBe(400);
    expect((await POST(request({ mcqCount: 0 }))).status).toBe(400);
    expect((await POST(request({ count: 2 }))).status).toBe(409);
    mocks.generate.mockRejectedValueOnce(new SyllabusShortageError({ numerical: 1 }));
    const shortage = await POST(request());
    expect(shortage.status).toBe(409);
    expect((await shortage.json()).shortages).toEqual({ numerical: 1 });
    mocks.generate.mockRejectedValueOnce(new Error('source database unavailable'));
    expect((await POST(request())).status).toBe(503);
    expect(await quota()).toMatchObject({ remaining: 3 });
    expect(mocks.walletCharge).not.toHaveBeenCalled();
  });

  it('replays the exact response on retry, without repeat debit, even after other requests exhaust the day', async () => {
    const original = await POST(request({ requestId: 'same-attempt-001' }));
    const text = await original.text();
    expect(original.status).toBe(200);
    expect((await POST(request())).status).toBe(200);
    expect((await POST(request())).status).toBe(200);
    const replay = await POST(request({ requestId: 'same-attempt-001' }));
    expect(replay.status).toBe(200);
    expect(await replay.text()).toBe(text);
    expect(mocks.generate).toHaveBeenCalledTimes(3);
    expect((await POST(request({ requestId: 'same-attempt-001', count: 2 }))).status).toBe(409);
    expect(await quota()).toMatchObject({ remaining: 0 });
  });

  it('admits no more than the available count during a simultaneous race', async () => {
    const responses = await Promise.all(Array.from({ length: 5 }, (_, index) => POST(request({ requestId: `race-attempt-${index}` }))));
    expect(responses.map(r => r.status).sort()).toEqual([200, 200, 200, 429, 429]);
    expect(await quota()).toMatchObject({ remaining: 0 });
  });

  it('replays identical concurrent requests once, preserving the exact selected paper', async () => {
    const responses = await Promise.all(Array.from({ length: 5 }, () => POST(request({ requestId: 'concurrent-same-001' }))));
    expect(responses.every(r => r.status === 200)).toBe(true);
    const bodies = await Promise.all(responses.map(r => r.text()));
    expect(new Set(bodies).size).toBe(1);
    expect(await quota()).toMatchObject({ remaining: 2 });
  });

  it('includes all selected extended types in a mixed test, with source labels and correct total marks', async () => {
    const res = await POST(request({ mcqCount: 1, shortCount: 1, longCount: 1, letterCount: 1, vocabCount: 1, grammarCount: 1, numericalCount: 1 }));
    expect(res.status).toBe(200);
    const data = (await res.json()).data;
    expect(data.kind).toBe('mixed');
    expect(data.paper.shortQs.map((q: any) => q.chapterQuestionType)).toEqual([undefined, 'vocab', 'grammar']);
    expect(data.paper.longQs.map((q: any) => q.chapterQuestionType)).toEqual([undefined, 'letter', 'numerical']);
    expect(data.paper.totalMarks).toBe(27);
    expect(mocks.generate).toHaveBeenCalledWith(expect.objectContaining({ numericalCount: 1, letterCount: 1, vocabCount: 1, grammarCount: 1 }));
    expect(await quota()).toMatchObject({ remaining: 2 });
  });

  it('rejects a mixed test when an extended category has too few source questions, without silently dropping it', async () => {
    const res = await POST(request({ mcqCount: 1, numericalCount: 2 }));
    expect(res.status).toBe(409);
    expect((await res.json()).error).toContain('numericals (1/2)');
    expect(await quota()).toMatchObject({ remaining: 3 });
  });

  it('fails closed if the entitlement profile or configured Redis is unavailable', async () => {
    mocks.profile.mockResolvedValueOnce({ data: null, error: { message: 'down' } });
    expect((await POST(request())).status).toBe(503);
    mocks.configured = true;
    expect((await POST(request())).status).toBe(503);
    expect(mocks.generate).not.toHaveBeenCalled();
    mocks.configured = false;
    expect(await quota()).toMatchObject({ remaining: 3 });
  });
});
