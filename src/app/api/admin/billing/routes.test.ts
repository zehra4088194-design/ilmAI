// @vitest-environment node
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ auth: vi.fn(), db: vi.fn(), rpc: vi.fn(), settings: vi.fn(), saveSettings: vi.fn() }));
vi.mock('@/lib/admin/auth', () => ({ requireAdminUser: mocks.auth }));
vi.mock('@/lib/wallet/client', () => ({ walletDb: mocks.db, walletRpc: mocks.rpc }));
vi.mock('@/lib/wallet/settings', () => ({ getWalletSettings: mocks.settings, saveWalletSettings: mocks.saveSettings }));

import * as plans from './plans/route';
import * as settings from './settings/route';
import * as users from './users/route';
import * as credits from './credits/route';

const userId = '11111111-1111-4111-8111-111111111111';
const request = (path: string, body: unknown, method = 'POST') => new NextRequest(`https://ilmai.study/api/admin/billing/${path}`, { method, ...(method === 'POST' ? { body: JSON.stringify(body) } : {}) });
beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ id: 'admin-id', email: 'owner@example.test' });
  mocks.db.mockReturnValue({ from: () => ({ insert: async () => ({ error: null }) }) });
  mocks.rpc.mockResolvedValue({ walletBalance: 500 });
  mocks.settings.mockResolvedValue({ creditsPerUsd: 10000 });
});

describe('admin billing route authorization and validation', () => {
  it.each([
    ['plans GET', () => plans.GET()],
    ['plans POST', () => plans.POST(request('plans', {}))],
    ['plans DELETE', () => plans.DELETE(request('plans?id=student-pro-monthly', null, 'DELETE'))],
    ['settings GET', () => settings.GET()],
    ['settings POST', () => settings.POST(request('settings', {}))],
    ['users GET', () => users.GET(request('users?q=test', null, 'GET'))],
    ['credits POST', () => credits.POST(request('credits', {}))],
  ])('%s returns 403 before touching billing storage for a non-admin', async (_name, invoke) => {
    mocks.auth.mockResolvedValue(null);
    expect((await invoke()).status).toBe(403);
    expect(mocks.db).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('rejects invalid plan data using the real plan Zod schema', async () => {
    const res = await plans.POST(request('plans', { id: '../bad', creditsPerPeriod: -1 }));
    expect(res.status).toBe(400);
    expect(mocks.db).not.toHaveBeenCalled();
  });
  it('returns 400 for malformed plan JSON', async () => {
    expect((await plans.POST(new NextRequest('https://ilmai.study/api/admin/billing/plans', { method: 'POST', body: '{' }))).status).toBe(400);
  });
  it.each([{ studyCreditWeight: 0 }, { creditsPerUsd: -1 }, { extra: 42 }, { standardModelMultiplier: 0 }, { premiumModelMultiplier: 101 }])('rejects invalid wallet settings %j', async (body) => {
    expect((await settings.POST(request('settings', body))).status).toBe(400);
    expect(mocks.saveSettings).not.toHaveBeenCalled();
  });
  it('does not show stale/default admin settings when the live read fails', async () => {
    mocks.settings.mockRejectedValueOnce(new Error('Unavailable'));
    expect((await settings.GET()).status).toBe(503);
    expect(mocks.settings).toHaveBeenCalledWith(true, true);
  });
  it('saves positive decimal online model multipliers in the central billing admin', async () => {
    expect((await settings.POST(request('settings', { standardModelMultiplier: 1.25, premiumModelMultiplier: 3.5 }))).status).toBe(200);
    expect(mocks.saveSettings).toHaveBeenCalledWith({ standardModelMultiplier: 1.25, premiumModelMultiplier: 3.5 });
  });
  it.each([0, 1.5, 10_000_001])('rejects invalid adjustment amount %s without calling the RPC', async (amount) => {
    expect((await credits.POST(request('credits', { action: 'adjust', userId, amount, reason: 'Support correction' }))).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('requires a real user UUID and a meaningful adjustment reason', async () => {
    expect((await credits.POST(request('credits', { action: 'adjust', userId: 'bad', amount: 5, reason: 'x' }))).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('passes the authenticated admin identity and validated adjustment to the audited RPC', async () => {
    expect((await credits.POST(request('credits', { action: 'adjust', userId, amount: 5, reason: 'Support correction' }))).status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith('admin_adjust_credits', expect.objectContaining({ p_admin: 'admin-id', p_user: userId, p_amount: 5, p_reason: 'Support correction' }));
  });
});
