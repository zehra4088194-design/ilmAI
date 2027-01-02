// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
const m = vi.hoisted(() => ({ user: vi.fn(), generate: vi.fn(), provider: vi.fn(), quota: vi.fn(), charge: vi.fn(), deck: vi.fn(), cards: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({
  auth: { getUser: m.user },
  from: (table: string) => ({
    select: () => ({ eq: () => ({ single: async () => ({ data: { subscription_tier: 'FREE' } }) }) }),
    insert: table === 'flashcard_decks' ? m.deck : m.cards,
  }),
}) }));
vi.mock('@/lib/wallet/metering-context', () => ({ meteredRoute: <T>(_feature: string, handler: T) => handler }));
vi.mock('@/lib/ai/gateway', () => ({ generateFlashcardsViaGateway: m.generate }));
vi.mock('@/lib/platform-settings/server', () => ({ resolveAiRoutingProvider: m.provider }));
vi.mock('@/lib/rate-limit', () => ({ checkAiMessageLimit: m.quota, consumeAiCredits: m.charge, getConfiguredLimitExceededMessage: async () => 'Quota' }));
import { POST } from './route';
const request = () => new NextRequest('http://localhost/api/flashcards/generate', { method: 'POST', body: JSON.stringify({ topic: 'trigonometry', count: 10 }) });
beforeEach(() => {
  vi.resetAllMocks();
  m.user.mockResolvedValue({ data: { user: { id: 'student' } } });
  m.quota.mockResolvedValue({ success: true });
  m.provider.mockResolvedValue('advanced');
  m.generate.mockResolvedValue('[{"front":"Question","back":"Answer"}]');
  m.deck.mockReturnValue({ select: () => ({ single: async () => ({ data: { id: 'deck' }, error: null }) }) });
  m.cards.mockResolvedValue({ error: null });
});
describe('dashboard flashcard generation', () => {
  it('uses server Study Tools routing and retains deck/card ownership', async () => {
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect(m.provider).toHaveBeenCalledWith('studyTools');
    expect(m.generate).toHaveBeenCalledWith('trigonometry', 'General', 10, 'advanced', 'mini');
    expect(m.deck).toHaveBeenCalledWith(expect.objectContaining({ user_id: 'student', total_cards: 1 }));
    expect(m.cards).toHaveBeenCalledWith([expect.objectContaining({ user_id: 'student', deck_id: 'deck', front: 'Question', back: 'Answer' })]);
    expect(m.charge).toHaveBeenCalledWith('student', 'FREE', 'flashcards');
  });
  it('rejects invalid card content before persistence or legacy quota consumption', async () => {
    m.generate.mockResolvedValue('[{"front":"Question"}]');
    expect((await POST(request())).status).toBe(502);
    expect(m.deck).not.toHaveBeenCalled(); expect(m.cards).not.toHaveBeenCalled(); expect(m.charge).not.toHaveBeenCalled();
  });
  it('keeps unauthenticated and quota-exhausted requests away from AI', async () => {
    m.user.mockResolvedValueOnce({ data: { user: null } });
    expect((await POST(request())).status).toBe(401);
    m.quota.mockResolvedValueOnce({ success: false });
    expect((await POST(request())).status).toBe(429);
    expect(m.generate).not.toHaveBeenCalled();
  });
  it('does not persist or legacy-charge a metering failure', async () => {
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});
    m.generate.mockRejectedValueOnce(new Error('metering failed'));
    expect((await POST(request())).status).toBe(500);
    expect(m.deck).not.toHaveBeenCalled(); expect(m.charge).not.toHaveBeenCalled();
  });
});
