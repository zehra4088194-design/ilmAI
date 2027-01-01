import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
const m = vi.hoisted(() => ({ admin: vi.fn(), rpc: vi.fn() }));
vi.mock('@/lib/admin/auth', () => ({ requireAdminUser: m.admin }));
vi.mock('@/lib/wallet/client', () => ({ walletRpc: m.rpc }));
import { POST } from './route';
const userId = '12345678-1234-1234-1234-123456789012';
const req = (body: unknown) => new NextRequest('http://localhost/api/admin/grant-pro', {
  method:'POST', body: JSON.stringify(body), headers:{'content-type':'application/json'},
});
describe('manual plan credit admin grant', () => {
  beforeEach(() => { vi.clearAllMocks(); m.admin.mockResolvedValue({ id:'admin' }); m.rpc.mockResolvedValue({ success:true, creditsGranted:12000 }); });
  it('denies nonadmin without touching wallet',async()=>{m.admin.mockResolvedValue(null); expect((await POST(req({userId,tier:'PRO'}))).status).toBe(403);expect(m.rpc).not.toHaveBeenCalled();});
  it('monthly grants atomic configured allowance (no client-specified credit amount)',async()=>{const r=await POST(req({userId,tier:'PRO',duration:'monthly',credits:999999}));expect(await r.json()).toMatchObject({creditsGranted:12000});expect(m.rpc).toHaveBeenCalledWith('apply_manual_plan_grant',{p_user:userId,p_tier:'PRO',p_duration:'monthly',p_mode:'include_credits',p_sponsor_name:null,p_sponsor_type:null});});
  it('annual maps duration to server-managed annual credit plan',async()=>{expect((await POST(req({userId,tier:'ELITE',duration:'yearly'}))).status).toBe(200);expect(m.rpc.mock.calls[0][1]).toMatchObject({p_tier:'ELITE',p_duration:'yearly',p_mode:'include_credits'});});
  it.each([{tier:'PRO',duration:'lifetime'},{tier:'FREE',duration:'monthly'},{tier:'PRO',duration:'monthly',creditMode:'access_only'}])('allows explicit non-credit access %j',async(body)=>{expect((await POST(req({userId,...body}))).status).toBe(200);expect(m.rpc.mock.calls[0][1]).toMatchObject({p_mode:'access_only'});});
  it('rejects lifetime credit mode',async()=>{expect((await POST(req({userId,tier:'PRO',duration:'lifetime',creditMode:'include_credits'}))).status).toBe(400);expect(m.rpc).not.toHaveBeenCalled();});
  it('reports existing allowance collision without fallback write',async()=>{m.rpc.mockRejectedValue(new Error('manual_grant_existing_allowance'));expect((await POST(req({userId,tier:'PRO'}))).status).toBe(409);expect(m.rpc).toHaveBeenCalledTimes(1);});
  it('rejects missing sponsor type',async()=>{expect((await POST(req({userId,tier:'PRO',sponsoredInstitutionName:'X'}))).status).toBe(400);expect(m.rpc).not.toHaveBeenCalled();});
  it('fails safely if RPC unavailable',async()=>{m.rpc.mockRejectedValue(new Error('not installed'));expect((await POST(req({userId,tier:'PRO'}))).status).toBe(500);expect(m.rpc).toHaveBeenCalledTimes(1);});
});
