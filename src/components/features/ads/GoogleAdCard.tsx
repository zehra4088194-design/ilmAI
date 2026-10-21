'use client';

import { useEffect, useState } from 'react';
import { readCookieConsent, type CookieConsentPreferences } from '@/lib/utils/cookieConsent';

interface GoogleAdCardProps {
  adSlot: string;
  adFormat?: 'fluid' | 'rectangle' | 'vertical' | 'horizontal';
  className?: string;
  /** Layout key for fluid format (e.g., "-fb+5w+4e-db+86") */
  layoutKey?: string;
}

/**
 * Google AdSense ad card — only renders for FREE tier users with marketing consent.
 * Uses the standard async AdSense loader and <ins> tag pattern.
 */
export function GoogleAdCard({
  adSlot,
  adFormat = 'fluid',
  className = '',
  layoutKey = '-fb+5w+4e-db+86',
}: GoogleAdCardProps) {
  const [consentGiven, setConsentGiven] = useState(false);
  const [scriptLoaded, setScriptLoaded] = useState(false);

  useEffect(() => {
    const prefs = readCookieConsent();
    setConsentGiven(!!prefs?.marketing);

    const handleConsentChange = (event: Event) => {
      const detail = (event as CustomEvent<CookieConsentPreferences>).detail || readCookieConsent();
      setConsentGiven(!!detail?.marketing);
    };

    window.addEventListener('ilm-ai-cookie-consent-change', handleConsentChange);
    return () => window.removeEventListener('ilm-ai-cookie-consent-change', handleConsentChange);
  }, []);

  // Load AdSense script once per session if consent is given
  useEffect(() => {
    if (!consentGiven || typeof window === 'undefined') return;

    const existingScript = document.querySelector('script[src*="googlesyndication.com"]');
    if (existingScript) {
      setScriptLoaded(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4877865173601332';
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => setScriptLoaded(true);
    document.head.appendChild(script);

    return () => {
      // Don't remove script on cleanup — it's shared across all ad instances
    };
  }, [consentGiven]);

  // Push ad after script loads
  useEffect(() => {
    if (!consentGiven || !scriptLoaded || typeof window === 'undefined') return;

    try {
      ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
    } catch (error) {
      console.warn('AdSense push failed:', error);
    }
  }, [consentGiven, scriptLoaded, adSlot]);

  if (!consentGiven) return null;

  return (
    <div className={`bg-card rounded-lg border p-4 ${className}`}>
      <p className="text-[10px] text-muted-foreground mb-2 select-none">Advertisement</p>
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client="ca-pub-4877865173601332"
        data-ad-slot={adSlot}
        data-ad-format={adFormat}
        {...(adFormat === 'fluid' && { 'data-ad-layout-key': layoutKey })}
      />
    </div>
  );
}
