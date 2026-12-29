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
    expect(result.map(b => new URL(b.clickHref).pathname + new URL(b.clickHref).search)).toEqual([
      '/store/physical?from=study-ad', '/store/book?from=study-ad',
    ]);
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

it('fills ad slots with usable images and skips private print links and invalid slugs', async () => {
  const physical = item('physical');
  const items = [
    { ...physical, slug: 'notes-private' },
    { ...physical, slug: 'bad/path' },
    { ...physical, media: [] },
    { ...physical, slug: 'watch-1', media: [{ ...physical.media[0], url: '' }, ...physical.media] },
    item('book'),
  ];
  vi.stubEnv('STORE_URL', 'https://ilmai.store/');
  try {
    vi.stubGlobal('fetch', async () => Response.json({items}));
    const banners = await getStoreProductBanners('student', null, 1);
    expect(banners).toHaveLength(1);
    expect(banners[0]).toMatchObject({clickHref:'https://ilmai.store/store/watch-1?from=study-ad', imageUrl:'cover.jpg'});
  } finally {
    vi.unstubAllEnvs();
  }
});
