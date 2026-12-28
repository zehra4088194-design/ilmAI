import { beforeEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mock = vi.hoisted(()=>({enabled:vi.fn(),auth:vi.fn(),profile:vi.fn(),store:vi.fn(),manual:vi.fn()}));
vi.mock('@/lib/ads/queries',()=>({isPlacementEnabled:mock.enabled,selectActiveBanners:mock.manual}));
vi.mock('@/lib/ads/storeProductsFeed',()=>({getStoreProductBanners:mock.store}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({
  auth:{getUser:mock.auth},
  from:()=>({select:()=>({eq:()=>({maybeSingle:mock.profile})})})
})}));
import { GET } from './route';
const request=()=>new NextRequest('https://ilmai.study/api/ads/banners?slot=store_products&category=physics');
beforeEach(()=>{
  vi.clearAllMocks();
  mock.enabled.mockResolvedValue(true);
  mock.auth.mockResolvedValue({data:{user:{id:'student'}}});
  mock.profile.mockResolvedValue({data:{role:'student',subscription_tier:'FREE',gender:'girl',grade_level:'GRADE_9',education_level:null}});
  mock.store.mockResolvedValue([{id:'book-1',title:'Book',imageUrl:'https://ilmai.store/image.png',clickHref:'https://ilmai.store/store/book'}]);
});
it('returns a complete viewer-specific Store list without public cache',async()=>{
  const response=await GET(request());
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(mock.store).toHaveBeenCalledWith('student','physics',undefined,{grade:'GRADE_9',gender:'girl'});
  expect((await response.json()).banners).toHaveLength(1);
  expect(mock.manual).not.toHaveBeenCalled();
});
it.each(['PRO','ELITE'])('does not fetch Store products for %s users',async(tier)=>{
  mock.profile.mockResolvedValue({data:{subscription_tier:tier}});
  expect((await (await GET(request())).json()).banners).toEqual([]);
  expect(mock.store).not.toHaveBeenCalled();
});
it('does not fetch Store products while the placement is disabled',async()=>{
  mock.enabled.mockResolvedValue(false);
  expect((await (await GET(request())).json()).banners).toEqual([]);
  expect(mock.store).not.toHaveBeenCalled(); expect(mock.auth).not.toHaveBeenCalled();
});
