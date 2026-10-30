import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { SideChatWidget } from '@/components/features/ai-selector/SideChatWidget';
import { ADSENSE_CLIENT, ADSENSE_SCRIPT_SRC } from '@/lib/ads/constants';

export const metadata: Metadata = {
  other: { 'google-adsense-account': ADSENSE_CLIENT },
};

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get('x-nonce') || undefined;

  return (
    <>
      {children}
      <SideChatWidget />
      <script async src={ADSENSE_SCRIPT_SRC} crossOrigin="anonymous" nonce={nonce} />
    </>
  );
}
