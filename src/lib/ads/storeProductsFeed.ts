// Powers the 'store_products' ad placement — <HouseAdBanner slot="store_products"> shows live
// ilmai.store products with zero manual setup: no admin has to create/upload a banner for a new
// product, it just starts rotating in automatically the moment it's published on the store, and
// stops the moment it's unpublished. No sync job, no local copy of the image — this fetches the
// store's own public catalog fresh (briefly cached) on every request, so the image URL (a signed
// B2 URL that itself expires after 24h — see the store's StorageService.getProductMediaUrl) is
// always resolved live rather than ever going stale in a local table.

export type Viewer = { gender?: string | null; grade?: string | null };
type AdFilters = { roles: string[]; grades: string[]; subjects: string[]; gender: 'boy' | 'girl' | 'both' };
type StoreAdTargeting = { filters?: AdFilters; audience?: 'student' | 'parent' | 'teacher' | 'principal'; category?: string; gradeLevel?: string };

type StoreProduct = {
  productType?: string;
  createdAt?: string;
  id: string;
  slug: string;
  title: string;
  media: { url: string; isPrimary: boolean; mediaType: string }[];
  adTargeting?: StoreAdTargeting;
};

export type StoreProductBanner = { id: string; title: string; imageUrl: string; clickHref: string };

function gradeCode(label: string) {
  return label.trim().toUpperCase().replace(/^(CLASS|GRADE)[ _-]*/, '').replace(/[ _-]/g, '');
}

function matchesViewer(product: StoreProduct, audience: string | null, category: string | null, viewer: Viewer): boolean {
  const targeting = product.adTargeting;
  const filters = targeting?.filters;
  if (filters) {
    if (![filters.roles, filters.grades, filters.subjects].every(Array.isArray)) return false;
    if (filters.roles.length && (!audience || !filters.roles.includes(audience))) return false;
    if (filters.gender !== 'both' && (!viewer.gender || viewer.gender !== filters.gender)) return false;
    if (filters.grades.length && (!viewer.grade || !filters.grades.includes(viewer.grade))) return false;
    return !filters.subjects.length || (!!category && filters.subjects.some(s => s.trim().toLowerCase() === category.trim().toLowerCase()));
  }
  if (!targeting) return true;
  if (targeting.audience && targeting.audience !== audience) return false;
  if (targeting.gradeLevel && (!viewer.grade || gradeCode(targeting.gradeLevel) !== gradeCode(viewer.grade))) return false;
  return !targeting.category || targeting.category.trim().toLowerCase() === category?.trim().toLowerCase();
}

const PAGE_SIZE = 50;
const MAX_PAGES_PER_TYPE = 100;

export async function getStoreProductBanners(
  audience: string | null,
  category: string | null,
  limit?: number,
  viewer: Viewer = {}
): Promise<StoreProductBanner[]> {
  const storeUrl = (process.env.STORE_URL || 'https://ilmai.store').replace(/\/+$/, '');
  try {
    const load = async (type: 'physical' | 'book'): Promise<StoreProduct[]> => {
      const collected: StoreProduct[] = [];
      const pageIds = new Set<string>();
      for (let page = 1; page <= MAX_PAGES_PER_TYPE; page++) {
        try {
          const response = await fetch(`${storeUrl}/api/products?sort=newest&pageSize=${PAGE_SIZE}&page=${page}&productType=${type}`, {
            next: { revalidate: 300 },
          });
          if (!response.ok) break;
          const json = await response.json();
          if (!Array.isArray(json.items)) break;
          const items = json.items.slice(0, PAGE_SIZE) as StoreProduct[];
          // A misbehaving upstream may repeat a full page. Stop rather than send
          // a hundred identical requests; the first page's eligibility remains authoritative.
          const fresh = items.some(item => item && typeof item.id === 'string' && !pageIds.has(item.id));
          if (!fresh) break;
          for (const item of items) if (item && typeof item.id === 'string') pageIds.add(item.id);
          collected.push(...items);
          // A full page can have a following page; do not silently drop older products.
          // Preserve previous verified pages when the upstream subsequently goes offline.
          if (items.length < PAGE_SIZE ||
              (typeof json.total === 'number' && Number.isFinite(json.total) && collected.length >= json.total)) break;
        } catch {
          break;
        }
      }
      return collected;
    };
    const [goods, books] = await Promise.all([load('physical'), load('book')]);
    const result: StoreProductBanner[] = [];
    const seen = new Set<string>();
    for (const product of [...goods, ...books]) {
      // First record wins even if it is ineligible, preventing a duplicate with conflicting
      // targeting metadata from bypassing the viewer checks.
      if (!product || typeof product.id !== 'string' || !product.id || seen.has(product.id)) continue;
      seen.add(product.id);
      if (!isShippable(product) || !Array.isArray(product.media) ||
          typeof product.slug !== 'string' || !/^[a-z0-9-]+$/i.test(product.slug) ||
          typeof product.title !== 'string' || !product.title.trim()) continue;
      try {
        if (!matchesViewer(product, audience, category, viewer)) continue;
      } catch { continue; }
      const image = product.media.find((m) => m?.mediaType === 'image' && m.isPrimary) ||
        product.media.find((m) => m?.mediaType === 'image');
      if (typeof image?.url !== 'string' || !image.url.trim()) continue;
      let imageUrl: URL;
      try {
        imageUrl = new URL(image.url, storeUrl + '/');
        if (imageUrl.protocol !== 'https:' || imageUrl.username || imageUrl.password) continue;
      } catch { continue; }
      result.push({ id: product.id, title: product.title, imageUrl: imageUrl.href,
        clickHref: `${storeUrl}/store/${product.slug}` });
      if (typeof limit === 'number' && Number.isFinite(limit) && result.length >= Math.max(1, Math.floor(limit))) break;
    }
    return result;
  } catch {
    return [];
  }
}


function isShippable(product: StoreProduct | null): boolean {
  return product?.productType === 'physical' || product?.productType === 'book';
}

// Hand-authored banners also link to store items. Resolve only against our
// configured catalogue, never against an arbitrary advertiser-supplied URL.
export async function allowStoreTarget(target: string, audience: string | null = null, category: string | null = null, viewer: Viewer = {}): Promise<boolean> {
  try {
    const store = new URL(process.env.STORE_URL || 'https://ilmai.store');
    const url = new URL(target, 'https://ilmai.study');
    if (![store.hostname, 'ilmai.store', 'www.ilmai.store'].includes(url.hostname)) return true;
    const path = decodeURIComponent(url.pathname).replace(/\/+$/, '');
    if (path === '' || path === '/store') {
      const type = url.searchParams.get('type') ?? url.searchParams.get('productType');
      return !type || type === 'physical' || type === 'book';
    }
    const match = /^\/store\/([a-z0-9-]+)$/i.exec(path);
    if (!match) return false;
    const res = await fetch(`${store.origin}/api/products/${match[1]}`, {
      next: { revalidate: 300 }, redirect: 'error',
    });
    if (!res.ok) return false;
    const product = await res.json();
    return product?.slug === match[1] && isShippable(product) && matchesViewer(product, audience, category, viewer);
  } catch {
    return false;
  }
}
