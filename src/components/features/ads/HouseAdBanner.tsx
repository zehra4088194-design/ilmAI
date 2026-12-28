'use client';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { readCookieConsent, type CookieConsentPreferences } from '@/lib/utils/cookieConsent';
import type { AdPlacement } from '@/lib/ads/constants';
import { adjacentBannerIndex, shuffleBanners } from '@/lib/ads/rotation';

type Banner = { id: string; title: string; imageUrl: string; clickHref: string };

interface HouseAdBannerProps {
  slot: AdPlacement;
  className?: string;
  /** e.g. a subject name like "Chemistry" on a subject-scoped page — prefers matching banners,
   * never restricts to only them (see selectActiveBanners' fallback in lib/ads/queries.ts). */
  categoryContext?: string | null;
  autoRotate?: boolean;
}

const ROTATE_MS = 3000;
const STORE_ROTATE_MS = 5000;

/** First-party promotional carousel; rotate only loaded, actually visible products. */
export function HouseAdBanner({ slot, className = '', categoryContext, autoRotate = true }: HouseAdBannerProps) {
  const [banners, setBanners] = useState<Banner[] | undefined>(undefined);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [pendingIndex, setPendingIndex] = useState<number | null>(null);
  const pendingAutomatic = useRef(false);
  const [failedIds, setFailedIds] = useState<Set<string>>(new Set());
  const [loadedIds, setLoadedIds] = useState<Set<string>>(new Set());
  const generation = useRef(0);
  const preloading = useRef(new Set<string>());
  const [responseKey, setResponseKey] = useState<string | null>(null);
  const requestKey = JSON.stringify([slot, categoryContext ?? null]);
  const [preferences, setPreferences] = useState<CookieConsentPreferences | null>(null);
  const trackedImpressions = useRef<Set<string>>(new Set());
  const bannerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const visibleRef = useRef(false);
  const [pageVisible, setPageVisible] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    setPreferences(readCookieConsent());
    const handleConsentChange = (event: Event) => {
      setPreferences((event as CustomEvent<CookieConsentPreferences>).detail || readCookieConsent());
    };
    window.addEventListener('ilm-ai-cookie-consent-change', handleConsentChange);
    return () => window.removeEventListener('ilm-ai-cookie-consent-change', handleConsentChange);
  }, []);

  useEffect(() => {
    const update = () => setPageVisible(document.visibilityState !== 'hidden');
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  useEffect(() => {
    const thisGeneration = ++generation.current;
    preloading.current.clear();
    setBanners(undefined);
    setResponseKey(null);
    setLoadedIds(new Set());
    setFailedIds(new Set());
    setPendingIndex(null);
    pendingAutomatic.current = false;
    setIndex(0);
    visibleRef.current = false;
    setIsVisible(false);
    if (!preferences?.marketing) return;
    const params = new URLSearchParams({ slot });
    if (categoryContext) params.set('category', categoryContext);
    fetch(`/api/ads/banners?${params.toString()}`)
      .then((response) => (response.ok ? response.json() : { banners: [] }))
      .then((json) => {
        if (thisGeneration !== generation.current) return;
        const list: Banner[] = Array.isArray(json.banners) ? json.banners : [];
        setBanners(slot === 'store_products' ? shuffleBanners(list) : list);
        setResponseKey(requestKey);
      })
      .catch(() => {
        if (thisGeneration === generation.current) {
          setBanners([]);
          setResponseKey(requestKey);
        }
      });
    return () => { generation.current++; };
  }, [slot, categoryContext, requestKey, preferences?.marketing]);

  const active = responseKey === requestKey ? banners : undefined;
  const current = active?.[index] ?? null;
  const ready = current != null && loadedIds.has(current.id) && !failedIds.has(current.id);
  const canShow = Boolean(preferences?.marketing && ready);
  const adjacent = (from: number, way: 1 | -1) => active ? adjacentBannerIndex(active, from, way, failedIds) : null;

  // Only a bounded neighboring window is preloaded; never download the full catalog.
  useEffect(() => {
    if (!preferences?.marketing || !active?.length) return;
    const thisGeneration = generation.current;
    const candidates = new Set([index, pendingIndex,
      adjacentBannerIndex(active, index, 1, failedIds),
      adjacentBannerIndex(active, index, -1, failedIds)]);
    for (const i of candidates) {
      if (i === null) continue;
      const banner = active[i];
      if (!banner || preloading.current.has(banner.id) || failedIds.has(banner.id)) continue;
      preloading.current.add(banner.id);
      const preload = new window.Image();
      preload.onload = () => {
        if (generation.current === thisGeneration) setLoadedIds((prev) => new Set(prev).add(banner.id));
      };
      preload.onerror = () => {
        if (generation.current === thisGeneration) setFailedIds((prev) => new Set(prev).add(banner.id));
      };
      preload.src = banner.imageUrl;
    }
  }, [active, index, pendingIndex, failedIds, preferences?.marketing]);

  useEffect(() => {
    if (!active?.length || !current || !failedIds.has(current.id)) return;
    const next = adjacentBannerIndex(active, index, 1, failedIds);
    if (next !== null) setIndex(next);
    setPendingIndex(null);
  }, [active, current, index, failedIds]);

  // Keep the displayed creative while a slow neighbor loads. If it fails, skip it.
  useEffect(() => {
    if (!active?.length || pendingIndex === null || !pageVisible ||
        (pendingAutomatic.current && (!isVisible || prefersReducedMotion || !autoRotate))) return;
    const pending = active[pendingIndex];
    if (!pending || failedIds.has(pending.id)) {
      const next = adjacentBannerIndex(active, pendingIndex, direction, failedIds);
      setPendingIndex(next === index ? null : next);
    } else if (loadedIds.has(pending.id)) {
      setIndex(pendingIndex);
      setPendingIndex(null);
    }
  }, [active, pendingIndex, direction, index, failedIds, loadedIds, pageVisible, isVisible, prefersReducedMotion, autoRotate]);

  useEffect(() => {
    if (!canShow || !bannerRef.current || typeof IntersectionObserver === 'undefined') {
      visibleRef.current = false;
      setIsVisible(false);
      return;
    }
    let disposed = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (disposed) return;
      visibleRef.current = Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.25);
      setIsVisible(visibleRef.current);
    }, { threshold: 0.25 });
    observer.observe(bannerRef.current);
    return () => {
      disposed = true;
      visibleRef.current = false;
      observer.disconnect();
    };
  }, [canShow]);

  useEffect(() => {
    if (!current || !canShow || !isVisible || !pageVisible || !visibleRef.current ||
        document.visibilityState === 'hidden' || trackedImpressions.current.has(current.id)) return;
    trackedImpressions.current.add(current.id);
    fetch('/api/ads/impression', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bannerId: current.id }),
      keepalive: true,
    }).catch(() => {});
  }, [current, canShow, isVisible, pageVisible]);

  useEffect(() => {
    if (!autoRotate || prefersReducedMotion || !isVisible || !pageVisible || !active ||
        active.length <= 1 || !canShow || pendingIndex !== null) return;
    const next = adjacentBannerIndex(active, index, 1, failedIds);
    if (next === null || next === index) return;
    const timer = setTimeout(() => {
      if (!visibleRef.current || document.visibilityState === 'hidden') return;
      pendingAutomatic.current = true;
      setDirection(1);
      setPendingIndex(next);
    }, slot === 'store_products' ? STORE_ROTATE_MS : ROTATE_MS);
    return () => clearTimeout(timer);
  }, [autoRotate, prefersReducedMotion, isVisible, pageVisible, active, index, canShow, pendingIndex, failedIds, slot]);

  if (!canShow || !active || !current) return null;
  const go = (way: 1 | -1) => {
    const target = adjacent(index, way);
    if (target === null || target === index) return;
    pendingAutomatic.current = false;
    setDirection(way);
    setPendingIndex(target);
  };
  const hasOther = adjacent(index, 1) !== null;

  return (
    // Fixed square "box" instead of stretching full-width — a portrait/product-shot creative
    // (most admin-uploaded ads) used to sit tiny and left-aligned inside a wide, mostly-empty
    // strip once object-contain letterboxed it against a full-width, short container. A capped,
    // centered, aspect-locked box looks intentional (like a product card) no matter what shape
    // the uploaded image actually is — kept deliberately modest (not full-width, not the biggest
    // thing on the page) since this shares the page with real content, not an ad-first layout.
    <div ref={bannerRef} className={`mx-auto w-full max-w-[160px] overflow-hidden ${className}`}>
      <p className="text-[10px] text-muted-foreground text-center mb-1 select-none">Promoted</p>
      <div className="bg-muted/30 relative aspect-square w-full overflow-hidden rounded-lg">
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.a
            key={current.id}
            href={current.clickHref}
            aria-label={current.title}
            className="absolute inset-0 block"
            custom={direction}
            initial={{ x: direction > 0 ? '30%' : '-30%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: direction > 0 ? '-30%' : '30%', opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.32, ease: 'easeInOut' }}
          >
            {/* object-contain (not cover) keeps the whole image visible either way, just
                letterboxed instead of stretched or cropped — but now within a fixed square box
                instead of an ambiguous full-width one, so the letterboxing itself looks tidy. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={current.imageUrl} alt={current.title} className="h-full w-full object-contain" />
          </motion.a>
        </AnimatePresence>
        {hasOther && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous ad"
              className="absolute left-1 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-1 text-white transition hover:bg-black/60"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next ad"
              className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-1 text-white transition hover:bg-black/60"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>
      {/* The box used to be just a bare picture with nothing to say what it even was — a short
          caption under it names the product so the ad reads as an actual listing, not a mystery
          image. */}
      <p className="text-foreground/80 mt-1.5 line-clamp-1 text-center text-[11px] font-medium">{current.title}</p>
    </div>
  );
}
