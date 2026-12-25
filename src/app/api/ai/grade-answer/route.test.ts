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
    auth: { getUser: async () => ({ data: { user: { id: 'grade-test-user' } } }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.profile }) }) }),
  }),
}));
vi.mock('@/lib/ai/gateway', () => ({ gatewayChat: mocks.grade, GatewayError: mocks.GatewayError }));
vi.mock('@/lib/rate-limit', () => ({
  checkAiMessageLimit: mocks.check, consumeAiCredits: mocks.consume,
  getConfiguredLimitExceededMessage: async () => 'Shared AI grading allowance exhausted.',
}));
vi.mock('@/lib/platform-settings/server', async () => {
  const { DEFAULT_PLATFORM_SETTINGS } = await import('@/lib/platform-settings/shared');
  return { getPlatformSettings: async () => DEFAULT_PLATFORM_SETTINGS };
});
import { POST } from './route';

const request = (extra: Record<string, unknown> = {}) => new NextRequest('http://localhost/api/ai/grade-answer', {
  method: 'POST', body: JSON.stringify({ question: 'What is the cell?', studentAnswer: 'unit of life', modelAnswer: 'Basic unit of life', marks: 5, ...extra }),
  headers: { 'Content-Type': 'application/json' },
});
beforeEach(() => {
  mocks.grade.mockReset();
  mocks.profile.mockReset().mockResolvedValue({ data: { subscription_tier: 'FREE' }, error: null });
  mocks.check.mockReset().mockResolvedValue({ success: true });
  mocks.consume.mockReset().mockResolvedValue({ success: true });
});

describe('Adaptive Practice grade-answer route', () => {
  it('supplies validation before provider settlement, accepts fallback grade and consumes once', async () => {
    mocks.grade.mockImplementation(async options => {
      expect(options.validateResponse('{"score":null,"feedback":"fake zero"}')).toBe(false);
      expect(options.validateResponse('{"score":6,"maxScore":5,"feedback":"bad"}')).toBe(false);
      const answer = 'Here is the result: {"score":4,"maxScore":5,"feedback":"correct"}';
      expect(options.validateResponse(answer)).toBe(true);
      return { text: answer, providerUsed: 'groq', modelUsed: 'fixture' };
    });
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect((await res.json()).data).toEqual({ score: 4, maxScore: 5, feedback: 'correct', improvements: [] });
    expect(mocks.consume).toHaveBeenCalledOnce();
  });

  it('never consumes credit for malformed answers or unavailable providers', async () => {
    mocks.grade.mockResolvedValueOnce({ text: '{"score":false,"feedback":"invalid"}' });
    expect((await POST(request())).status).toBe(503);
    mocks.grade.mockRejectedValueOnce(new mocks.GatewayError('provider unavailable', 502));
    expect((await POST(request())).status).toBe(503);
    expect(mocks.consume).not.toHaveBeenCalled();
  });

  it('distinguishes missing metering config from insufficient wallet funds, without disclosing raw provider details', async () => {
    mocks.grade.mockRejectedValueOnce(new mocks.GatewayError('Study text metering has not been configured', 503));
    const config = await POST(request());
    expect(config.status).toBe(503);
    expect((await config.json()).error).toContain('billing configuration is incomplete');
    mocks.grade.mockRejectedValueOnce(new mocks.GatewayError('Not enough available AI credits for this request', 402));
    const money = await POST(request());
    expect(money.status).toBe(402);
    expect((await money.json()).error).toContain('Not enough available AI credits');
    expect(mocks.consume).not.toHaveBeenCalled();
  });

  it('rejects invalid inputs before consulting allowance and never downgrades a failed profile lookup to Free', async () => {
    expect((await POST(request({ studentAnswer: ' ' }))).status).toBe(400);
    expect(mocks.check).not.toHaveBeenCalled();
    mocks.profile.mockResolvedValue({ data: null, error: { message: 'profile down' } });
    expect((await POST(request())).status).toBe(503);
    expect(mocks.check).not.toHaveBeenCalled();
    expect(mocks.grade).not.toHaveBeenCalled();
  });
});
