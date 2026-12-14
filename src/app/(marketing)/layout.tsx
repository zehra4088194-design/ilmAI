import { SideChatWidget } from '@/components/features/ai-selector/SideChatWidget';
import { ManagedPageAds } from '@/components/features/ads/ManagedPageAds';
/** No global automatic ad scripts; public pages use the same bounded first-party boxes. */
export default function MarketingLayout({children}:{children:React.ReactNode}){
 return <><ManagedPageAds>{children}</ManagedPageAds><SideChatWidget/></>;
}
