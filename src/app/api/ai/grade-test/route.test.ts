// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
const mocks = vi.hoisted(() => ({
  grade: vi.fn(), profile: vi.fn(), check: vi.fn(), consume: vi.fn(),
  GatewayError: class extends Error { constructor(message: string, public status: number) { super(message); this.name = 'GatewayError'; } },
}));
vi.mock('@/lib/wallet/metering-context', () => ({ meteredRoute: (_feature: string, handler: any) => handler }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'full-grade-fixture' } } }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.profile }) }) }),
  }),
}));
vi.mock('@/lib/ai/gateway', () => ({ gatewayChat: mocks.grade, GatewayError: mocks.GatewayError }));
vi.mock('@/lib/rate-limit', () => ({
  checkAiMessageLimit: mocks.check, consumeAiCredits: mocks.consume,
  getConfiguredLimitExceededMessage: async () => 'Shared AI grading allowance exhausted.',
}));
vi.mock('@/lib/platform-settings/server', () => ({ resolveAiRoutingProvider: async () => 'advanced' }));
import { POST } from './route';

const paper = {
  questions: [
    { id: 'a', q: 'What is pressure?', marks: 3, section: 'short', modelAnswer: 'Force per unit area', keyPoints: [] },
    { id: 'b', q: 'Calculate pressure.', marks: 5, section: 'long', chapterQuestionType: 'numerical', modelAnswer: 'P=F/A', keyPoints: [] },
  ],
  answers: { a: 'Force per unit area', b: 'P=F/A' },
  mcqs: [{ q: 'SI unit of pressure?', opts: ['N', 'Pa', 'J', 'm'], correct: 1, userAns: 1 }],
};
const grades = { written: [
  { id: 'b', score: 4, grade: 'good', feedback: 'Correct formula' },
  { id: 'a', score: 3, grade: 'correct', feedback: 'Correct definition' },
], mcqExplanations: [{ index: 0, explanation: 'Pressure is measured in pascals' }] };
const request = (extra: Record<string, unknown> = {}) => new NextRequest('http://localhost/api/ai/grade-test', {
  method: 'POST', body: JSON.stringify({ ...paper, ...extra }), headers: { 'Content-Type': 'application/json' },
});
beforeEach(() => {
  mocks.grade.mockReset();
  mocks.profile.mockReset().mockResolvedValue({ data: { subscription_tier: 'FREE' }, error: null });
  mocks.check.mockReset().mockResolvedValue({ success: true });
  mocks.consume.mockReset().mockResolvedValue({ success: true });
});

describe('full-test grading', () => {
  it('uses one validated generation, with exact source model answers and mixed type metadata and original ID order', async () => {
    mocks.grade.mockImplementation(async options => {
      const payload = JSON.parse(options.messages[1].content);
      expect(payload.writtenQuestions.map((q: any) => [q.id, q.modelAnswer])).toEqual([['a', 'Force per unit area'], ['b', 'P=F/A']]);
      expect(payload.writtenQuestions[1].questionType).toBe('numerical');
      expect(options.validateResponse(JSON.stringify({ ...grades, written: [{ ...grades.written[0], id: 'wrong' }, grades.written[1]] }))).toBe(false);
      expect(options.validateResponse(JSON.stringify(grades))).toBe(true);
      return { text: JSON.stringify(grades), providerUsed: 'groq', modelUsed: 'fixture' };
    });
    const res = await POST(request());
    expect(res.status).toBe(200);
    const body = (await res.json()).data;
    expect(body.written.map((q: any) => [q.id, q.score, q.provider])).toEqual([['a', 3, 'groq'], ['b', 4, 'groq']]);
    expect(body.mcqExplanations).toEqual(grades.mcqExplanations);
    expect(mocks.grade).toHaveBeenCalledOnce();
    expect(mocks.consume).toHaveBeenCalledOnce();
  });

  it.each([
    { ...grades, written: [grades.written[0]] },
    { ...grades, written: [{ ...grades.written[0], id: 'wrong' }, grades.written[1]] },
    { ...grades, written: [{ ...grades.written[0], score: null }, grades.written[1]] },
    { ...grades, written: [grades.written[0], grades.written[0]] },
    { ...grades, mcqExplanations: [] },
  ])('does not return or consume credits for malformed provider results', async invalid => {
    mocks.grade.mockResolvedValue({ text: JSON.stringify(invalid) });
    expect((await POST(request())).status).toBe(503);
    expect(mocks.consume).not.toHaveBeenCalled();
  });

  it('rejects missing source guide, duplicate question ID and empty test before billing', async () => {
    expect((await POST(request({ questions: [{ ...paper.questions[0], modelAnswer: '' }] }))).status).toBe(409);
    expect((await POST(request({ questions: [paper.questions[0], paper.questions[0]] }))).status).toBe(400);
    expect((await POST(request({ questions: [], mcqs: [] }))).status).toBe(400);
    expect(mocks.check).not.toHaveBeenCalled();
    expect(mocks.grade).not.toHaveBeenCalled();
  });

  it('preserves separate missing-config and insufficient-balance errors', async () => {
    mocks.grade.mockRejectedValueOnce(new mocks.GatewayError('Study text metering has not been configured', 503));
    const config = await POST(request());
    expect(config.status).toBe(503);
    expect((await config.json()).error).toContain('billing configuration is incomplete');
    mocks.grade.mockRejectedValueOnce(new mocks.GatewayError('Not enough available AI credits', 402));
    expect((await POST(request())).status).toBe(402);
    expect(mocks.consume).not.toHaveBeenCalled();
  });
});
