import { afterEach, expect, it, vi } from 'vitest';
import { getStoreProductBanners, allowStoreTarget } from './storeProductsFeed';

const item = (productType: string) => ({
  id: productType, slug: productType, productType, title: productType,
  media: [{ mediaType: 'image', isPrimary: true, url: 'cover.jpg' }],
});

afterEach(() => { vi.unstubAllGlobals(); });

it('hides digital and unknown products for every viewer even if the store ignores filters', async () => {
  const items = ['digital','course','notes','app','service','test_series','bundle','unknown','physical','book'].map(item);
  vi.stubGlobal('fetch', async () => Response.json({ items: [...items, { ...item('missing'), productType: undefined }] }));
  for (const audience of [null, 'student', 'teacher', 'principal', 'parent', 'admin']) {
    const result = await getStoreProductBanners(audience, null);
    expect(result.map(b => b.id)).toEqual(['physical','book']);
  }
});

it('keeps viewer targeting and checks manual store banners', async () => {
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.includes('?')) return Response.json({ items: [
      { ...item('book'), adTargeting: { audience: 'student', category: 'biology' } },
    ] });
    return Response.json(item(url.split('/').pop()!));
  });
  expect(await getStoreProductBanners('parent','biology')).toEqual([]);
  expect(await getStoreProductBanners('student','math')).toEqual([]);
  expect(await getStoreProductBanners('student','biology')).toHaveLength(1);
  expect(await allowStoreTarget('https://ilmai.store/store/digital?ref=ad')).toBe(false);
  expect(await allowStoreTarget('https://ilmai.store/store/book')).toBe(true);
  expect(await allowStoreTarget('https://ilmai.study/library')).toBe(true);
});

it('hides unverified store ads if the store is unavailable', async () => {
  vi.stubGlobal('fetch', async () => { throw new Error('offline'); });
  expect(await getStoreProductBanners(null,null)).toEqual([]);
  expect(await allowStoreTarget('https://ilmai.store/store/item')).toBe(false);
});

it('matches any selected value per field and requires all restricted fields for both ad paths', async () => {
  const filters = {roles:['student','teacher'], gender:'girl', grades:['GRADE_9','GRADE_10'], subjects:['Physics','Biology']};
  const product = {...item('book'), adTargeting:{filters}};
  vi.stubGlobal('fetch', async (url: string) => Response.json(url.includes('?') ? {items:[product]} : product));
  const viewer = {gender:'girl',grade:'GRADE_10'};
  expect(await getStoreProductBanners('student','physics',8,viewer)).toHaveLength(1);
  expect(await getStoreProductBanners('teacher','biology',8,{...viewer,grade:'GRADE_9'})).toHaveLength(1);
  expect(await getStoreProductBanners('parent','physics',8,viewer)).toEqual([]);
  expect(await getStoreProductBanners('student','physics',8,{...viewer,gender:'boy'})).toEqual([]);
  expect(await getStoreProductBanners('student','physics',8,{...viewer,grade:'GRADE_12'})).toEqual([]);
  expect(await getStoreProductBanners('student','physics')).toEqual([]);
  expect(await getStoreProductBanners('student',null,8,viewer)).toEqual([]);
  expect(await allowStoreTarget('https://ilmai.store/store/book','student','physics',viewer)).toBe(true);
  expect(await allowStoreTarget('https://ilmai.store/store/book','student','physics')).toBe(false);
});

it('accepts both genders and all classes, and uses the profile for old class labels', async () => {
  const filters = {roles:[],gender:'both',grades:[],subjects:[]};
  const items = [{...item('book'),adTargeting:{filters}}, {...item('physical'),adTargeting:{gradeLevel:'Class 9'}}];
  vi.stubGlobal('fetch', async () => Response.json({items}));
  expect(await getStoreProductBanners(null,null)).toHaveLength(1);
  expect(await getStoreProductBanners('student','Class 9',8,{grade:'GRADE_10',gender:'boy'})).toHaveLength(1);
  expect(await getStoreProductBanners('student',null,8,{grade:'GRADE_9',gender:'girl'})).toHaveLength(2);
});

it('loads every catalog page, including older goods beyond the first page', async () => {
  const make = (n:number) => ({...item('physical'), id:`goods-${n}`, slug:`goods-${n}`});
  const goods = Array.from({length:65}, (_,i)=>make(i+1));
  const request = vi.fn(async (input: string) => {
    const url = new URL(input);
    expect(url.searchParams.get('pageSize')).toBe('50');
    if(url.searchParams.get('productType') === 'book') return Response.json({items:[item('book')],total:1});
    const page = Number(url.searchParams.get('page'));
    return Response.json({items:goods.slice((page-1)*50,page*50), total:goods.length});
  });
  vi.stubGlobal('fetch',request);
  const result=await getStoreProductBanners(null,null);
  expect(result).toHaveLength(66);
  expect(result.map(b=>b.id)).toContain('goods-65');
  expect(request).toHaveBeenCalledTimes(3);
});

it('preserves duplicate targeting and earlier pages on a failed later page', async () => {
  const first = Array.from({length:50},(_,i)=>({...item('physical'),id:`goods-${i}`,slug:`goods-${i}`}));
  first[0] = {...first[0],adTargeting:{audience:'teacher'}} as typeof first[number];
  const request=vi.fn(async (input:string)=>{
    const url=new URL(input);
    if(url.searchParams.get('productType')==='book') return Response.json({items:[{...item('book'),id:first[0].id}]});
    if(url.searchParams.get('page')==='1') return Response.json({items:first,total:60});
    return new Response('',{status:502});
  });
  vi.stubGlobal('fetch',request);
  const result=await getStoreProductBanners('student',null);
  expect(result).toHaveLength(49);
  expect(result.map(b=>b.id)).not.toContain('goods-0');
});

it('bounds a misbehaving repeated full catalog page', async () => {
  const goods=Array.from({length:50},(_,i)=>({...item('physical'),id:`goods-${i}`,slug:`goods-${i}`}));
  const request=vi.fn(async (input:string)=>Response.json({items:input.includes('productType=book')?[]:goods,total:10000}));
  vi.stubGlobal('fetch',request);
  expect(await getStoreProductBanners(null,null)).toHaveLength(50);
  expect(request).toHaveBeenCalledTimes(3);
});

it('rejects malformed creative URLs and non-product link slugs',async()=>{
  const good={...item('physical'),id:'good',slug:'good'};
  const badImage={...good,id:'bad-image',media:[{mediaType:'image',isPrimary:true,url:'javascript:alert(1)'}]};
  const badSlug={...good,id:'bad-slug',slug:'../admin'};
  vi.stubGlobal('fetch',async()=>Response.json({items:[good,badImage,badSlug]}));
  expect((await getStoreProductBanners(null,null)).map(x=>x.id)).toEqual(['good']);
});
