'use client';

import { useEffect, useRef, useState } from 'react';
import { logger } from '@/lib/logger';
import { readCookieConsent, type CookieConsentPreferences } from '@/lib/utils/cookieConsent';
import { ADSENSE_CLIENT, ADSENSE_SCRIPT_SRC } from '@/lib/ads/constants';

interface GoogleAdCardProps {
  adSlot: string;
  adFormat?: 'fluid' | 'rectangle' | 'vertical' | 'horizontal';
  className?: string;
  /** Layout key for fluid format (e.g., "-fb+5w+4e-db+86") */
  layoutKey?: string;
}

function ensureAdSenseScript() {
  if (document.querySelector('script[src*="adsbygoogle.js"]')) return;
  const script = document.createElement('script');
  script.id = 'adsense-loader';
  script.src = ADSENSE_SCRIPT_SRC;
  script.async = true;
  script.crossOrigin = 'anonymous';
  document.head.appendChild(script);
}

function marketingDisabled(preferences: CookieConsentPreferences | null) {
  return preferences !== null && !preferences.marketing;
}

/**
 * Google AdSense ad card. The unit is server-rendered so the ad code is
 * always present on public pages, and it is removed when a visitor has
 * explicitly turned advertising off in Cookie Settings.
 */
export function GoogleAdCard({
  adSlot,
  adFormat = 'fluid',
  className = '',
  layoutKey = '-fb+5w+4e-db+86',
}: GoogleAdCardProps) {
  const adRef = useRef<HTMLModElement>(null);
  const pushedElementRef = useRef<HTMLModElement | null>(null);
  const [adsDisabled, setAdsDisabled] = useState(false);

  useEffect(() => {
    if (marketingDisabled(readCookieConsent())) {
      setAdsDisabled(true);
      return;
    }
    ensureAdSenseScript();

    const ad = adRef.current;
    if (!ad || pushedElementRef.current === ad) return;
    pushedElementRef.current = ad;

    try {
      const target = window as unknown as { adsbygoogle?: unknown[] };
      target.adsbygoogle ??= [];
      target.adsbygoogle.push({});
    } catch (error) {
      logger.warn('AdSense push failed', error);
    }
  }, [adSlot, adsDisabled]);

  useEffect(() => {
    const handleConsentChange = (event: Event) => {
      const detail = (event as CustomEvent<CookieConsentPreferences>).detail ?? readCookieConsent();
      setAdsDisabled(marketingDisabled(detail));
    };

    window.addEventListener('ilm-ai-cookie-consent-change', handleConsentChange);
    return () => window.removeEventListener('ilm-ai-cookie-consent-change', handleConsentChange);
  }, []);

  if (adsDisabled) return null;

  return (
    <div className={`bg-card rounded-lg border p-4 ${className}`}>
      <p className="text-muted-foreground mb-2 text-[10px] select-none">Advertisement</p>
      <ins
        ref={adRef}
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={adSlot}
        data-ad-format={adFormat}
        {...(adFormat === 'fluid' && { 'data-ad-layout-key': layoutKey })}
      />
    </div>
  );
}
