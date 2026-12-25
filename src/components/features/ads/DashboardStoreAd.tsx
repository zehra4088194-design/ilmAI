'use client';

import { usePathname } from 'next/navigation';
import { SmartAdCard } from './SmartAdCard';
import { shouldShowDashboardStoreAd } from '@/lib/ads/dashboard-placement';

/** A single, in-flow store promotion after authenticated page content. */
export function DashboardStoreAd() {
  const pathname = usePathname();
  if (!shouldShowDashboardStoreAd(pathname)) return null;

  // This reuses the existing FREE-tier, consent, placement switch and store catalog checks.
  // No advertising provider script or new tracking is registered here.
  return <SmartAdCard key={pathname} slot="store_products" className="mt-8 print:hidden" autoRotate={false} />;
}
