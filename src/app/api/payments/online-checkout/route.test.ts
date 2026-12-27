import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from './route';
import { checkoutSignature } from '@/lib/payments/online-checkout-bridge';
const mocks=vi.hoisted(()=>({authenticate:vi.fn(),checkout:vi.fn(),profile:vi.fn()}));
vi.mock('@/lib/supabase/mobile-context',()=>({authenticateMobile:mocks.authenticate,inMobileContext:(_context:unknown,run:()=>unknown)=>run()}));
vi.mock('../create-session/route',()=>({POST:mocks.checkout}));
const secret='a'.repeat(64),token='abc.def.ghi',planId='student-pro-monthly';
const req=(opts:{host?:string;signature?:string;plan?:string;timestamp?:string}={})=>{
 const timestamp=opts.timestamp??String(Date.now()),plan=opts.plan??planId;
 return new NextRequest('https://ilmai.study/api/payments/online-checkout',{method:'POST',headers:{host:opts.host??'ilmai.study',authorization:'Bearer '+token,'x-ilmai-checkout-time':timestamp,'x-ilmai-checkout-signature':opts.signature??checkoutSignature(secret,timestamp,token,plan),'content-type':'application/json'},body:JSON.stringify({planId:plan})});
};
beforeEach(()=>{vi.resetAllMocks();vi.stubEnv('ONLINE_CHECKOUT_BRIDGE_SECRET',secret);vi.stubEnv('WALLET_BILLING_ENABLED','true');vi.stubEnv('PLAY_CONSUMPTION_ONLY_HOSTS','app.ilmai.study');mocks.profile.mockResolvedValue({data:{subscription_tier:'FREE',subscription_expires_at:null}});mocks.authenticate.mockResolvedValue({user:{id:'user',email:'user@example.test',email_confirmed_at:'2026-01-01'},client:{from:()=>({select:()=>({eq:()=>({maybeSingle:mocks.profile})})})}});mocks.checkout.mockResolvedValue(Response.json({url:'https://ilmai.study/checkout?transaction_id=txn_0123456789abcdefghijkl&success_url=https://evil.test'}));});
afterEach(()=>vi.unstubAllEnvs());
describe('Online checkout ingress',()=>{
 it('rejects mobile host, unsigned, expired and non-student plan before Auth or checkout',async()=>{
  expect((await POST(req({host:'app.ilmai.study'}))).status).toBe(403);
  expect((await POST(req({signature:''}))).status).toBe(403);
  expect((await POST(req({timestamp:String(Date.now()-61000)}))).status).toBe(403);
  expect((await POST(req({plan:'teacher-pro-monthly'}))).status).toBe(403);
  expect(mocks.authenticate).not.toHaveBeenCalled();expect(mocks.checkout).not.toHaveBeenCalled();
 });
 it('rejects invalid token and already paid current tier',async()=>{
  mocks.authenticate.mockResolvedValueOnce(null);
  expect((await POST(req())).status).toBe(401);
  mocks.profile.mockResolvedValueOnce({data:{subscription_tier:'PRO',subscription_expires_at:null}});
  expect((await POST(req())).status).toBe(409);
  expect(mocks.checkout).not.toHaveBeenCalled();
 });
 it('reuses central checkout only with verified user and fixed plan, returns sanitized transaction location',async()=>{
  const response=await POST(req());expect(response.status).toBe(200);
  expect(await response.json()).toEqual({url:'https://ilmai.study/checkout?transaction_id=txn_0123456789abcdefghijkl&source=online'});
  expect(mocks.checkout).toHaveBeenCalledTimes(1);
  const request=mocks.checkout.mock.calls[0][0] as NextRequest;
  expect(await request.json()).toEqual({planId});
  expect(request.headers.get('x-ilmai-online-checkout')).toBe('1');
  expect(request.headers.has('x-ilmai-checkout-signature')).toBe(false);
 });
 it('fails closed if secret not present',async()=>{vi.stubEnv('ONLINE_CHECKOUT_BRIDGE_SECRET','');expect((await POST(req())).status).toBe(503);expect(mocks.checkout).not.toHaveBeenCalled();});
});
