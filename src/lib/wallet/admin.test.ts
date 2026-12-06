// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ result: vi.fn(), list: vi.fn(), legacy: vi.fn() }));
vi.mock('./plans', () => ({ listPlans: mocks.list }));
vi.mock('./client', () => ({ walletDb: () => ({ from: (table: string) => {
  let operation = 'select';
  const chain: any = new Proxy({}, { get: (_target, key: string) => {
    if (key === 'then') return (resolve: (value: unknown) => void) => resolve(mocks.result(table, operation));
    return () => { if (['select', 'upsert', 'delete', 'insert'].includes(key)) operation = key; return chain; };
  } });
  return chain;
} }), walletRpc: vi.fn() }));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.legacy }) }) }) }) }));
import { adminUpsertPlan, planInputSchema } from './admin';
const plan = { id: 'student-pro-monthly', name: 'Pro', family: 'student', cycle: 'monthly', tier: 'PRO', creditsPerPeriod: 12000, periodDays: 30, features: ['Study'], showOnOnline: true, active: true, sortOrder: 1, prices: [{ currency: 'USD', provider: 'paddle', amount: 2.99, enabled: true }] };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.list.mockResolvedValue([]);
  mocks.legacy.mockResolvedValue({ data: null, error: null });
  mocks.result.mockReturnValue({ data: [], error: null });
});
describe('admin plan edits fail visibly when a save step fails', () => {
  it('rejects enabled dormant provider rows and duplicate price pairs before writes', () => {
    expect(planInputSchema.safeParse({ ...plan, prices: [{ currency: 'PKR', provider: 'paypro', amount: 900, enabled: true }] }).success).toBe(false);
    expect(planInputSchema.safeParse({ ...plan, prices: [plan.prices[0], plan.prices[0]] }).success).toBe(false);
    expect(planInputSchema.safeParse({ ...plan, prices: [{ currency: 'USD', provider: 'none', amount: 0, enabled: true }] }).success).toBe(false);
    expect(planInputSchema.safeParse({ ...plan, tier: 'FREE', prices: [{ currency: 'USD', provider: 'none', amount: 0, enabled: true }] }).success).toBe(true);
    expect(planInputSchema.safeParse({ ...plan, prices: [{ currency: 'PKR', provider: 'payfast', amount: 900, enabled: false }] }).success).toBe(true);
  });
  it('surfaces a failure while reading existing prices', async () => {
    mocks.result.mockImplementation((table, operation) => table === 'billing_plan_prices' && operation === 'select' ? { data: null, error: { message: 'read denied' } } : { data: [], error: null });
    await expect(adminUpsertPlan(plan, 'admin@example.test')).rejects.toThrow('Loading saved plan prices failed');
  });
  it('surfaces a failure while deleting a removed price', async () => {
    mocks.result.mockImplementation((table, operation) => table === 'billing_plan_prices' && operation === 'select'
      ? { data: [{ currency: 'PKR', provider: 'paypro' }], error: null }
      : table === 'billing_plan_prices' && operation === 'delete' ? { error: { message: 'delete denied' } } : { data: [], error: null });
    await expect(adminUpsertPlan(plan, 'admin@example.test')).rejects.toThrow('Removing old plan price failed');
  });
  it('surfaces a failed audit insert instead of claiming the edit was fully recorded', async () => {
    mocks.result.mockImplementation((table) => table === 'admin_actions' ? { error: { message: 'audit unavailable' } } : { data: [], error: null });
    await expect(adminUpsertPlan(plan, 'admin@example.test')).rejects.toThrow('Recording plan audit failed');
  });
  it('surfaces a legacy pricing read failure', async () => {
    mocks.legacy.mockResolvedValue({ data: null, error: { message: 'legacy unavailable' } });
    await expect(adminUpsertPlan(plan, 'admin@example.test')).rejects.toThrow('Loading legacy price settings failed');
  });
});
